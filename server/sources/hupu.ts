interface HotItem {
  id: string
  title: string
  url: string
  mobileUrl: string
}

const HUPU_POST_REGEX = /<li class="bbs-sl-web-post-body">[\s\S]*?<a href="(\/[^"]+?\.html)"[^>]*?class="p-title"[^>]*>([^<]+)<\/a>/g

function hupuBoard(path: "topic-hot" | "topic-daily-hot") {
  return async () => {
    const html = await myFetch(`https://bbs.hupu.com/${path}`)

    const result: HotItem[] = []
    HUPU_POST_REGEX.lastIndex = 0
    let match = HUPU_POST_REGEX.exec(html)
    while (match) {
      const [, postPath, title] = match
      const url = `https://bbs.hupu.com${postPath}`
      result.push({
        id: postPath,
        title: title.trim(),
        url,
        mobileUrl: url,
      })
      match = HUPU_POST_REGEX.exec(html)
    }

    if (!result.length) throw new Error(`Hupu board ${path} returned no parseable posts`)
    return result
  }
}

export default defineSource({
  hupu: hupuBoard("topic-daily-hot"),
  "hupu-football": hupuBoard("topic-hot"),
})