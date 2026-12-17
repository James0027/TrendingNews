import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) })
const origin = process.env.BASE_URL ?? 'http://127.0.0.1:5173'
const artifacts = resolve(import.meta.dirname, '../../work/screenshots')
await mkdir(artifacts, { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(origin)
  await page.locator('.feed-card').first().waitFor()
  await page.waitForFunction(() => document.querySelectorAll('.news-list li').length > 10, null, { timeout: 60000 })
  await page.screenshot({ path: resolve(artifacts, 'desktop-live.png'), fullPage: true })
  const headlines = await page.locator('.news-list a').allTextContents()
  assert.ok(headlines.length > 10)
  assert.ok(headlines.every(title => !title.includes('AI 测试新闻')))
  await page.setViewportSize({ width: 390, height: 844 })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
  await page.screenshot({ path: resolve(artifacts, 'mobile-live.png'), fullPage: true })
  assert.deepEqual(errors, [])
  const result = { origin, fixture: false, headlines: headlines.length, pageErrors: errors, mobileOverflow: false, testedAt: new Date().toISOString(), samples: headlines.slice(0, 4) }
  await writeFile(resolve(artifacts, '../live-browser-acceptance.json'), JSON.stringify(result, null, 2))
  console.log(JSON.stringify(result, null, 2))
} finally { await browser.close() }
