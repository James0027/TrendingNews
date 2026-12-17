import sources from "@shared/sources"
import { getSourceMeta } from "@shared/content-taxonomy"
import type { NewsItem } from "@shared/types"
import { myFetch } from "#/utils/fetch"
import baidu from "../../server/sources/baidu"
import douban from "../../server/sources/douban"
import steam from "../../server/sources/steam"
import hupu from "../../server/sources/hupu"
import dongqiudi from "../../server/sources/dongqiudi"

vi.mock("#/utils/fetch", () => ({ myFetch: vi.fn() }))

type SourceGetter = () => Promise<NewsItem[]>
const baiduGetters = baidu as unknown as Record<string, SourceGetter>
const doubanGetters = douban as unknown as Record<string, SourceGetter>
const steamGetters = steam as unknown as Record<string, SourceGetter>
const hupuGetters = hupu as unknown as Record<string, SourceGetter>
const dongqiudiGetters = dongqiudi as unknown as Record<string, SourceGetter>

const nativeBoards = {
  "baidu": { platform: "baidu", section: "china", label: "热搜榜", kind: "ranked" },
  "baidu-novel": { platform: "baidu", section: "culture", label: "小说榜", kind: "ranked" },
  "baidu-movie": { platform: "baidu", section: "entertainment", label: "电影榜", kind: "ranked" },
  "baidu-teleplay": { platform: "baidu", section: "entertainment", label: "电视剧榜", kind: "ranked" },
  "baidu-car": { platform: "baidu", section: "auto", label: "汽车榜", kind: "ranked" },
  "baidu-game": { platform: "baidu", section: "gaming", label: "游戏榜", kind: "ranked" },
  "douban": { platform: "douban", section: "entertainment", label: "热门电影", kind: "ranked" },
  "douban-tv": { platform: "douban", section: "entertainment", label: "热门电视剧", kind: "ranked" },
  "steam": { platform: "steam", section: "gaming", label: "在线人数", kind: "ranked" },
  "steam-top-sellers": { platform: "steam", section: "gaming", label: "热销榜", kind: "ranked" },
  "steam-new-releases": { platform: "steam", section: "gaming", label: "新品榜", kind: "ranked" },
  "hupu": { platform: "hupu", section: "life", label: "步行街热帖", kind: "ranked" },
  "hupu-football": { platform: "hupu", section: "sports", label: "足球话题区", kind: "ranked" },
  "dongqiudi": { platform: "dongqiudi", section: "sports", label: "头条", kind: "feed" },
  "dongqiudi-premierleague": { platform: "dongqiudi", section: "sports", label: "英超", kind: "feed" },
  "dongqiudi-seriea": { platform: "dongqiudi", section: "sports", label: "意甲", kind: "feed" },
  "dongqiudi-laliga": { platform: "dongqiudi", section: "sports", label: "西甲", kind: "feed" },
  "dongqiudi-bundesliga": { platform: "dongqiudi", section: "sports", label: "德甲", kind: "feed" },
} as const

const getters = {
  ...baiduGetters,
  ...doubanGetters,
  ...steamGetters,
  ...hupuGetters,
  ...dongqiudiGetters,
}

function baiduHtml(content: unknown[]) {
  const payload = JSON.stringify({ data: { cards: [{ content }] } })
  return `<html><body><!--s-data:${payload}--><script>s-data</script></body></html>`
}

function steamStatsHtml(rows: Array<{ name: string; url: string; players: string }>) {
  const body = rows
    .map(row => `<tr class="player_count_row"><td><a class="gameLink" href="${row.url}">${row.name}</a><span class="currentServers">${row.players}</span></td></tr>`)
    .join("")
  return `<html><body><div id="detailStats"><table>${body}</table></div></body></html>`
}

function hupuHtml(posts: Array<{ path: string; title: string }>) {
  const body = posts
    .map(post => `<li class="bbs-sl-web-post-body"><div class="post-title"><a href="${post.path}" class="p-title">${post.title}</a></div></li>`)
    .join("")
  return `<html><body><ul>${body}</ul></body></html>`
}

afterEach(() => {
  vi.mocked(myFetch).mockReset()
})

describe("native category boards", () => {
  it("registers every Baidu, Douban, Steam, Hupu and Dongqiudi board with real taxonomy", () => {
    for (const [id, board] of Object.entries(nativeBoards)) {
      expect(sources[id as keyof typeof sources], `${id} exists in sources.json`).toBeTruthy()
      expect(sources[id as keyof typeof sources].title).toBe(board.label)
      expect(getSourceMeta(id), id).toMatchObject({
        platformId: board.platform,
        section: board.section,
        boardLabel: board.label,
        contentKind: board.kind,
        preview: "metadata",
      })
      expect(typeof getters[id], `${id} has a getter`).toBe("function")
    }
  })

  it("requests each Baidu tab from top.baidu.com/board", async () => {
    const tabs = {
      "baidu": "realtime",
      "baidu-novel": "novel",
      "baidu-movie": "movie",
      "baidu-teleplay": "teleplay",
      "baidu-car": "car",
      "baidu-game": "game",
    } as const
    for (const [id, tab] of Object.entries(tabs)) {
      vi.mocked(myFetch).mockResolvedValueOnce(baiduHtml([{ word: "标题", rawUrl: "https://www.baidu.com/s?wd=x", desc: "描述" }]))
      await getters[id]()
      expect(myFetch).toHaveBeenLastCalledWith(`https://top.baidu.com/board?tab=${tab}`)
    }
  })

  it("parses Baidu s-data cards and drops pinned top entries", async () => {
    vi.mocked(myFetch).mockResolvedValueOnce(baiduHtml([
      { isTop: true, word: "置顶", rawUrl: "https://www.baidu.com/s?wd=top" },
      { word: "小说榜标题", rawUrl: "https://www.baidu.com/s?wd=novel", desc: "简介" },
    ]))
    const items = await getters["baidu-novel"]()
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      id: "https://www.baidu.com/s?wd=novel",
      title: "小说榜标题",
      url: "https://www.baidu.com/s?wd=novel",
    })
    expect(items[0].extra?.hover).toBe("简介")
  })

  it("requests Douban recent_hot for movie and tv with the movie referer", async () => {
    vi.mocked(myFetch).mockResolvedValue({ items: [{ id: "1", title: "标题", card_subtitle: "2024 / 中国 / 剧情", pic: { large: "https://img/x.jpg" } }] })
    const expected = {
      "douban": "https://m.douban.com/rexxar/api/v2/subject/recent_hot/movie",
      "douban-tv": "https://m.douban.com/rexxar/api/v2/subject/recent_hot/tv",
    } as const
    for (const [id, url] of Object.entries(expected)) {
      await getters[id]()
      expect(myFetch).toHaveBeenLastCalledWith(url, {
        headers: {
          Referer: "https://movie.douban.com/",
          Accept: "application/json, text/plain, */*",
        },
      })
    }
  })

  it("maps Douban subjects to dashboard items with the full subtitle", async () => {
    vi.mocked(myFetch).mockResolvedValueOnce({
      items: [{ id: "35593344", title: "可能的爱", card_subtitle: "2024 / 中国 / 剧情 / 爱情", pic: { large: "https://img/douban.jpg" } }],
    })
    const [item] = await getters["douban-tv"]()
    expect(item).toMatchObject({
      id: "35593344",
      title: "可能的爱",
      url: "https://movie.douban.com/subject/35593344",
    })
    expect(item.extra?.info).toBe("2024 / 中国 / 剧情")
    expect(item.extra?.icon).toBe("https://img/douban.jpg")
  })

  it("requests Steam featured categories with the CN locale and formats prices", async () => {
    vi.mocked(myFetch).mockResolvedValue({
      top_sellers: { items: [{ id: 730, name: "Counter-Strike 2", discounted: true, discount_percent: 50, original_price: 3980, final_price: 1990, currency: "CNY", header_image: "https://cdn/header.jpg" }] },
      new_releases: { items: [{ id: 1, name: "免费游戏", discounted: false, discount_percent: 0, original_price: 0, final_price: 0, currency: "CNY", header_image: "" }] },
    })
    const [topSeller] = await getters["steam-top-sellers"]()
    expect(myFetch).toHaveBeenLastCalledWith("https://store.steampowered.com/api/featuredcategories?cc=cn&l=schinese")
    expect(topSeller).toMatchObject({
      id: "730",
      title: "Counter-Strike 2",
      url: "https://store.steampowered.com/app/730/",
    })
    expect(topSeller.extra?.info).toBe("#1 · ¥19.90 · -50%")
    const [free] = await getters["steam-new-releases"]()
    expect(free.extra?.info).toBe("#1 · 免费")
  })

  it("parses Steam player stats rows", async () => {
    vi.mocked(myFetch).mockResolvedValueOnce(steamStatsHtml([
      { name: "Counter-Strike 2", url: "https://store.steampowered.com/app/730/", players: "1,234,567" },
    ]))
    const [item] = await getters["steam"]()
    expect(item).toMatchObject({
      id: "https://store.steampowered.com/app/730/",
      title: "Counter-Strike 2",
      url: "https://store.steampowered.com/app/730/",
    })
    expect(item.extra?.info).toBe("1,234,567")
  })

  it("requests the Hupu football and daily-hot boards separately", async () => {
    vi.mocked(myFetch).mockResolvedValue(hupuHtml([{ path: "/1234567.html", title: "帖子标题" }]))
    await getters["hupu-football"]()
    expect(myFetch).toHaveBeenLastCalledWith("https://bbs.hupu.com/topic-hot")
    await getters["hupu"]()
    expect(myFetch).toHaveBeenLastCalledWith("https://bbs.hupu.com/topic-daily-hot")

    const [post] = await getters["hupu-football"]()
    expect(post).toMatchObject({
      id: "/1234567.html",
      title: "帖子标题",
      url: "https://bbs.hupu.com/1234567.html",
    })
  })

  it("resets the shared Hupu regex between calls so repeated boards stay stable", async () => {
    const html = hupuHtml([{ path: "/1.html", title: "A" }, { path: "/2.html", title: "B" }])
    vi.mocked(myFetch).mockResolvedValue(html)
    const first = await getters["hupu-football"]()
    const second = await getters["hupu"]()
    expect(first).toHaveLength(2)
    expect(second).toHaveLength(2)
  })

  it("requests each Dongqiudi web tab and sorts articles by publish date", async () => {
    const tabs = {
      "dongqiudi": 1,
      "dongqiudi-premierleague": 3,
      "dongqiudi-seriea": 4,
      "dongqiudi-laliga": 5,
      "dongqiudi-bundesliga": 6,
    } as const
    vi.mocked(myFetch).mockResolvedValue({
      articles: [
        { id: 1, title: "旧文章", share: "https://www.dongqiudi.com/article/1", created_at: "2024-10-01 12:00:00", thumb: "https://img/1.jpg", category: "英超" },
        { id: 2, title: "新文章", share: "https://www.dongqiudi.com/article/2", created_at: "2024-10-03 12:00:00", thumb: "https://img/2.jpg", category: "英超" },
      ],
    })
    for (const [id, tab] of Object.entries(tabs)) {
      const items = await getters[id]()
      expect(myFetch).toHaveBeenLastCalledWith(`https://api.dongqiudi.com/app/tabs/web/${tab}.json`)
      expect(items.map(item => item.id)).toEqual([2, 1])
    }
    const [latest] = await getters["dongqiudi-seriea"]()
    expect(latest).toMatchObject({
      id: 2,
      title: "新文章",
      url: "https://www.dongqiudi.com/article/2",
    })
    expect(latest.extra?.icon).toBe("https://img/2.jpg")
    expect(Number(latest.extra?.date)).toBeGreaterThan(1_700_000_000_000)
  })

  it("fails loudly instead of returning fake empty boards", async () => {
    vi.mocked(myFetch).mockResolvedValueOnce("<html>no payload</html>")
    await expect(getters["baidu-movie"]()).rejects.toThrow(/Baidu board movie returned no s-data payload/)
    vi.mocked(myFetch).mockResolvedValueOnce(baiduHtml([]))
    await expect(getters["baidu-movie"]()).rejects.toThrow(/Baidu board movie returned no items/)

    vi.mocked(myFetch).mockResolvedValueOnce({ items: [] })
    await expect(getters["douban-tv"]()).rejects.toThrow(/Douban recent_hot tv returned no items/)

    vi.mocked(myFetch).mockResolvedValueOnce({})
    await expect(getters["steam-top-sellers"]()).rejects.toThrow(/Steam featured category top_sellers returned no items/)
    vi.mocked(myFetch).mockResolvedValueOnce(steamStatsHtml([]))
    await expect(getters["steam"]()).rejects.toThrow(/Steam player stats returned no parseable rows/)

    vi.mocked(myFetch).mockResolvedValueOnce("<html><body>empty</body></html>")
    await expect(getters["hupu"]()).rejects.toThrow(/Hupu board topic-daily-hot returned no parseable posts/)

    vi.mocked(myFetch).mockResolvedValueOnce({ articles: [] })
    await expect(getters["dongqiudi-laliga"]()).rejects.toThrow(/Dongqiudi tab 5 \(西甲\) returned no articles/)
  })
})
