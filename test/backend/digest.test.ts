import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { loadApi } from "./load-api"
import { fixedNow, snapshotFixture } from "./fixtures/snapshot"

let createMockDigestProvider: any
let createDigestService: any
let DigestServiceError: any
let LocalJsonStore: any
let publicDigestConfig: any

beforeAll(async () => {
  const provider = await loadApi("api/_lib/digest-provider.js")
  const service = await loadApi("api/_lib/digest-service.js")
  const store = await loadApi("api/_lib/digest-store.js")
  createMockDigestProvider = provider.createMockDigestProvider
  createDigestService = service.createDigestService
  DigestServiceError = service.DigestServiceError
  LocalJsonStore = store.LocalJsonStore
  publicDigestConfig = store.publicDigestConfig
})

async function setup(now = fixedNow) {
  const dir = await mkdtemp(join(tmpdir(), "trendingnews-digest-"))
  const store = new LocalJsonStore(join(dir, "store.json"), { clock: () => now })
  const provider = createMockDigestProvider({ outboxDir: join(dir, "outbox"), clock: () => now })
  const env = {
    NODE_ENV: "test",
    DIGEST_STORE: "local",
    DIGEST_EMAIL_MODE: "mock",
    DIGEST_LOCAL_STORE_PATH: join(dir, "store.json"),
    DIGEST_DELIVERY_HOUR: "9",
  }
  const service = createDigestService({
    env,
    store,
    provider,
    clock: () => now,
    snapshotLoader: async () => snapshotFixture,
  })
  return { dir, store, provider, service, env }
}

describe("digest subscription lifecycle", () => {
  it("exposes the fixed daily delivery window", () => {
    expect(publicDigestConfig({
      NODE_ENV: "test",
      DIGEST_EMAIL_MODE: "mock",
      DIGEST_DELIVERY_HOUR: "9",
    })).toMatchObject({
      timezone: "Asia/Shanghai",
      deliveryHour: 9,
      defaultSendHour: 9,
    })
  })

  it("defaults deliveryHour to 09:00 and reads the legacy alias only when the new value is absent or invalid", () => {
    expect(publicDigestConfig({ NODE_ENV: "test" })).toMatchObject({
      timezone: "Asia/Shanghai",
      deliveryHour: 9,
      defaultSendHour: 9,
    })
    expect(publicDigestConfig({
      NODE_ENV: "test",
      DIGEST_DELIVERY_HOUR: "",
      DIGEST_DEFAULT_SEND_HOUR: "10",
    }).deliveryHour).toBe(10)
    expect(publicDigestConfig({
      NODE_ENV: "test",
      DIGEST_DELIVERY_HOUR: "11",
      DIGEST_DEFAULT_SEND_HOUR: "10",
    }).deliveryHour).toBe(11)
    expect(publicDigestConfig({
      NODE_ENV: "test",
      DIGEST_DELIVERY_HOUR: "not-an-hour",
      DIGEST_DEFAULT_SEND_HOUR: "10",
    }).deliveryHour).toBe(10)
  })

  it("validates email and selection inputs", async () => {
    const service = createDigestService({ env: { NODE_ENV: "test", DIGEST_EMAIL_MODE: "mock" } })
    await expect(service.subscribe({
      email: "not-an-email",
      sendHour: 9,
      sections: ["world"],
    }, "https://example.com")).rejects.toMatchObject({ status: 400, code: "invalid_email" })
    await expect(service.subscribe({
      email: "reader@example.com",
      sendHour: 9,
      sections: ["unknown"],
    }, "https://example.com")).rejects.toMatchObject({ code: "unknown_section" })
    await expect(service.subscribe({
      email: "reader@example.com",
      sendHour: 9,
      sections: [],
      platformIds: [],
      sourceIds: [],
    }, "https://example.com")).rejects.toMatchObject({ code: "selection_required" })
    await expect(service.subscribe({
      email: "reader@example.com",
      sendHour: 10,
      sections: ["world"],
    }, "https://example.com")).rejects.toMatchObject({ code: "delivery_hour_fixed" })
  })

  it("supports double opt-in, idempotent pending requests, single-use confirm, and unsubscribe", async () => {
    const { dir, store, provider, service } = await setup()
    const confirmationSpy = vi.spyOn(provider, "sendConfirmation")
    const payload = {
      email: "Reader@Example.com",
      sendHour: 9,
      sections: ["world", "business"],
      platformIds: ["bbc"],
      sourceIds: [],
    }
    try {
      const first = await service.subscribe(payload, "https://news.example")
      expect(first.status).toBe("mock_confirmation")
      expect(first.confirmUrl).toContain("/api/digest/confirm?token=")
      const token = new URL(first.confirmUrl).searchParams.get("token")
      expect(token).toBeTruthy()
      if (!token) throw new Error("missing confirmation token")

      const duplicate = await service.subscribe(payload, "https://news.example")
      expect(duplicate.status).toBe("mock_confirmation")
      expect(duplicate.confirmUrl).toBeUndefined()
      expect(confirmationSpy).toHaveBeenCalledTimes(1)

      const storeText = await readFile(join(dir, "store.json"), "utf8")
      expect(storeText).not.toContain(token)

      const confirmed = await service.confirm(token)
      expect(confirmed).toMatchObject({ ok: true, status: "confirmed" })
      expect(confirmed.unsubscribeToken).toBeTruthy()
      expect(await service.confirm(token)).toEqual({ ok: false, error: "invalid_token" })

      const unsubscribed = await service.unsubscribe(confirmed.unsubscribeToken)
      expect(unsubscribed).toEqual({ ok: true, status: "unsubscribed" })
      expect(await store.keys("sub:")).toEqual([])
      expect(await service.unsubscribe(confirmed.unsubscribeToken)).toEqual({ ok: false, error: "invalid_token" })
      expect(JSON.stringify(first)).not.toContain("reader@example.com")
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("sends a mock test digest only through the mock provider", async () => {
    const { dir, service, provider } = await setup()
    const sendSpy = vi.spyOn(provider, "sendDigest")
    try {
      const result = await service.sendTest({ email: "reader@example.com" })
      expect(result).toMatchObject({ ok: true, mode: "mock" })
      expect(result.items).toBeGreaterThan(0)
      expect(sendSpy).toHaveBeenCalledTimes(1)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("allows a mock test send without durable subscription storage", async () => {
    const dir = await mkdtemp(join(tmpdir(), "trendingnews-digest-test-"))
    const provider = createMockDigestProvider({ outboxDir: join(dir, "outbox"), clock: () => fixedNow })
    const service = createDigestService({
      env: { NODE_ENV: "production", DIGEST_STORE: "unavailable", DIGEST_EMAIL_MODE: "mock" },
      store: undefined,
      provider,
      runtime: {
        configured: false,
        emailMode: "mock",
        storage: "unavailable",
        timezone: "Asia/Shanghai",
        deliveryHour: 9,
        defaultSendHour: 9,
        deliveryDescription: "每日约 09:00（Asia/Shanghai）投递；Vercel cron 实际触发时间可能延迟。",
        localStorePath: "",
        mockOutboxDir: join(dir, "outbox"),
        publicUrl: undefined,
        adminToken: undefined,
      },
      clock: () => fixedNow,
      snapshotLoader: async () => snapshotFixture,
    })
    try {
      await expect(service.sendTest({ email: "reader@example.com" })).resolves.toMatchObject({
        ok: true,
        mode: "mock",
      })
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("sends one daily digest per confirmed subscription and skips repeats", async () => {
    const { dir, service, provider } = await setup()
    const sendSpy = vi.spyOn(provider, "sendDigest")
    try {
      const subscription = await service.subscribe({
        email: "reader@example.com",
        sendHour: 9,
        sections: ["sports"],
        platformIds: [],
        sourceIds: [],
      }, "https://news.example")
      const token = new URL(subscription.confirmUrl).searchParams.get("token")
      if (!token) throw new Error("missing confirmation token")
      await service.confirm(token)

      const first = await service.runCron({ baseUrl: "https://news.example" })
      expect(first).toMatchObject({ due: 1, sent: 1, skipped: 0, failed: 0 })
      const second = await service.runCron({ baseUrl: "https://news.example" })
      expect(second).toMatchObject({ due: 1, sent: 0, skipped: 1, failed: 0 })
      expect(sendSpy).toHaveBeenCalledTimes(1)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("sends confirmed subscriptions when cron runs outside the delivery hour", async () => {
    const night = fixedNow + 13 * 60 * 60 * 1000
    const { dir, service, provider } = await setup(night)
    const sendSpy = vi.spyOn(provider, "sendDigest")
    try {
      const subscription = await service.subscribe({
        email: "reader@example.com",
        sections: ["sports"],
        platformIds: [],
        sourceIds: [],
      }, "https://news.example")
      const token = new URL(subscription.confirmUrl).searchParams.get("token")
      if (!token) throw new Error("missing confirmation token")
      await service.confirm(token)

      const result = await service.runCron({ baseUrl: "https://news.example" })
      expect(result).toMatchObject({
        hour: 22,
        deliveryHour: 9,
        due: 1,
        sent: 1,
        skipped: 0,
        failed: 0,
      })
      expect(sendSpy).toHaveBeenCalledTimes(1)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("delivers confirmed legacy records whose stored sendHour differs from the fixed window", async () => {
    const night = fixedNow + 13 * 60 * 60 * 1000
    const { dir, store, service, provider } = await setup(night)
    const sendSpy = vi.spyOn(provider, "sendDigest")
    try {
      await store.set("sub:legacy-reader", {
        email: "legacy@example.com",
        sendHour: 18,
        sections: ["sports"],
        platformIds: [],
        sourceIds: [],
        status: "confirmed",
        createdAt: night - 86_400_000,
        updatedAt: night - 86_400_000,
      })

      const result = await service.runCron({ baseUrl: "https://news.example" })
      expect(result).toMatchObject({ hour: 22, deliveryHour: 9, due: 1, sent: 1, skipped: 0, failed: 0 })
      expect(sendSpy).toHaveBeenCalledTimes(1)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("rejects unknown platform and source IDs", async () => {
    const service = createDigestService({ env: { NODE_ENV: "test", DIGEST_EMAIL_MODE: "mock" } })
    await expect(service.subscribe({
      email: "reader@example.com",
      sections: [],
      platformIds: ["not-a-platform"],
    }, "https://example.com")).rejects.toBeInstanceOf(DigestServiceError)
    await expect(service.subscribe({
      email: "reader@example.com",
      sections: [],
      sourceIds: ["not-a-source"],
    }, "https://example.com")).rejects.toBeInstanceOf(DigestServiceError)
  })
})
