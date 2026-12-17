import { useCallback, useEffect, useRef, useState } from 'react'
import { catalog } from '@shared/dashboard'
import type { FeedState, Snapshot } from '@shared/dashboard'
import { parseFeed, parseSnapshot, readStored } from '../components/dashboard/storage'

const base = import.meta.env.BASE_URL
const configuredRemote = import.meta.env.VITE_SNAPSHOT_URL as string | undefined
const remote = configuredRemote === '/data/live.json' ? `${base}data/live.json` : configuredRemote

function retainSuccessful(old: FeedState | undefined, next: FeedState): FeedState {
  if (old?.items.length && !next.items.length) return { ...old, health: 'stale', checkedTime: next.checkedTime || Date.now(), error: next.error || '本次未取得有效内容，保留上次成功内容。' }
  return next
}

export function useDashboardData() {
  const [initial] = useState(() => readStored<Snapshot | null>('tn:snapshot:v1', null, parseSnapshot))
  const [snapshot, setSnapshot] = useState(initial.value)
  const [storageWarning, setStorageWarning] = useState(initial.warning)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const controller = useRef<AbortController | null>(null)
  const mounted = useRef(true)
  const snapshotRef = useRef(snapshot)
  const publish = useCallback((value: Snapshot) => {
    snapshotRef.current = value
    setSnapshot(value)
    try { localStorage.setItem('tn:snapshot:v1', JSON.stringify(value)); setStorageWarning('') }
    catch { setStorageWarning('当前内容已更新，但未能缓存到浏览器。关闭页面后可能无法离线阅读。') }
  }, [])
  const refresh = useCallback(async () => {
    controller.current?.abort()
    const control = new AbortController()
    controller.current = control
    setLoading(true); setError('')
    const active = () => mounted.current && !control.signal.aborted
    try {
      if (remote) {
        const response = await fetch(remote, { signal: control.signal, cache: 'no-cache' })
        if (!response.ok) throw new Error('snapshot unavailable')
        const data = parseSnapshot(await response.json())
        if (!data) throw new Error('invalid snapshot')
        const merged = { ...data.feeds }
        for (const [id, old] of Object.entries(snapshotRef.current?.feeds ?? {})) {
          merged[id] = merged[id] ? retainSuccessful(old, merged[id]) : { ...old, health: 'stale', error: '本次快照未包含该来源，保留上次内容。' }
        }
        if (active()) publish({ ...data, feeds: merged })
      } else {
        let initialSnapshot: Snapshot | null = null
        try {
          const response = await fetch(`${base}data/live.json`, { signal: control.signal })
          if (response.ok) initialSnapshot = parseSnapshot(await response.json())
        } catch { if (control.signal.aborted) return }
        if (!snapshotRef.current && initialSnapshot && active()) publish(initialSnapshot)
        const ids = catalog.map(source => source.id)
        const previousSnapshot = snapshotRef.current
        const next: Record<string, FeedState> = { ...(previousSnapshot?.feeds ?? {}) }
        let cursor = 0
        let failures = 0
        await Promise.all(Array.from({ length: Math.min(4, ids.length) }, async () => {
          while (cursor < ids.length && !control.signal.aborted) {
            const id = ids[cursor++]
            try {
              const response = await fetch(`/api/s?id=${encodeURIComponent(id)}`, { signal: control.signal })
              if (!response.ok) throw new Error('source unavailable')
              const feed = parseFeed(await response.json(), id)
              if (!feed) throw new Error('invalid source')
              next[id] = retainSuccessful(next[id], feed)
              if (feed.health !== 'fresh') failures++
            } catch {
              if (control.signal.aborted) return
              failures++
              next[id] = { ...(next[id] ?? { id: id as FeedState['id'], items: [], status: 'cache', updatedTime: 0 }), health: next[id]?.items.length ? 'stale' : 'unavailable', checkedTime: Date.now(), error: '暂时无法连接来源，保留已有内容。' }
            }
            if (active()) publish({ version: 1, generatedAt: Date.now(), feeds: { ...next }, previous: previousSnapshot?.previous })
          }
        }))
        if (failures && active()) setError(`${failures} 个来源本次未取得新内容，已保留可用历史内容。`)
      }
    } catch { if (active()) setError('检查更新失败，已保留上次内容。请稍后重试。') }
    finally { if (active() && controller.current === control) setLoading(false) }
  }, [publish])
  useEffect(() => {
    mounted.current = true
    void refresh()
    const timer = setInterval(() => { if (!document.hidden) void refresh() }, 5 * 60_000)
    return () => { mounted.current = false; controller.current?.abort(); clearInterval(timer) }
  }, [refresh])
  return { snapshot, loading, error, storageWarning, refresh, staticMode: !!remote }
}
