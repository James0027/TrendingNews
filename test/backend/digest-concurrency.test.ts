import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { loadApi } from "./load-api"
import { fixedNow, snapshotFixture } from "./fixtures/snapshot"

let createDigestService: any
let createMockDigestProvider: any
let LocalJsonStore: any
let UpstashRestStore: any
let publicDigestConfig: any

beforeAll(async () => {
  const service = await loadApi("api/_lib/digest-service.js")
  const provider = await loadApi("api/_lib/digest-provider.js")
  const store = await loadApi("api/_lib/digest-store.js")
  createDigestService = service.createDigestService
  createMockDigestProvider = provider.createMockDigestProvider
  LocalJsonStore = store.LocalJsonStore
  UpstashRestStore = store.UpstashRestStore
  publicDigestConfig = store.publicDigestConfig
})

async function setup() {
  const dir = await mkdtemp(join(tmpdir(), "trendingnews-concurrency-"))
  const store = new LocalJsonStore(join(dir, "store.json"), { clock: () => fixedNow })
  const provider = createMockDigestProvider({
    outboxDir: join(dir, "outbox"),
    clock: () => fixedNow,
  })
  const service = createDigestService({
    env: {
      NODE_ENV: "test",
      DIGEST_STORE: "local",
      DIGEST_EMAIL_MODE: "mock",
      DIGEST_DELIVERY_HOUR: "9",
      DIGEST_LOCAL_STORE_PATH: join(dir, "store.json"),
    },
    store,
    provider,
    clock: () => fixedNow,
    snapshotLoader: async () => snapshotFixture,
  })
  return { dir, store, provider, service }
}

async function subscribeConfirmed(service: any) {
  const result = await service.subscribe({
    email: "reader@example.com",
    sections: ["sports"],
    platformIds: [],
    sourceIds: [],
  }, "https://news.example")
  const token = new URL(result.confirmUrl).searchParams.get("token")
  if (!token) throw new Error("missing confirmation token")
  const confirmed = await service.confirm(token)
  if (!confirmed.ok) throw new Error("subscription did not confirm")
  return confirmed
}

describe("digest atomic invariants", () => {
  it("allows a confirmation token to be consumed only once under concurrency", async () => {
    const { dir, service } = await setup()
    try {
      const subscription = await service.subscribe({
        email: "reader@example.com",
        sections: ["sports"],
        platformIds: [],
        sourceIds: [],
      }, "https://news.example")
      const token = new URL(subscription.confirmUrl).searchParams.get("token")
      if (!token) throw new Error("missing confirmation token")

      const results = await Promise.all([
        service.confirm(token),
        service.confirm(token),
      ])

      expect(results.filter((result: any) => result.ok && result.status === "confirmed")).toHaveLength(1)
      expect(results.filter((result: any) => !result.ok)).toEqual([
        expect.objectContaining({ error: "invalid_token" }),
      ])
      expect(results.filter((result: any) => result.ok)).toHaveLength(1)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("sends only one confirmation email for concurrent duplicate subscriptions", async () => {
    const { dir, provider, service } = await setup()
    const sendConfirmation = vi.spyOn(provider, "sendConfirmation")
    try {
      const payload = {
        email: "reader@example.com",
        sections: ["sports"],
        platformIds: [],
        sourceIds: [],
      }
      await Promise.all([
        service.subscribe(payload, "https://news.example"),
        service.subscribe(payload, "https://news.example"),
      ])

      expect(sendConfirmation).toHaveBeenCalledTimes(1)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("sends at most one daily digest when cron runs concurrently", async () => {
    const { dir, provider, service } = await setup()
    const sendDigest = vi.spyOn(provider, "sendDigest")
    try {
      await subscribeConfirmed(service)

      const runs = await Promise.all([
        service.runCron({ baseUrl: "https://news.example" }),
        service.runCron({ baseUrl: "https://news.example" }),
      ])

      expect(sendDigest).toHaveBeenCalledTimes(1)
      expect(runs.reduce((total: number, run: any) => total + run.sent, 0)).toBe(1)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("persists lastSentDate after a successful cron send", async () => {
    const { dir, store, service } = await setup()
    try {
      await subscribeConfirmed(service)
      const first = await service.runCron({ baseUrl: "https://news.example" })
      expect(first).toMatchObject({ sent: 1, failed: 0 })
      const keys = await store.keys("sub:")
      const record = await store.get(keys[0])
      expect(record.lastSentDate).toBe("2026-11-18")
      expect(record.lastSentAt).toBe(fixedNow)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("releases the daily claim when the provider fails so retry is possible", async () => {
    const { dir, provider, service } = await setup()
    const sendDigest = vi.spyOn(provider, "sendDigest")
    try {
      await subscribeConfirmed(service)
      sendDigest.mockRejectedValueOnce(new Error("provider unavailable"))

      const failed = await service.runCron({ baseUrl: "https://news.example" })
      expect(failed).toMatchObject({ sent: 0, failed: 1 })

      const retried = await service.runCron({ baseUrl: "https://news.example" })
      expect(retried).toMatchObject({ sent: 1, failed: 0 })
      expect(sendDigest).toHaveBeenCalledTimes(2)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("fails closed when an explicit email mode is invalid", () => {
    expect(publicDigestConfig({
      NODE_ENV: "production",
      DIGEST_EMAIL_MODE: "resnd",
      RESEND_API_KEY: "re_test_only",
      DIGEST_FROM_EMAIL: "news@example.com",
      UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "test-token",
    })).toMatchObject({
      configured: false,
      emailMode: "disabled",
      storage: "upstash",
    })
    expect(publicDigestConfig({
      NODE_ENV: "production",
      RESEND_API_KEY: "re_test_only",
      DIGEST_FROM_EMAIL: "news@example.com",
    }).emailMode).toBe("resend")
  })

  it("uses atomic SET NX/PX and EVAL commands for Upstash", async () => {
    const calls: any[][] = []
    const fetchImpl = vi.fn(async (_url: string, init: any) => {
      const args = JSON.parse(String(init?.body))
      calls.push(args)
      const result = args[0] === "EVAL" ? ["confirmed"] : "OK"
      return new Response(JSON.stringify({ result }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    })
    const store = new UpstashRestStore({
      url: "https://example.upstash.io/",
      token: "test-token",
      fetchImpl,
    })

    await expect(store.setIfAbsent("claim:subscribe:abc", { at: 1 }, 60_000)).resolves.toBe(true)
    expect(calls[0]).toEqual(["SET", "claim:subscribe:abc", JSON.stringify({ at: 1 }), "NX", "PX", "60000"])

    await expect(store.consumeConfirmation({
      confirmationKey: "token:confirm:hash",
      tokenHash: "hash",
      subscriptionKey: "sub:email-hash",
      unsubscribeKey: "token:unsubscribe:unsub",
      unsubscribeTokenHash: "unsub",
      now: 1_000,
    })).resolves.toEqual({ status: "confirmed" })

    const evalCall = calls[1]
    expect(evalCall[0]).toBe("EVAL")
    expect(evalCall[2]).toBe("3")
    expect(evalCall.slice(3)).toEqual([
      "token:confirm:hash",
      "sub:email-hash",
      "token:unsubscribe:unsub",
      "1000",
      "hash",
      "unsub",
    ])
    expect(String(evalCall[1])).toContain("redis.call('GET', KEYS[1])")
    expect(String(evalCall[1])).toContain("redis.call('DEL', KEYS[1])")
    expect(String(evalCall[1])).toContain("record.status = 'confirmed'")
  })
})
