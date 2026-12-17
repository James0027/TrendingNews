interface Res {
  data: {
    hotNews: {
      contId: string
      name: string
      pubTimeLong?: number
    }[]
  }
}

interface ChannelItem {
  contId: string
  name: string
  pubTimeLong?: number
  publishTime?: string
}

interface ChannelRes {
  code: number
  data?: {
    list?: ChannelItem[]
  }
}

const toItems = (list: ChannelItem[]) => list.map((k) => {
  return {
    id: k.contId,
    title: k.name,
    url: `https://www.thepaper.cn/newsDetail_forward_${k.contId}`,
    mobileUrl: `https://m.thepaper.cn/newsDetail_forward_${k.contId}`,
    pubDate: k.pubTimeLong,
  }
})

const hot = defineSource(async () => {
  const url = "https://cache.thepaper.cn/contentapi/wwwIndex/rightSidebar"
  const res: Res = await myFetch(url)
  return toItems(res.data.hotNews)
})

const shishi = defineSource(async () => {
  const res: ChannelRes = await myFetch("https://cache.thepaper.cn/contentapi/nodeCont/getByChannelId", {
    method: "POST",
    body: { channelId: 25950 },
  })
  const list = res.data?.list
  if (res.code !== 200 || !list?.length) throw new Error("ThePaper 时事 channel returned no items")
  return toItems(list)
})

export default defineSource({
  thepaper: hot,
  "thepaper-shishi": shishi,
})
