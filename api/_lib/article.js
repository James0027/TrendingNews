import { lookup } from "node:dns/promises"
import { isIP } from "node:net"
import * as cheerio from "cheerio"
import ipaddr from "ipaddr.js"
import { allowedArticleDomains, isAllowedArticleHostname, normalizeHost } from "./allowlist.js"
import { methodNotAllowed, requestUrl, sendJson } from "./http.js"

export const MAX_EXCERPT_CHARS = 1_200
export const MAX_BODY_BYTES = 1024 * 1024
export const FETCH_TIMEOUT_MS = 8_000
export const MAX_REDIRECTS = 3
export const ARTICLE_RATE_LIMIT_MAX = 60
export const ARTICLE_RATE_LIMIT_WINDOW_MS = 60_000

export class ArticleError extends Error {
  constructor(code) {
    super(code)
    this.name = "ArticleError"
    this.code = code
  }
}

function stripIpv6Brackets(value) {
  return value.startsWith("[") && value.endsWith("]") ? value.slice(1, -1) : value
}

export function isPrivateAddress(address) {
  const clean = stripIpv6Brackets(String(address ?? "").trim().toLocaleLowerCase())
  if (!clean) return true
  let parsed
  try {
    parsed = ipaddr.parse(clean)
  } catch {
    return true
  }
  if (parsed.kind() === "ipv6") {
    const parts = parsed.parts
    // ipaddr.js still reports IPv4-compatible ::/96 addresses such as
    // ::7f00:1 (127.0.0.1) as "unicast"; they are deprecated transition
    // addresses and must not reach the network.
    if (parts.slice(0, 6).every(part => part === 0)) return true
    // IPv6 site-local fec0::/10 is deprecated but may still route internally.
    if ((parts[0] & 0xFFC0) === 0xFEC0) return true
  }
  try {
    return parsed.range() !== "unicast"
  } catch {
    return true
  }
}

export function createArticleRateLimiter(options = {}) {
  const limit = Number.isFinite(options.limit) ? Math.max(1, Math.floor(options.limit)) : ARTICLE_RATE_LIMIT_MAX
  const windowMs = Number.isFinite(options.windowMs) ? Math.max(1, Math.floor(options.windowMs)) : ARTICLE_RATE_LIMIT_WINDOW_MS
  const clock = options.clock ?? Date.now
  let windowStartedAt = Number.NEGATIVE_INFINITY
  let used = 0

  return {
    take() {
      const now = clock()
      if (now - windowStartedAt >= windowMs) {
        windowStartedAt = now
        used = 0
      }
      if (used >= limit) return false
      used += 1
      return true
    },
  }
}

const defaultArticleRateLimiter = createArticleRateLimiter()

function blockedHostname(hostname) {
  const host = normalizeHost(hostname)
  return host === "localhost"
    || host.endsWith(".localhost")
    || host.endsWith(".local")
    || host.endsWith(".internal")
    || host === "metadata.google.internal"
    || host === "metadata.azure.com"
    || host === "instance-data"
}

export function isGoogleNewsHostname(hostname) {
  const host = normalizeHost(hostname)
  return host === "news.google.com" || host.endsWith(".news.google.com")
}

export function validateArticleUrl(value, options = {}) {
  if (typeof value !== "string" || value.length > 2_048) throw new ArticleError("blocked")
  let url
  try {
    url = new URL(value)
  } catch {
    throw new ArticleError("blocked")
  }
  if (!["http:", "https:"].includes(url.protocol)) throw new ArticleError("blocked")
  if (url.username || url.password) throw new ArticleError("blocked")
  if (url.port && !((url.protocol === "http:" && url.port === "80") || (url.protocol === "https:" && url.port === "443"))) {
    throw new ArticleError("blocked")
  }
  const hostname = stripIpv6Brackets(url.hostname)
  if (blockedHostname(hostname) || (isIP(hostname) && isPrivateAddress(hostname))) throw new ArticleError("blocked")
  if (options.allowExternalHosts !== true && !isAllowedArticleHostname(hostname, options.allowedDomains ?? allowedArticleDomains)) {
    throw new ArticleError("unsupported_domain")
  }
  return url
}

async function assertPublicHostname(url, lookupImpl) {
  const hostname = stripIpv6Brackets(url.hostname)
  if (isIP(hostname)) {
    if (isPrivateAddress(hostname)) throw new ArticleError("blocked")
    return
  }
  let addresses
  try {
    addresses = await lookupImpl(hostname, { all: true, verbatim: true })
  } catch {
    throw new ArticleError("fetch_failed")
  }
  const list = Array.isArray(addresses) ? addresses : [addresses]
  if (!list.length) throw new ArticleError("fetch_failed")
  for (const entry of list) {
    const address = typeof entry === "string" ? entry : entry?.address
    if (!address || isPrivateAddress(address)) throw new ArticleError("blocked")
  }
}

async function readLimitedBody(response, maxBytes) {
  const length = Number(response.headers.get("content-length") ?? 0)
  if (Number.isFinite(length) && length > maxBytes) throw new ArticleError("too_large")
  if (!response.body) return ""
  const reader = response.body.getReader()
  const chunks = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel()
      throw new ArticleError("too_large")
    }
    chunks.push(value)
  }
  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder("utf-8").decode(merged)
}

function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim()
}

function truncate(value, limit) {
  const text = normalizeText(value)
  if (text.length <= limit) return { text, truncated: false }
  return { text: `${text.slice(0, Math.max(0, limit - 1))}…`, truncated: true }
}

function safeImageUrl(value, baseUrl) {
  if (typeof value !== "string" || !value.trim()) return undefined
  try {
    const url = new URL(value, baseUrl)
    if (!["http:", "https:"].includes(url.protocol)) return undefined
    const hostname = stripIpv6Brackets(url.hostname)
    if (blockedHostname(hostname) || (isIP(hostname) && isPrivateAddress(hostname))) return undefined
    return url.href
  } catch {
    return undefined
  }
}

function isoDate(value) {
  if (typeof value !== "string" || !value.trim()) return undefined
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? undefined : date.toISOString()
}

export function sanitizeArticleHtml(html, pageUrl, retrievedAt = new Date().toISOString()) {
  const $ = cheerio.load(String(html ?? ""))
  const baseUrl = pageUrl.href ?? String(pageUrl)
  const title = normalizeText(
    $("meta[property=\"og:title\"]").attr("content")
    ?? $("meta[name=\"twitter:title\"]").attr("content")
    ?? $("title").first().text(),
  )
  const description = normalizeText(
    $("meta[property=\"og:description\"]").attr("content")
    ?? $("meta[name=\"description\"]").attr("content")
    ?? $("meta[name=\"twitter:description\"]").attr("content"),
  )
  const siteName = normalizeText($("meta[property=\"og:site_name\"]").attr("content"))
  const image = safeImageUrl(
    $("meta[property=\"og:image\"]").attr("content")
    ?? $("meta[name=\"twitter:image\"]").attr("content")
    ?? $("link[rel=\"image_src\"]").attr("href"),
    baseUrl,
  )
  const publishedAt = isoDate(
    $("meta[property=\"article:published_time\"]").attr("content")
    ?? $("meta[itemprop=\"datePublished\"]").attr("content")
    ?? $("meta[name=\"pubdate\"]").attr("content")
    ?? $("time[datetime]").first().attr("datetime"),
  )

  $("script,style,noscript,template,iframe,object,embed,form,svg,canvas,nav,header,footer,aside,button").remove()

  const paragraphs = []
  for (const selector of [
    "article p",
    "main p",
    "[itemprop=\"articleBody\"] p",
    "[role=\"main\"] p",
  ]) {
    $(selector).each((_, element) => {
      const text = normalizeText($(element).text())
      if (text.length >= 24 && !paragraphs.includes(text)) paragraphs.push(text)
    })
    if (paragraphs.join(" ").length >= MAX_EXCERPT_CHARS) break
  }
  if (!paragraphs.length) {
    $("p").each((_, element) => {
      const text = normalizeText($(element).text())
      if (text.length >= 24 && !paragraphs.includes(text)) paragraphs.push(text)
    })
  }
  const fallbackText = normalizeText($("body").text())
  const rawExcerpt = paragraphs.length ? paragraphs.join("\n\n") : description || fallbackText
  const excerpt = truncate(rawExcerpt, MAX_EXCERPT_CHARS)
  const shortDescription = truncate(description, 320)

  return {
    title: truncate(title || normalizeHost(pageUrl.hostname), 300).text,
    siteName: truncate(siteName || normalizeHost(pageUrl.hostname), 120).text,
    description: shortDescription.text,
    excerpt: excerpt.text,
    image,
    publishedAt,
    truncated: excerpt.truncated || rawExcerpt.length > MAX_EXCERPT_CHARS,
    contentMode: "excerpt",
    retrievedAt,
  }
}

function mapFetchFailure(error) {
  if (error instanceof ArticleError) return error
  if (error?.name === "AbortError" || error?.name === "TimeoutError") return new ArticleError("timeout")
  return new ArticleError("fetch_failed")
}

export async function fetchArticlePreview(inputUrl, options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch
  const lookupImpl = options.lookupImpl ?? lookup
  const allowedDomains = options.allowedDomains ?? allowedArticleDomains
  const timeoutMs = options.timeoutMs ?? FETCH_TIMEOUT_MS
  const maxBytes = options.maxBytes ?? MAX_BODY_BYTES
  const maxRedirects = options.maxRedirects ?? MAX_REDIRECTS
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  let current = validateArticleUrl(inputUrl, { allowedDomains })
  const googleNewsBridge = isGoogleNewsHostname(current.hostname)
  let redirects = 0

  try {
    while (true) {
      await Promise.race([
        assertPublicHostname(current, lookupImpl),
        new Promise((_, reject) => {
          const rejectOnAbort = () => reject(new ArticleError("timeout"))
          if (controller.signal.aborted) rejectOnAbort()
          else controller.signal.addEventListener("abort", rejectOnAbort, { once: true })
        }),
      ])
      let response
      try {
        response = await fetchImpl(current.href, {
          redirect: "manual",
          signal: controller.signal,
          headers: {
            "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
            "User-Agent": "TrendingNewsPreview/1.0 (+https://trendingnews-rho.vercel.app)",
          },
        })
      } catch (error) {
        throw mapFetchFailure(error)
      }

      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location")
        if (!location || redirects >= maxRedirects) throw new ArticleError("fetch_failed")
        let next
        try {
          next = new URL(location, current)
        } catch {
          throw new ArticleError("fetch_failed")
        }
        current = validateArticleUrl(next.href, {
          allowedDomains,
          allowExternalHosts: googleNewsBridge,
        })
        redirects += 1
        continue
      }
      if (response.status === 404) throw new ArticleError("not_found")
      if ([401, 403, 451].includes(response.status)) throw new ArticleError("blocked")
      if (!response.ok) throw new ArticleError("fetch_failed")
      const contentType = String(response.headers.get("content-type") ?? "").toLocaleLowerCase()
      if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) {
        throw new ArticleError("fetch_failed")
      }
      let body
      try {
        body = await readLimitedBody(response, maxBytes)
      } catch (error) {
        throw mapFetchFailure(error)
      }
      const retrievedAt = new Date().toISOString()
      return {
        ok: true,
        url: current.href,
        ...sanitizeArticleHtml(body, current, retrievedAt),
      }
    }
  } catch (error) {
    throw mapFetchFailure(error)
  } finally {
    clearTimeout(timer)
  }
}

const errorStatus = {
  unsupported_domain: 403,
  blocked: 403,
  rate_limited: 429,
  fetch_failed: 502,
  not_found: 404,
  too_large: 413,
  timeout: 504,
}

export async function handleArticleRequest(req, res, options = {}) {
  if (req.method !== "GET") return methodNotAllowed(res)
  const rateLimiter = options.rateLimiter ?? defaultArticleRateLimiter
  if (!rateLimiter.take()) {
    return sendJson(res, 429, { ok: false, error: "rate_limited" }, { "Retry-After": "60" })
  }
  const query = requestUrl(req).searchParams
  const url = query.get("url")
  try {
    if (!url) throw new ArticleError("blocked")
    const result = await fetchArticlePreview(url, options)
    sendJson(res, 200, result, {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
    })
  } catch (error) {
    const code = error instanceof ArticleError ? error.code : "fetch_failed"
    if (!(error instanceof ArticleError)) console.warn("[article] preview failed")
    sendJson(res, errorStatus[code] ?? 502, { ok: false, error: code })
  }
}
