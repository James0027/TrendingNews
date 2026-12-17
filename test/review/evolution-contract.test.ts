import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import sources from "@shared/sources"
import {
  groupNews,
  normalizeTitle,
  rankChange,
  type FeedState,
  type Snapshot,
} from "@shared/dashboard"
import {
  getPlatformGroups,
  getSourceMeta,
  sectionIds,
  sectionLabels,
} from "@shared/content-taxonomy"

const root = process.cwd()
const baselineActiveSourceCount = 117
const requiredNewBoards = 12
const sourceEntries = Object.entries(sources).filter(([, source]) => (
  !source.redirect && source.disable !== true
))
const activeIds = sourceEntries.map(([id]) => id)

function feed(id: string, items: FeedState["items"], health: FeedState["health"] = "fresh"): FeedState {
  return {
    id: id as FeedState["id"],
    status: health === "unavailable" ? "cache" : "success",
    updatedTime: health === "unavailable" ? 0 : Date.UTC(2026, 10, 18, 1, 0, 0),
    checkedTime: Date.UTC(2026, 10, 18, 1, 1, 0),
    health,
    items,
  }
}

describe("reviewer: evolution source and taxonomy contract", () => {
  it("keeps every active source id unique and adds at least twelve boards", () => {
    expect(new Set(activeIds).size).toBe(activeIds.length)
    expect(activeIds.length).toBeGreaterThanOrEqual(baselineActiveSourceCount + requiredNewBoards)
  })

  it("publishes exactly the 17 contract sections with labels", () => {
    expect(sectionIds).toHaveLength(17)
    expect(new Set(sectionIds).size).toBe(17)
    expect(Object.keys(sectionLabels).sort()).toEqual([...sectionIds].sort())
  })

  it("gives every active board complete platform metadata", () => {
    for (const id of activeIds) {
      const meta = getSourceMeta(id)
      expect(meta.platformId, `${id}: platformId`).toBeTruthy()
      expect(meta.platformName, `${id}: platformName`).toBeTruthy()
      expect(meta.boardLabel, `${id}: boardLabel`).toBeTruthy()
      expect(sectionIds, `${id}: section`).toContain(meta.section)
      expect(["ranked", "feed", "video", "social"], `${id}: contentKind`).toContain(meta.contentKind)
      expect(["article", "metadata", "embed"], `${id}: preview`).toContain(meta.preview)
    }
  })

  it("keeps all 17 sections covered by at least one enabled board", () => {
    const covered = new Set(activeIds.map(id => getSourceMeta(id).section))
    expect([...covered].sort()).toEqual([...sectionIds].sort())
  })

  it("preserves multiple native boards under the same platform", () => {
    const groups = getPlatformGroups(sourceEntries.map(([id, source]) => ({ id, ...source })))
    const weibo = groups.find(group => group.id === "weibo")
    const bbc = groups.find(group => group.id === "bbc")
    expect(weibo?.boards.length, "Weibo native boards").toBeGreaterThanOrEqual(7)
    expect(bbc?.boards.length, "BBC native boards").toBeGreaterThanOrEqual(9)
    expect(groups.filter(group => group.boards.length > 1).length).toBeGreaterThanOrEqual(3)
    for (const group of groups) {
      const boardIds = group.boards.map(board => board.sourceId)
      expect(new Set(boardIds).size, `${group.id}: duplicate board`).toBe(boardIds.length)
    }
  })

  it("marks video/social boards for safe preview behavior", () => {
    expect(getSourceMeta("bilibili-ranking")).toMatchObject({ contentKind: "video", preview: "metadata" })
    expect(getSourceMeta("weibo")).toMatchObject({ contentKind: "social", preview: "metadata" })
    const youtubeIds = activeIds.filter(id => getSourceMeta(id).platformId === "youtube")
    expect(youtubeIds.length, "YouTube boards must be represented").toBeGreaterThan(0)
    for (const id of youtubeIds) {
      expect(getSourceMeta(id), `${id}: YouTube preview`).toMatchObject({
        contentKind: "video",
      })
      expect(getSourceMeta(id).preview).not.toBe("article")
    }
  })

  it("does not configure active boards against local or placeholder homes", () => {
    for (const [id, source] of sourceEntries) {
      if (!source.home) continue
      expect(source.home, `${id}: home must be HTTP(S)`).toMatch(/^https?:\/\//i)
      expect(source.home, `${id}: placeholder home`).not.toMatch(
        /(?:^https?:\/\/)(?:localhost|127\.|0\.0\.0\.0|example\.|.*\.invalid)/i,
      )
    }
  })
})

describe("reviewer: trend derivation primitives", () => {
  it("normalizes story keys without turning punctuation into distinct stories", () => {
    expect(normalizeTitle("OpenAI：发布新模型！")).toBe(normalizeTitle("openai 发布新模型"))
    expect(normalizeTitle("A&B / C")).toBe(normalizeTitle("a b c"))
  })

  it("reports rank movement from the previous source snapshot only", () => {
    const previous: Snapshot["previous"] = {
      weibo: [
        { title: "Moved up", url: "https://example.test/up", rank: 3 },
        { title: "Moved down", url: "https://example.test/down", rank: 1 },
      ],
    }
    expect(rankChange(previous, "weibo", "https://example.test/up", 1)).toBe(2)
    expect(rankChange(previous, "weibo", "https://example.test/down", 4)).toBe(-3)
    expect(rankChange(previous, "weibo", "https://example.test/new", 1)).toBeUndefined()
    expect(rankChange(undefined, "weibo", "https://example.test/up", 1)).toBeUndefined()
  })

  it("groups identical normalized titles across platforms without treating item count as platform count", () => {
    const grouped = groupNews(
      {
        bbc: feed("bbc", [
          { id: "bbc-1", title: "Same Story", url: "https://www.bbc.com/news/story" },
          { id: "bbc-2", title: "Same: Story", url: "https://www.bbc.com/news/story-copy" },
        ]),
        guardian: feed("guardian", [
          { id: "g-1", title: "same story", url: "https://www.theguardian.com/story" },
        ]),
      },
      ["same"],
      [],
    )
    expect(grouped).toHaveLength(1)
    const mentionSources = grouped[0].mentions.map(mention => mention.source)
    expect(new Set(mentionSources)).toEqual(new Set(["bbc", "guardian"]))
    expect(new Set(mentionSources).size).toBe(2)
  })
})

describe("reviewer: snapshot and deployment contract", () => {
  const livePath = join(root, "public/data/live.json")

  it.runIf(existsSync(livePath))("keeps source health honest in the durable snapshot", () => {
    const snapshot = JSON.parse(readFileSync(livePath, "utf8")) as Snapshot
    expect(snapshot.version).toBe(1)
    expect(Number.isFinite(snapshot.generatedAt)).toBe(true)
    expect(snapshot.generatedAt).toBeGreaterThan(0)
    expect(snapshot.feeds).toBeTypeOf("object")

    const missing = activeIds.filter(id => !Object.hasOwn(snapshot.feeds, id))
    expect(missing, "active sources missing from snapshot").toEqual([])

    const feeds = Object.entries(snapshot.feeds)
    for (const [id, value] of feeds) {
      expect(Array.isArray(value.items), `${id}: items`).toBe(true)
      if (value.health === "fresh") {
        expect(value.items.length, `${id}: fresh feed must contain items`).toBeGreaterThan(0)
      }
      if (value.health === "unavailable") {
        expect(value.items, `${id}: unavailable feed must not retain fresh-looking items`).toHaveLength(0)
      }
      for (const item of value.items) {
        expect(item.url, `${id}: item URL`).toMatch(/^https?:\/\//i)
        expect(item.url, `${id}: fixture URL in live snapshot`).not.toMatch(
          /(?:^https?:\/\/)(?:localhost|127\.|example\.|.*\.invalid)/i,
        )
      }
    }

    const fresh = feeds.filter(([, value]) => value.health === "fresh")
    const freshItems = fresh.reduce((total, [, value]) => total + value.items.length, 0)
    expect(fresh.length, "minimum fresh source evidence").toBeGreaterThanOrEqual(10)
    expect(freshItems, "minimum fresh item evidence").toBeGreaterThanOrEqual(100)

    if (!process.env.YOUTUBE_API_KEY) {
      for (const [id, value] of feeds) {
        if (getSourceMeta(id).platformId !== "youtube") continue
        expect(value.health, `${id}: YouTube without API key must not be fresh`).not.toBe("fresh")
        expect(value.items, `${id}: YouTube without API key must not fabricate items`).toHaveLength(0)
      }
    }
  })

  it("wires build, static verification, and YouTube configuration explicitly", () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"))
    expect(pkg.scripts["build:vercel"]).toBeTruthy()
    expect(pkg.scripts["verify:vercel"]).toBeTruthy()
    expect(pkg.scripts.build).toBeTruthy()
    expect(pkg.scripts.typecheck).toBeTruthy()

    const vercel = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8"))
    expect(vercel.buildCommand).toBe("npm run build:vercel")
    expect(vercel.outputDirectory).toBe("dist-static")
    const functionConfig = vercel.functions?.["api/**/*.js"]
    const includeFiles = Array.isArray(functionConfig?.includeFiles)
      ? functionConfig.includeFiles.join(",")
      : String(functionConfig?.includeFiles ?? "")
    expect(includeFiles).toContain("shared/sources.json")

    const envExample = readFileSync(join(root, ".env.example"), "utf8")
    expect(envExample).toMatch(/^\s*#?\s*YOUTUBE_API_KEY=/m)
    expect(existsSync(join(root, "scripts/verify-vercel-output.mjs"))).toBe(true)
  })
})
