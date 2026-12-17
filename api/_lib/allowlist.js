import { sourceHomes } from "./catalog.js"

const explicitArticleDomains = [
  "bbc.co.uk",
  "feeds.bbci.co.uk",
  "feeds.npr.org",
  "news.google.com",
  "rss.nytimes.com",
  "s.weibo.com",
]

function normalizeHost(value) {
  return value.trim().toLocaleLowerCase().replace(/\.$/, "")
}

function domainFromHome(value) {
  try {
    const url = new URL(value)
    if (!["http:", "https:"].includes(url.protocol)) return undefined
    return normalizeHost(url.hostname).replace(/^www\./, "")
  } catch {
    return undefined
  }
}

export const allowedArticleDomains = new Set([
  ...sourceHomes().map(domainFromHome).filter(Boolean),
  ...explicitArticleDomains.map(normalizeHost),
])

export function isAllowedArticleHostname(hostname, allowedDomains = allowedArticleDomains) {
  const host = normalizeHost(hostname)
  if (!host) return false
  for (const domain of allowedDomains) {
    if (host === domain || host.endsWith(`.${domain}`)) return true
  }
  return false
}

export { normalizeHost }
