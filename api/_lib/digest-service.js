import { Buffer } from "node:buffer"
import { createHash, randomBytes, timingSafeEqual } from "node:crypto"
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import process from "node:process"
import {
  activeSourceIds,
  platformIds,
  resolveSource,
  sectionIdSet,
} from "./catalog.js"
import { buildDigestContent, isSnapshotFresh, renderDigest } from "./digest-content.js"
import { createDigestProvider } from "./digest-provider.js"
import {
  DIGEST_TIMEZONE,
  createDigestStore,
  resolveRuntimeConfig,
} from "./digest-store.js"
import { normalizePublicOrigin } from "./http.js"

const EMAIL_RE = /^[^\s@]+@[^\s@][^\s.@]*\.[^\s@]{2,}$/u
const CONFIRMATION_TTL_MS = 48 * 60 * 60 * 1000
const SUBSCRIBE_CLAIM_TTL_MS = 5 * 60 * 1000
const SUBSCRIBE_RATE_LIMIT_MS = 60 * 1000
const DIGEST_SEND_CLAIM_TTL_MS = 48 * 60 * 60 * 1000
const MAX_SELECTION = 100

export class DigestServiceError extends Error {
  constructor(status, code, message) {
    super(message ?? code)
    this.name = "DigestServiceError"
    this.status = status
    this.code = code
  }
}

function isRecord(value) {
  return !!value && typeof value === "object" && !Array.isArray(value)
}

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLocaleLowerCase() : ""
}

function normalizeStringArray(value, field) {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > MAX_SELECTION || value.some(item => typeof item !== "string")) {
    throw new DigestServiceError(400, "invalid_selection", `${field} 必须是字符串数组`)
  }
  return [...new Set(value.map(item => item.trim()).filter(Boolean))]
}

export function validateDigestSubscription(payload, config = resolveRuntimeConfig()) {
  if (!isRecord(payload)) throw new DigestServiceError(400, "invalid_payload", "请求体必须是 JSON 对象")
  const email = normalizeEmail(payload.email)
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    throw new DigestServiceError(400, "invalid_email", "请输入有效邮箱地址")
  }
  if (payload.sendHour !== undefined) {
    if (!Number.isInteger(payload.sendHour) || payload.sendHour < 0 || payload.sendHour > 23) {
      throw new DigestServiceError(400, "invalid_send_hour", "sendHour 必须是 0 到 23 的整数")
    }
    if (payload.sendHour !== config.deliveryHour) {
      throw new DigestServiceError(
        400,
        "delivery_hour_fixed",
        `每日简报固定在上海时间 ${config.deliveryHour} 点投递，请使用配置中的 deliveryHour`,
      )
    }
  }
  const sendHour = config.deliveryHour

  const sections = normalizeStringArray(payload.sections, "sections")
  const requestedPlatforms = normalizeStringArray(payload.platformIds, "platformIds")
  const requestedSources = normalizeStringArray(payload.sourceIds, "sourceIds")
  const unknownSections = sections.filter(section => !sectionIdSet.has(section))
  if (unknownSections.length) throw new DigestServiceError(400, "unknown_section", "包含未知内容分区")
  const unknownPlatforms = requestedPlatforms.filter(platform => !platformIds.has(platform))
  if (unknownPlatforms.length) throw new DigestServiceError(400, "unknown_platform", "包含未知平台")
  const resolvedSources = []
  for (const sourceId of requestedSources) {
    const source = resolveSource(sourceId)
    if (!source || !activeSourceIds.has(source.id)) {
      throw new DigestServiceError(400, "unknown_source", "包含未知或已停用的来源")
    }
    resolvedSources.push(source.id)
  }
  const sourceIds = [...new Set(resolvedSources)]
  if (!sections.length && !requestedPlatforms.length && !sourceIds.length) {
    throw new DigestServiceError(400, "selection_required", "请至少选择一个内容分区、平台或栏目")
  }
  return {
    email,
    sendHour,
    sections,
    platformIds: requestedPlatforms,
    sourceIds,
  }
}

export function hashValue(value) {
  return createHash("sha256").update(value).digest("hex")
}

export function createToken() {
  return randomBytes(32).toString("base64url")
}

function constantTimeEqual(left, right) {
  const a = Buffer.from(String(left ?? ""))
  const b = Buffer.from(String(right ?? ""))
  return a.length === b.length && timingSafeEqual(a, b)
}

function tokenKey(kind, hash) {
  return `token:${kind}:${hash}`
}

function subscriptionKey(emailHash) {
  return `sub:${emailHash}`
}

function validTokenShape(token) {
  return typeof token === "string" && token.length >= 32 && token.length <= 256 && /^[\w-]+$/.test(token)
}

function subscribeClaimKey(emailHash) {
  return `claim:subscribe:${emailHash}`
}

function subscribeRateKey(emailHash) {
  return `rate:subscribe:${emailHash}`
}

function digestSentKey(emailHash, date) {
  return `digest-sent:${emailHash}:${date}`
}

function idempotentSubscribeStatus(provider) {
  return provider.mode === "mock" ? "mock_confirmation" : "confirmation_sent"
}

function shanghaiClock(now) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: DIGEST_TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(now))
      .filter(part => part.type !== "literal")
      .map(part => [part.type, part.value]),
  )
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
  }
}

export async function loadDigestSnapshot(env = process.env, options = {}) {
  if (env.DIGEST_SNAPSHOT_PATH) {
    return readSnapshotFile(resolve(env.DIGEST_SNAPSHOT_PATH))
  }
  if (env.DIGEST_SNAPSHOT_URL) {
    return fetchSnapshot(env.DIGEST_SNAPSHOT_URL, options.fetchImpl ?? fetch)
  }
  if (env.VERCEL_URL) {
    return fetchSnapshot(`https://${env.VERCEL_URL.replace(/^https?:\/\//, "")}/data/live.json`, options.fetchImpl ?? fetch)
  }
  return readSnapshotFile(resolve(process.cwd(), "public/data/live.json"))
}

async function readSnapshotFile(filePath) {
  const snapshot = JSON.parse(await readFile(filePath, "utf8"))
  if (!isRecord(snapshot) || snapshot.version !== 1 || !isRecord(snapshot.feeds)) {
    throw new DigestServiceError(503, "snapshot_unavailable", "新闻快照不可用")
  }
  return snapshot
}

async function fetchSnapshot(url, fetchImpl) {
  const response = await fetchImpl(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8_000),
  })
  if (!response.ok) throw new DigestServiceError(503, "snapshot_unavailable", "新闻快照不可用")
  const snapshot = await response.json()
  if (!isRecord(snapshot) || snapshot.version !== 1 || !isRecord(snapshot.feeds)) {
    throw new DigestServiceError(503, "snapshot_unavailable", "新闻快照不可用")
  }
  return snapshot
}

function publicStatus(config) {
  return {
    configured: config.configured,
    emailMode: config.emailMode,
    storage: config.storage,
    timezone: config.timezone,
    deliveryHour: config.deliveryHour,
    defaultSendHour: config.deliveryHour,
    deliveryDescription: config.deliveryDescription,
  }
}

function defaultPreferences(config) {
  return {
    email: "reader@example.com",
    sendHour: config.deliveryHour,
    sections: ["world", "business", "sports"],
    platformIds: ["bbc", "guardian"],
    sourceIds: [],
  }
}

export function createDigestService(options = {}) {
  const env = options.env ?? process.env
  const runtime = options.runtime ?? resolveRuntimeConfig(env)
  const clock = options.clock ?? Date.now
  const store = options.store ?? createDigestStore(env, { filePath: options.storePath, clock })
  const provider = options.provider ?? createDigestProvider(env, {
    outboxDir: options.mockOutboxDir,
    clock,
    fetchImpl: options.fetchImpl,
  })
  const snapshotLoader = options.snapshotLoader ?? (() => loadDigestSnapshot(env, { fetchImpl: options.fetchImpl }))

  function requireReady() {
    if (!store) throw new DigestServiceError(503, "setup_required", "订阅存储尚未配置")
    if (provider.mode === "disabled") throw new DigestServiceError(503, "email_not_configured", "邮件服务尚未配置")
  }

  function requireStore() {
    if (!store) throw new DigestServiceError(503, "setup_required", "订阅存储尚未配置")
  }

  function requireEmailProvider() {
    if (provider.mode === "disabled") throw new DigestServiceError(503, "email_not_configured", "邮件服务尚未配置")
  }

  function requirePublicBaseUrl(value) {
    const origin = normalizePublicOrigin(value, { production: env.NODE_ENV === "production" })
    if (!origin) throw new DigestServiceError(503, "setup_required", "订阅链接地址尚未配置")
    return origin
  }

  async function subscribe(payload, baseUrl) {
    requireReady()
    const origin = requirePublicBaseUrl(baseUrl)
    const preferences = validateDigestSubscription(payload, runtime)
    const now = clock()
    const emailHash = hashValue(preferences.email)
    const key = subscriptionKey(emailHash)
    const existing = await store.get(key)
    if (existing?.status === "confirmed") return { ok: true, status: "already_confirmed" }
    if (existing?.status === "pending" && Number(existing.confirmationExpiresAt) > now) {
      return { ok: true, status: idempotentSubscribeStatus(provider) }
    }
    const claimKey = subscribeClaimKey(emailHash)
    if (!(await store.setIfAbsent(claimKey, { at: now }, SUBSCRIBE_CLAIM_TTL_MS))) {
      return { ok: true, status: idempotentSubscribeStatus(provider) }
    }
    try {
      if (!(await store.setIfAbsent(subscribeRateKey(emailHash), { at: now }, SUBSCRIBE_RATE_LIMIT_MS))) {
        throw new DigestServiceError(429, "rate_limited", "订阅请求过于频繁，请稍后再试")
      }
      const current = await store.get(key)
      if (current?.status === "confirmed") return { ok: true, status: "already_confirmed" }
      if (current?.status === "pending" && Number(current.confirmationExpiresAt) > now) {
        return { ok: true, status: idempotentSubscribeStatus(provider) }
      }
      if (current?.confirmationTokenHash) {
        await store.delete(tokenKey("confirm", current.confirmationTokenHash))
      }

      const token = createToken()
      const tokenHash = hashValue(token)
      const confirmUrl = `${origin}/api/digest/confirm?token=${encodeURIComponent(token)}`
      const record = {
        email: preferences.email,
        sendHour: preferences.sendHour,
        sections: preferences.sections,
        platformIds: preferences.platformIds,
        sourceIds: preferences.sourceIds,
        status: "pending",
        createdAt: now,
        updatedAt: now,
        confirmationTokenHash: tokenHash,
        confirmationExpiresAt: now + CONFIRMATION_TTL_MS,
      }
      await store.set(key, record)
      await store.set(tokenKey("confirm", tokenHash), {
        emailHash,
        expiresAt: record.confirmationExpiresAt,
      })
      try {
        await provider.sendConfirmation({ to: preferences.email, confirmUrl })
      } catch {
        await Promise.all([
          store.delete(key),
          store.delete(tokenKey("confirm", tokenHash)),
        ])
        throw new DigestServiceError(502, "email_failed", "确认邮件发送失败，请稍后重试")
      }
      return provider.mode === "mock"
        ? { ok: true, status: "mock_confirmation", confirmUrl }
        : { ok: true, status: "confirmation_sent" }
    } finally {
      await store.delete(claimKey).catch(() => {})
    }
  }

  async function confirm(token) {
    requireStore()
    if (!validTokenShape(token)) return { ok: false, error: "invalid_token" }
    const now = clock()
    const tokenHash = hashValue(token)
    const confirmationKey = tokenKey("confirm", tokenHash)
    const index = await store.get(confirmationKey)
    if (!index || typeof index.emailHash !== "string" || !index.emailHash) {
      if (index) await store.delete(confirmationKey).catch(() => {})
      return { ok: false, error: "invalid_token" }
    }
    const unsubscribeToken = createToken()
    const unsubscribeHash = hashValue(unsubscribeToken)
    const outcome = await store.consumeConfirmation({
      confirmationKey,
      tokenHash,
      subscriptionKey: subscriptionKey(index.emailHash),
      unsubscribeKey: tokenKey("unsubscribe", unsubscribeHash),
      unsubscribeTokenHash: unsubscribeHash,
      now,
    })
    if (outcome.status !== "confirmed") return { ok: false, error: "invalid_token" }
    return { ok: true, status: "confirmed", unsubscribeToken }
  }

  async function unsubscribe(token) {
    requireStore()
    if (!validTokenShape(token)) return { ok: false, error: "invalid_token" }
    const tokenHash = hashValue(token)
    const key = tokenKey("unsubscribe", tokenHash)
    const index = await store.get(key)
    if (!index) return { ok: false, error: "invalid_token" }
    const subKey = subscriptionKey(index.emailHash)
    const record = await store.get(subKey)
    if (!record) {
      await store.delete(key)
      return { ok: false, error: "invalid_token" }
    }
    await Promise.all([
      store.delete(subKey),
      store.delete(key),
      record.confirmationTokenHash ? store.delete(tokenKey("confirm", record.confirmationTokenHash)) : Promise.resolve(),
      record.unsubscribeTokenHash && record.unsubscribeTokenHash !== tokenHash
        ? store.delete(tokenKey("unsubscribe", record.unsubscribeTokenHash))
        : Promise.resolve(),
    ])
    return { ok: true, status: "unsubscribed" }
  }

  async function sendTest({ email, authorization } = {}) {
    requireEmailProvider()
    const normalized = normalizeEmail(email)
    if (!normalized || normalized.length > 254 || !EMAIL_RE.test(normalized)) {
      throw new DigestServiceError(400, "invalid_email", "请输入有效邮箱地址")
    }
    const adminAllowed = runtime.adminToken && constantTimeEqual(authorization, `Bearer ${runtime.adminToken}`)
    if (provider.mode !== "mock" && !adminAllowed) {
      throw new DigestServiceError(403, "forbidden", "测试发送需要本地管理员令牌")
    }
    const snapshot = await snapshotLoader()
    const preferences = options.testPreferences ?? defaultPreferences(runtime)
    const content = buildDigestContent({ snapshot, preferences, now: clock() })
    const rendered = renderDigest(content, { prefix: "[测试] " })
    const result = await provider.sendDigest({
      to: normalized,
      ...rendered,
      idempotencyKey: `digest-test:${hashValue(normalized)}:${clock()}`,
      kind: "test",
    })
    return {
      ok: true,
      mode: provider.mode,
      subject: rendered.subject,
      boards: content.boards,
      items: content.itemCount,
      outboxId: result?.id,
    }
  }

  async function runCron({ baseUrl } = {}) {
    requireReady()
    const origin = requirePublicBaseUrl(baseUrl ?? runtime.publicUrl ?? env.VERCEL_URL)
    const now = clock()
    const { date, hour } = shanghaiClock(now)
    const snapshot = await snapshotLoader()
    const keys = await store.keys("sub:")
    let due = 0
    let sent = 0
    let skipped = 0
    let failed = 0
    for (const key of keys) {
      const record = await store.get(key)
      if (!record || record.status !== "confirmed") continue
      due += 1
      if (record.lastSentDate === date) {
        skipped += 1
        continue
      }
      if (typeof record.email !== "string" || !record.email) {
        failed += 1
        continue
      }
      const emailHash = hashValue(record.email)
      const claimKey = digestSentKey(emailHash, date)
      if (!(await store.setIfAbsent(claimKey, { at: now }, DIGEST_SEND_CLAIM_TTL_MS))) {
        skipped += 1
        continue
      }
      const preferences = {
        sections: Array.isArray(record.sections) ? record.sections : [],
        platformIds: Array.isArray(record.platformIds) ? record.platformIds : [],
        sourceIds: Array.isArray(record.sourceIds) ? record.sourceIds : [],
      }
      const personal = buildDigestContent({ snapshot, preferences, now })
      if (!personal.itemCount) {
        await store.delete(claimKey).catch(() => {})
        skipped += 1
        continue
      }
      const unsubscribeToken = createToken()
      const unsubscribeHash = hashValue(unsubscribeToken)
      const unsubscribeUrl = `${origin}/api/digest/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`
      const rendered = renderDigest(personal, { unsubscribeUrl })
      try {
        await store.set(tokenKey("unsubscribe", unsubscribeHash), { emailHash })
        await provider.sendDigest({
          to: record.email,
          ...rendered,
          idempotencyKey: `digest:${emailHash}:${date}`,
          kind: "daily",
        })
      } catch {
        await Promise.all([
          store.delete(claimKey).catch(() => {}),
          store.delete(tokenKey("unsubscribe", unsubscribeHash)).catch(() => {}),
        ])
        failed += 1
        continue
      }
      try {
        await store.set(key, {
          ...record,
          updatedAt: now,
          lastSentDate: date,
          lastSentAt: now,
          unsubscribeTokenHash: unsubscribeHash,
        })
        if (record.unsubscribeTokenHash && record.unsubscribeTokenHash !== unsubscribeHash) {
          await store.delete(tokenKey("unsubscribe", record.unsubscribeTokenHash))
        }
        sent += 1
      } catch {
        // The provider accepted the email, so keep the claim to prevent a
        // duplicate send. The next Shanghai date has a different claim key.
        failed += 1
      }
    }
    return {
      ok: true,
      timezone: DIGEST_TIMEZONE,
      date,
      hour,
      deliveryHour: runtime.deliveryHour,
      due,
      sent,
      skipped,
      failed,
      snapshotFresh: isSnapshotFresh(snapshot.generatedAt, now),
    }
  }

  return {
    config: publicStatus(runtime),
    subscribe,
    confirm,
    unsubscribe,
    sendTest,
    runCron,
    _snapshotLoader: snapshotLoader,
  }
}
