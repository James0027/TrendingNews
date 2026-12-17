import { createDigestService } from "../_lib/digest-service.js"
import {
  methodNotAllowed,
  requestUrl,
  sendHtml,
} from "../_lib/http.js"

export default async function handler(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res)
  const token = requestUrl(req).searchParams.get("token")
  try {
    const result = await createDigestService().unsubscribe(token)
    if (!result.ok) {
      return sendHtml(res, 400, "退订链接无效", "链接无效或已使用，你可以在网站重新订阅。")
    }
    sendHtml(res, 200, "已退订每日简报", "之后不会再发送每日简报。")
  } catch {
    sendHtml(res, 503, "暂时无法退订", "订阅存储尚未就绪，请稍后再试。")
  }
}
