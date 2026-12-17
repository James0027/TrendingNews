import { Buffer } from "node:buffer"
import { createServer } from "node:http"
import { access, readFile, stat } from "node:fs/promises"
import { extname, resolve, sep } from "node:path"
import process from "node:process"
import { pathToFileURL } from "node:url"
import * as taxonomy from "../shared/content-taxonomy-data.js"

const root = resolve(import.meta.dirname, "..")
const outputDir = resolve(root, "dist-static")
const MIN_FRESH_SOURCES = 10
const MIN_FRESH_ITEMS = 100
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
}
const sourceConfig = JSON.parse(await readFile(resolve(root, "shared/sources.json"), "utf8"))
const activeIds = Object.entries(sourceConfig)
  .filter(([, source]) => !source.redirect && source.disable !== true)
  .map(([id]) => id)
const facetAudit = taxonomy.validateTaxonomyFacets(sourceConfig)
if (facetAudit.errors.length) throw new Error(`Taxonomy facets are invalid: ${facetAudit.errors.join("; ")}`)
if (facetAudit.activeIds.length !== activeIds.length) throw new Error("Taxonomy facet audit and active source list disagree")
const sectionIds = new Set(taxonomy.taxonomySectionIds)

const record = value => !!value && typeof value === "object" && !Array.isArray(value)
function localPath(value) {
  try {
    const url = new URL(value, "http://127.0.0.1/")
    return url.origin === "http://127.0.0.1" ? decodeURIComponent(url.pathname) : undefined
  } catch {
    return undefined
  }
}

function outputFile(pathname) {
  const decoded = pathname === "/" ? "/index.html" : pathname
  const target = resolve(outputDir, `.${decoded}`)
  if (target !== outputDir && !target.startsWith(`${outputDir}${sep}`)) throw new Error(`Refusing path outside dist-static: ${pathname}`)
  return target
}

async function readSnapshot() {
  const file = resolve(outputDir, "data/live.json")
  const raw = await readFile(file, "utf8")
  let snapshot
  try {
    snapshot = JSON.parse(raw)
  } catch (error) {
    throw new Error(`dist-static/data/live.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (!record(snapshot)) throw new Error("Snapshot root must be an object")
  if (snapshot.version !== 1) throw new Error("Snapshot version must equal 1")
  if (!Number.isFinite(snapshot.generatedAt) || snapshot.generatedAt <= 0) throw new Error("Snapshot generatedAt must be a positive timestamp")
  if (!record(snapshot.feeds)) throw new Error("Snapshot feeds must be an object")

  const feeds = Object.entries(snapshot.feeds)
  const missingActive = activeIds.filter(id => !Object.hasOwn(snapshot.feeds, id))
  if (missingActive.length) throw new Error(`Snapshot is missing active sources: ${missingActive.join(", ")}`)
  const invalid = feeds.filter(([, feed]) => !record(feed) || !Array.isArray(feed.items)).map(([id]) => id)
  if (invalid.length) throw new Error(`Invalid feed records: ${invalid.join(", ")}`)
  const fresh = feeds.filter(([, feed]) => feed.health === "fresh")
  const freshItems = fresh.reduce((total, [, feed]) => total + feed.items.length, 0)
  const totalItems = feeds.reduce((total, [, feed]) => total + feed.items.length, 0)
  if (fresh.length < MIN_FRESH_SOURCES) throw new Error(`Only ${fresh.length} fresh sources; need at least ${MIN_FRESH_SOURCES}`)
  if (freshItems < MIN_FRESH_ITEMS) throw new Error(`Only ${freshItems} fresh items; need at least ${MIN_FRESH_ITEMS}`)

  return {
    bytes: Buffer.byteLength(raw),
    generatedAt: snapshot.generatedAt,
    generatedAtIso: new Date(snapshot.generatedAt).toISOString(),
    feeds: feeds.length,
    freshSources: fresh.length,
    staleSources: feeds.filter(([, feed]) => feed.health === "stale").length,
    unavailableSources: feeds.filter(([, feed]) => feed.health === "unavailable").length,
    items: totalItems,
    freshItems,
    activeSources: activeIds.length,
    platforms: new Set(activeIds.map(id => taxonomy.getSourceMetaForSource(id, sourceConfig[id]).platformId)).size,
    minimum: { freshSources: MIN_FRESH_SOURCES, freshItems: MIN_FRESH_ITEMS },
  }
}

async function verifyApiSurface() {
  const routes = [
    "api/article.js",
    "api/digest/config.js",
    "api/digest/subscribe.js",
    "api/digest/confirm.js",
    "api/digest/unsubscribe.js",
    "api/digest/test.js",
    "api/cron/digest.js",
  ]
  const missing = []
  for (const route of routes) {
    try {
      await access(resolve(root, route))
      const module = await import(pathToFileURL(resolve(root, route)).href)
      if (typeof module.default !== "function") throw new Error("route has no default handler")
    } catch {
      missing.push(route)
    }
  }
  if (missing.length) throw new Error(`Missing API functions: ${missing.join(", ")}`)

  const vercel = JSON.parse(await readFile(resolve(root, "vercel.json"), "utf8"))
  if (!record(vercel.functions) || !Object.hasOwn(vercel.functions, "api/**/*.js")) {
    throw new Error("vercel.json must configure api/**/*.js functions")
  }
  const functionConfig = vercel.functions["api/**/*.js"]
  const includeFiles = Array.isArray(functionConfig.includeFiles)
    ? functionConfig.includeFiles
    : [functionConfig.includeFiles]
  if (!includeFiles.some(value => (
    typeof value === "string"
    && value.split(",").some(pattern => pattern.trim() === "shared/sources.json")
  ))) {
    throw new Error("vercel.json must include shared/sources.json in the api function bundle")
  }
  const cron = Array.isArray(vercel.crons)
    ? vercel.crons.find(entry => entry?.path === "/api/cron/digest")
    : undefined
  if (cron?.schedule !== "0 1 * * *") throw new Error("vercel.json must schedule /api/cron/digest at 01:00 UTC")
  const apiNoStore = Array.isArray(vercel.headers)
    ? vercel.headers.find(entry => entry?.source === "/api/(.*)")
    : undefined
  if (!apiNoStore?.headers?.some(header => header?.key === "Cache-Control" && header?.value === "no-store")) {
    throw new Error("vercel.json must set Cache-Control: no-store for /api/*")
  }
  const invalid = activeIds.filter((id) => {
    const meta = taxonomy.getSourceMetaForSource(id, sourceConfig[id])
    return !meta.platformId || !meta.platformName || !meta.boardLabel || !sectionIds.has(meta.section)
  })
  if (invalid.length) throw new Error(`Sources missing taxonomy metadata: ${invalid.join(", ")}`)
  const emptySections = taxonomy.taxonomySectionIds.filter(section => !activeIds.some(id => (
    taxonomy.getSourceMetaForSource(id, sourceConfig[id]).section === section
  )))
  if (emptySections.length) throw new Error(`Taxonomy sections without active sources: ${emptySections.join(", ")}`)
  return { routes, cron: cron.schedule, apiCache: "no-store", activeSources: activeIds.length }
}

function htmlReferences(html) {
  const references = new Set()
  for (const match of html.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)) {
    const pathname = localPath(match[1])
    if (pathname) references.add(pathname)
  }
  return [...references]
}

function cssReferences(css, stylesheetPath) {
  const references = new Set()
  const base = new URL(stylesheetPath, "http://127.0.0.1/")
  for (const match of css.matchAll(/url\(\s*(?:["']([^"']+)["']|([^)'"\s]+))\s*\)/gi)) {
    const value = match[1] ?? match[2]
    if (!value || value.startsWith("data:") || value.startsWith("#")) continue
    const pathname = localPath(new URL(value, base).href)
    if (pathname) references.add(pathname)
  }
  return [...references]
}

async function checkFiles(paths) {
  const missing = []
  for (const pathname of paths) {
    try {
      await access(outputFile(pathname))
    } catch {
      missing.push(pathname)
    }
  }
  return missing
}

function contentType(pathname) {
  return MIME_TYPES[extname(pathname).toLowerCase()] ?? "application/octet-stream"
}

async function startStaticServer() {
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://127.0.0.1")
      const file = outputFile(url.pathname)
      const info = await stat(file)
      if (!info.isFile()) throw new Error("not a file")
      const body = await readFile(file)
      response.writeHead(200, {
        "Content-Type": contentType(file),
        "Content-Length": body.length,
        "Cache-Control": "no-store",
      })
      response.end(body)
    } catch {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" })
      response.end("Not found")
    }
  })
  await new Promise((resolvePromise, reject) => {
    server.once("error", reject)
    server.listen(0, "127.0.0.1", resolvePromise)
  })
  const address = server.address()
  if (typeof address !== "object" || !address) throw new Error("Static verifier server did not bind a port")
  return { server, origin: `http://127.0.0.1:${address.port}` }
}

async function smoke(origin, pathname, contentTypeMatcher) {
  const response = await fetch(origin + pathname, { signal: AbortSignal.timeout(5_000) })
  const body = await response.arrayBuffer()
  const type = response.headers.get("content-type") ?? ""
  const result = {
    path: pathname,
    status: response.status,
    contentType: type,
    bytes: body.byteLength,
    ok: response.status === 200 && contentTypeMatcher(type) && body.byteLength > 0,
  }
  if (!result.ok) throw new Error(`Static smoke check failed for ${pathname}: HTTP ${result.status}, Content-Type ${type || "(missing)"}, ${body.byteLength} bytes`)
  return result
}

async function main() {
  const htmlPath = resolve(outputDir, "index.html")
  await access(htmlPath)
  await access(resolve(outputDir, "data/live.json"))
  const snapshot = await readSnapshot()
  const api = await verifyApiSurface()
  const html = await readFile(htmlPath, "utf8")
  if (!/<title>[^<]*TrendingNews[^<]*<\/title>/i.test(html)) throw new Error("index.html does not contain the TrendingNews title")

  const references = htmlReferences(html)
  const missing = await checkFiles(references)
  if (missing.length) throw new Error(`index.html references missing local files: ${missing.join(", ")}`)

  const javascript = references.find(pathname => extname(pathname).toLowerCase() === ".js")
  const stylesheet = references.find(pathname => extname(pathname).toLowerCase() === ".css")
  if (!javascript) throw new Error("index.html does not reference a local JavaScript bundle")
  if (!stylesheet) throw new Error("index.html does not reference a local stylesheet")

  const css = await readFile(outputFile(stylesheet), "utf8")
  const nestedReferences = cssReferences(css, stylesheet)
  const missingNested = await checkFiles(nestedReferences)
  if (missingNested.length) throw new Error(`Stylesheet references missing local files: ${missingNested.join(", ")}`)

  const { server, origin } = await startStaticServer()
  let smokeResults
  try {
    smokeResults = await Promise.all([
      smoke(origin, "/", type => type.startsWith("text/html")),
      smoke(origin, "/data/live.json", type => type.startsWith("application/json")),
      smoke(origin, javascript, type => /^(?:text|application)\/javascript/.test(type)),
      smoke(origin, stylesheet, type => type.startsWith("text/css")),
    ])
  } finally {
    await new Promise(resolvePromise => server.close(resolvePromise))
  }

  const summary = {
    outputDir,
    snapshot,
    api,
    indexHtml: {
      bytes: Buffer.byteLength(html),
      localReferences: references.length,
      nestedLocalReferences: nestedReferences.length,
      missing: [],
    },
    smoke: smokeResults,
    passed: true,
  }
  console.log(JSON.stringify(summary, null, 2))
}

try {
  await main()
} catch (error) {
  console.error(`[verify-vercel] FAILED: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
}
