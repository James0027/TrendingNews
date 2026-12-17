import type { NewsItem } from "@shared/types"
import { myFetch } from "../utils/fetch"
import { defineSource } from "../utils/source"

type AppStoreEntry = {
  id?: { label?: string }
  "im:name"?: { label?: string }
  "im:image"?: Array<{ label?: string }>
  category?: { attributes?: { label?: string } }
  summary?: { label?: string }
}

type AppStoreResponse = {
  feed?: { entry?: AppStoreEntry[] }
}

type NpmObject = {
  package?: {
    name?: string
    version?: string
    description?: string
    date?: string
    links?: { npm?: string }
  }
}

type CratesResponse = {
  crates?: Array<{
    id?: string
    name?: string
    description?: string
    downloads?: number
    updated_at?: string
  }>
}

type WikipediaArticle = {
  title?: string
  normalizedtitle?: string
  titles?: { normalized?: string }
  description?: string
  extract?: string
  views?: number
  content_urls?: { desktop?: { page?: string } }
  thumbnail?: { source?: string }
  timestamp?: string
}

type WikipediaFeaturedResponse = {
  tfa?: WikipediaArticle
  mostread?: { articles?: WikipediaArticle[] }
}

const appStoreUs = defineSource(async () => {
  const raw = await myFetch<AppStoreResponse | string>("https://itunes.apple.com/us/rss/topfreeapplications/limit=25/json")
  const response = typeof raw === "string" ? JSON.parse(raw) as AppStoreResponse : raw
  const items: NewsItem[] = (response.feed?.entry ?? []).flatMap((entry, index) => {
    const title = entry["im:name"]?.label?.trim()
    const url = entry.id?.label
    if (!title || !url) return []
    const category = entry.category?.attributes?.label
    const extra: NonNullable<NewsItem["extra"]> = {
      info: `US 免费榜 #${index + 1}${category ? ` · ${category}` : ""}`,
    }
    if (entry.summary?.label) extra.hover = entry.summary.label
    const images = entry["im:image"]
    const picture = images?.[images.length - 1]?.label
    if (picture) extra.icon = { url: picture, scale: 1 }
    return [{ id: url, title, url, extra }]
  })
  if (!items.length) throw new Error("App Store returned no applications")
  return items
})

const npmTrending = defineSource(async () => {
  const response = await myFetch<{ objects?: NpmObject[] }>("https://registry.npmjs.org/-/v1/search?text=keywords%3Atrending&size=25")
  const items: NewsItem[] = (response.objects ?? []).flatMap(({ package: pkg }) => {
    if (!pkg) return []
    const title = pkg.name?.trim()
    if (!title) return []
    const extra: NonNullable<NewsItem["extra"]> = {}
    if (pkg.version) extra.info = `v${pkg.version}`
    if (pkg.description) extra.hover = pkg.description
    return [{
      id: title,
      title,
      url: pkg.links?.npm ?? `https://www.npmjs.com/package/${encodeURIComponent(title)}`,
      pubDate: pkg.date,
      ...(Object.keys(extra).length ? { extra } : {}),
    }]
  })
  if (!items.length) throw new Error("npm registry returned no packages")
  return items
})

const cratesMostDownloaded = defineSource(async () => {
  const response = await myFetch<CratesResponse>("https://crates.io/api/v1/crates?page=1&per_page=25&sort=downloads")
  const items: NewsItem[] = (response.crates ?? []).flatMap((crate) => {
    const name = crate.name?.trim() ?? crate.id?.trim()
    if (!name) return []
    const extra: NonNullable<NewsItem["extra"]> = {}
    if (typeof crate.downloads === "number") extra.info = `${crate.downloads.toLocaleString("en-US")} downloads`
    if (crate.description) extra.hover = crate.description
    return [{
      id: name,
      title: name,
      url: `https://crates.io/crates/${encodeURIComponent(name)}`,
      pubDate: crate.updated_at,
      ...(Object.keys(extra).length ? { extra } : {}),
    }]
  })
  if (!items.length) throw new Error("crates.io returned no crates")
  return items
})

const wikipediaFeatured = defineSource(async () => {
  const now = new Date()
  const path = [now.getUTCFullYear(), String(now.getUTCMonth() + 1).padStart(2, "0"), String(now.getUTCDate()).padStart(2, "0")]
  const response = await myFetch<WikipediaFeaturedResponse>(
    `https://api.wikimedia.org/feed/v1/wikipedia/en/featured/${path.join("/")}`,
  )
  const candidates: Array<{ article: WikipediaArticle; label: string }> = []
  if (response.tfa) candidates.push({ article: response.tfa, label: "Featured article" })
  for (const article of response.mostread?.articles ?? []) {
    candidates.push({ article, label: article.views ? `${article.views.toLocaleString("en-US")} reads` : "Most read" })
  }
  const seen = new Set<string>()
  const items: NewsItem[] = []
  for (const { article, label } of candidates) {
    const title = article.titles?.normalized ?? article.normalizedtitle ?? article.title?.replace(/_/g, " ")
    const url = article.content_urls?.desktop?.page
    if (!title || !url || seen.has(url)) continue
    seen.add(url)
    const extra: NonNullable<NewsItem["extra"]> = { info: label }
    const hover = article.description ?? article.extract
    if (hover) extra.hover = hover
    if (article.thumbnail?.source) extra.icon = { url: article.thumbnail.source, scale: 1 }
    items.push({ id: url, title, url, pubDate: article.timestamp, extra })
  }
  if (!items.length) throw new Error("Wikipedia featured feed returned no articles")
  return items
})

export default defineSource({
  "appstore-us": appStoreUs,
  "npm": npmTrending,
  "crates": cratesMostDownloaded,
  "wikipedia": wikipediaFeatured,
})
