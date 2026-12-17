import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { resolve } from "node:path"
import process from "node:process"
import * as taxonomy from "../shared/content-taxonomy-data.js"

const root = resolve(import.meta.dirname, "..")
const sources = JSON.parse(await readFile(resolve(root, "shared/sources.json"), "utf8"))
const target = resolve(root, process.env.SNAPSHOT_PATH ?? "public/data/live.json")
let previous
try {
  previous = JSON.parse(await readFile(target, "utf8"))
} catch { /* first collection */ }
const feeds = { ...(previous?.feeds ?? {}) }
const previousRanks = Object.fromEntries(Object.entries(feeds).map(([id, feed]) => [id, feed.items.map((item, index) => ({ title: item.title, url: item.url, rank: index + 1 }))]))
const ids = Object.entries(sources).filter(([, source]) => !source.redirect && source.disable !== true).map(([id]) => id)
if (!ids.length) throw new Error("No active sources configured")
const facetAudit = taxonomy.validateTaxonomyFacets(sources)
if (facetAudit.errors.length) throw new Error(`Taxonomy facets are invalid: ${facetAudit.errors.join("; ")}`)
if (facetAudit.activeIds.length !== ids.length) throw new Error("Taxonomy facet audit and active source list disagree")
const sectionIds = new Set(taxonomy.taxonomySectionIds)
const missingTaxonomy = ids.filter((id) => {
  const meta = taxonomy.getSourceMetaForSource(id, sources[id])
  return !meta.platformId || !meta.platformName || !meta.boardLabel || !sectionIds.has(meta.section)
})
if (missingTaxonomy.length) throw new Error(`Sources missing taxonomy metadata: ${missingTaxonomy.join(", ")}`)
const emptySections = taxonomy.taxonomySectionIds.filter(section =>
  !ids.some(id => taxonomy.getSourceMetaForSource(id, sources[id]).section === section),
)
if (emptySections.length) throw new Error(`Taxonomy sections without active sources: ${emptySections.join(", ")}`)
let cursor = 0
const origin = process.env.COLLECT_ORIGIN ?? "http://127.0.0.1:3000"
const sectionCount = new Set(ids.map(id => taxonomy.getSourceMetaForSource(id, sources[id]).section)).size
const failureDetail = (value) => {
  const detail = value instanceof Error ? value.message : String(value ?? "unknown failure")
  return detail.replace(/https?:\/\/\S+/g, "[upstream]").slice(0, 160)
}
console.log(`[collect] ${ids.length} active sources across ${sectionCount} sections from shared/sources.json`)
await Promise.all(Array.from({ length: 5 }, async () => {
  while (cursor < ids.length) {
    const id = ids[cursor++]
    try {
      const response = await fetch(`${origin}/api/s?id=${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(35000) })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const result = await response.json()
      if (!Array.isArray(result.items)) throw new Error("Invalid feed")
      // CI hosts are ephemeral: preserve the durable previous success even if this run fails.
      feeds[id] = result.items.length ? result : {
        ...(feeds[id] ?? result),
        checkedTime: Date.now(),
        health: feeds[id]?.items.length ? "stale" : "unavailable",
        error: result.error ?? "接口返回空结果",
      }
    } catch (error) {
      const detail = failureDetail(error)
      feeds[id] = {
        ...(feeds[id] ?? { id, items: [], status: "cache", updatedTime: 0 }),
        health: feeds[id]?.items.length ? "stale" : "unavailable",
        checkedTime: Date.now(),
        error: feeds[id]?.items.length ? `本次后台采集失败：${detail}，保留上次成功内容` : `本次后台采集失败：${detail}`,
      }
    }
    console.log(`${id}: ${feeds[id].health} (${feeds[id].items.length})`)
  }
}))
const snapshot = {
  version: 1,
  generatedAt: Date.now(),
  feeds,
  previous: previousRanks,
}
const good = ids.filter(id => feeds[id]?.health === "fresh").length
const unavailable = ids.filter(id => feeds[id]?.health === "unavailable").length
if (!good) throw new Error("No successful sources; retaining the previous snapshot")
await mkdir(resolve(target, ".."), { recursive: true })
await writeFile(`${target}.tmp`, JSON.stringify(snapshot))
await rename(`${target}.tmp`, target)
const historyFile = resolve(target, "..", "history.json")
let history = []
try {
  history = JSON.parse(await readFile(historyFile, "utf8"))
} catch {}
history.push({
  generatedAt: snapshot.generatedAt,
  successful: good,
  total: ids.length,
  items: ids.reduce((total, id) => total + (feeds[id]?.items?.length ?? 0), 0),
})
await writeFile(`${historyFile}.tmp`, JSON.stringify(history.slice(-336)))
await rename(`${historyFile}.tmp`, historyFile)
console.log(JSON.stringify({ successful: good, unavailable, total: ids.length, items: history.at(-1).items, target }))
