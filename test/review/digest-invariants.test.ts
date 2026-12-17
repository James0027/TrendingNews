import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { loadApi } from "../backend/load-api"
import { fixedNow, snapshotFixture } from "../backend/fixtures/snapshot"

let createDigestService: any
let createMockDigestProvider: any
let LocalJsonStore: any
let publicDigestConfig: any

beforeAll(async () => {
  const service = await loadApi("api/_lib/digest-service.js")
  const provider = await loadApi("api/_lib/digest-provider.js")
  const store = await loadApi("api/_lib/digest-store.js")
  createDigestService = service.createDigestService
  createMockDigestProvider = provider.createMockDigestProvider
  LocalJsonStore = store.LocalJsonStore
  publicDigestConfig = store.publicDigestConfig
})

async function setup() {
  const dir = await mkdtemp(join(tmpdir(), "trendingnews-review-digest-"))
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
  return { dir, provider, service }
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

describe("reviewer: digest concurrency invariants", () => {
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
  })
})
