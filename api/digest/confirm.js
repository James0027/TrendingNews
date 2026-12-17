import { createDigestService } from "../_lib/digest-service.js"
import {
  methodNotAllowed,
  publicBaseUrl,
  requestUrl,
  sendHtml,
} from "../_lib/http.js"

export default async function handler(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res)
  const token = requestUrl(req).searchParams.get("token")
  try {
    const result = await createDigestService().confirm(token)
    if (!result.ok) {
      return sendHtml(res, 400, "确认链接无效", "链接无效、已使用或已过期，请在网站重新订阅。")
    }
    const origin = publicBaseUrl(req)
    const unsubscribePath = `/api/digest/unsubscribe?token=${encodeURIComponent(result.unsubscribeToken)}`
    const unsubscribeUrl = origin ? `${origin}${unsubscribePath}` : unsubscribePath
    sendHtml(
      res,
      200,
      "订阅已确认",
      "之后会按你选择的上海时间收到每日简报。",
      `<a href="${unsubscribeUrl}">退订每日简报</a>`,
    )
  } catch {
    sendHtml(res, 503, "暂时无法确认", "订阅存储尚未就绪，请稍后再试。")
  }
}
