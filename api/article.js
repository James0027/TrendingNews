import { handleArticleRequest } from "./_lib/article.js"

export default function handler(req, res) {
  return handleArticleRequest(req, res)
}
