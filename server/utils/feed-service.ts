import { getters } from '#/getters'
import { getCacheTable } from '#/database/cache'
import { createCollector } from './collector'
import sources from '@shared/sources'
import type { SourceID } from '@shared/types'
import { requestSignal } from './fetch'
let collector: Promise<ReturnType<typeof createCollector>> | undefined
export async function collectFeed(input: string) {
  let id = input as SourceID
  if (sources[id]?.redirect) id = sources[id].redirect!
  if (!sources[id] || !getters[id]) throw createError({ statusCode: 400, message: 'Unknown source' })
  if (!collector) {
    collector = (async () => {
      const cache = await getCacheTable()
      if (!cache) throw createError({ statusCode: 503, message: 'Persistent snapshot storage unavailable' })
      return createCollector(cache)
    })().catch(error => { collector = undefined; throw error })
  }
  const feed = await (await collector)(id, Math.max(120_000, sources[id].interval), () => requestSignal.run(AbortSignal.timeout(25_000), getters[id]))
  return { ...feed, kind: (id === 'producthunt' ? !!process.env.PRODUCTHUNT_API_TOKEN : sources[id].type === 'hottest') ? 'ranked' as const : 'feed' as const }
}
