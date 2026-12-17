import { useState } from 'react'
import type { FeedState, Snapshot } from '@shared/dashboard'
import { safeUrl } from '@shared/dashboard'
import type { NewsItem } from '@shared/types'

export type Saved = NewsItem & { source: string; savedAt: number }
export type PushPreferences = { boards: string[]; sections: string[] }
type Parser<T> = (value: unknown) => T | null
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)

export function readStored<T>(key: string, fallback: T, parse: Parser<T>) {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return { value: fallback, warning: '' }
    const parsed = parse(JSON.parse(raw))
    return parsed === null ? { value: fallback, warning: '部分本地数据格式无效，正在使用可用设置；原数据未被删除。' } : { value: parsed, warning: '' }
  } catch { return { value: fallback, warning: '无法读取部分本地数据，原数据未被删除。请检查浏览器存储权限。' } }
}

// Writes precede React state so a failed preference/bookmark save never claims success.
export function useStoredValue<T>(key: string, fallback: T, parse: Parser<T>) {
  const [initial] = useState(() => readStored(key, fallback, parse))
  const [value, setValue] = useState(initial.value)
  const [warning, setWarning] = useState(initial.warning)
  const commit = (next: T) => {
    try { localStorage.setItem(key, JSON.stringify(next)); setValue(next); setWarning(''); return true }
    catch { setWarning('未能保存到浏览器，修改未生效。请检查存储权限或空间后重试。'); return false }
  }
  return [value, commit, warning] as const
}

export const parseIds = (allowed: readonly string[]): Parser<string[]> => value =>
  Array.isArray(value) && value.every(id => typeof id === 'string') ? [...new Set(value.filter(id => allowed.includes(id)))] : null
export const parseBoolean = (value: unknown) => typeof value === 'boolean' ? value : null

function parseItem(value: unknown): NewsItem | null {
  if (!record(value) || typeof value.title !== 'string' || !value.title.trim() || typeof value.url !== 'string' || !safeUrl(value.url) || !['string', 'number'].includes(typeof value.id)) return null
  const item: NewsItem = { id: value.id as string | number, title: value.title, url: value.url }
  if (typeof value.pubDate === 'string' || typeof value.pubDate === 'number') item.pubDate = value.pubDate
  if (record(value.extra)) {
    item.extra = {}
    if (typeof value.extra.info === 'string') item.extra.info = value.extra.info
    if (typeof value.extra.hover === 'string') item.extra.hover = value.extra.hover
  }
  return item
}
const timestamp = (value: unknown) => {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 && number <= Date.now() + 300_000 ? number : 0
}
export function parseFeed(value: unknown, id: string): FeedState | null {
  if (!record(value) || !Array.isArray(value.items) || !['success', 'cache'].includes(String(value.status))) return null
  const items = value.items.map(parseItem).filter((item): item is NewsItem => item !== null)
  const health = value.health === 'fresh' || value.health === 'unavailable' ? value.health : 'stale'
  return { id: id as FeedState['id'], items, status: value.status as FeedState['status'], updatedTime: timestamp(value.updatedTime), checkedTime: timestamp(value.checkedTime), health, error: typeof value.error === 'string' ? value.error : undefined, kind: value.kind === 'ranked' || value.kind === 'feed' ? value.kind : undefined }
}
export function parseSnapshot(value: unknown): Snapshot | null {
  if (!record(value) || value.version !== 1 || !record(value.feeds)) return null
  const feeds: Snapshot['feeds'] = {}
  for (const [id, data] of Object.entries(value.feeds)) {
    const feed = parseFeed(data, id)
    if (!feed) return null
    feeds[id] = feed
  }
  const previous: NonNullable<Snapshot['previous']> = {}
  if (record(value.previous)) for (const [id, rows] of Object.entries(value.previous)) {
    if (Array.isArray(rows)) previous[id] = rows.filter(row => record(row) && typeof row.title === 'string' && typeof row.url === 'string' && safeUrl(row.url) && typeof row.rank === 'number' && row.rank > 0).map(row => ({ title: String(row.title), url: String(row.url), rank: Number(row.rank) }))
  }
  return { version: 1, feeds, generatedAt: timestamp(value.generatedAt), previous }
}
export function parseSaved(value: unknown): Saved[] | null {
  if (!Array.isArray(value)) return null
  const result: Saved[] = []
  for (const row of value) {
    const item = parseItem(row)
    if (item && record(row) && typeof row.source === 'string' && !result.some(entry => entry.url === item.url)) result.push({ ...item, source: row.source, savedAt: timestamp(row.savedAt) })
  }
  return result
}

export function parsePush(allowedBoards: readonly string[], allowedSections: readonly string[]) {
  const boards = new Set(allowedBoards)
  const sections = new Set(allowedSections)
  return (value: unknown): PushPreferences | null => {
    if (!record(value) || !Array.isArray(value.boards) || !Array.isArray(value.sections)) return null
    return {
      boards: [...new Set(value.boards.filter((id): id is string => typeof id === 'string' && boards.has(id)))],
      sections: [...new Set(value.sections.filter((id): id is string => typeof id === 'string' && sections.has(id)))],
    }
  }
}

