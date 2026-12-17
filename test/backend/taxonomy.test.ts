import { readFileSync } from "node:fs"
import { join } from "node:path"
import sources from "@shared/sources"
import {
  getPlatformGroups,
  getSourceMeta,
  getSourcesForSection,
  sectionIds,
  sectionLabels,
} from "@shared/content-taxonomy"

const activeSources = Object.entries(sources)
  .filter(([, source]) => !source.redirect && source.disable !== true)
  .map(([id, source]) => ({ id, ...source }))

describe("content taxonomy", () => {
  it("maps every active source without throwing", () => {
    for (const source of activeSources) {
      const meta = getSourceMeta(source.id)
      expect(meta.platformId).toBeTruthy()
      expect(meta.platformName).toBeTruthy()
      expect(sectionIds).toContain(meta.section)
      expect(meta.boardLabel).toBeTruthy()
      expect(["ranked", "feed", "video", "social"]).toContain(meta.contentKind)
      expect(["article", "metadata", "embed"]).toContain(meta.preview)
    }
  })

  it("returns a safe one-board fallback for unknown IDs", () => {
    const meta = getSourceMeta("not-a-real-source")
    expect(meta.platformId).toBe("not")
    expect(meta.section).toBe("top")
    expect(meta.boardLabel).toBe("热榜")
    expect(meta.contentKind).toBe("ranked")
  })

  it("groups Google News into the required boards and sections", () => {
    const groups = getPlatformGroups(activeSources)
    const google = groups.find(group => group.id === "googlenews")
    expect(google).toBeTruthy()
    expect(google?.boards.length).toBeGreaterThanOrEqual(10)
    expect(google?.sections).toEqual(expect.arrayContaining([
      "world",
      "china",
      "politics",
      "business",
      "tech",
      "sports",
      "entertainment",
      "health",
      "science",
      "education",
    ]))
  })

  it("keeps multiple native Weibo and Bilibili boards under their platforms", () => {
    const groups = getPlatformGroups(activeSources)
    const weibo = groups.find(group => group.id === "weibo")
    const bilibili = groups.find(group => group.id === "bilibili")
    const thepaper = groups.find(group => group.id === "thepaper")
    expect(weibo?.boards.length).toBeGreaterThanOrEqual(7)
    expect(weibo?.sections).toEqual(expect.arrayContaining(["china", "entertainment", "society", "life", "tech", "sports", "gaming"]))
    expect(bilibili?.boards.length).toBeGreaterThanOrEqual(3)
    expect(thepaper?.boards.map(board => board.sourceId)).toEqual(["thepaper", "thepaper-shishi"])
    expect(thepaper?.sections).toEqual(expect.arrayContaining(["china", "politics"]))
  })

  it("maps military and automotive boards to their own sections", () => {
    expect(getSourceMeta("defensenews")).toMatchObject({
      platformId: "defensenews",
      platformName: "Defense News",
      section: "military",
      contentKind: "feed",
      preview: "article",
    })
    expect(getSourceMeta("militarytimes")).toMatchObject({
      platformId: "militarytimes",
      platformName: "Military Times",
      section: "military",
      contentKind: "feed",
      preview: "article",
    })
    expect(getSourceMeta("nytimes-automobiles")).toMatchObject({
      platformId: "nytimes",
      section: "auto",
      contentKind: "feed",
      preview: "article",
    })
    expect(getSourceMeta("guardian-motoring")).toMatchObject({
      platformId: "guardian",
      section: "auto",
      contentKind: "feed",
      preview: "article",
    })
    expect(getSourceMeta("guardian-automotive-industry")).toMatchObject({
      platformId: "guardian",
      section: "auto",
      contentKind: "feed",
      preview: "article",
    })
  })

  it("has at least one enabled board for every taxonomy section", () => {
    const counts = Object.fromEntries(sectionIds.map(section => [section, 0]))
    for (const source of activeSources) {
      counts[getSourceMeta(source.id).section] += 1
    }
    for (const section of sectionIds) {
      expect(counts[section], `taxonomy section ${section} must have an enabled board`).toBeGreaterThan(0)
    }
  })

  it("classifies video and social boards for safe preview behavior", () => {
    expect(getSourceMeta("weibo")).toMatchObject({ contentKind: "social", preview: "metadata" })
    expect(getSourceMeta("zhihu")).toMatchObject({ contentKind: "social", preview: "metadata" })
    expect(getSourceMeta("bilibili-ranking")).toMatchObject({ contentKind: "video", preview: "metadata" })
    expect(getSourceMeta("douyin")).toMatchObject({ contentKind: "video", preview: "metadata" })
  })

  it("publishes labels for every section", () => {
    expect(Object.keys(sectionLabels)).toEqual(sectionIds)
  })

  it("never assigns the same board label to two boards of one platform", () => {
    const keys = activeSources.map((source) => {
      const meta = getSourceMeta(source.id)
      return `${meta.platformId}|${meta.boardLabel}`
    })
    expect(new Set(keys).size).toBe(keys.length)
  })

  it("keeps native Weibo board semantics aligned with their sections", () => {
    expect(getSourceMeta("weibo")).toMatchObject({ platformId: "weibo", section: "china" })
    expect(getSourceMeta("weibo-entertainment")).toMatchObject({ section: "entertainment" })
    expect(getSourceMeta("weibo-society")).toMatchObject({ section: "society" })
    expect(getSourceMeta("weibo-technology")).toMatchObject({ section: "tech" })
    expect(getSourceMeta("weibo-life")).toMatchObject({ section: "life" })
    expect(getSourceMeta("weibo-sports")).toMatchObject({ section: "sports" })
    expect(getSourceMeta("weibo-gaming")).toMatchObject({ section: "gaming" })
  })

  it("maps every Bilibili native ranking rid board to the expected section", () => {
    const expected = {
      "bilibili-ranking-animation": "entertainment",
      "bilibili-ranking-music": "entertainment",
      "bilibili-ranking-game": "gaming",
      "bilibili-ranking-entertainment": "entertainment",
      "bilibili-ranking-knowledge": "education",
      "bilibili-ranking-tech": "tech",
      "bilibili-ranking-sports": "sports",
      "bilibili-ranking-auto": "auto",
      "bilibili-ranking-life": "life",
      "bilibili-ranking-food": "life",
      "bilibili-ranking-fashion": "life",
      "bilibili-ranking-movie": "entertainment",
      "bilibili-ranking-tv": "entertainment",
      "bilibili-ranking-documentary": "culture",
      "bilibili-ranking-guichu": "entertainment",
      "bilibili-ranking-dance": "entertainment",
      "bilibili-ranking-cinema": "entertainment",
      "bilibili-ranking-guichu-theater": "entertainment",
      "bilibili-ranking-esports": "gaming",
      "bilibili-ranking-science": "science",
    } as const
    for (const [id, section] of Object.entries(expected)) {
      expect(getSourceMeta(id), id).toMatchObject({
        platformId: "bilibili",
        platformName: "哔哩哔哩",
        section,
        contentKind: "video",
        preview: "metadata",
      })
    }
    expect(activeSources.some(source => source.id === "bilibili-ranking-variety")).toBe(false)
  })

  it("has an explainable native or editorial source for key sections", () => {
    expect(getSourcesForSection(activeSources, "sports")).toEqual(expect.arrayContaining([
      "weibo-sports",
      "hupu-football",
      "dongqiudi",
      "dongqiudi-premierleague",
      "bilibili-ranking-sports",
      "bbc-sport",
    ]))
    expect(getSourcesForSection(activeSources, "military")).toEqual(expect.arrayContaining([
      "defensenews",
      "militarytimes",
    ]))
    expect(getSourcesForSection(activeSources, "life")).toEqual(expect.arrayContaining([
      "weibo-life",
      "bilibili-ranking-life",
      "bilibili-ranking-food",
      "bilibili-ranking-fashion",
    ]))
    expect(getSourcesForSection(activeSources, "politics")).toEqual(expect.arrayContaining([
      "politico",
      "thehill",
      "googlenews-politics",
      "bbc-politics",
    ]))
    expect(getSourcesForSection(activeSources, "auto")).toEqual(expect.arrayContaining([
      "bilibili-ranking-auto",
      "motor1",
      "electrek",
    ]))
    expect(getSourcesForSection(activeSources, "gaming")).toEqual(expect.arrayContaining([
      "bilibili-ranking-game",
      "weibo-gaming",
      "polygon",
      "pcgamer",
    ]))
    expect(getSourcesForSection(activeSources, "science")).toEqual(expect.arrayContaining([
      "nature",
      "sciencedaily",
      "arxiv-ai",
    ]))
    expect(getSourcesForSection(activeSources, "education")).toEqual(expect.arrayContaining([
      "bilibili-ranking-knowledge",
      "edsurge",
      "insidehighered",
    ]))
    expect(getSourcesForSection(activeSources, "culture")).toEqual(expect.arrayContaining([
      "lithub",
      "wikipedia",
      "bilibili-ranking-documentary",
    ]))
    expect(getSourcesForSection(activeSources, "society")).toEqual(expect.arrayContaining(["weibo-society"]))
  })

  it("does not fabricate extra boards for single-board platforms", () => {
    const groups = getPlatformGroups(activeSources)
    const singleBoardPlatforms = [
      "aihot",
      "arstechnica",
      "coolapk",

      "defensenews",
      "devto",
      "douyin",

      "hackernews",
      "ithome",

      "jin10",
      "juejin",
      "kuaishou",
      "militarytimes",
      "pcgamer",
      "politico",
      "polygon",
      "producthunt",
      "sputniknewscn",
      "sspai",
      "techcrunch",
      "theverge",
      "tieba",
      "toutiao",
      "v2ex",
      "variety",
      "who",
      "wikipedia",
      "zhihu",
      "zaobao",
    ]
    for (const id of singleBoardPlatforms) {
      const group = groups.find(item => item.id === id)
      expect(group, `${id} platform should exist`).toBeTruthy()
      expect(group?.boards.length, `${id} must remain a single-board platform`).toBe(1)
    }
  })

  it("maps native Baidu, Douban, Steam, Hupu and Dongqiudi boards to their sections", () => {
    const expected = {
      "baidu": { section: "china", label: "热搜榜" },
      "baidu-novel": { section: "culture", label: "小说榜" },
      "baidu-movie": { section: "entertainment", label: "电影榜" },
      "baidu-teleplay": { section: "entertainment", label: "电视剧榜" },
      "baidu-car": { section: "auto", label: "汽车榜" },
      "baidu-game": { section: "gaming", label: "游戏榜" },
      "douban": { section: "entertainment", label: "热门电影" },
      "douban-tv": { section: "entertainment", label: "热门电视剧" },
      "steam": { section: "gaming", label: "在线人数" },
      "steam-top-sellers": { section: "gaming", label: "热销榜" },
      "steam-new-releases": { section: "gaming", label: "新品榜" },
      "hupu": { section: "life", label: "步行街热帖" },
      "hupu-football": { section: "sports", label: "足球话题区" },
      "dongqiudi": { section: "sports", label: "头条" },
      "dongqiudi-premierleague": { section: "sports", label: "英超" },
      "dongqiudi-seriea": { section: "sports", label: "意甲" },
      "dongqiudi-laliga": { section: "sports", label: "西甲" },
      "dongqiudi-bundesliga": { section: "sports", label: "德甲" },
    } as const
    for (const [id, board] of Object.entries(expected)) {
      expect(getSourceMeta(id), id).toMatchObject({
        section: board.section,
        boardLabel: board.label,
      })
    }
    expect(getSourceMeta("baidu-car").contentKind).toBe("ranked")
    expect(getSourceMeta("dongqiudi-laliga").contentKind).toBe("feed")
  })

  it("gives every active source an explicit taxonomy override so inferSection stays a fallback only", () => {
    const taxonomySource = readFileSync(join(process.cwd(), "shared/content-taxonomy-data.js"), "utf8")
    const start = taxonomySource.indexOf("const overrides = {")
    const end = taxonomySource.indexOf("export function getPlatformId")
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    const overrideBlock = taxonomySource.slice(start, end)
    const overrideIds = new Set(
      [...overrideBlock.matchAll(/^ {2}"([a-z0-9-]+)": \{/gm)].map(match => match[1]),
    )
    const missing = activeSources
      .map(source => source.id)
      .filter(id => !overrideIds.has(id))
    expect(missing, `active sources without explicit taxonomy override: ${missing.join(", ")}`).toEqual([])
  })

  it("keeps the reviewed RSS sources on their real column semantics", () => {
    for (const id of ["bbc", "guardian", "nytimes", "npr"]) {
      expect(getSourceMeta(id), id).toMatchObject({ section: "world", contentKind: "feed", preview: "article" })
    }
    for (const id of ["techcrunch", "theverge", "arstechnica", "devto", "lobsters"]) {
      expect(getSourceMeta(id), id).toMatchObject({ section: "tech", contentKind: "feed", preview: "article" })
    }
    expect(getSourceMeta("reddit")).toMatchObject({ section: "world", contentKind: "feed", preview: "article" })
  })
})
