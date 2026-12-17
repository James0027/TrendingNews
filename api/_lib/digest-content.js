import * as taxonomyData from "../../shared/content-taxonomy-data.js"
import { activeSources, getSourceMeta } from "./catalog.js"

export const MAX_ITEMS_PER_BOARD = 5
export const SNAPSHOT_MAX_AGE_MS = 36 * 60 * 60 * 1000

function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim()
}

function truncate(value, limit) {
  const text = normalizeText(value)
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text
}

function safeHttpUrl(value) {
  if (typeof value !== "string") return undefined
  try {
    const url = new URL(value)
    return ["http:", "https:"].includes(url.protocol) ? url.href : undefined
  } catch {
    return undefined
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#39;")
}

export function isSnapshotFresh(generatedAt, now = Date.now()) {
  const timestamp = Number(generatedAt)
  return Number.isFinite(timestamp)
    && now - timestamp <= SNAPSHOT_MAX_AGE_MS
    && timestamp <= now + 5 * 60 * 1000
}

function normalizeItem(item) {
  const url = safeHttpUrl(item?.url)
  const title = normalizeText(item?.title)
  if (!url || !title) return undefined
  return {
    title: truncate(title, 240),
    url,
    summary: truncate(item?.extra?.hover, 240) || undefined,
    info: truncate(item?.extra?.info, 120) || undefined,
    image: safeHttpUrl(typeof item?.extra?.icon === "string" ? item.extra.icon : item?.extra?.icon?.url),
    publishedAt: item?.pubDate ?? item?.extra?.date,
  }
}

function selectedSource(source, preferences) {
  const meta = getSourceMeta(source.id)
  return preferences.sourceIds.includes(source.id)
    || preferences.platformIds.includes(meta.platformId)
    || preferences.sections.includes(meta.section)
}

export function selectDigestBoards({
  feeds,
  preferences,
  sources = activeSources,
  maxItemsPerBoard = MAX_ITEMS_PER_BOARD,
}) {
  const boards = []
  for (const source of sources) {
    if (!selectedSource(source, preferences)) continue
    const feed = feeds[source.id]
    if (!feed || !Array.isArray(feed.items) || feed.health === "unavailable" || !feed.items.length) continue
    const items = []
    const seen = new Set()
    for (const raw of feed.items) {
      const item = normalizeItem(raw)
      if (!item || seen.has(item.url)) continue
      seen.add(item.url)
      items.push(item)
      if (items.length >= maxItemsPerBoard) break
    }
    if (!items.length) continue
    const meta = getSourceMeta(source.id)
    boards.push({
      sourceId: source.id,
      platformId: meta.platformId,
      platformName: meta.platformName,
      section: meta.section,
      boardLabel: meta.boardLabel,
      contentKind: meta.contentKind,
      preview: meta.preview,
      health: feed.health ?? "unavailable",
      checkedTime: feed.checkedTime,
      items,
    })
  }
  return boards
}

export function buildDigestContent({
  snapshot,
  preferences,
  now = Date.now(),
  sources = activeSources,
  maxItemsPerBoard = MAX_ITEMS_PER_BOARD,
}) {
  const generatedAt = Number(snapshot?.generatedAt) || now
  const feeds = snapshot?.feeds && typeof snapshot.feeds === "object" ? snapshot.feeds : {}
  const boards = selectDigestBoards({ feeds, preferences, sources, maxItemsPerBoard })
  const bySection = new Map()
  for (const board of boards) {
    const list = bySection.get(board.section) ?? []
    list.push(board)
    bySection.set(board.section, list)
  }
  const sections = [...bySection.entries()]
    .sort(([a], [b]) => taxonomyData.taxonomySectionIds.indexOf(a) - taxonomyData.taxonomySectionIds.indexOf(b))
    .map(([id, sectionBoards]) => ({
      id,
      label: taxonomyData.taxonomySectionLabels[id],
      boards: sectionBoards,
    }))
  return {
    version: 1,
    generatedAt: now,
    snapshotGeneratedAt: generatedAt,
    snapshotFresh: isSnapshotFresh(generatedAt, now),
    preferences: {
      sections: [...preferences.sections],
      platformIds: [...preferences.platformIds],
      sourceIds: [...preferences.sourceIds],
    },
    sections,
    boards: boards.length,
    itemCount: boards.reduce((total, board) => total + board.items.length, 0),
  }
}

function shanghaiDate(now) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(now))
}

export function digestSubject(content, prefix = "") {
  return `${prefix}TrendingNews 每日简报 · ${shanghaiDate(content.generatedAt)}`
}

export function renderDigest(content, options = {}) {
  const subject = digestSubject(content, options.prefix)
  const unsubscribeUrl = safeHttpUrl(options.unsubscribeUrl)
  const htmlSections = content.sections.map((section) => {
    const boards = section.boards.map((board) => {
      const items = board.items.map((item) => {
        const summary = item.summary ? `<div style="color:#6f6a60;font-size:13px;margin-top:3px">${escapeHtml(item.summary)}</div>` : ""
        const meta = item.info ? `<div style="color:#8b857a;font-size:12px;margin-top:3px">${escapeHtml(item.info)}</div>` : ""
        return `<li style="margin:0 0 12px"><a href="${escapeHtml(item.url)}" style="color:#2457a7;text-decoration:none;font-weight:600">${escapeHtml(item.title)}</a>${summary}${meta}</li>`
      }).join("")
      return `<section style="margin:0 0 18px">
  <h3 style="font-size:15px;margin:0 0 8px">${escapeHtml(board.platformName)} · ${escapeHtml(board.boardLabel)} <span style="color:#8b857a;font-size:11px;font-weight:400">${escapeHtml(board.health)}</span></h3>
  <ul style="padding-left:18px;margin:0">${items}</ul>
</section>`
    }).join("")
    return `<h2 style="font-size:18px;margin:26px 0 12px;border-bottom:1px solid #e5e1d8;padding-bottom:7px">${escapeHtml(section.label)}</h2>${boards}`
  }).join("")
  const empty = `<p>当前选择的栏目没有可发送内容，请检查快照健康状态。</p>`
  const freshness = content.snapshotFresh ? "" : "<p style=\"padding:10px 12px;background:#fff5d9;border-radius:8px;color:#745a16\">当前快照已超过 36 小时，请以原文发布时间为准。</p>"
  const unsubscribe = unsubscribeUrl
    ? `<p style="color:#8b857a;font-size:12px;margin-top:28px"><a href="${escapeHtml(unsubscribeUrl)}" style="color:#8b857a">退订每日简报</a></p>`
    : ""
  const html = `<!doctype html>
<html lang="zh-CN"><body style="margin:0;background:#f5f4ef;color:#1c1b19">
  <main style="max-width:640px;margin:0 auto;padding:28px 22px;background:#fff;font-family:ui-sans-serif,system-ui,sans-serif;line-height:1.55">
    <p style="color:#8b857a;font-size:12px;margin:0 0 8px">TrendingNews · ${escapeHtml(shanghaiDate(content.generatedAt))}</p>
    <h1 style="font-size:24px;margin:0 0 12px">你的每日新闻简报</h1>
    ${freshness}
    ${htmlSections || empty}
    ${unsubscribe}
  </main>
</body></html>`

  const textLines = [
    subject,
    "",
    ...content.sections.flatMap(section => [
      `## ${section.label}`,
      ...section.boards.flatMap(board => [
        `${board.platformName} · ${board.boardLabel}`,
        ...board.items.map(item => `- ${item.title} ${item.url}`),
        "",
      ]),
    ]),
  ]
  if (!content.sections.length) textLines.push("当前选择的栏目没有可发送内容。")
  if (unsubscribeUrl) textLines.push("", `退订：${unsubscribeUrl}`)

  return { subject, html, text: textLines.join("\n") }
}
