import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createReadStream, existsSync } from 'node:fs'
import { access, mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

const scriptDir = import.meta.dirname
const root = resolve(readArgument('--root') ?? join(scriptDir, '..'))
const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
const evidenceDir = resolve(
  readArgument('--evidence-dir')
    ?? join(tmpdir(), 'trendingnews-evolution-qa', timestamp),
)
const externalBaseUrl = readArgument('--base-url')
const configuredSite = readArgument('--site')
const mode = readArgument('--mode') ?? 'fixture'
const staticOnly = hasFlag('--static-only')
const skipVerifier = hasFlag('--skip-verifier')
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

function readArgument(name) {
  const index = process.argv.indexOf(name)
  if (index === -1) return undefined
  const value = process.argv[index + 1]
  if (!value || value.startsWith('--')) throw new Error(`${name} requires a value`)
  return value
}

function hasFlag(name) {
  return process.argv.includes(name)
}

function localFile(siteDir, pathname) {
  const decoded = pathname === '/' ? '/index.html' : decodeURIComponent(pathname)
  const target = resolve(siteDir, `.${decoded}`)
  if (target !== siteDir && !target.startsWith(`${siteDir}${sep}`)) {
    throw new Error(`Refusing path outside site directory: ${pathname}`)
  }
  return target
}

async function startStaticServer(siteDir) {
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1')
      let file = localFile(siteDir, url.pathname)
      const info = await stat(file).catch(() => null)
      if (!info?.isFile()) {
        file = join(siteDir, 'index.html')
        await access(file)
      }
      const headers = {
        'Content-Type': mimeTypes[extname(file).toLowerCase()] ?? 'application/octet-stream',
        'Cache-Control': 'no-store',
      }
      response.writeHead(200, headers)
      createReadStream(file).pipe(response)
    } catch {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      response.end('Not found')
    }
  })
  await new Promise((resolvePromise, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolvePromise)
  })
  const address = server.address()
  if (typeof address !== 'object' || !address) throw new Error('Static server did not bind')
  return { server, origin: `http://127.0.0.1:${address.port}` }
}

async function findSiteDir() {
  if (configuredSite) {
    const configured = resolve(configuredSite)
    if (!existsSync(join(configured, 'index.html'))) {
      throw new Error(`--site must point to a built site containing index.html: ${configured}`)
    }
    return configured
  }
  for (const candidate of [
    join(root, 'dist-static'),
    join(root, 'dist/output/public'),
    join(root, '.output/public'),
  ]) {
    if (existsSync(join(candidate, 'index.html'))) return candidate
  }
  throw new Error('No built site found. Run the candidate build first or pass --site.')
}

async function waitUntil(check, label, timeout = 20_000, interval = 120) {
  const deadline = Date.now() + timeout
  let lastError
  while (Date.now() < deadline) {
    try {
      if (await check()) return
    } catch (error) {
      lastError = error
    }
    await new Promise(resolvePromise => setTimeout(resolvePromise, interval))
  }
  throw new Error(`${label} timed out${lastError ? `: ${lastError.message}` : ''}`)
}

async function loadPlaywright() {
  const configured = process.env.PLAYWRIGHT_MODULE
  if (configured) return import(configured)
  try {
    return await import('playwright')
  } catch {
    const fallback = pathToFileURL(
      'C:/Users/Lenovo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs',
    ).href
    return import(fallback)
  }
}

async function runCommand(command, args, timeout = 180_000) {
  return new Promise((resolvePromise) => {
    const child = spawn(command, args, {
      cwd: root,
      env: { ...process.env },
      shell: process.platform === 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGTERM')
    }, timeout)
    child.stdout.on('data', chunk => {
      stdout += chunk.toString()
    })
    child.stderr.on('data', chunk => {
      stderr += chunk.toString()
    })
    child.once('error', error => {
      clearTimeout(timer)
      resolvePromise({ code: -1, stdout, stderr: `${stderr}${error.message}`, timedOut })
    })
    child.once('exit', code => {
      clearTimeout(timer)
      resolvePromise({ code: code ?? -1, stdout, stderr, timedOut })
    })
  })
}

async function loadCandidateContract() {
  const sourceConfig = JSON.parse(await readFile(join(root, 'shared/sources.json'), 'utf8'))
  const taxonomy = await import(pathToFileURL(join(root, 'shared/content-taxonomy-data.js')).href)
  if (typeof taxonomy.getSourceMetaForSource !== 'function') {
    throw new Error('shared/content-taxonomy-data.js does not export getSourceMetaForSource')
  }
  const active = Object.entries(sourceConfig)
    .filter(([, source]) => !source.redirect && source.disable !== true)
    .map(([id, source]) => {
      const meta = taxonomy.getSourceMetaForSource(id, source)
      return { id, source, meta }
    })
  return {
    sourceConfig,
    taxonomy,
    sectionIds: taxonomy.taxonomySectionIds,
    sectionLabels: taxonomy.taxonomySectionLabels,
    active,
  }
}

function buildFixture(contract, withPrevious) {
  const { active } = contract
  const now = Date.now()
  const unavailableReasons = new Map()
  for (const id of ['reddit', '36kr-renqi']) {
    if (active.some(board => board.id === id)) {
      unavailableReasons.set(id, '上游来源当前不可用（QA fixture）')
    }
  }

  const youtubeBoards = active.filter(board => (
    board.meta.platformId === 'youtube' || board.id.startsWith('youtube')
  ))
  for (const board of youtubeBoards) {
    unavailableReasons.set(board.id, 'needs_config: YOUTUBE_API_KEY')
  }

  const freshBoards = active.filter(board => !unavailableReasons.has(board.id))
  const emptyBoard = freshBoards.find(board => board.id === 'npr-health')
    ?? freshBoards.find(board => board.meta.section === 'health')
    ?? freshBoards.at(-1)
  if (emptyBoard) unavailableReasons.set(emptyBoard.id, '来源返回空结果（QA fixture）')

  const articleBoard = freshBoards.find(board => (
    board.id !== emptyBoard?.id
    && board.meta.preview === 'article'
    && board.meta.contentKind === 'feed'
  )) ?? freshBoards.find(board => board.id !== emptyBoard?.id)
  const videoBoard = freshBoards.find(board => (
    board.id !== emptyBoard?.id
    && board.meta.contentKind === 'video'
    && board.meta.platformId !== 'youtube'
  ))
  const moverBoard = freshBoards.find(board => (
    board.id === 'weibo'
    || (board.source.type === 'hottest' && board.id !== emptyBoard?.id)
  )) ?? freshBoards[0]
  const crossBoards = [
    freshBoards.find(board => board.meta.platformId === 'bbc'),
    freshBoards.find(board => board.meta.platformId === 'guardian'),
  ].filter(Boolean)
  if (crossBoards.length < 2) {
    for (const board of freshBoards) {
      if (crossBoards.some(existing => existing.id === board.id)) continue
      crossBoards.push(board)
      if (crossBoards.length === 2) break
    }
  }

  if (!articleBoard) throw new Error('Fixture could not select an article board')
  if (!moverBoard) throw new Error('Fixture could not select a rank-movement board')

  const articleTitle = `QA-ARTICLE ${articleBoard.id} 站内阅读`
  const articleUrl = `https://qa-evolution.invalid/${articleBoard.id}/article`
  const videoTitle = videoBoard ? `QA-VIDEO ${videoBoard.id} 原平台视频` : undefined
  const videoUrl = videoBoard ? `https://qa-evolution.invalid/${videoBoard.id}/video` : undefined
  const moverTitle = `QA-MOVER ${moverBoard.id} 排名上升案例`
  const moverUrl = `https://qa-evolution.invalid/${moverBoard.id}/mover`
  const crossTitle = 'QA-CROSS 同一跨平台故事'
  const crossUrls = new Map(crossBoards.map(board => [
    board.id,
    `https://qa-evolution.invalid/${board.id}/cross-story`,
  ]))
  const specialItems = new Map()
  const itemByBoard = new Map()

  for (const board of active) {
    if (unavailableReasons.has(board.id)) {
      itemByBoard.set(board.id, [])
      continue
    }
    const items = []
    if (board.id === articleBoard.id) {
      items.push({
        id: `${board.id}-article`,
        title: articleTitle,
        url: articleUrl,
        extra: { hover: 'QA fixture 摘要导读' },
      })
    }
    if (videoBoard?.id === board.id) {
      items.push({ id: `${board.id}-video`, title: videoTitle, url: videoUrl })
    }
    if (moverBoard.id === board.id) {
      items.push({ id: `${board.id}-mover`, title: moverTitle, url: moverUrl })
    }
    if (crossUrls.has(board.id)) {
      items.push({
        id: `${board.id}-cross`,
        title: crossTitle,
        url: crossUrls.get(board.id),
      })
    }
    items.push({
      id: `${board.id}-marker`,
      title: `QA-MARK ${board.id} ${board.meta.section} 原生榜内容`,
      url: `https://qa-evolution.invalid/${board.id}/marker`,
    })
    itemByBoard.set(board.id, items)
    if (items.some(item => item.title === articleTitle)) {
      specialItems.set('article', { board: articleBoard, title: articleTitle, url: articleUrl })
    }
  }

  const feeds = Object.fromEntries(active.map(board => {
    const unavailable = unavailableReasons.get(board.id)
    return [board.id, {
      id: board.id,
      status: unavailable ? 'cache' : 'success',
      updatedTime: unavailable ? 0 : now - 2 * 60_000,
      checkedTime: now,
      health: unavailable ? 'unavailable' : 'fresh',
      ...(unavailable ? { error: unavailable } : {}),
      items: itemByBoard.get(board.id) ?? [],
    }]
  }))

  const snapshot = {
    version: 1,
    generatedAt: now - 60_000,
    feeds,
    ...(withPrevious
      ? {
          previous: {
            [moverBoard.id]: [
              { title: moverTitle, url: moverUrl, rank: 3 },
            ],
            ...Object.fromEntries(crossBoards.map(board => [
              board.id,
              [{ title: crossTitle, url: crossUrls.get(board.id), rank: 4 }],
            ])),
          },
        }
      : {}),
  }

  return {
    snapshot,
    stats: {
      active: active.length,
      sections: new Set(active.map(board => board.meta.section)).size,
      fresh: active.length - unavailableReasons.size,
      unavailable: unavailableReasons.size,
      youtubeWithoutConfig: youtubeBoards.length,
    },
    article: specialItems.get('article'),
    video: videoBoard ? { board: videoBoard, title: videoTitle, url: videoUrl } : undefined,
    mover: { board: moverBoard, title: moverTitle, url: moverUrl },
    emptyBoard,
    unavailableReasons,
    crossTitle,
    crossBoards,
    articleTitle,
    firstVisibleTitle: articleTitle,
  }
}

function validateSnapshot(snapshot, contract) {
  assert.equal(snapshot.version, 1)
  assert.ok(Number.isFinite(snapshot.generatedAt) && snapshot.generatedAt > 0)
  assert.equal(typeof snapshot.feeds, 'object')
  const missing = contract.active.filter(board => !Object.hasOwn(snapshot.feeds, board.id))
  assert.equal(missing.length, 0, `snapshot is missing ${missing.length} active sources`)
  const feeds = Object.entries(snapshot.feeds)
  for (const [id, feed] of feeds) {
    assert.ok(Array.isArray(feed.items), `${id}: items must be an array`)
    assert.ok(["fresh", "stale", "unavailable"].includes(feed.health), `${id}: invalid health`)
    if (feed.health === "fresh") {
      assert.ok(feed.items.length > 0, `${id}: fresh feed must contain items`)
    }
    if (feed.health === "unavailable") {
      assert.equal(feed.items.length, 0, `${id}: unavailable feed must not contain items`)
    }
    for (const item of feed.items) {
      assert.match(item.url, /^https?:\/\//i, `${id}: item URL must be HTTP(S)`)
    }
  }
  return {
    feeds: feeds.length,
    fresh: feeds.filter(([, feed]) => feed.health === "fresh").length,
    unavailable: feeds.filter(([, feed]) => feed.health === "unavailable").length,
    items: feeds.reduce((sum, [, feed]) => sum + feed.items.length, 0),
  }
}

async function clickNamed(page, pattern) {
  const scopes = [
    page.locator('header nav, main nav, nav[aria-label]'),
    page.locator('header'),
    page.locator('main'),
    page,
  ]
  for (const scope of scopes) {
    const candidates = scope.locator('button, a, [role="tab"]').filter({ hasText: pattern })
    const count = await candidates.count()
    for (let index = 0; index < count; index++) {
      const candidate = candidates.nth(index)
      if (!(await candidate.isVisible().catch(() => false))) continue
      await candidate.click()
      return candidate
    }
  }
  throw new Error(`No visible control matched ${pattern}`)
}

async function firstVisible(locator, label) {
  const count = await locator.count()
  for (let index = 0; index < count; index++) {
    const candidate = locator.nth(index)
    if (await candidate.isVisible().catch(() => false)) return candidate
  }
  throw new Error(`${label} is not visible`)
}

async function appText(page) {
  return page.locator('body').innerText()
}

async function waitForApp(page, fixture) {
  await page.locator('main').waitFor({ state: 'visible', timeout: 20_000 })
  await waitUntil(async () => (await appText(page)).includes('QA-MARK'), 'fixture content', 20_000)
}

async function boardDetection(page, fixture) {
  const result = await page.evaluate((knownIds) => {
    const known = new Set(knownIds)
    const attributes = ['data-source', 'data-source-id', 'data-board-id', 'data-feed-id', 'data-board']
    for (const attribute of attributes) {
      const values = [...document.querySelectorAll(`[${attribute}]`)]
        .filter(element => {
          const rects = element.getClientRects()
          return [...rects].some(rect => rect.width > 0 && rect.height > 0)
        })
        .map(element => element.getAttribute(attribute))
        .filter(value => value && known.has(value))
      if (values.length) return { method: attribute, ids: [...new Set(values)] }
    }
    return { method: 'text', ids: [], text: document.body.innerText }
  }, fixture.snapshot.feeds ? Object.keys(fixture.snapshot.feeds) : [])
  if (result.ids.length) return result
  const text = result.text ?? ''
  const ids = []
  for (const [id] of Object.entries(fixture.snapshot.feeds)) {
    const board = fixture.contract.active.find(entry => entry.id === id)
    if (!board) continue
    if (text.includes(board.meta.platformName) && text.includes(board.meta.boardLabel)) ids.push(id)
  }
  return { method: 'text', ids }
}

async function boardText(page, board) {
  const result = await page.evaluate(({ id, platformName, boardLabel }) => {
    const attributes = ['data-source', 'data-source-id', 'data-board-id', 'data-feed-id', 'data-board']
    for (const attribute of attributes) {
      const direct = [...document.querySelectorAll(`[${attribute}]`)]
        .find(element => element.getAttribute(attribute) === id)
      if (direct?.getClientRects().length) return direct.innerText
    }
    const candidates = [...document.querySelectorAll('section, article, li')]
      .filter(element => element.getClientRects().length > 0)
      .map(element => ({ element, text: element.innerText ?? '' }))
      .filter(entry => entry.text.includes(platformName) && entry.text.includes(boardLabel))
      .sort((left, right) => left.text.length - right.text.length)
    return candidates[0]?.text ?? ''
  }, {
    id: board.id,
    platformName: board.meta.platformName,
    boardLabel: board.meta.boardLabel,
  })
  return result
}

async function openTitle(page, title) {
  const links = page.locator('a').filter({ hasText: title })
  const link = await firstVisible(links, `title link ${title}`)
  await link.scrollIntoViewIfNeeded()
  await link.focus()
  await page.keyboard.press('Enter')
  const dialogs = page.locator('dialog[open], [role="dialog"]').filter({ hasText: title })
  await waitUntil(async () => {
    const count = await dialogs.count()
    for (let index = 0; index < count; index++) {
      if (await dialogs.nth(index).isVisible().catch(() => false)) return true
    }
    return false
  }, `reading drawer for ${title}`)
  return { link, dialog: (await firstVisible(dialogs, 'reading drawer')) }
}

async function visibleDialog(page) {
  const dialogs = page.locator('dialog[open], [role="dialog"]')
  const count = await dialogs.count()
  for (let index = count - 1; index >= 0; index--) {
    const candidate = dialogs.nth(index)
    if (await candidate.isVisible().catch(() => false)) return candidate
  }
  return null
}

function installFixtureRoutes(context, fixtureState) {
  return context.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (mode !== 'fixture') return route.fallback()
    if (url.pathname.endsWith('/data/live.json') || url.pathname === '/api/snapshot') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(fixtureState.buildSnapshot()),
      })
      return
    }
    if (url.pathname === '/api/s') {
      const id = url.searchParams.get('id') ?? ''
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(fixtureState.buildSnapshot().feeds[id] ?? {
          id,
          status: 'cache',
          updatedTime: 0,
          health: 'unavailable',
          items: [],
          error: 'unknown fixture source',
        }),
      })
      return
    }
    if (url.pathname === '/api/article') {
      fixtureState.articleCalls++
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          url: url.searchParams.get('url'),
          title: fixtureState.fixture.article?.title,
          siteName: 'QA News',
          description: 'QA fixture article',
          excerpt: 'QA 站内摘要正文。此内容只用于独立 QA，不代表真实新闻。',
          contentMode: 'excerpt',
          truncated: false,
        }),
      })
      return
    }
    if (url.pathname.startsWith('/reports/')) {
      await route.fulfill({ status: 404, body: 'not found' })
      return
    }
    return route.fallback()
  })
}

async function main() {
  await mkdir(evidenceDir, { recursive: true })
  const results = []
  const screenshots = []
  const startedAt = new Date().toISOString()
  let browser
  let server
  let baseUrl = externalBaseUrl
  let siteDir
  let contract
  let fixtureWithoutHistory
  let fixtureWithHistory

  async function check(name, run) {
    const started = Date.now()
    try {
      const detail = await run()
      results.push({ name, status: 'PASS', durationMs: Date.now() - started, ...(detail ? { detail } : {}) })
      console.log(`PASS ${name}`)
    } catch (error) {
      results.push({
        name,
        status: 'FAIL',
        durationMs: Date.now() - started,
        error: error instanceof Error ? error.message : String(error),
      })
      console.error(`FAIL ${name}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  try {
    await check('static: review inputs and deployment wiring', async () => {
      const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
      for (const script of ['build', 'typecheck', 'build:static', 'build:vercel', 'verify:vercel']) {
        assert.ok(pkg.scripts?.[script], `package.json is missing ${script}`)
      }
      const vercel = JSON.parse(await readFile(join(root, 'vercel.json'), 'utf8'))
      assert.equal(vercel.buildCommand, 'npm run build:vercel')
      assert.equal(vercel.outputDirectory, 'dist-static')
      const includeFiles = Array.isArray(vercel.functions?.['api/**/*.js']?.includeFiles)
        ? vercel.functions['api/**/*.js'].includeFiles.join(',')
        : String(vercel.functions?.['api/**/*.js']?.includeFiles ?? '')
      assert.match(includeFiles, /shared\/sources\.json/)
      const envExample = await readFile(join(root, '.env.example'), 'utf8')
      assert.match(envExample, /^\s*#?\s*YOUTUBE_API_KEY=/m)
      assert.ok(existsSync(join(root, 'scripts/verify-vercel-output.mjs')))
      return { scripts: Object.keys(pkg.scripts).length }
    })

    contract = await loadCandidateContract()
    await check('static: 17-section taxonomy and unique boards', async () => {
      assert.equal(contract.sectionIds.length, 17)
      assert.equal(new Set(contract.sectionIds).size, 17)
      const ids = contract.active.map(board => board.id)
      assert.equal(new Set(ids).size, ids.length)
      assert.ok(ids.length >= 129, `expected at least 129 active boards, found ${ids.length}`)
      for (const board of contract.active) {
        assert.ok(board.meta.platformId, `${board.id}: platformId`)
        assert.ok(board.meta.platformName, `${board.id}: platformName`)
        assert.ok(board.meta.boardLabel, `${board.id}: boardLabel`)
        assert.ok(contract.sectionIds.includes(board.meta.section), `${board.id}: section`)
      }
      const covered = new Set(contract.active.map(board => board.meta.section))
      assert.deepEqual([...covered].sort(), [...contract.sectionIds].sort())
      const youtube = contract.active.filter(board => board.meta.platformId === 'youtube')
      assert.ok(youtube.length > 0, 'YouTube boards are missing')
      assert.ok(youtube.every(board => board.meta.contentKind === 'video'), 'YouTube must be video')
      return { activeBoards: ids.length, sections: covered.size, youtubeBoards: youtube.length }
    })

    fixtureWithoutHistory = buildFixture(contract, false)
    fixtureWithHistory = buildFixture(contract, true)
    fixtureWithoutHistory.contract = contract
    fixtureWithHistory.contract = contract
    await writeFile(
      join(evidenceDir, 'fixture-without-history.json'),
      `${JSON.stringify(fixtureWithoutHistory.snapshot, null, 2)}\n`,
    )
    await writeFile(
      join(evidenceDir, 'fixture-with-history.json'),
      `${JSON.stringify(fixtureWithHistory.snapshot, null, 2)}\n`,
    )

    if (!externalBaseUrl) {
      try {
        siteDir = await findSiteDir()
        const started = await startStaticServer(siteDir)
        server = started.server
        baseUrl = started.origin
      } catch (error) {
        if (!staticOnly) throw error
      }
    }

    if (siteDir) {
      await check('static: built snapshot contract', async () => {
        const snapshotPath = join(siteDir, 'data/live.json')
        const snapshot = JSON.parse(await readFile(snapshotPath, 'utf8'))
        const detail = validateSnapshot(snapshot, contract)
        assert.ok(detail.fresh >= 10, `only ${detail.fresh} fresh sources`)
        assert.ok(detail.items >= 100, `only ${detail.items} items`)
        return detail
      })
    }

    if (!skipVerifier) {
      if (siteDir) {
        await check('static: npm run verify:vercel', async () => {
          const output = await runCommand(npmCommand, ['run', 'verify:vercel'])
          if (output.code !== 0) {
            throw new Error(`verify:vercel exited ${output.code}${output.timedOut ? ' (timeout)' : ''}\n${output.stderr || output.stdout}`)
          }
          return { stdoutBytes: output.stdout.length }
        })
      }
    }

    if (staticOnly) {
      return
    }

    const playwright = await loadPlaywright()
    const { chromium } = playwright
    browser = await chromium.launch({
      headless: true,
      ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
    })

    async function createPage(options = {}, withPrevious = false) {
      const context = await browser.newContext(options)
      const state = {
        fixture: withPrevious ? fixtureWithHistory : fixtureWithoutHistory,
        articleCalls: 0,
        buildSnapshot: () => (withPrevious ? fixtureWithHistory : fixtureWithoutHistory).snapshot,
      }
      await installFixtureRoutes(context, state)
      await context.addInitScript(() => {
        localStorage.clear()
      })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      return { context, page, state, errors }
    }

    await check('browser: default view shows all active board sections', async () => {
      const { context, page, errors } = await createPage({ viewport: { width: 1440, height: 1050 } })
      try {
        await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
        await waitForApp(page, fixtureWithoutHistory)
        const navigationLabels = await page.evaluate(() => [...document.querySelectorAll('nav')]
          .flatMap(nav => [...nav.querySelectorAll('button, a')])
          .map(element => (element.getAttribute('aria-label') ?? element.textContent ?? '').trim())
          .filter(Boolean))
        const navigationText = navigationLabels.join('\n')
        for (const label of ['热点', '趋势', '平台', '收藏']) {
          assert.ok(navigationText.includes(label), `navigation is missing ${label}`)
        }
        assert.doesNotMatch(navigationText, /每日|简报|邮件/, 'daily email is still a primary navigation item')
        const detection = await boardDetection(page, fixtureWithoutHistory)
        assert.ok(detection.ids.length > 0, 'no board cards could be identified')
        const missing = contract.active
          .filter(board => !detection.ids.includes(board.id))
          .map(board => board.id)
        assert.deepEqual(missing, [], `default view omitted ${missing.length} active boards`)
        const visibleSections = new Set(contract.active
          .filter(board => detection.ids.includes(board.id))
          .map(board => board.meta.section))
        assert.ok(visibleSections.size >= 10, `only ${visibleSections.size} sections are visible`)
        const platformCounts = new Map()
        for (const board of contract.active.filter(entry => detection.ids.includes(entry.id))) {
          platformCounts.set(board.meta.platformId, (platformCounts.get(board.meta.platformId) ?? 0) + 1)
        }
        assert.ok([...platformCounts.values()].some(count => count > 1), 'no multi-board platform is visible')
        const path = join(evidenceDir, 'desktop-default.png')
        await page.screenshot({ path, fullPage: false })
        screenshots.push(path)
        assert.deepEqual(errors, [])
        return {
          method: detection.method,
          boards: detection.ids.length,
          sections: visibleSections.size,
          platforms: platformCounts.size,
        }
      } finally {
        await context.close()
      }
    })

    await check('browser: section filter keeps the selected native boards', async () => {
      const { context, page, errors } = await createPage({ viewport: { width: 1440, height: 1050 } })
      try {
        await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
        await waitForApp(page, fixtureWithoutHistory)
        const sectionCounts = new Map()
        for (const board of contract.active) {
          sectionCounts.set(board.meta.section, (sectionCounts.get(board.meta.section) ?? 0) + 1)
        }
        const section = ['auto', 'science', 'education', 'culture', 'gaming']
          .find(id => (sectionCounts.get(id) ?? 0) > 1)
          ?? [...sectionCounts.entries()].find(([, count]) => count > 1)?.[0]
        assert.ok(section, 'fixture has no multi-board section')
        const sectionLabel = contract.sectionLabels[section]
        assert.ok(sectionLabel, `missing label for ${section}`)
        await clickNamed(page, new RegExp(sectionLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
        await waitUntil(async () => {
          const detection = await boardDetection(page, fixtureWithoutHistory)
          return detection.ids.length > 0 && detection.ids.some(id => (
            contract.active.find(board => board.id === id)?.meta.section === section
          ))
        }, `section ${section} cards`)
        const detection = await boardDetection(page, fixtureWithoutHistory)
        assert.ok(detection.ids.length > 0, 'section filter produced no cards')
        const expected = contract.active.filter(board => board.meta.section === section).map(board => board.id)
        const visible = new Set(detection.ids)
        const wrong = detection.ids.filter(id => (
          contract.active.find(board => board.id === id)?.meta.section !== section
        ))
        assert.deepEqual(wrong, [], `section filter leaked ${wrong.length} out-of-section boards`)
        const missing = expected.filter(id => !visible.has(id))
        assert.deepEqual(missing, [], `section filter omitted ${missing.length} native boards`)
        const text = await appText(page)
        assert.ok(!/AI 大模型/.test(text) || visible.size > 1, 'section collapsed to the AI topic')
        const path = join(evidenceDir, `section-${section}.png`)
        await page.screenshot({ path, fullPage: false })
        screenshots.push(path)
        assert.deepEqual(errors, [])
        return { section, visibleBoards: detection.ids.length, method: detection.method }
      } finally {
        await context.close()
      }
    })

    await check('browser: search, empty state, clear, and keyboard focus', async () => {
      const { context, page, errors } = await createPage({ viewport: { width: 1440, height: 1050 } })
      try {
        await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
        await waitForApp(page, fixtureWithoutHistory)
        const baseline = await boardDetection(page, fixtureWithoutHistory)
        const search = await firstVisible(
          page.locator('input[type="search"], input[placeholder*="搜索"], input[aria-label*="搜索"]'),
          'search input',
        )
        await search.focus()
        const focusVisible = await page.evaluate(() => {
          const active = document.activeElement
          return !!active && active.matches(':focus-visible')
        })
        assert.equal(focusVisible, true, 'search input did not show keyboard focus')
        await search.fill(fixtureWithoutHistory.articleTitle)
        await waitUntil(async () => {
          const current = await boardDetection(page, fixtureWithoutHistory)
          return current.ids.length > 0 && current.ids.length < Math.max(2, baseline.ids.length)
        }, 'search result cards')
        assert.match(await appText(page), new RegExp(fixtureWithoutHistory.articleTitle.split(' ')[0]))
        await search.fill('QA-NO-MATCH-IMPOSSIBLE-998877')
        await waitUntil(async () => (
          /没有找到|没有匹配|无匹配|暂无.*内容|空结果/.test(await appText(page))
        ), 'search empty state')
        const clear = await firstVisible(
          page.getByRole('button', { name: /清空/ }),
          'clear-search button',
        )
        await clear.click()
        await waitUntil(async () => (await search.inputValue()) === '', 'search input clear')
        await waitUntil(async () => {
          const current = await boardDetection(page, fixtureWithoutHistory)
          return current.ids.length >= baseline.ids.length
        }, 'cleared search board recovery')
        await page.keyboard.press('Tab')
        const tabTrail = []
        for (let index = 0; index < 5; index++) {
          await page.keyboard.press('Tab')
          tabTrail.push(await page.evaluate(() => {
            const active = document.activeElement
            if (!active) return null
            return {
              tag: active.tagName,
              text: (active.getAttribute('aria-label') ?? active.textContent ?? '').trim().slice(0, 80),
              visible: active.getClientRects().length > 0,
              focusVisible: active.matches(':focus-visible'),
            }
          }))
        }
        const uniqueFocus = new Set(tabTrail.filter(Boolean).map(item => `${item.tag}:${item.text}`))
        assert.ok(uniqueFocus.size >= 3, `keyboard moved through only ${uniqueFocus.size} controls`)
        assert.ok(tabTrail.some(item => item?.visible && item.focusVisible), 'no keyboard-focused control was visible')
        const path = join(evidenceDir, 'search-and-focus.png')
        await page.screenshot({ path, fullPage: false })
        screenshots.push(path)
        assert.deepEqual(errors, [])
        return { baselineBoards: baseline.ids.length, focusTrail: [...uniqueFocus] }
      } finally {
        await context.close()
      }
    })

    await check('browser: source status is honest for unavailable, empty, and YouTube', async () => {
      const { context, page, errors } = await createPage({ viewport: { width: 1440, height: 1050 } })
      try {
        await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
        await waitForApp(page, fixtureWithoutHistory)
        for (const youtube of contract.active.filter(board => board.meta.platformId === 'youtube')) {
          const text = await boardText(page, youtube)
          assert.ok(text, `YouTube board ${youtube.id} is not visible`)
          assert.match(text, /需要配置|需配置|API|授权|YOUTUBE_API_KEY/, `${youtube.id}: missing config guidance`)
          assert.ok(!/已采集|新鲜|刚刚成功/.test(text), `${youtube.id}: unavailable feed rendered as fresh`)
        }
        const reddit = contract.active.find(board => board.id === 'reddit')
        if (reddit) {
          const text = await boardText(page, reddit)
          assert.ok(text, 'Reddit unavailable board is not visible')
          assert.match(text, /不可用|失败|历史|无法/)
          assert.ok(!/已采集/.test(text), 'Reddit failure rendered as collected')
        }
        if (fixtureWithoutHistory.emptyBoard) {
          const text = await boardText(page, fixtureWithoutHistory.emptyBoard)
          assert.ok(text, 'empty source board is not visible')
          assert.match(text, /空|暂无|没有|不可用|失败/)
          assert.ok(!/已采集|新鲜/.test(text), 'empty source rendered as fresh')
        }
        assert.deepEqual(errors, [])
        return {
          youtubeBoards: fixtureWithoutHistory.stats.youtubeWithoutConfig,
          emptyBoard: fixtureWithoutHistory.emptyBoard?.id,
        }
      } finally {
        await context.close()
      }
    })

    await check('browser: article drawer, external link, video guidance, focus restore', async () => {
      const { context, page, state, errors } = await createPage({ viewport: { width: 1440, height: 1050 } })
      try {
        await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
        await waitForApp(page, fixtureWithoutHistory)
        let drawer = await openTitle(page, fixtureWithoutHistory.articleTitle)
        const dialogText = await drawer.dialog.innerText()
        assert.match(dialogText, /QA 站内摘要正文/)
        assert.ok(state.articleCalls > 0, 'article drawer did not call /api/article')
        const external = drawer.dialog.locator('a[target="_blank"]').filter({ hasText: /原文|原始平台|打开/ })
        assert.ok(await external.count() > 0, 'article drawer has no explicit external link')
        const href = await external.first().getAttribute('href')
        assert.equal(href, fixtureWithoutHistory.article.url)
        await page.keyboard.press('Escape')
        await waitUntil(async () => (await visibleDialog(page)) === null, 'article drawer close')
        const restored = await page.evaluate(() => {
          const active = document.activeElement
          return {
            text: (active?.textContent ?? '').trim(),
            visible: !!active && active.getClientRects().length > 0,
          }
        })
        assert.ok(restored.visible, 'focus was lost after closing the article drawer')
        assert.match(restored.text, /QA-ARTICLE/, 'focus did not return to the article trigger')

        if (fixtureWithoutHistory.video) {
          drawer = await openTitle(page, fixtureWithoutHistory.video.title)
          const videoText = await drawer.dialog.innerText()
          assert.match(videoText, /视频|原平台|App|登录/)
          assert.equal(await drawer.dialog.locator('iframe').count(), 0, 'video drawer fabricated an embed player')
          const videoExternal = drawer.dialog.locator('a[target="_blank"]').filter({ hasText: /原文|原始平台|打开/ })
          assert.ok(await videoExternal.count() > 0, 'video drawer has no external link')
          await page.keyboard.press('Escape')
          await waitUntil(async () => (await visibleDialog(page)) === null, 'video drawer close')
        }
        assert.deepEqual(errors, [])
        return { articleCalls: state.articleCalls, videoTested: !!fixtureWithoutHistory.video }
      } finally {
        await context.close()
      }
    })

    await check('browser: trend empty state does not fabricate history', async () => {
      const { context, page, errors } = await createPage({ viewport: { width: 1440, height: 1050 } }, false)
      try {
        await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
        await waitForApp(page, fixtureWithoutHistory)
        await clickNamed(page, /趋势/)
        await waitUntil(async () => (await appText(page)).includes('等待下一次快照'), 'trend empty state')
        const text = await appText(page)
        assert.ok(!/(?:过去\s*)?7\s*天|(?:过去\s*)?30\s*天|七日|三十日/.test(text), 'trend view fabricated a time window')
        assert.ok(!text.includes(fixtureWithoutHistory.crossTitle), 'trend view displayed invented previous-snapshot stories')
        const path = join(evidenceDir, 'trend-no-history.png')
        await page.screenshot({ path, fullPage: false })
        screenshots.push(path)
        assert.deepEqual(errors, [])
        return { emptyState: '等待下一次快照' }
      } finally {
        await context.close()
      }
    })

    await check('browser: trend movers use previous ranks and source counts', async () => {
      const { context, page, errors } = await createPage({ viewport: { width: 1440, height: 1050 } }, true)
      try {
        await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
        await waitForApp(page, fixtureWithHistory)
        await clickNamed(page, /趋势/)
        await waitUntil(async () => (await appText(page)).includes(fixtureWithHistory.mover.title), 'trend mover story')
        const text = await appText(page)
        await writeFile(join(evidenceDir, 'trend-with-history.txt'), `${text}\n`)
        const path = join(evidenceDir, 'trend-with-history.png')
        await page.screenshot({ path, fullPage: false })
        screenshots.push(path)
        assert.match(text, /Biggest Movers|最大涨跌|最大变化|排名上升|涨跌榜|强势上升|排名回落/i)
        assert.match(text, /(?:\+2|↑\s*2|上升\s*2|上升\s*2\s*名|上次\s*#3\s*→\s*当前\s*#1)/, `rank delta was not derived from previous rank: ${text.slice(0, 800)}`)
        assert.match(text, /2\s*(?:个)?(?:平台|来源)/, 'cross-platform story did not count distinct sources')
        assert.deepEqual(errors, [])
        return { mover: fixtureWithHistory.mover.title, crossBoards: fixtureWithHistory.crossBoards.length }
      } finally {
        await context.close()
      }
    })

    await check('browser: 390px has no horizontal overflow and keeps focus usable', async () => {
      const { context, page, errors } = await createPage({ viewport: { width: 390, height: 844 } })
      try {
        await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
        await waitForApp(page, fixtureWithoutHistory)
        const overflow = await page.evaluate(() => {
          const rootElement = document.documentElement
          return {
            scrollWidth: rootElement.scrollWidth,
            clientWidth: rootElement.clientWidth,
            bodyWidth: document.body.scrollWidth,
          }
        })
        assert.ok(
          overflow.scrollWidth <= overflow.clientWidth + 1,
          `document overflows horizontally: ${overflow.scrollWidth} > ${overflow.clientWidth}`,
        )
        assert.ok(
          overflow.bodyWidth <= overflow.clientWidth + 1,
          `body overflows horizontally: ${overflow.bodyWidth} > ${overflow.clientWidth}`,
        )
        await firstVisible(
          page.locator('input[type="search"], input[placeholder*="搜索"], input[aria-label*="搜索"]'),
          'mobile search input',
        )
        const trail = []
        for (let index = 0; index < 6; index++) {
          await page.keyboard.press('Tab')
          trail.push(await page.evaluate(() => {
            const active = document.activeElement
            if (!active) return null
            return {
              tag: active.tagName,
              text: (active.getAttribute('aria-label') ?? active.textContent ?? '').trim().slice(0, 80),
              visible: active.getClientRects().length > 0,
              focusVisible: active.matches(':focus-visible'),
            }
          }))
        }
        assert.ok(
          new Set(trail.filter(Boolean).map(item => `${item.tag}:${item.text}`)).size >= 3,
          'mobile keyboard navigation is not usable',
        )
        assert.ok(trail.some(item => item?.focusVisible && item.visible), 'mobile focus is not visible')
        const path = join(evidenceDir, 'mobile-390.png')
        await page.screenshot({ path, fullPage: false })
        screenshots.push(path)
        assert.deepEqual(errors, [])
        return { overflow, focusControls: trail.filter(Boolean).length }
      } finally {
        await context.close()
      }
    })
  } finally {
    if (browser) await browser.close().catch(() => {})
    if (server) await new Promise(resolvePromise => server.close(resolvePromise))
    await finish()
  }

  async function finish() {
    const failed = results.filter(result => result.status === 'FAIL')
    const summary = {
      startedAt,
      finishedAt: new Date().toISOString(),
      root,
      siteDir,
      baseUrl,
      mode,
      evidenceDir,
      fixtureStats: fixtureWithoutHistory?.stats,
      checks: results,
      screenshots,
      passed: failed.length === 0,
      failed: failed.map(result => result.name),
      unverifiedBoundaries: [
        'Vercel deployment identity and online source collection',
        'Real external source availability after this QA run',
        'Email delivery and production scheduler behavior',
      ],
    }
    const output = join(evidenceDir, 'qa-evolution-result.json')
    await writeFile(output, `${JSON.stringify(summary, null, 2)}\n`)
    console.log(JSON.stringify({
      passed: summary.passed,
      failed: summary.failed,
      checks: summary.checks.length,
      evidence: output,
    }, null, 2))
    if (!summary.passed) process.exitCode = 1
  }
}

await main().catch(async error => {
  console.error(`[qa-evolution] FAILED: ${error instanceof Error ? error.stack : String(error)}`)
  try {
    await mkdir(evidenceDir, { recursive: true })
    await writeFile(
      join(evidenceDir, 'qa-evolution-crash.txt'),
      `${error instanceof Error ? error.stack : String(error)}\n`,
    )
  } catch {}
  process.exitCode = 1
})
