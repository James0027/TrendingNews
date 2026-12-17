import { readFileSync } from "node:fs"
import { join } from "node:path"
import sources from "@shared/sources"
import {
  boardRoles,
  getDefaultHotSources,
  getPlatformGroups,
  getPrimaryBoardIds,
  getSourceMeta,
  hotPlatformOrder,
  regionIds,
  regionLabels,
  topicIds,
  topicLabels,
} from "@shared/content-taxonomy"
import {
  getBoardOrigin,
  getMissingTaxonomyFacetIds,
  getPlatformPrimaryBoardId,
  getSourceMetaForSource,
  validateTaxonomyFacets,
} from "@shared/content-taxonomy-data.js"

const activeSources = Object.entries(sources)
  .filter(([, source]) => !source.redirect && source.disable !== true)
  .map(([id, source]) => ({ id, ...source }))
const activeIds = activeSources.map(source => source.id)
const metas = new Map(activeSources.map(source => [source.id, getSourceMeta(source.id)]))
const groups = getPlatformGroups(activeSources)
const platformIds = groups.map(group => group.id)

describe("facet taxonomy", () => {
  it("gives every active board an explicit legal region, topic and boardRole", () => {
    expect(activeSources.length).toBe(183)
    for (const source of activeSources) {
      const meta = metas.get(source.id)!
      expect(regionIds, `${source.id}: region`).toContain(meta.region)
      expect(topicIds, `${source.id}: topic`).toContain(meta.topic)
      expect(boardRoles, `${source.id}: boardRole`).toContain(meta.boardRole)
      expect(meta.boardRole).toBe(getPlatformPrimaryBoardId(meta.platformId) === source.id ? "primary" : "category")
    }
    expect(getMissingTaxonomyFacetIds(activeIds)).toEqual([])
  })

  it("passes the data-level coverage audit with no missing facets or taxonomy gaps", () => {
    const audit = validateTaxonomyFacets(sources)
    expect(audit.errors).toEqual([])
    expect(audit.activeIds).toHaveLength(183)
    expect(audit.platformIds).toHaveLength(85)
    expect(audit.coveredRegions).toEqual([...regionIds].sort())
    expect(audit.coveredTopics).toEqual([...topicIds].sort())
    expect(audit.nativeRegions).toEqual([...regionIds].sort())
    expect(audit.nativeTopics).toEqual([...topicIds].sort())
    expect(audit.derivedIds).toEqual(["googlenews-education", "googlenews-politics"])
  })

  it("keeps exactly one primary board for every platform", () => {
    const primaryByPlatform = new Map<string, string[]>()
    for (const group of groups) {
      const primaries = group.boards.filter(board => board.boardRole === "primary")
      expect(primaries, `${group.id}: primary count`).toHaveLength(1)
      primaryByPlatform.set(group.id, primaries.map(board => board.sourceId))
    }
    expect(primaryByPlatform.size).toBe(platformIds.length)

    const primaryIds = getPrimaryBoardIds(activeSources)
    expect(primaryIds).toHaveLength(platformIds.length)
    expect(new Set(primaryIds).size).toBe(primaryIds.length)
    expect(primaryIds.sort()).toEqual(
      [...primaryByPlatform.values()].flat().sort(),
    )
  })

  it("returns one primary board per platform for the default home, with hot platforms first", () => {
    const defaults = getDefaultHotSources(activeSources)
    expect(defaults).toHaveLength(platformIds.length)
    expect(new Set(defaults).size).toBe(defaults.length)
    const defaultPlatforms = defaults.map(id => metas.get(id)!.platformId)
    expect(new Set(defaultPlatforms).size).toBe(platformIds.length)
    for (const id of defaults) expect(metas.get(id)?.boardRole).toBe("primary")
    expect(defaults.slice(0, hotPlatformOrder.length)).toEqual([
      "douyin",
      "weibo",
      "zhihu",
      "bilibili-hot-search",
      "kuaishou",
      "toutiao",
      "baidu",
      "hupu",
    ])
  })

  it("keeps multi-board platforms intact with one primary and real category boards", () => {
    const expected = {
      bbc: { min: 9, primary: "bbc" },
      guardian: { min: 12, primary: "guardian" },
      nytimes: { min: 10, primary: "nytimes" },
      weibo: { min: 7, primary: "weibo" },
      bilibili: { min: 23, primary: "bilibili-hot-search" },
      youtube: { min: 3, primary: "youtube-us" },
      googlenews: { min: 10, primary: "googlenews" },
    } as const
    for (const [platformId, contract] of Object.entries(expected)) {
      const group = groups.find(item => item.id === platformId)
      expect(group, `${platformId}: group`).toBeTruthy()
      expect(group!.boards.length, `${platformId}: boards`).toBeGreaterThanOrEqual(contract.min)
      expect(group!.boards.filter(board => board.boardRole === "primary").map(board => board.sourceId)).toEqual([contract.primary])
    }
    expect(groups.find(group => group.id === "youtube")!.boards.find(board => board.sourceId === "youtube-gb")?.boardRole).toBe("category")
    expect(groups.find(group => group.id === "youtube")!.boards.find(board => board.sourceId === "youtube-tw")?.boardRole).toBe("category")
  })

  it("never duplicates or inflates single-board platforms", () => {
    const singleBoardPlatforms = [
      "aihot",
      "arstechnica",
      "devto",
      "douyin",
      "kuaishou",
      "militarytimes",
      "politico",
      "reddit",
      "techcrunch",
      "theverge",
      "tieba",
      "toutiao",
      "v2ex",
      "who",
      "zhihu",
    ]
    for (const platformId of singleBoardPlatforms) {
      const group = groups.find(item => item.id === platformId)
      expect(group, `${platformId}: group`).toBeTruthy()
      expect(group!.boards, `${platformId}: boards`).toHaveLength(1)
      expect(group!.boards[0].boardRole).toBe("primary")
    }
  })

  it("expresses cn politics and global politics through different boards", () => {
    const cnPolitics = activeIds.filter(id => {
      const meta = metas.get(id)!
      return meta.region === "cn" && meta.topic === "politics" && meta.origin === "native"
    })
    const globalPolitics = activeIds.filter(id => {
      const meta = metas.get(id)!
      return meta.region === "global" && meta.topic === "politics" && meta.origin === "native"
    })
    expect(cnPolitics).toEqual(expect.arrayContaining(["thepaper-shishi"]))
    expect(globalPolitics).toEqual(expect.arrayContaining(["bbc-politics", "guardian-politics", "nytimes-politics", "npr-politics"]))
    expect(cnPolitics.every(id => metas.get(id)!.section === "politics")).toBe(true)
    expect(globalPolitics.every(id => metas.get(id)!.section === "politics")).toBe(true)

    expect(metas.get("googlenews-china")).toMatchObject({ region: "cn", topic: "top" })
    expect(metas.get("bbc")).toMatchObject({ region: "global", topic: "top" })
    expect(metas.get("guardian")).toMatchObject({ region: "global", topic: "top" })
    expect(metas.get("nytimes")).toMatchObject({ region: "global", topic: "top" })
    expect(metas.get("npr")).toMatchObject({ region: "global", topic: "top" })
    expect(metas.get("reddit")).toMatchObject({ region: "global", topic: "top" })
  })

  it("marks search-query feeds as derived and keeps them out of native design", () => {
    expect(getBoardOrigin("thepaper-shishi")).toBe("native")
    expect(getBoardOrigin("googlenews-politics")).toBe("derived")
    expect(getBoardOrigin("googlenews-education")).toBe("derived")
    expect(metas.get("thepaper-shishi")).toMatchObject({
      region: "cn",
      topic: "politics",
      boardRole: "category",
      origin: "native",
    })
    expect(metas.get("googlenews-politics")?.origin).toBe("derived")
    expect(metas.get("googlenews-education")?.origin).toBe("derived")
    expect(
      activeIds.filter(id => metas.get(id)!.boardRole === "primary" && metas.get(id)!.origin === "derived"),
    ).toEqual([])
  })

  it("keeps active sections explicit and fails instead of inferring missing facets", () => {
    const spoofed = getSourceMetaForSource("douyin", {
      name: "抖音",
      title: "政治军事体育财经汽车游戏",
      type: "hottest",
    })
    expect(spoofed).toMatchObject({
      section: "entertainment",
      region: "cn",
      topic: "top",
      boardRole: "primary",
    })

    expect(() => getSourceMetaForSource("unregistered-title-politics", {
      name: "政治",
      title: "政治",
      type: "hottest",
    })).toThrow(/Missing explicit taxonomy facet for active source/)
  })

  it("keeps the audited region split for social and international platforms", () => {
    for (const id of ["weibo", "zhihu", "douyin", "bilibili-hot-search", "baidu", "toutiao", "kuaishou", "hupu"]) {
      expect(metas.get(id)!.region, `${id}: region`).toBe("cn")
    }
    for (const id of ["bbc", "guardian", "nytimes", "npr", "reddit"]) {
      expect(metas.get(id)!.region, `${id}: region`).toBe("global")
    }
  })

  it("keeps native category boards on their real topic", () => {
    expect(metas.get("bbc-politics")).toMatchObject({ region: "global", topic: "politics" })
    expect(metas.get("guardian-motoring")).toMatchObject({ region: "global", topic: "auto" })
    expect(metas.get("nytimes-automobiles")).toMatchObject({ region: "global", topic: "auto" })
    expect(metas.get("weibo-society")).toMatchObject({ region: "cn", topic: "society" })
    expect(metas.get("weibo-life")).toMatchObject({ region: "cn", topic: "life" })
    expect(metas.get("bilibili-ranking-game")).toMatchObject({ region: "cn", topic: "gaming" })
    expect(metas.get("bilibili-ranking-knowledge")).toMatchObject({ region: "cn", topic: "education" })
    expect(metas.get("bilibili-ranking-science")).toMatchObject({ region: "cn", topic: "science" })
    expect(metas.get("baidu-car")).toMatchObject({ region: "cn", topic: "auto" })
    expect(metas.get("baidu-novel")).toMatchObject({ region: "cn", topic: "culture" })
    expect(metas.get("hupu-football")).toMatchObject({ region: "cn", topic: "sports" })
    expect(metas.get("dongqiudi-seriea")).toMatchObject({ region: "cn", topic: "sports" })
    expect(metas.get("steam-top-sellers")).toMatchObject({ region: "global", topic: "gaming" })
    expect(metas.get("politico")).toMatchObject({ region: "global", topic: "politics" })
    expect(metas.get("nature")).toMatchObject({ region: "global", topic: "science" })
    expect(metas.get("who")).toMatchObject({ region: "global", topic: "health" })
  })

  it("publishes labels for every region, topic and board role", () => {
    expect(Object.keys(regionLabels)).toEqual(regionIds)
    expect(Object.keys(topicLabels)).toEqual(topicIds)
    expect(boardRoles).toEqual(["primary", "category"])
  })

  it("carries the facets onto every PlatformGroup board", () => {
    for (const group of groups) {
      for (const board of group.boards) {
        expect(board).toMatchObject({
          region: metas.get(board.sourceId)!.region,
          topic: metas.get(board.sourceId)!.topic,
          boardRole: metas.get(board.sourceId)!.boardRole,
          origin: metas.get(board.sourceId)!.origin,
        })
      }
    }
  })

  it("registers the cn politics board against a public native ThePaper channel endpoint", () => {
    expect(sources["thepaper-shishi"]).toMatchObject({
      name: "澎湃新闻",
      title: "时事",
    })
    expect(metas.get("thepaper-shishi")).toMatchObject({
      platformId: "thepaper",
      section: "politics",
      region: "cn",
      topic: "politics",
      boardRole: "category",
      contentKind: "feed",
    })
    const adapter = readFileSync(join(process.cwd(), "server/sources/thepaper.ts"), "utf8")
    expect(adapter).toContain('"thepaper-shishi": shishi')
    expect(adapter).toContain("cache.thepaper.cn/contentapi/nodeCont/getByChannelId")
    expect(adapter).toContain("channelId: 25950")
  })
})
