interface BoardItem {
  isTop?: boolean
  word: string
  rawUrl: string
  desc?: string
}

interface Res {
  data: {
    cards: {
      content: BoardItem[]
    }[]
  }
}

function baiduBoard(tab: string) {
  return async () => {
    const rawData: string = await myFetch(`https://top.baidu.com/board?tab=${tab}`)
    const jsonStr = (rawData as string).match(/<!--s-data:(.*?)-->/s)
    if (!jsonStr) throw new Error(`Baidu board ${tab} returned no s-data payload`)
    const data: Res = JSON.parse(jsonStr[1])
    const cards = data?.data?.cards?.[0]?.content ?? []

    const items = cards
      .filter(k => !k.isTop && k.word && k.rawUrl)
      .map((k) => {
        return {
          id: k.rawUrl,
          title: k.word,
          url: k.rawUrl,
          extra: {
            hover: k.desc,
          },
        }
      })

    if (!items.length) throw new Error(`Baidu board ${tab} returned no items`)
    return items
  }
}

export default defineSource({
  baidu: baiduBoard("realtime"),
  "baidu-novel": baiduBoard("novel"),
  "baidu-movie": baiduBoard("movie"),
  "baidu-teleplay": baiduBoard("teleplay"),
  "baidu-car": baiduBoard("car"),
  "baidu-game": baiduBoard("game"),
})