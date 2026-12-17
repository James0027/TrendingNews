import { spawn } from "node:child_process"
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { createServer } from "node:net"
import { resolve } from "node:path"
import process from "node:process"
import * as taxonomy from "../shared/content-taxonomy-data.js"

const root = resolve(import.meta.dirname, "..")
const startedAtMs = Date.now()
const startedAt = new Date(startedAtMs).toISOString()
const snapshotPath = resolve(root, "public/data/live.json")
const historyPath = resolve(root, "public/data/history.json")
const staticDir = resolve(root, "dist-static")
const serverEntry = resolve(root, "dist/output/server/index.mjs")
const collectScript = resolve(root, "scripts/collect.mjs")
const verifyScript = resolve(root, "scripts/verify-vercel-output.mjs")
const sourceConfig = JSON.parse(await readFile(resolve(root, "shared/sources.json"), "utf8"))
const activeIds = Object.entries(sourceConfig)
  .filter(([, source]) => !source.redirect && source.disable !== true)
  .map(([id]) => id)
const facetAudit = taxonomy.validateTaxonomyFacets(sourceConfig)
if (facetAudit.errors.length) throw new Error(`Taxonomy facets are invalid: ${facetAudit.errors.join("; ")}`)
if (facetAudit.activeIds.length !== activeIds.length) throw new Error("Taxonomy facet audit and active source list disagree")
const sectionIds = new Set(taxonomy.taxonomySectionIds)
const invalidTaxonomy = activeIds.filter((id) => {
  const meta = taxonomy.getSourceMetaForSource(id, sourceConfig[id])
  return !meta.platformId || !meta.platformName || !meta.boardLabel || !sectionIds.has(meta.section)
})
if (invalidTaxonomy.length) throw new Error(`Sources missing taxonomy metadata: ${invalidTaxonomy.join(", ")}`)
const emptySections = taxonomy.taxonomySectionIds.filter(section => !activeIds.some(id => (
  taxonomy.getSourceMetaForSource(id, sourceConfig[id]).section === section
)))
if (emptySections.length) throw new Error(`Taxonomy sections without active sources: ${emptySections.join(", ")}`)

const MIN_FRESH_SOURCES = 10
const MIN_FRESH_ITEMS = 100
const HOST = "127.0.0.1"
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm"
const npmCli = process.env.npm_execpath && /\.[cm]?js$/.test(process.env.npm_execpath) ? process.env.npm_execpath : undefined
const evidenceDir = readArgument("--evidence-dir")
let server
let stopping = false

function readArgument(name) {
  const index = process.argv.indexOf(name)
  if (index === -1) return undefined
  const value = process.argv[index + 1]
  if (!value || value.startsWith("--")) throw new Error(`${name} requires a path`)
  return resolve(root, value)
}

function buildEnvironment(extra = {}) {
  const env = { ...process.env, ...extra }
  delete env.VERCEL
  delete env.VERCEL_ENV
  delete env.VERCEL_URL
  delete env.CF_PAGES
  delete env.BUN
  return env
}

async function findFreePort() {
  const configured = process.env.VERCEL_BUILD_PORT
  if (configured) {
    const port = Number(configured)
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("VERCEL_BUILD_PORT must be a valid TCP port")
    return port
  }
  const probe = createServer()
  await new Promise((resolvePromise, reject) => {
    probe.once("error", reject)
    probe.listen(0, HOST, resolvePromise)
  })
  const address = probe.address()
  const port = typeof address === "object" && address ? address.port : 0
  await new Promise(resolvePromise => probe.close(resolvePromise))
  if (!port) throw new Error("Could not reserve a local port for the build server")
  return port
}

function run(command, args, env, label, useShell = false) {
  console.log(`\n[vercel-build] ${label}: ${command} ${args.join(" ")}`)
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {
      cwd: root,
      env,
      stdio: "inherit",
      shell: useShell,
    })
    child.once("error", reject)
    child.once("exit", (code, signal) => {
      if (code === 0) resolvePromise()
      else reject(new Error(`${label} failed (${signal ? `signal ${signal}` : `exit ${code}`})`))
    })
  })
}

function runNpm(args, env, label) {
  if (npmCli) return run(process.execPath, [npmCli, ...args], env, label)
  return run(npmCommand, args, env, label, process.platform === "win32")
}

function startServer(env, port) {
  console.log(`\n[vercel-build] Start Node server on http://${HOST}:${port}`)
  const child = spawn(process.execPath, [serverEntry], {
    cwd: root,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  })
  child.stdout.on("data", chunk => process.stdout.write(`[server] ${chunk}`))
  child.stderr.on("data", chunk => process.stderr.write(`[server] ${chunk}`))
  return child
}

const delay = milliseconds => new Promise(resolvePromise => setTimeout(resolvePromise, milliseconds))

async function waitForApi(origin, child) {
  const deadline = Date.now() + 60_000
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Node server exited before the API became available (exit ${child.exitCode})`)
    try {
      const response = await fetch(`${origin}/api/snapshot`, { signal: AbortSignal.timeout(2_000) })
      if (response.status === 200 || response.status === 400) return
      throw new Error(`API readiness returned HTTP ${response.status}`)
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("API readiness returned")) throw error
      await delay(500)
    }
  }
  throw new Error("Timed out waiting for the Node API to become available")
}

async function stopServer() {
  const child = server
  if (!child || child.exitCode !== null) return
  console.log("\n[vercel-build] Stop Node server")
  child.kill("SIGTERM")
  const exited = await Promise.race([
    new Promise(resolvePromise => child.once("exit", () => resolvePromise(true))),
    delay(5_000).then(() => false),
  ])
  if (exited) return
  if (process.platform === "win32" && child.pid) {
    await new Promise((resolvePromise, reject) => {
      const killer = spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" })
      killer.once("error", reject)
      killer.once("exit", code => code === 0 ? resolvePromise() : reject(new Error(`taskkill exited ${code}`)))
    })
  } else {
    child.kill("SIGKILL")
  }
}

async function shutdownForSignal(signal) {
  if (stopping) return
  stopping = true
  try {
    await stopServer()
  } finally {
    process.exit(signal === "SIGINT" ? 130 : 143)
  }
}

process.once("SIGINT", () => {
  void shutdownForSignal("SIGINT")
})
process.once("SIGTERM", () => {
  void shutdownForSignal("SIGTERM")
})

function record(value) {
  return !!value && typeof value === "object" && !Array.isArray(value)
}

function validateSnapshot(snapshot) {
  const errors = []
  if (!record(snapshot)) throw new Error("Snapshot root must be an object")
  if (snapshot.version !== 1) errors.push("version must equal 1")
  if (!Number.isFinite(snapshot.generatedAt)) errors.push("generatedAt must be a finite timestamp")
  else if (snapshot.generatedAt < startedAtMs) errors.push("generatedAt predates this build")
  if (!record(snapshot.feeds)) errors.push("feeds must be an object")
  if (errors.length) throw new Error(`Snapshot validation failed: ${errors.join("; ")}`)

  const feeds = Object.entries(snapshot.feeds)
  const missing = activeIds.filter(id => !Object.hasOwn(snapshot.feeds, id))
  if (missing.length) throw new Error(`Snapshot is missing active sources: ${missing.join(", ")}`)

  const invalid = feeds.filter(([, feed]) => (
    !record(feed)
    || !Array.isArray(feed.items)
    || !["success", "cache"].includes(String(feed.status))
    || !["fresh", "stale", "unavailable"].includes(feed.health)
    || !feed.items.every(item => record(item) && typeof item.title === "string" && item.title.trim() && typeof item.url === "string" && /^https?:\/\//i.test(item.url))
  )).map(([id]) => id)
  if (invalid.length) throw new Error(`Snapshot contains invalid feed records: ${invalid.join(", ")}`)

  const fresh = feeds.filter(([, feed]) => feed.health === "fresh")
  const freshItems = fresh.reduce((total, [, feed]) => total + feed.items.length, 0)
  const allItems = feeds.reduce((total, [, feed]) => total + feed.items.length, 0)
  const stale = feeds.filter(([, feed]) => feed.health === "stale").length
  const unavailable = feeds.filter(([, feed]) => feed.health === "unavailable").length
  if (fresh.length < MIN_FRESH_SOURCES) throw new Error(`Only ${fresh.length} fresh sources; need at least ${MIN_FRESH_SOURCES}`)
  if (freshItems < MIN_FRESH_ITEMS) throw new Error(`Only ${freshItems} fresh items; need at least ${MIN_FRESH_ITEMS}`)

  return {
    version: snapshot.version,
    generatedAt: snapshot.generatedAt,
    generatedAtIso: new Date(snapshot.generatedAt).toISOString(),
    feeds: feeds.length,
    activeSources: activeIds.length,
    freshSources: fresh.length,
    staleSources: stale,
    unavailableSources: unavailable,
    platforms: new Set(activeIds.map(id => taxonomy.getSourceMetaForSource(id, sourceConfig[id]).platformId)).size,
    items: allItems,
    freshItems,
    minimum: { freshSources: MIN_FRESH_SOURCES, freshItems: MIN_FRESH_ITEMS },
  }
}

async function writeEvidence(name, value) {
  if (!evidenceDir) return
  await mkdir(evidenceDir, { recursive: true })
  await writeFile(resolve(evidenceDir, name), `${JSON.stringify(value, null, 2)}\n`)
}

async function main() {
  const port = await findFreePort()
  const origin = `http://${HOST}:${port}`
  const summary = {
    startedAt,
    startedAtMs,
    node: process.version,
    platform: process.platform,
    host: HOST,
    port,
    thresholds: { freshSources: MIN_FRESH_SOURCES, freshItems: MIN_FRESH_ITEMS },
    apiRoutes: [
      "api/article.js",
      "api/digest/config.js",
      "api/digest/subscribe.js",
      "api/digest/confirm.js",
      "api/digest/unsubscribe.js",
      "api/digest/test.js",
      "api/cron/digest.js",
    ],
  }
  console.log(`[vercel-build] Build started at ${startedAt}; ${activeIds.length} active sources`)

  try {
    await runNpm(["run", "build"], buildEnvironment({
      NODE_ENV: "production",
      NITRO_PRESET: "node-server",
    }), "Build Node server")

    console.log("\n[vercel-build] Discard the host snapshot file; the collection API supplies this build's snapshot")
    await Promise.all([
      rm(snapshotPath, { force: true }),
      rm(`${snapshotPath}.tmp`, { force: true }),
      rm(historyPath, { force: true }),
      rm(`${historyPath}.tmp`, { force: true }),
    ])

    const serverEnv = buildEnvironment({
      NODE_ENV: "production",
      HOST,
      NITRO_HOST: HOST,
      PORT: String(port),
      NITRO_PORT: String(port),
      COLLECT_ORIGIN: origin,
      SNAPSHOT_PATH: snapshotPath,
    })
    server = startServer(serverEnv, port)
    await waitForApi(origin, server)
    console.log("[vercel-build] API is ready")

    await run(process.execPath, [collectScript], serverEnv, "Collect build snapshot")
    await stopServer()
    server = undefined

    const snapshot = JSON.parse(await readFile(snapshotPath, "utf8"))
    summary.snapshot = validateSnapshot(snapshot)
    console.log(`[vercel-build] Snapshot: ${JSON.stringify(summary.snapshot)}`)

    await runNpm(["run", "build:static"], buildEnvironment({
      NODE_ENV: "production",
      BASE_PATH: "/",
      VITE_SNAPSHOT_URL: "/data/live.json",
    }), "Build static output")
    await Promise.all([
      access(resolve(staticDir, "index.html")),
      access(resolve(staticDir, "data/live.json")),
    ])
    summary.requiredOutput = ["dist-static/index.html", "dist-static/data/live.json"]

    await run(process.execPath, [verifyScript], buildEnvironment(), "Verify static output")
    summary.completedAt = new Date().toISOString()
    summary.durationMs = Date.now() - startedAtMs
    console.log(`\n[vercel-build] Complete in ${summary.durationMs} ms`)
    await writeEvidence("build-summary.json", summary)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await writeEvidence("build-failure.json", {
      ...summary,
      failedAt: new Date().toISOString(),
      error: message,
    })
    throw error
  } finally {
    await stopServer()
  }
}

try {
  await main()
} catch (error) {
  console.error(`[vercel-build] FAILED: ${error instanceof Error ? error.stack ?? error.message : String(error)}`)
  process.exitCode = 1
}
