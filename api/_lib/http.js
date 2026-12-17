import { Buffer } from "node:buffer"
import process from "node:process"

const JSON_LIMIT = 16 * 1024

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#39;")
}

export function getHeader(req, name) {
  const value = req?.headers?.[name.toLocaleLowerCase()]
  return Array.isArray(value) ? value[0] : value
}

export function requestUrl(req) {
  const raw = req?.url ?? "/"
  return new URL(raw, "http://127.0.0.1")
}

export function sendJson(res, status, payload, headers = {}) {
  const body = JSON.stringify(payload)
  res.statusCode = status
  res.setHeader("Content-Type", "application/json; charset=utf-8")
  res.setHeader("Cache-Control", "no-store")
  res.setHeader("X-Content-Type-Options", "nosniff")
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value)
  res.end(body)
}

export function sendHtml(res, status, title, message, details = "") {
  const body = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(title)} · TrendingNews</title>
  <style>
    :root{color-scheme:light dark;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f4ef;color:#1c1b19}
    main{width:min(36rem,calc(100% - 2rem));background:#fff;border:1px solid #dfdcd2;border-radius:18px;padding:2rem;box-shadow:0 20px 60px #302d2414}
    h1{font-size:1.5rem;margin:0 0 .75rem}p{line-height:1.7;margin:.5rem 0;color:#57534a}
    .details{font-size:.9rem;color:#777168}a{color:#2457a7}
    @media(prefers-color-scheme:dark){body{background:#171612;color:#f0ede4}main{background:#22211c;border-color:#3d3a31}p{color:#c7c2b5}.details{color:#969083}a{color:#8bb8ff}}
  </style>
</head>
<body><main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p>${details ? `<p class="details">${details}</p>` : ""}</main></body>
</html>`
  res.statusCode = status
  res.setHeader("Content-Type", "text/html; charset=utf-8")
  res.setHeader("Cache-Control", "no-store")
  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'")
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.end(body)
}

export async function readJsonBody(req, limit = JSON_LIMIT) {
  if (req?.body !== undefined) {
    if (Buffer.byteLength(JSON.stringify(req.body)) > limit) throw new HttpError(413, "body_too_large")
    if (Buffer.isBuffer(req.body)) {
      try {
        return JSON.parse(req.body.toString("utf8"))
      } catch {
        throw new HttpError(400, "invalid_json")
      }
    }
    if (typeof req.body === "string") {
      try {
        return JSON.parse(req.body)
      } catch {
        throw new HttpError(400, "invalid_json")
      }
    }
    return req.body
  }

  const chunks = []
  let size = 0
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.byteLength
    if (size > limit) throw new HttpError(413, "body_too_large")
    chunks.push(buffer)
  }
  if (!chunks.length) return {}
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"))
  } catch {
    throw new HttpError(400, "invalid_json")
  }
}

export class HttpError extends Error {
  constructor(status, code, message) {
    super(message ?? code)
    this.name = "HttpError"
    this.status = status
    this.code = code
  }
}

export function normalizePublicOrigin(value, options = {}) {
  const text = typeof value === "string" ? value.trim() : ""
  if (!text) return undefined
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`
  try {
    const url = new URL(candidate)
    if (!["http:", "https:"].includes(url.protocol)) return undefined
    if (url.username || url.password) return undefined
    if (options.production === true && url.protocol !== "https:") return undefined
    return url.origin
  } catch {
    return undefined
  }
}

export function publicBaseUrl(req, env = process.env) {
  const configured = env.DIGEST_PUBLIC_URL
  const production = env.NODE_ENV === "production"
  if (typeof configured === "string" && configured.trim()) {
    return normalizePublicOrigin(configured, { production })
  }
  const vercelUrl = normalizePublicOrigin(env.VERCEL_URL, { production })
  if (vercelUrl) return vercelUrl
  if (production) return undefined
  const host = getHeader(req, "x-forwarded-host") ?? getHeader(req, "host")
  if (!host || !/^[a-z0-9.-]+(?::\d+)?$/i.test(host)) return "http://127.0.0.1:3000"
  const proto = getHeader(req, "x-forwarded-proto") === "http" ? "http" : "https"
  return `${proto}://${host}`
}

export function methodNotAllowed(res, allowed = "GET") {
  sendJson(res, 405, { ok: false, error: "method_not_allowed", message: `仅支持 ${allowed}` }, { Allow: allowed })
}
