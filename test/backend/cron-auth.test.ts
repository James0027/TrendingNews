import { loadApi } from "./load-api"

let authorizeCronRequest: any

beforeAll(async () => {
  const api = await loadApi("api/_lib/cron-auth.js")
  authorizeCronRequest = api.authorizeCronRequest
})

describe("cron authentication", () => {
  it("accepts the configured bearer secret and rejects a mismatched one", () => {
    expect(authorizeCronRequest(
      { headers: { authorization: "Bearer secret-value" } },
      { CRON_SECRET: "secret-value" },
    )).toEqual({ ok: true })
    expect(authorizeCronRequest(
      { headers: { authorization: "Bearer wrong" } },
      { CRON_SECRET: "secret-value" },
    )).toMatchObject({ ok: false, status: 401 })
  })

  it("allows the Vercel cron header only when explicitly enabled", () => {
    expect(authorizeCronRequest(
      { headers: { "x-vercel-cron": "1" } },
      { VERCEL_CRON_ENABLED: "true" },
    )).toEqual({ ok: true })
    expect(authorizeCronRequest(
      { headers: { "x-vercel-cron": "1" } },
      { VERCEL_CRON_ENABLED: "false" },
    )).toMatchObject({ ok: false, status: 503 })
  })

  it("never exposes an open cron endpoint when no authentication is configured", () => {
    expect(authorizeCronRequest({ headers: {} }, {})).toEqual({
      ok: false,
      status: 503,
      error: "cron_not_configured",
    })
  })
})
