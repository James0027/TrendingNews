import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { createReadStream, existsSync } from 'node:fs'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

let pw = null
const pwModule = process.env.PLAYWRIGHT_MODULE
if (pwModule) {
  pw = await import(pwModule)
} else {
  try {
    pw = await import('playwright')
  } catch {
    const fallback = pathToFileURL('C:/Users/Lenovo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs').href
    pw = await import(fallback)
  }
}
const { chromium } = pw

const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) })
let origin = process.env.BASE_URL ?? 'http://127.0.0.1:5173'
let localServer = null

const distDir = resolve(import.meta.dirname, '../dist-static')
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.ico': 'image/x-icon',
}

async function checkOriginAvailable(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(1000) })
    return res.status < 500
  } catch {
    return false
  }
}

if (!(await checkOriginAvailable(origin))) {
  localServer = createServer(async (req, res) => {
    try {
      const parsedUrl = new URL(req.url ?? '/', 'http://127.0.0.1')
      let filePath = join(distDir, parsedUrl.pathname)
      if (filePath.endsWith('/') || !extname(filePath)) {
        const htmlPath = join(filePath, 'index.html')
        if (existsSync(htmlPath)) filePath = htmlPath
        else filePath = join(distDir, 'index.html')
      }
      const fileStat = await stat(filePath).catch(() => null)
      if (!fileStat || !fileStat.isFile()) {
        filePath = join(distDir, 'index.html')
      }
      const ext = extname(filePath).toLowerCase()
      res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' })
      createReadStream(filePath).pipe(res)
    } catch {
      res.writeHead(500)
      res.end('Internal Server Error')
    }
  })
  await new Promise(resolveListen => {
    localServer.listen(5173, '127.0.0.1', () => {
      origin = 'http://127.0.0.1:5173'
      resolveListen()
    })
  })
}

const evidenceDir = resolve(import.meta.dirname, '../work/worker-a/evidence')
const screenshotsDir = resolve(import.meta.dirname, '../../work/screenshots')
await mkdir(evidenceDir, { recursive: true })
await mkdir(screenshotsDir, { recursive: true }).catch(() => {})

async function saveScreenshot(page, filename, options = {}) {
  const p1 = resolve(evidenceDir, filename)
  await page.screenshot({ path: p1, ...options })
  try {
    const p2 = resolve(screenshotsDir, filename)
    await page.screenshot({ path: p2, ...options })
  } catch {}
}

const checks = []
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  // Explicit fixtures for interaction checks; live source acceptance is collected separately.
  await page.route('**/api/s?*', async route => {
    const id = new URL(route.request().url()).searchParams.get('id')
    await route.fulfill({
      json: {
        id,
        items: Array.from({ length: 12 }, (_, i) => ({
          id: `${id}-${i}`,
          title: `AI 测试新闻 ${i + 1} · ${id}`,
          url: `https://example.com/${id}/${i}`,
        })),
        health: 'fresh',
        status: 'success',
        updatedTime: Date.now(),
        checkedTime: Date.now(),
      },
    })
  })
  await page.goto(origin)
  await page.locator('.feed-card').first().waitFor()
  await page.locator('.news-list li').first().waitFor()
  assert.equal(await page.title(), 'TrendingNews · 热点观察站')
  assert.equal(await page.locator('.feed-card').count(), 12)
  checks.push('dashboard initial subscriptions and title')

  // 1. Bookmark functionality and persistence across reload
  await page.locator('.save-button').first().click({ force: true })
  await page.getByRole('button', { name: '我的收藏' }).click()
  assert.equal(await page.locator('.reading-list article').count(), 1)
  await page.reload()
  await page.getByRole('button', { name: '我的收藏' }).click()
  assert.equal(await page.locator('.reading-list article').count(), 1)
  const savedTitle = await page.locator('.reading-list article a').first().textContent()
  console.log('Bookmarked item title:', savedTitle)
  checks.push('bookmark persists after reload')

  // 2. Favorites free-text search (match, no-match empty state, clear search)
  const queryFav = savedTitle.trim().slice(0, 4)
  await page.getByLabel(/搜索标题或(来源|平台)/).fill(queryFav)
  assert.equal(await page.locator('.reading-list article').count(), 1)
  await page.getByLabel(/搜索标题或(来源|平台)/).fill('impossible-no-match-bookmark')
  assert.equal(await page.locator('.reading-list article').count(), 0)
  assert.ok(await page.locator('.empty').isVisible())
  await page.locator('.clear-search-button').click()
  assert.equal(await page.locator('.reading-list article').count(), 1)
  checks.push('favorites free-text search and clear')

  // 3. Category filtering on Board
  await page.getByRole('button', { name: '我的看板' }).click()
  await page.getByRole('button', { name: '全球视野' }).click()
  assert.equal(await page.locator('.feed-card').count(), 5)
  checks.push('category filtering on board')

  // 4. Free-text search on Board (title match, source name match, empty state, clear, switch reset)
  // Search matching title
  const boardTitle = await page.locator('.feed-card .news-content a').first().textContent()
  const queryBoard = boardTitle.trim().slice(0, 4)
  await page.getByLabel(/搜索标题或(来源|平台)/).fill(queryBoard)
  assert.ok((await page.locator('.feed-card').count()) > 0)
  await saveScreenshot(page, 'search-match.png')
  checks.push('board free-text search matching title')

  // Search matching source name
  await page.getByLabel(/搜索标题或(来源|平台)/).fill('BBC')
  assert.equal(await page.locator('.feed-card').count(), 1)
  assert.equal(await page.locator('.feed-card').first().getAttribute('data-source'), 'bbc')
  checks.push('board free-text search matching source name')

  // Search non-matching term (empty state)
  await page.getByLabel(/搜索标题或(来源|平台)/).fill('impossible-no-match-999')
  assert.equal(await page.locator('.feed-card').count(), 0)
  assert.ok(await page.locator('.empty').isVisible())
  await saveScreenshot(page, 'search-empty.png')
  checks.push('board free-text search empty state')

  // Clear search
  await page.locator('.clear-search-button').click()
  assert.equal(await page.locator('.feed-card').count(), 5)
  checks.push('board clear search restored cards')

  // Navigation switch resets search query
  await page.getByLabel(/搜索标题或(来源|平台)/).fill('测试')
  await page.getByRole('button', { name: '我的订阅' }).click()
  assert.equal(await page.getByLabel(/搜索标题或(来源|平台)/).inputValue(), '')
  checks.push('navigation switch resets search query')

  // 5. Topic Tracking (Radar) & Digest Export
  await page.getByRole('button', { name: /主题追踪|关键词雷达/ }).click()
  assert.ok((await page.locator('.reading-list article').count()) > 0)

  // Search in topic tracking
  const radarTitle = await page.locator('.reading-list article a').first().textContent()
  const queryRadar = radarTitle.trim().slice(0, 4)
  await page.getByLabel(/搜索标题或(来源|平台)/).fill(queryRadar)
  assert.ok((await page.locator('.reading-list article').count()) > 0)
  await page.getByLabel(/搜索标题或(来源|平台)/).fill('impossible-no-match-radar')
  assert.equal(await page.locator('.reading-list article').count(), 0)
  await page.locator('.clear-search-button').click()

  // Export digest
  const downloadEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: /导出.*简报/ }).click()
  const download = await downloadEvent
  assert.equal(download.suggestedFilename(), 'TrendingNews-简报.md')
  checks.push('radar topic tracking, search and exported digest')

  // 6. Manage Subscriptions Dialog
  await page.getByRole('button', { name: /管理(来源|订阅)/ }).click()
  await page.getByLabel('搜索来源').fill('BBC')
  await page.locator('.source-option').click()
  await page.getByRole('button', { name: /完成 ·/ }).click()
  await page.reload()
  await page.getByRole('button', { name: '全球视野' }).click()
  assert.equal(await page.locator('.feed-card').count(), 4)
  checks.push('subscription changes persist')

  // 7. Theme toggle (Light & Dark)
  await page.getByRole('button', { name: '切换深色主题' }).click()
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
  await saveScreenshot(page, 'dark-mode.png', { fullPage: true })
  await page.getByRole('button', { name: '切换浅色主题' }).click()
  assert.notEqual(await page.locator('html').getAttribute('data-theme'), 'dark')
  checks.push('theme toggle dark and light modes')

  // 8. Desktop and Mobile Viewport Checks & Horizontal Overflow Verification
  await page.getByRole('button', { name: '我的看板' }).click()
  const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  assert.equal(desktopOverflow, false, 'Desktop 1440px has horizontal overflow')
  await saveScreenshot(page, 'desktop-interactions.png', { fullPage: true })

  await page.setViewportSize({ width: 390, height: 844 })
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  assert.equal(mobileOverflow, false, 'Mobile 390px has horizontal overflow')
  assert.ok(await page.locator('.mobile-nav').isVisible(), 'Mobile nav should be visible on 390px')
  await saveScreenshot(page, 'mobile-interactions.png', { fullPage: true })
  checks.push('desktop and mobile no horizontal overflow')

  // 9. Runtime Console Errors
  assert.deepEqual(errors, [])
  checks.push('no browser runtime exceptions')

  const resultData = { passed: checks, total: checks.length, fixture: true, testedAt: new Date().toISOString(), origin }
  console.log(JSON.stringify(resultData, null, 2))
  await writeFile(resolve(evidenceDir, 'browser-acceptance.json'), JSON.stringify(resultData, null, 2))
  try {
    await writeFile(resolve(screenshotsDir, '../browser-acceptance.json'), JSON.stringify(resultData, null, 2))
  } catch {}
} finally {
  await browser.close()
  if (localServer) {
    await new Promise(resolveClose => localServer.close(resolveClose))
  }
}
