import type { NewsItem } from '@shared/types'
import type { FeedState } from '@shared/dashboard'
export type Store = { get: (id: string) => Promise<{ updated: number; items: NewsItem[] } | undefined>; set: (id: string, items: NewsItem[]) => Promise<unknown> }
export function createCollector(store: Store, clock = Date.now) {
  const pending = new Map<string, Promise<FeedState>>()
  const failures = new Map<string, { retryAt: number; count: number }>()
  return async function collect(id: string, interval: number, getter: () => Promise<NewsItem[]>): Promise<FeedState> {
    const active = pending.get(id)
    if (active) return active
    const task = (async (): Promise<FeedState> => {
      const now = clock()
      const old = await store.get(id)
      const cache = (health: FeedState['health'], error?: string): FeedState => ({ id: id as FeedState['id'], status: 'cache', updatedTime: old?.updated ?? 0, checkedTime: now, items: old?.items ?? [], health, error })
      if (old && now - old.updated < interval) return cache('fresh')
      if ((failures.get(id)?.retryAt ?? 0) > now) return cache(old ? 'stale' : 'unavailable', '来源暂时不可用，稍后自动重试')
      try {
        const items = (await getter()).filter(item => typeof item.title === 'string' && item.title.trim() && /^https?:\/\//i.test(item.url)).slice(0, 40)
        if (!items.length) throw new Error('Empty result')
        await store.set(id, items)
        failures.delete(id)
        return { id: id as FeedState['id'], status: 'success', updatedTime: clock(), checkedTime: clock(), health: 'fresh', items }
      } catch (error) {
        const detail = error instanceof Error ? error.message.replace(/https?:\/\/\S+/g, '[upstream]') : 'unknown failure'
        console.warn(`source ${id} unavailable: ${detail}`)
        const count = (failures.get(id)?.count ?? 0) + 1
        failures.set(id, { count, retryAt: clock() + Math.min(30 * 60_000, 60_000 * 2 ** (count - 1)) })
        const message = old?.items.length
          ? `采集失败，保留上次成功内容（${detail}）`
          : `采集失败（${detail}）`
        return cache(old ? 'stale' : 'unavailable', message)
      }
    })()
    pending.set(id, task)
    try { return await task } finally { pending.delete(id) }
  }
}
