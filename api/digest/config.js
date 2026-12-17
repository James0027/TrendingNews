import { publicDigestConfig } from "../_lib/digest-store.js"
import { methodNotAllowed, sendJson } from "../_lib/http.js"

export default function handler(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res)
  sendJson(res, 200, publicDigestConfig())
}
