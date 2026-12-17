import { DigestServiceError, createDigestService } from "../_lib/digest-service.js"
import {
  HttpError,
  methodNotAllowed,
  publicBaseUrl,
  readJsonBody,
  sendJson,
} from "../_lib/http.js"

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, "POST")
  try {
    const payload = await readJsonBody(req)
    const result = await createDigestService().subscribe(payload, publicBaseUrl(req))
    sendJson(res, 200, result)
  } catch (error) {
    if (error instanceof DigestServiceError) {
      return sendJson(res, error.status, { ok: false, error: error.code, message: error.message })
    }
    if (error instanceof HttpError) {
      return sendJson(res, error.status, { ok: false, error: error.code, message: "请求格式不正确" })
    }
    sendJson(res, 500, { ok: false, error: "internal_error", message: "订阅请求处理失败" })
  }
}
