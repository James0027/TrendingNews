import { XMLParser } from "fast-xml-parser"
import type { RSSInfo } from "../types"

function decodeEntities(value: string) {
  const named: Record<string, string> = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: "\"",
  }
  return value
    .replace(/&#(x?)([0-9a-f]+);/gi, (match, hex: string, digits: string) => {
      const codePoint = Number.parseInt(digits, hex ? 16 : 10)
      return Number.isInteger(codePoint) && codePoint > 0 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : match
    })
    .replace(/&(amp|apos|gt|lt|nbsp|quot);/gi, (_, name: string) => named[name.toLocaleLowerCase()] ?? _)
}

function readText(value: any): string | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value === "string" || typeof value === "number") return decodeEntities(String(value))
  if (Array.isArray(value)) return readText(value[0])
  if (typeof value === "object") {
    return readText(value.$text ?? value.href ?? value.url ?? value["rdf:resource"])
  }
  return undefined
}

function readMediaUrl(value: any): string | undefined {
  if (Array.isArray(value)) return readMediaUrl(value[0])
  if (typeof value === "string") return value
  if (value && typeof value === "object") return readText(value.url ?? value.href)
  return undefined
}

export async function rss2json(url: string): Promise<RSSInfo | undefined> {
  if (!/^https?:\/\/[^\s$.?#].\S*/i.test(url)) return

  const data = await myFetch(url, {
    responseType: "text",
  })

  const xml = new XMLParser({
    attributeNamePrefix: "",
    textNodeName: "$text",
    ignoreAttributes: false,
  })

  const result = xml.parse(data as string)

  const rdf = result["rdf:RDF"]
  let channel = result.rss && result.rss.channel ? result.rss.channel : result.feed ?? rdf?.channel
  if (Array.isArray(channel)) channel = channel[0]
  if (!channel) throw new Error('Invalid RSS or Atom feed')
  const getLink = (value: any) => {
    if (Array.isArray(value)) value = value.find(link => link.rel === 'alternate' && (!link.type || link.type === 'text/html')) ?? value.find(link => link.rel === 'alternate') ?? value[0]
    return readText(value)
  }

  const rss = {
    title: readText(channel.title) ?? "",
    description: readText(channel.description) ?? "",
    link: readMediaUrl(channel.link) ?? "",
    image: readMediaUrl(channel.image) ?? readMediaUrl(channel["itunes:image"]) ?? "",
    category: channel.category || [],
    updatedTime: readText(channel.lastBuildDate ?? channel.updated ?? channel["dc:date"]) ?? "",
    items: [],
  }

  let items = channel.item || channel.entry || rdf?.item || []
  if (items && !Array.isArray(items)) items = [items]

  for (let i = 0; i < items.length; i++) {
    const val = items[i]
    const media = {}
    const picture = readText(val["ht:picture"]) ?? readMediaUrl(val["media:thumbnail"]) ?? readMediaUrl(val["media:content"])

    const obj = {
      id: readText(val.guid) ?? readText(val.id),
      title: readText(val.title),
      description: readText(val.summary ?? val.description ?? val["content:encoded"]),
      link: getLink(val.link),
      author: readText(val.author?.name ?? val["dc:creator"] ?? val.author),
      created: readText(val.updated ?? val.pubDate ?? val["dc:date"] ?? val.created),
      category: val.category || [],
      content: readText(val.content) ?? readText(val["content:encoded"]),
      enclosures: val.enclosure ? (Array.isArray(val.enclosure) ? val.enclosure : [val.enclosure]) : [],
      approxTraffic: readText(val["ht:approx_traffic"]),
      picture,
      pictureSource: readText(val["ht:picture_source"]),
    };

    ["content:encoded", "podcast:transcript", "itunes:summary", "itunes:author", "itunes:explicit", "itunes:duration", "itunes:season", "itunes:episode", "itunes:episodeType", "itunes:image"].forEach((s) => {
      // @ts-expect-error TODO
      if (val[s]) obj[s.replace(":", "_")] = val[s]
    })

    if (val["media:thumbnail"]) {
      Object.assign(media, { thumbnail: val["media:thumbnail"] })
      obj.enclosures.push(val["media:thumbnail"])
    }

    if (val["media:content"]) {
      Object.assign(media, { thumbnail: val["media:content"] })
      obj.enclosures.push(val["media:content"])
    }

    if (val["media:group"]) {
      if (val["media:group"]["media:title"]) obj.title = val["media:group"]["media:title"]

      if (val["media:group"]["media:description"]) obj.description = val["media:group"]["media:description"]

      if (val["media:group"]["media:thumbnail"]) obj.enclosures.push(val["media:group"]["media:thumbnail"].url)

      if (val["media:group"]["media:content"]) obj.enclosures.push(val["media:group"]["media:content"])
    }

    Object.assign(obj, { media })

    // @ts-expect-error TODO
    rss.items.push(obj)
  }

  return rss
}
