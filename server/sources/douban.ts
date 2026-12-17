interface HotSubjectsRes {
  category: string
  total: number
  type: string
  items: SubjectItem[]
}

interface SubjectItem {
  rating: {
    count: number
    max: number
    star_count: number
    value: number
  }
  title: string
  pic: {
    large: string
    normal: string
  }
  is_new: boolean
  uri: string
  episodes_info: string
  card_subtitle: string
  type: string
  id: string
}

function doubanHot(type: "movie" | "tv") {
  return async () => {
    const baseURL = `https://m.douban.com/rexxar/api/v2/subject/recent_hot/${type}`
    const res: HotSubjectsRes = await myFetch(baseURL, {
      headers: {
        Referer: "https://movie.douban.com/",
        Accept: "application/json, text/plain, */*",
      },
    })
    const items = res.items ?? []
    if (!items.length) throw new Error(`Douban recent_hot ${type} returned no items`)

    return items.map(subject => ({
      id: subject.id,
      title: subject.title,
      url: `https://movie.douban.com/subject/${subject.id}`,
      extra: {
        info: subject.card_subtitle.split(" / ").slice(0, 3).join(" / "),
        hover: subject.card_subtitle,
        icon: subject.pic?.large,
      },
    }))
  }
}

export default defineSource({
  douban: doubanHot("movie"),
  "douban-tv": doubanHot("tv"),
})