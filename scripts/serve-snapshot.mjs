import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
// Standalone compatibility bridge: TrendRadar reads durable website snapshots without recrawling platforms.
const snapshotPath = resolve(import.meta.dirname, '../public/data/live.json')
const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://127.0.0.1')
  if (url.pathname !== '/api/s') { response.writeHead(404); response.end(); return }
  try {
    const snapshot = JSON.parse(await readFile(snapshotPath, 'utf8'))
    const feed = snapshot.feeds[url.searchParams.get('id') ?? '']
    if (!feed?.items?.length) { response.writeHead(503, { 'Content-Type': 'application/json' }); response.end(JSON.stringify({ error: 'No successful snapshot for source' })); return }
    response.writeHead(200, { 'Content-Type': 'application/json' }); response.end(JSON.stringify({ ...feed, status: 'cache' }))
  } catch { response.writeHead(503); response.end() }
})
server.listen(Number(process.env.SNAPSHOT_PORT ?? 3001), '127.0.0.1', () => console.log('Snapshot compatibility API listening on http://127.0.0.1:'+String(process.env.SNAPSHOT_PORT ?? 3001)))
