interface Res {
  articles: {
    id: number
    title: string
    share?: string
    url?: string
    thumb?: string
    created_at?: string
    category?: string
  }[]
}

function dqdTab(tab: number, label: string) {
  return async () => {
    const res: Res = await myFetch(`https://api.dongqiudi.com/app/tabs/web/${tab}.json`)
    const articles = res.articles ?? []
    if (!articles.length) throw new Error(`Dongqiudi tab ${tab} (${label}) returned no articles`)

    return articles
      .map(item => ({
        id: item.id,
        title: item.title,
        url: item.share || item.url || `https://www.dongqiudi.com/article/${item.id}`,
        pubDate: item.created_at,
        extra: {
          icon: item.thumb,
          info: item.category,
          date: item.created_at ? tranformToUTC(item.created_at) : 0,
        },
      }))
      .sort((a, b) => Number(b.extra.date) - Number(a.extra.date))
  }
}

export default defineSource({
  dongqiudi: dqdTab(1, "头条"),
  "dongqiudi-premierleague": dqdTab(3, "英超"),
  "dongqiudi-seriea": dqdTab(4, "意甲"),
  "dongqiudi-laliga": dqdTab(5, "西甲"),
  "dongqiudi-bundesliga": dqdTab(6, "德甲"),
})