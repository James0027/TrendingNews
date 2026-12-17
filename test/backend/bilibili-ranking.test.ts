import { readFileSync } from "node:fs"
import { join } from "node:path"
import sources from "@shared/sources"
import { getSourceMeta } from "@shared/content-taxonomy"
import type { NewsItem } from "@shared/types"
import { myFetch } from "#/utils/fetch"
import bilibili from "../../server/sources/bilibili"

vi.mock("#/utils/fetch", () => ({ myFetch: vi.fn() }))

type SourceGetter = () => Promise<NewsItem[]>
const getters = bilibili as Record<string, SourceGetter>

const referer = "https://www.bilibili.com/v/popular/rank/all"
const rankingBoards = {
  "bilibili-ranking-animation": { rid: 1, section: "entertainment", label: "动画排行" },
  "bilibili-ranking-music": { rid: 3, section: "entertainment", label: "音乐排行" },
  "bilibili-ranking-game": { rid: 4, section: "gaming", label: "游戏排行" },
  "bilibili-ranking-entertainment": { rid: 5, section: "entertainment", label: "娱乐排行" },
  "bilibili-ranking-knowledge": { rid: 36, section: "education", label: "知识排行" },
  "bilibili-ranking-tech": { rid: 188, section: "tech", label: "科技排行" },
  "bilibili-ranking-sports": { rid: 234, section: "sports", label: "运动排行" },
  "bilibili-ranking-auto": { rid: 223, section: "auto", label: "汽车排行" },
  "bilibili-ranking-life": { rid: 160, section: "life", label: "生活排行" },
  "bilibili-ranking-food": { rid: 211, section: "life", label: "美食排行" },
  "bilibili-ranking-fashion": { rid: 155, section: "life", label: "时尚排行" },
  "bilibili-ranking-movie": { rid: 23, section: "entertainment", label: "电影排行" },
  "bilibili-ranking-tv": { rid: 11, section: "entertainment", label: "电视剧排行" },
  "bilibili-ranking-documentary": { rid: 177, section: "culture", label: "纪录片排行" },
  "bilibili-ranking-guichu": { rid: 119, section: "entertainment", label: "鬼畜" },
  "bilibili-ranking-dance": { rid: 129, section: "entertainment", label: "舞蹈" },
  "bilibili-ranking-cinema": { rid: 181, section: "entertainment", label: "影视" },
  "bilibili-ranking-guichu-theater": { rid: 1007, section: "entertainment", label: "鬼畜剧场" },
  "bilibili-ranking-esports": { rid: 1008, section: "gaming", label: "电子竞技" },
  "bilibili-ranking-science": { rid: 1010, section: "science", label: "科工机械" },
} as const

function rankingPayload() {
  return {
    code: 0,
    message: "0",
    ttl: 1,
    data: {
      note: "排行数据",
      list: [{
        aid: 1,
        videos: 1,
        tid: 4,
        tname: "游戏",
        copyright: 1,
        pic: "https://i0.hdslb.com/cover.jpg",
        title: "榜单视频标题",
        pubdate: 1700000000,
        ctime: 1700000000,
        desc: "视频简介",
        state: 0,
        duration: 120,
        owner: { mid: 1, name: "UP主", face: "" },
        stat: { view: 123456, danmaku: 1, reply: 1, favorite: 1, coin: 1, share: 1, now_rank: 1, his_rank: 1, like: 7890, dislike: 0 },
        dynamic: "",
        cid: 1,
        dimension: { width: 1920, height: 1080, rotate: 0 },
        short_link: "",
        short_link_v2: "",
        bvid: "BV1xx411c7mD",
        rcmd_reason: { content: "", corner_mark: 0 },
      }],
    },
  }
}

afterEach(() => {
  vi.mocked(myFetch).mockReset()
})

describe("bilibili native ranking boards", () => {
  it("registers every classification board with its native rid and section", () => {
    for (const [id, board] of Object.entries(rankingBoards)) {
      expect(sources[id as keyof typeof sources], `${id} exists in sources.json`).toBeTruthy()
      expect(sources[id as keyof typeof sources].title).toBe(board.label)
      expect(getSourceMeta(id)).toMatchObject({
        platformId: "bilibili",
        platformName: "哔哩哔哩",
        section: board.section,
        boardLabel: board.label,
        contentKind: "video",
        preview: "metadata",
      })
      expect(typeof getters[id], `${id} has a getter`).toBe("function")
    }
  })

  it("requests each board with the native rid, browser UA and Bilibili referer", async () => {
    for (const [id, board] of Object.entries(rankingBoards)) {
      vi.mocked(myFetch).mockResolvedValueOnce(rankingPayload())
      const items = await getters[id]()
      expect(myFetch).toHaveBeenLastCalledWith(
        `https://api.bilibili.com/x/web-interface/ranking/v2?rid=${board.rid}&type=all`,
        {
          headers: {
            "User-Agent": expect.stringContaining("Mozilla/5.0"),
            "Referer": referer,
          },
        },
      )
      expect(items).toHaveLength(1)
    }
  })

  it("maps native ranking items to the dashboard news shape", async () => {
    vi.mocked(myFetch).mockResolvedValueOnce(rankingPayload())
    const [item] = await getters["bilibili-ranking-game"]()
    expect(item).toMatchObject({
      id: "BV1xx411c7mD",
      title: "榜单视频标题",
      url: "https://www.bilibili.com/video/BV1xx411c7mD",
      pubDate: 1700000000000,
    })
    expect(item.extra?.info).toContain("UP主")
    expect(item.extra?.hover).toBe("视频简介")
    expect(item.extra?.icon).toBe("https://i0.hdslb.com/cover.jpg")
  })

  it("fails loudly instead of returning a fake empty board", async () => {
    vi.mocked(myFetch).mockResolvedValueOnce({ code: -400, message: "请求错误", ttl: 1, data: { list: [] } })
    await expect(getters["bilibili-ranking-game"]()).rejects.toThrow(/rid=4.*-400/)
    vi.mocked(myFetch).mockResolvedValueOnce({ code: 0, message: "0", ttl: 1, data: { list: [] } })
    await expect(getters["bilibili-ranking-game"]()).rejects.toThrow(/rid=4.*no items/)
  })

  it("keeps the known failing variety board rid=71 out of the configuration", async () => {
    const source = readFileSync(join(process.cwd(), "server/sources/bilibili.ts"), "utf8")
    expect(source).not.toMatch(/rankingBoard\(\s*71\s*\)/)
    expect(sources).not.toHaveProperty("bilibili-ranking-variety")
  })
})