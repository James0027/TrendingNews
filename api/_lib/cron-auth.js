import { Buffer } from "node:buffer"
import { timingSafeEqual } from "node:crypto"
import process from "node:process"
import { getHeader } from "./http.js"

function safeEqual(left, right) {
  const a = Buffer.from(String(left ?? ""))
  const b = Buffer.from(String(right ?? ""))
  return a.length === b.length && timingSafeEqual(a, b)
}

export function authorizeCronRequest(req, env = process.env) {
  if (env.CRON_SECRET) {
    const authorization = getHeader(req, "authorization") ?? ""
    if (safeEqual(authorization, `Bearer ${env.CRON_SECRET}`)) return { ok: true }
    return { ok: false, status: 401, error: "unauthorized" }
  }
  if (env.VERCEL_CRON_ENABLED === "true" && getHeader(req, "x-vercel-cron")) {
    return { ok: true }
  }
  return { ok: false, status: 503, error: "cron_not_configured" }
}
