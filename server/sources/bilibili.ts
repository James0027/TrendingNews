interface WapRes {
  code: number
  exp_str: string
  list: {
    hot_id: number
    keyword: string
    show_name: string
    score: number
    word_type: number
    goto_type: number
    goto_value: string
    icon: string
    live_id: any[]
    call_reason: number
    heat_layer: string
    pos: number
    id: number
    status: string
    name_type: string
    resource_id: number
    set_gray: number
    card_values: any[]
    heat_score: number
    stat_datas: {
      etime: string
      stime: string
      is_commercial: string
    }
  }[]
  top_list: any[]
  hotword_egg_info: string
  seid: string
  timestamp: number
  total_count: number
}

// Interface for Bilibili Hot Video response
interface HotVideoRes {
  code: number
  message: string
  ttl: number
  data: {
    list: {
      aid: number
      videos: number
      tid: number
      tname: string
      copyright: number
      pic: string
      title: string
      pubdate: number
      ctime: number
      desc: string
      state: number
      duration: number
      owner: {
        mid: number
        name: string
        face: string
      }
      stat: {
        view: number
        danmaku: number
        reply: number
        favorite: number
        coin: number
        share: number
        now_rank: number
        his_rank: number
        like: number
        dislike: number
      }
      dynamic: string
      cid: number
      dimension: {
        width: number
        height: number
        rotate: number
      }
      short_link: string
      short_link_v2: string
      bvid: string
      rcmd_reason: {
        content: string
        corner_mark: number
      }
    }[]
  }
}

const hotSearch = defineSource(async () => {
  const url = "https://s.search.bilibili.com/main/hotword?limit=30"
  const res: WapRes = await myFetch(url)

  return res.list.map(k => ({
    id: k.keyword,
    title: k.show_name,
    url: `https://search.bilibili.com/all?keyword=${encodeURIComponent(k.keyword)}`,
    extra: {
      icon: k.icon,
    },
  }))
})

const hotVideo = defineSource(async () => {
  const url = "https://api.bilibili.com/x/web-interface/popular"
  const res: HotVideoRes = await myFetch(url)

  return res.data.list.map(video => ({
    id: video.bvid,
    title: video.title,
    url: `https://www.bilibili.com/video/${video.bvid}`,
    pubDate: video.pubdate * 1000,
    extra: {
      info: `${video.owner.name} · ${formatNumber(video.stat.view)}观看 · ${formatNumber(video.stat.like)}点赞`,
      hover: video.desc,
      icon: video.pic,
    },
  }))
})

interface RankingRes {
  code: number
  message: string
  ttl: number
  data: {
    note?: string
    list: HotVideoRes["data"]["list"]
  }
}

const BILIBILI_REFERER = "https://www.bilibili.com/v/popular/rank/all"
const BROWSER_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"

function mapRankingItems(list: HotVideoRes["data"]["list"]) {
  return list.map(video => ({
    id: video.bvid,
    title: video.title,
    url: `https://www.bilibili.com/video/${video.bvid}`,
    pubDate: video.pubdate * 1000,
    extra: {
      info: `${video.owner.name} · ${formatNumber(video.stat.view)}观看 · ${formatNumber(video.stat.like)}点赞`,
      hover: video.desc,
      icon: video.pic,
    },
  }))
}

const ranking = defineSource(async () => {
  const url = "https://api.bilibili.com/x/web-interface/ranking/v2"
  const res: RankingRes = await myFetch(url, {
    headers: {
      "User-Agent": BROWSER_USER_AGENT,
      "Referer": BILIBILI_REFERER,
    },
  })

  if (res.code !== 0) throw new Error(`Bilibili ranking failed: ${res.code} ${res.message}`)
  if (!res.data?.list?.length) throw new Error("Bilibili ranking returned no items")

  return mapRankingItems(res.data.list)
})

function rankingBoard(rid: number) {
  return defineSource(async () => {
    const url = `https://api.bilibili.com/x/web-interface/ranking/v2?rid=${rid}&type=all`
    const res: RankingRes = await myFetch(url, {
      headers: {
        "User-Agent": BROWSER_USER_AGENT,
        "Referer": BILIBILI_REFERER,
      },
    })

    if (res.code !== 0) throw new Error(`Bilibili ranking rid=${rid} failed: ${res.code} ${res.message}`)
    if (!res.data?.list?.length) throw new Error(`Bilibili ranking rid=${rid} returned no items`)

    return mapRankingItems(res.data.list)
  })
}

function formatNumber(num: number): string {
  if (num >= 10000) {
    return `${Math.floor(num / 10000)}w+`
  }
  return num.toString()
}

export default defineSource({
  "bilibili": hotSearch,
  "bilibili-hot-search": hotSearch,
  "bilibili-hot-video": hotVideo,
  "bilibili-ranking": ranking,
  "bilibili-ranking-animation": rankingBoard(1),
  "bilibili-ranking-music": rankingBoard(3),
  "bilibili-ranking-game": rankingBoard(4),
  "bilibili-ranking-entertainment": rankingBoard(5),
  "bilibili-ranking-knowledge": rankingBoard(36),
  "bilibili-ranking-tech": rankingBoard(188),
  "bilibili-ranking-sports": rankingBoard(234),
  "bilibili-ranking-auto": rankingBoard(223),
  "bilibili-ranking-life": rankingBoard(160),
  "bilibili-ranking-food": rankingBoard(211),
  "bilibili-ranking-fashion": rankingBoard(155),
  "bilibili-ranking-movie": rankingBoard(23),
  "bilibili-ranking-tv": rankingBoard(11),
  "bilibili-ranking-documentary": rankingBoard(177),
  "bilibili-ranking-guichu": rankingBoard(119),
  "bilibili-ranking-dance": rankingBoard(129),
  "bilibili-ranking-cinema": rankingBoard(181),
  "bilibili-ranking-guichu-theater": rankingBoard(1007),
  "bilibili-ranking-esports": rankingBoard(1008),
  "bilibili-ranking-science": rankingBoard(1010),
})
