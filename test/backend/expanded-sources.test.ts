import sources from "@shared/sources"
import { getSourceMeta, sectionIds } from "@shared/content-taxonomy"
import type { NewsItem } from "@shared/types"
import { myFetch } from "#/utils/fetch"
import productTrends from "../../server/sources/productTrends"
import youtube from "../../server/sources/youtube"

vi.mock("#/utils/fetch", () => ({ myFetch: vi.fn() }))

type SourceGetter = () => Promise<NewsItem[]>
type GetterMap = Record<string, SourceGetter>

const productGetters = productTrends as GetterMap
const youtubeGetters = youtube as GetterMap
const originalYoutubeKey = process.env.YOUTUBE_API_KEY

afterEach(() => {
  if (originalYoutubeKey === undefined) delete process.env.YOUTUBE_API_KEY
  else process.env.YOUTUBE_API_KEY = originalYoutubeKey
  vi.mocked(myFetch).mockReset()
})

describe("expanded source configuration", () => {
  it("keeps the active catalog above the expansion threshold with all 17 sections", () => {
    const active = Object.entries(sources).filter(([, source]) => !source.redirect && source.disable !== true)
    expect(active.length).toBeGreaterThanOrEqual(129)
    const sections = new Set(active.map(([id]) => getSourceMeta(id).section))
    expect(sections).toEqual(new Set(sectionIds))
  })

  it("provides complete taxonomy metadata for every active source", () => {
    const active = Object.entries(sources).filter(([, source]) => !source.redirect && source.disable !== true)
    for (const [id] of active) {
      const meta = getSourceMeta(id)
      expect(sectionIds, `${id} section`).toContain(meta.section)
      expect(meta.platformId, `${id} platformId`).toBeTruthy()
      expect(meta.platformName, `${id} platformName`).toBeTruthy()
      expect(meta.boardLabel, `${id} boardLabel`).toBeTruthy()
      expect(["ranked", "feed", "video", "social"], `${id} contentKind`).toContain(meta.contentKind)
      expect(["article", "metadata", "embed"], `${id} preview`).toContain(meta.preview)
    }
  })

  it("registers the new boards with taxonomy metadata", () => {
    const expected = {
      "aljazeera": "world",
      "dw": "world",
      "france24": "world",
      "politico": "politics",
      "thehill": "politics",
      "nature": "science",
      "sciencedaily": "science",
      "who": "health",
      "edsurge": "education",
      "insidehighered": "education",
      "motor1": "auto",
      "electrek": "auto",
      "polygon": "gaming",
      "pcgamer": "gaming",
      "variety": "entertainment",
      "billboard": "entertainment",
      "lithub": "culture",
      "googletrends-us": "top",
      "googletrends-tw": "top",
      "huggingface": "tech",
      "arxiv-ai": "science",
      "appstore-us": "tech",
      "npm": "tech",
      "crates": "tech",
      "wikipedia": "culture",
      "youtube-us": "entertainment",
      "youtube-gb": "entertainment",
      "youtube-tw": "entertainment",
    }
    for (const [id, section] of Object.entries(expected)) {
      expect(sources[id as keyof typeof sources], `${id} must be generated`).toBeTruthy()
      expect(getSourceMeta(id)).toMatchObject({
        section,
        platformId: expect.any(String),
        platformName: expect.any(String),
        boardLabel: expect.any(String),
      })
      expect(sectionIds).toContain(section)
    }
  })

  it("keeps region-specific YouTube boards and a clear home link", () => {
    expect(sources["youtube-us"]).toMatchObject({ name: "YouTube", title: "Most Popular · US" })
    expect(sources["youtube-gb"]).toMatchObject({ name: "YouTube", title: "Most Popular · GB" })
    expect(sources["youtube-tw"]).toMatchObject({ name: "YouTube", title: "Most Popular · TW" })
  })
})

describe("new source adapters", () => {
  it("does not fabricate a YouTube feed without YOUTUBE_API_KEY", async () => {
    delete process.env.YOUTUBE_API_KEY
    await expect(youtubeGetters["youtube-us"]()).rejects.toThrow("YOUTUBE_API_KEY is not configured")
  })

  it("maps the YouTube mostPopular response and sends the configured region", async () => {
    process.env.YOUTUBE_API_KEY = "test-key"
    vi.mocked(myFetch).mockResolvedValue({
      items: [{
        id: "video-1",
        snippet: {
          title: "Popular video",
          description: "Video description",
          publishedAt: "2026-11-18T00:00:00Z",
          channelTitle: "Channel",
          thumbnails: { high: { url: "https://example.com/thumb.jpg" } },
        },
        statistics: { viewCount: "1234" },
      }],
    })

    const items = await youtubeGetters["youtube-gb"]()
    const endpoint = String(vi.mocked(myFetch).mock.calls[0][0])
    expect(new URL(endpoint).searchParams.get("regionCode")).toBe("GB")
    expect(items[0]).toMatchObject({
      id: "video-1",
      title: "Popular video",
      url: "https://www.youtube.com/watch?v=video-1",
      pubDate: "2026-11-18T00:00:00Z",
    })
    expect(items[0].extra?.info).toContain("Channel")
  })

  it("maps App Store top free applications", async () => {
    vi.mocked(myFetch).mockResolvedValue(JSON.stringify({
      feed: {
        entry: [{
          id: { label: "https://apps.apple.com/us/app/example/id1" },
          "im:name": { label: "Example App" },
          "im:image": [{ label: "https://example.com/app.png" }],
          category: { attributes: { label: "Utilities" } },
          summary: { label: "Example summary" },
        }],
      },
    }))

    const items = await productGetters["appstore-us"]()
    expect(items[0]).toMatchObject({
      title: "Example App",
      url: "https://apps.apple.com/us/app/example/id1",
    })
    expect(items[0].extra?.info).toContain("US 免费榜 #1")
  })

  it("combines Wikipedia featured and most-read articles without duplicates", async () => {
    vi.mocked(myFetch).mockResolvedValue({
      tfa: {
        titles: { normalized: "Featured Article" },
        content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Featured_Article" } },
        description: "Featured description",
      },
      mostread: {
        articles: [
          {
            titles: { normalized: "Most Read" },
            content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Most_Read" } },
            views: 1000,
          },
          {
            titles: { normalized: "Featured Article" },
            content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Featured_Article" } },
          },
        ],
      },
    })

    const items = await productGetters["wikipedia"]()
    expect(items).toHaveLength(2)
    expect(items[0].title).toBe("Featured Article")
    expect(items[1].extra?.info).toContain("1,000")
  })
})
