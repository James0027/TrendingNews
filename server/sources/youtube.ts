import process from "node:process"
import type { NewsItem } from "@shared/types"
import { myFetch } from "../utils/fetch"
import { defineSource } from "../utils/source"

type YouTubeVideo = {
  id?: string
  snippet?: {
    title?: string
    description?: string
    publishedAt?: string
    channelTitle?: string
    thumbnails?: Record<string, { url?: string }>
  }
  statistics?: {
    viewCount?: string
    likeCount?: string
  }
}

type YouTubeResponse = {
  items?: YouTubeVideo[]
}

function regionSource(regionCode: string) {
  return defineSource(async () => {
    const apiKey = process.env.YOUTUBE_API_KEY?.trim()
    if (!apiKey) throw new Error("YOUTUBE_API_KEY is not configured")

    const url = new URL("https://www.googleapis.com/youtube/v3/videos")
    url.search = new URLSearchParams({
      part: "snippet,statistics",
      chart: "mostPopular",
      maxResults: "25",
      regionCode,
      key: apiKey,
    }).toString()

    const response = await myFetch<YouTubeResponse>(url.toString())
    const items: NewsItem[] = (response.items ?? []).flatMap((video) => {
      const id = video.id?.trim()
      const title = video.snippet?.title?.trim()
      if (!id || !title) return []
      const extra: NonNullable<NewsItem["extra"]> = {}
      const channel = video.snippet?.channelTitle
      const views = Number(video.statistics?.viewCount)
      const metrics = [
        channel,
        Number.isFinite(views) ? `${views.toLocaleString("en-US")} views` : undefined,
      ].filter(Boolean)
      if (metrics.length) extra.info = metrics.join(" · ")
      if (video.snippet?.description) extra.hover = video.snippet.description
      const thumbnail = video.snippet?.thumbnails?.maxres?.url
        ?? video.snippet?.thumbnails?.high?.url
        ?? video.snippet?.thumbnails?.medium?.url
      if (thumbnail) extra.icon = { url: thumbnail, scale: 1 }
      return [{
        id,
        title,
        url: `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`,
        pubDate: video.snippet?.publishedAt,
        ...(Object.keys(extra).length ? { extra } : {}),
      }]
    })
    if (!items.length) throw new Error(`YouTube API returned no videos for ${regionCode}`)
    return items
  })
}

export default defineSource({
  "youtube-us": regionSource("US"),
  "youtube-gb": regionSource("GB"),
  "youtube-tw": regionSource("TW"),
})
