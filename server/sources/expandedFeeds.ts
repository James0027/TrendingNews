import type { NewsItem } from "@shared/types"
import { rss2json } from "../utils/rss2json"
import { defineRSSSource, defineSource } from "../utils/source"

function googleTrends(regionCode: "US" | "TW") {
  const feedUrl = `https://trends.google.com/trending/rss?geo=${regionCode}`
  return defineSource(async () => {
    const data = await rss2json(feedUrl)
    if (!data?.items.length) throw new Error("Google Trends returned no items")
    return data.items.map((item) => {
      const extra: NonNullable<NewsItem["extra"]> = {}
      if (item.approxTraffic) extra.info = `搜索热度 ${item.approxTraffic}`
      if (item.pictureSource) extra.hover = `相关来源：${item.pictureSource}`
      if (item.picture) extra.icon = { url: item.picture, scale: 1 }
      return {
        id: `${regionCode}:${item.title}`,
        title: item.title,
        url: `https://trends.google.com/trends/explore?geo=${regionCode}&q=${encodeURIComponent(item.title)}`,
        pubDate: item.created,
        ...(Object.keys(extra).length ? { extra } : {}),
      }
    })
  })
}

export default defineSource({
  "aljazeera": defineRSSSource("https://www.aljazeera.com/xml/rss/all.xml"),
  "dw": defineRSSSource("https://rss.dw.com/rdf/rss-en-all"),
  "france24": defineRSSSource("https://www.france24.com/en/rss"),
  "politico": defineRSSSource("https://rss.politico.com/politics-news.xml"),
  "thehill": defineRSSSource("https://thehill.com/feed/"),
  "nature": defineRSSSource("https://www.nature.com/nature.rss"),
  "sciencedaily": defineRSSSource("https://www.sciencedaily.com/rss/top/science.xml"),
  "who": defineRSSSource("https://www.who.int/rss-feeds/news-english.xml"),
  "edsurge": defineRSSSource("https://www.edsurge.com/articles_rss"),
  "insidehighered": defineRSSSource("https://www.insidehighered.com/rss.xml"),
  "motor1": defineRSSSource("https://www.motor1.com/rss/news/all/"),
  "electrek": defineRSSSource("https://electrek.co/feed/"),
  "polygon": defineRSSSource("https://www.polygon.com/feed/"),
  "pcgamer": defineRSSSource("https://www.pcgamer.com/rss/"),
  "variety": defineRSSSource("https://variety.com/feed/"),
  "billboard": defineRSSSource("https://www.billboard.com/feed/"),
  "lithub": defineRSSSource("https://lithub.com/feed/"),
  "googletrends-us": googleTrends("US"),
  "googletrends-tw": googleTrends("TW"),
  "huggingface": defineRSSSource("https://huggingface.co/blog/feed.xml"),
  "arxiv-ai": defineRSSSource("https://rss.arxiv.org/rss/cs.AI"),
  "breakingdefense": defineRSSSource("https://breakingdefense.com/feed/"),
  "twz": defineRSSSource("https://www.twz.com/feed"),
  "defensescoop": defineRSSSource("https://defensescoop.com/feed/"),
  "cnbc-top": defineRSSSource("https://www.cnbc.com/id/100003114/device/rss/rss.html"),
})
