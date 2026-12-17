import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { dirname, resolve } from "node:path"
import process from "node:process"

export const DIGEST_TIMEZONE = "Asia/Shanghai"

const localQueues = new Map()

function ttlEntry(value, now, ttlMs) {
  return ttlMs > 0 ? { __expiresAt: now + ttlMs, value } : value
}

function readTtlEntry(value, now) {
  if (!value || typeof value !== "object" || !Object.hasOwn(value, "__expiresAt") || !Object.hasOwn(value, "value")) {
    return { value, expired: false }
  }
  const expiresAt = Number(value.__expiresAt)
  return !Number.isFinite(expiresAt) || expiresAt <= now
    ? { value: undefined, expired: true }
    : { value: value.value, expired: false }
}

export class LocalJsonStore {
  constructor(filePath, options = {}) {
    this.filePath = filePath
    this.fetchImpl = options.fetchImpl
    this.clock = options.clock ?? Date.now
  }

  async readAll() {
    try {
      const raw = await readFile(this.filePath, "utf8")
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}
    } catch (error) {
      if (error && error.code === "ENOENT") return {}
      throw error
    }
  }

  async writeAll(value) {
    await mkdir(dirname(this.filePath), { recursive: true })
    const temporary = `${this.filePath}.${process.pid}.${this.clock()}.tmp`
    await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, "utf8")
    await rename(temporary, this.filePath)
  }

  async locked(fn) {
    const key = resolve(this.filePath)
    const previous = localQueues.get(key) ?? Promise.resolve()
    const run = previous.then(fn, fn)
    const tail = run.catch(() => {})
    localQueues.set(key, tail)
    try {
      return await run
    } finally {
      if (localQueues.get(key) === tail) localQueues.delete(key)
    }
  }

  async get(key) {
    return this.locked(async () => {
      const all = await this.readAll()
      if (!Object.hasOwn(all, key)) return undefined
      const entry = readTtlEntry(all[key], this.clock())
      if (!entry.expired) return entry.value
      delete all[key]
      await this.writeAll(all)
      return undefined
    })
  }

  async set(key, value) {
    return this.locked(async () => {
      const all = await this.readAll()
      all[key] = value
      await this.writeAll(all)
    })
  }

  async delete(key) {
    return this.locked(async () => {
      const all = await this.readAll()
      if (!Object.hasOwn(all, key)) return
      delete all[key]
      await this.writeAll(all)
    })
  }

  async setIfAbsent(key, value, ttlMs = 0) {
    return this.locked(async () => {
      const all = await this.readAll()
      const now = this.clock()
      if (Object.hasOwn(all, key)) {
        const existing = readTtlEntry(all[key], now)
        if (!existing.expired) return false
        delete all[key]
      }
      all[key] = ttlEntry(value, now, ttlMs)
      await this.writeAll(all)
      return true
    })
  }

  async consumeConfirmation({ confirmationKey, tokenHash, subscriptionKey, unsubscribeKey, unsubscribeTokenHash, now }) {
    return this.locked(async () => {
      const all = await this.readAll()
      const index = all[confirmationKey]
      if (!index) return { status: "invalid" }
      if (Number(index.expiresAt) <= now || typeof index.emailHash !== "string" || !index.emailHash) {
        delete all[confirmationKey]
        await this.writeAll(all)
        return { status: "invalid" }
      }
      const record = all[subscriptionKey]
      if (!record || record.status !== "pending" || record.confirmationTokenHash !== tokenHash) {
        delete all[confirmationKey]
        await this.writeAll(all)
        return { status: "invalid" }
      }
      const updated = {
        ...record,
        status: "confirmed",
        updatedAt: now,
        confirmedAt: now,
        unsubscribeTokenHash,
      }
      delete updated.confirmationTokenHash
      delete updated.confirmationExpiresAt
      all[subscriptionKey] = updated
      all[unsubscribeKey] = { emailHash: index.emailHash }
      delete all[confirmationKey]
      await this.writeAll(all)
      return { status: "confirmed" }
    })
  }

  async keys(prefix = "") {
    return this.locked(async () => {
      const all = await this.readAll()
      return Object.keys(all).filter(key => key.startsWith(prefix))
    })
  }
}

export class UpstashRestStore {
  constructor({ url, token, fetchImpl = fetch, clock = Date.now }) {
    this.url = url.replace(/\/+$/, "")
    this.token = token
    this.fetchImpl = fetchImpl
    this.clock = clock
  }

  async command(args) {
    const response = await this.fetchImpl(this.url, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(8_000),
    })
    if (!response.ok) throw new Error(`upstash_http_${response.status}`)
    const payload = await response.json()
    if (payload?.error) throw new Error("upstash_request_failed")
    return payload?.result
  }

  async get(key) {
    const result = await this.command(["GET", key])
    if (result === null || result === undefined) return undefined
    try {
      return JSON.parse(result)
    } catch {
      throw new Error("upstash_invalid_value")
    }
  }

  async set(key, value) {
    await this.command(["SET", key, JSON.stringify(value)])
  }

  async delete(key) {
    await this.command(["DEL", key])
  }

  async setIfAbsent(key, value, ttlMs = 0) {
    const args = ["SET", key, JSON.stringify(value), "NX"]
    if (ttlMs > 0) args.push("PX", String(Math.max(1, Math.floor(ttlMs))))
    const result = await this.command(args)
    return result === "OK"
  }

  async consumeConfirmation({ confirmationKey, tokenHash, subscriptionKey, unsubscribeKey, unsubscribeTokenHash, now }) {
    const script = `
local rawIndex = redis.call('GET', KEYS[1])
if not rawIndex then return {'invalid'} end
local okIndex, index = pcall(cjson.decode, rawIndex)
if not okIndex then redis.call('DEL', KEYS[1]); return {'invalid'} end
local expiresAt = tonumber(index.expiresAt)
if not expiresAt or expiresAt <= tonumber(ARGV[1]) then redis.call('DEL', KEYS[1]); return {'invalid'} end
if type(index.emailHash) ~= 'string' or index.emailHash == '' then redis.call('DEL', KEYS[1]); return {'invalid'} end
local rawRecord = redis.call('GET', KEYS[2])
if not rawRecord then redis.call('DEL', KEYS[1]); return {'invalid'} end
local okRecord, record = pcall(cjson.decode, rawRecord)
if not okRecord then redis.call('DEL', KEYS[1]); return {'invalid'} end
if record.status ~= 'pending' or record.confirmationTokenHash ~= ARGV[2] then redis.call('DEL', KEYS[1]); return {'invalid'} end
record.status = 'confirmed'
record.updatedAt = tonumber(ARGV[1])
record.confirmedAt = tonumber(ARGV[1])
record.confirmationTokenHash = nil
record.confirmationExpiresAt = nil
record.unsubscribeTokenHash = ARGV[3]
redis.call('SET', KEYS[2], cjson.encode(record))
redis.call('SET', KEYS[3], cjson.encode({emailHash = index.emailHash}))
redis.call('DEL', KEYS[1])
return {'confirmed'}
`.trim()
    const result = await this.command([
      "EVAL",
      script,
      "3",
      confirmationKey,
      subscriptionKey,
      unsubscribeKey,
      String(now),
      tokenHash,
      unsubscribeTokenHash,
    ])
    return { status: Array.isArray(result) && result[0] === "confirmed" ? "confirmed" : "invalid" }
  }

  async keys(prefix = "") {
    const keys = []
    let cursor = "0"
    do {
      const result = await this.command(["SCAN", cursor, "MATCH", `${prefix}*`, "COUNT", "100"])
      if (!Array.isArray(result) || result.length < 2) throw new Error("upstash_invalid_scan")
      cursor = String(result[0])
      if (Array.isArray(result[1])) keys.push(...result[1])
    } while (cursor !== "0")
    return keys
  }
}

function intHour(value, fallback) {
  if (value === undefined || value === null || String(value).trim() === "") return fallback
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 23 ? parsed : fallback
}

function resolveDeliveryHour(env) {
  const primary = intHour(env.DIGEST_DELIVERY_HOUR, undefined)
  if (primary !== undefined) return primary
  const legacy = intHour(env.DIGEST_DEFAULT_SEND_HOUR, undefined)
  return legacy ?? 9
}

function deliveryDescription(hour) {
  return `每日约 ${String(hour).padStart(2, "0")}:00（${DIGEST_TIMEZONE}）投递；Vercel cron 实际触发时间可能延迟。`
}

export function resolveRuntimeConfig(env = process.env) {
  const hasUpstash = Boolean(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN)
  const storage = hasUpstash
    ? "upstash"
    : env.DIGEST_STORE === "local" || env.NODE_ENV === "test"
      ? "local"
      : "unavailable"

  const explicitMode = typeof env.DIGEST_EMAIL_MODE === "string" ? env.DIGEST_EMAIL_MODE.trim().toLocaleLowerCase() : ""
  const hasResend = Boolean(env.RESEND_API_KEY && env.DIGEST_FROM_EMAIL)
  const emailMode = explicitMode === "disabled"
    ? "disabled"
    : explicitMode === "mock"
      ? "mock"
      : explicitMode === "resend"
        ? hasResend ? "resend" : "disabled"
        : explicitMode
          ? "disabled"
          : env.NODE_ENV === "test"
            ? "mock"
            : hasResend
              ? "resend"
              : "disabled"

  const deliveryHour = resolveDeliveryHour(env)
  return {
    configured: storage !== "unavailable" && emailMode !== "disabled",
    emailMode,
    storage,
    timezone: DIGEST_TIMEZONE,
    deliveryHour,
    defaultSendHour: deliveryHour,
    deliveryDescription: deliveryDescription(deliveryHour),
    localStorePath: resolve(env.DIGEST_LOCAL_STORE_PATH ?? ".data/digest-store.json"),
    mockOutboxDir: resolve(env.DIGEST_MOCK_DIR ?? ".data/digest-outbox"),
    publicUrl: env.DIGEST_PUBLIC_URL,
    adminToken: env.DIGEST_TEST_TOKEN,
    cronSecret: env.CRON_SECRET,
    vercelCronEnabled: env.VERCEL_CRON_ENABLED === "true",
  }
}

export function createDigestStore(env = process.env, options = {}) {
  const config = resolveRuntimeConfig(env)
  if (config.storage === "upstash") {
    return new UpstashRestStore({
      url: env.UPSTASH_REDIS_REST_URL,
      token: env.UPSTASH_REDIS_REST_TOKEN,
      fetchImpl: options.fetchImpl,
      clock: options.clock,
    })
  }
  if (config.storage === "local") {
    return new LocalJsonStore(options.filePath ?? config.localStorePath, {
      fetchImpl: options.fetchImpl,
      clock: options.clock,
    })
  }
  return undefined
}

export function publicDigestConfig(env = process.env) {
  const config = resolveRuntimeConfig(env)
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
