import { authorizeCronRequest } from "../_lib/cron-auth.js"
import { DigestServiceError, createDigestService } from "../_lib/digest-service.js"
import {
  methodNotAllowed,
  publicBaseUrl,
  sendJson,
} from "../_lib/http.js"

export default async function handler(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res)
  const auth = authorizeCronRequest(req)
  if (!auth.ok) return sendJson(res, auth.status, { ok: false, error: auth.error })
  try {
    const result = await createDigestService().runCron({ baseUrl: publicBaseUrl(req) })
    sendJson(res, 200, result)
  } catch (error) {
    if (error instanceof DigestServiceError) {
      return sendJson(res, error.status, { ok: false, error: error.code, message: error.message })
    }
    sendJson(res, 500, { ok: false, error: "internal_error", message: "简报任务失败" })
  }
}
