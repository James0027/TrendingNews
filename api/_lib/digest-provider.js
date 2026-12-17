import { randomUUID } from "node:crypto"
import { mkdir, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import process from "node:process"
import { resolveRuntimeConfig } from "./digest-store.js"

function maskEmail(email) {
  const [local, domain] = String(email).split("@")
  if (!local || !domain) return "reader"
  return `${local.slice(0, 1)}***@${domain}`
}

function confirmationCopy(confirmUrl) {
  const subject = "确认订阅 TrendingNews 每日简报"
  const text = [
    "你刚刚请求订阅 TrendingNews 每日简报。",
    "",
    `请在 48 小时内打开以下链接确认订阅：${confirmUrl}`,
    "",
    "如果这不是你的操作，请忽略本邮件；不会自动订阅。",
  ].join("\n")
  const html = `<!doctype html>
<html lang="zh-CN"><body style="font-family:system-ui,sans-serif;line-height:1.7;color:#1c1b19">
  <h2>确认订阅 TrendingNews 每日简报</h2>
  <p>你刚刚请求订阅每日新闻摘要。请在 48 小时内确认：</p>
  <p><a href="${confirmUrl}" rel="noreferrer">确认订阅</a></p>
  <p style="color:#777">如果这不是你的操作，请忽略本邮件；不会自动订阅。</p>
</body></html>`
  return { subject, text, html }
}

export function createMockDigestProvider({ outboxDir, clock = Date.now } = {}) {
  const directory = resolve(outboxDir ?? ".data/digest-outbox")
  async function writeOutbox(kind, payload) {
    await mkdir(directory, { recursive: true })
    const id = randomUUID()
    const createdAt = new Date(clock()).toISOString()
    const file = join(directory, `${createdAt.replace(/[:.]/g, "-")}-${kind}-${id}.json`)
    await writeFile(file, `${JSON.stringify({ id, kind, createdAt, ...payload }, null, 2)}\n`, "utf8")
    console.info(`[digest] mock ${kind} queued for ${maskEmail(payload.to)}`)
    return { id, file }
  }

  return {
    mode: "mock",
    async sendConfirmation({ to, confirmUrl }) {
      const copy = confirmationCopy(confirmUrl)
      return writeOutbox("confirmation", { to, confirmUrl, ...copy })
    },
    async sendDigest({ to, subject, html, text, idempotencyKey, kind = "daily" }) {
      return writeOutbox(kind, { to, subject, html, text, idempotencyKey })
    },
  }
}

export function createResendDigestProvider({ apiKey, from, fetchImpl = fetch }) {
  async function send(payload, idempotencyKey) {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) throw new Error(`resend_http_${response.status}`)
    const data = await response.json().catch(() => ({}))
    return { id: typeof data?.id === "string" ? data.id : undefined }
  }

  return {
    mode: "resend",
    async sendConfirmation({ to, confirmUrl }) {
      const copy = confirmationCopy(confirmUrl)
      return send({ to, ...copy }, `confirm-${confirmUrl.slice(-32)}`)
    },
    async sendDigest({ to, subject, html, text, idempotencyKey }) {
      return send({ to, subject, html, text }, idempotencyKey)
    },
  }
}

export function createDigestProvider(env = process.env, options = {}) {
  const config = resolveRuntimeConfig(env)
  if (config.emailMode === "mock") {
    return createMockDigestProvider({
      outboxDir: options.outboxDir ?? config.mockOutboxDir,
      clock: options.clock,
    })
  }
  if (config.emailMode === "resend") {
    return createResendDigestProvider({
      apiKey: env.RESEND_API_KEY,
      from: env.DIGEST_FROM_EMAIL,
      fetchImpl: options.fetchImpl,
    })
  }
  return {
    mode: "disabled",
    async sendConfirmation() {
      throw new Error("email_not_configured")
    },
    async sendDigest() {
      throw new Error("email_not_configured")
    },
  }
}
