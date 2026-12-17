import sources from './sources'
import type { NewsItem, SourceResponse } from './types'
import { getSourceMeta } from './content-taxonomy'
export type FeedState = SourceResponse & { health: 'fresh' | 'stale' | 'unavailable'; error?: string; checkedTime: number; kind?: 'ranked' | 'feed' }
export type Snapshot = { version: 1; generatedAt: number; feeds: Record<string, FeedState>; previous?: Record<string, { title: string; url: string; rank: number }[]> }
export const defaultSources = ['weibo', 'zhihu', 'baidu', 'douyin', 'bilibili-hot-search', 'toutiao', 'hackernews', 'github-trending-today', 'bbc', 'guardian', 'producthunt', 'wallstreetcn-hot']
export const catalog = Object.entries(sources).filter(([, value]) => !value.redirect && value.disable !== true).map(([id, value]) => {
  const meta = getSourceMeta(id)
  return {
    id,
    ...value,
    section: meta.section,
    region: meta.region,
    topic: meta.topic,
    boardRole: meta.boardRole,
    origin: meta.origin,
  }
})
export function safeUrl(value: string) { try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) ? url.href : undefined } catch { return undefined } }
export function normalizeTitle(title: string) { return title.toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu, '') }
export function matches(title: string, keywords: string[], excluded: string[] = []) {
  const text = title.toLocaleLowerCase()
  return keywords.some(word => word.trim() && text.includes(word.trim().toLocaleLowerCase())) && !excluded.some(word => word.trim() && text.includes(word.trim().toLocaleLowerCase()))
}
export function groupNews(feeds: Record<string, FeedState>, keywords: string[], excluded: string[]) {
  const groups = new Map<string, { item: NewsItem; mentions: { source: string; rank: number }[] }>()
  Object.entries(feeds).forEach(([source, feed]) => feed.items.forEach((item, i) => {
    if (!matches(item.title, keywords, excluded) || !safeUrl(item.url)) return
    const key = normalizeTitle(item.title)
    const group = groups.get(key) ?? { item, mentions: [] }
    group.mentions.push({ source, rank: i + 1 }); groups.set(key, group)
  }))
  return [...groups.values()].sort((a, b) => b.mentions.length - a.mentions.length || a.mentions[0].rank - b.mentions[0].rank)
}
export function rankChange(previous: Snapshot['previous'], source: string, url: string, rank: number) { const old = previous?.[source]?.find(item => item.url === url); return old ? old.rank - rank : undefined }
