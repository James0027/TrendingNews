import * as cheerio from "cheerio"
import type { NewsItem } from "@shared/types"

const steamStats = defineSource(async () => {
  const response: any = await myFetch("https://store.steampowered.com/stats/stats/")
  const $ = cheerio.load(response)
  const $rows = $("#detailStats tr.player_count_row")
  const news: NewsItem[] = []

  $rows.each((_, el) => {
    const $el = $(el)
    const $a = $el.find("a.gameLink")
    const url = $a.attr("href")
    const gameName = $a.text().trim()
    const currentPlayers = $el.find("td:first-child .currentServers").text().trim()

    if (url && gameName && currentPlayers) {
      const title = gameName
      news.push({
        url,
        title,
        id: url,
        pubDate: Date.now(),
        extra: {
          info: currentPlayers,
        },
      })
    }
  })

  if (!news.length) throw new Error("Steam player stats returned no parseable rows")
  return news
})

interface FeaturedItem {
  id: number
  name: string
  discounted: boolean
  discount_percent: number
  original_price: number
  final_price: number
  currency: string
  header_image: string
}

interface FeaturedRes {
  status?: number
  top_sellers?: { items: FeaturedItem[] }
  new_releases?: { items: FeaturedItem[] }
}

function formatPrice(item: FeaturedItem) {
  if (!item.final_price) return "免费"
  const symbol = item.currency === "CNY" ? "¥" : `${item.currency} `
  const price = (item.final_price / 100).toFixed(2)
  if (item.discounted && item.discount_percent > 0) {
    return `${symbol}${price} · -${item.discount_percent}%`
  }
  return `${symbol}${price}`
}

function steamFeatured(key: "top_sellers" | "new_releases") {
  return async () => {
    const res: FeaturedRes = await myFetch("https://store.steampowered.com/api/featuredcategories?cc=cn&l=schinese")
    const items = res?.[key]?.items ?? []
    if (!items.length) throw new Error(`Steam featured category ${key} returned no items`)

    return items.map((item, index) => ({
      id: String(item.id),
      title: item.name,
      url: `https://store.steampowered.com/app/${item.id}/`,
      extra: {
        info: `#${index + 1} · ${formatPrice(item)}`,
        icon: item.header_image,
      },
    }))
  }
}

export default defineSource({
  steam: steamStats,
  "steam-top-sellers": steamFeatured("top_sellers"),
  "steam-new-releases": steamFeatured("new_releases"),
})