import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { loadApi } from "./load-api"

let publicBaseUrl: any
let normalizePublicOrigin: any

beforeAll(async () => {
  const http = await loadApi("api/_lib/http.js")
  publicBaseUrl = http.publicBaseUrl
  normalizePublicOrigin = http.normalizePublicOrigin
})

const request = (headers: Record<string, string> = {}) => ({ headers })

describe("public origin configuration", () => {
  it("uses a validated DIGEST_PUBLIC_URL in production", () => {
    expect(publicBaseUrl(request({ host: "evil.example" }), {
      NODE_ENV: "production",
      DIGEST_PUBLIC_URL: "https://news.example/path",
    })).toBe("https://news.example")
  })

  it("fails closed on a production HTTP public URL instead of trusting Host", () => {
    expect(publicBaseUrl(request({
      "host": "evil.example",
      "x-forwarded-host": "attacker.example",
    }), {
      NODE_ENV: "production",
      DIGEST_PUBLIC_URL: "http://news.example",
      VERCEL_URL: "fallback.vercel.app",
    })).toBeUndefined()
  })

  it("does not fall back when DIGEST_PUBLIC_URL is invalid", () => {
    expect(publicBaseUrl(request({ host: "evil.example" }), {
      NODE_ENV: "production",
      DIGEST_PUBLIC_URL: "javascript:alert(1)",
      VERCEL_URL: "fallback.vercel.app",
    })).toBeUndefined()
  })

  it("uses VERCEL_URL as a platform fallback", () => {
    expect(publicBaseUrl(request({ host: "evil.example" }), {
      NODE_ENV: "production",
      VERCEL_URL: "trendingnews-preview.vercel.app",
    })).toBe("https://trendingnews-preview.vercel.app")
  })

  it("does not trust Host or Forwarded-Host in production", () => {
    expect(publicBaseUrl(request({
      "host": "evil.example",
      "x-forwarded-host": "attacker.example",
      "x-forwarded-proto": "https",
    }), { NODE_ENV: "production" })).toBeUndefined()
  })

  it("keeps a request-host fallback outside production for local development", () => {
    expect(publicBaseUrl(request({
      "host": "127.0.0.1:3000",
      "x-forwarded-proto": "http",
    }), { NODE_ENV: "development" })).toBe("http://127.0.0.1:3000")
  })

  it("rejects credentials, non-HTTP schemes, and HTTP in production", () => {
    expect(normalizePublicOrigin("https://user:pass@news.example")).toBeUndefined()
    expect(normalizePublicOrigin("file:///etc/passwd")).toBeUndefined()
    expect(normalizePublicOrigin("https://news.example", { production: true })).toBe("https://news.example")
    expect(normalizePublicOrigin("http://news.example", { production: true })).toBeUndefined()
  })
})

describe("vercel function bundling", () => {
  it("explicitly includes shared/sources.json in the API function bundle", async () => {
    const vercel = JSON.parse(await readFile(resolve(process.cwd(), "vercel.json"), "utf8"))
    expect(vercel.functions["api/**/*.js"].includeFiles).toContain("shared/sources.json")
  })
})
