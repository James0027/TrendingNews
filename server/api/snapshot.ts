import { catalog } from '@shared/dashboard'
import { collectFeed } from '#/utils/feed-service'
export default defineEventHandler(async event => {
  const requested = String(getQuery(event).ids ?? '').split(',').filter(Boolean)
  const ids = requested.filter(id => catalog.some(source => source.id === id)).slice(0, 16)
  if (!ids.length) throw createError({ statusCode: 400, message: 'Choose valid source ids' })
  const feeds: Record<string, Awaited<ReturnType<typeof collectFeed>>> = {}
  let cursor = 0
  await Promise.all(Array.from({ length: Math.min(4, ids.length) }, async () => { while (cursor < ids.length) { const id = ids[cursor++]; feeds[id] = await collectFeed(id) } }))
  setHeader(event, 'Cache-Control', 'public, max-age=60')
  return { version: 1, generatedAt: Date.now(), feeds }
})
