import { loadApi } from "../backend/load-api"

const publicLookup = async () => [{ address: "93.184.216.34", family: 4 }]
let api: any

beforeAll(async () => {
  api = await loadApi("api/_lib/article.js")
})

describe("reviewer: article SSRF defenses", () => {
  it.each([
    "::7f00:1",
    "::127.0.0.1",
    "fec0::1",
  ])("classifies the private IPv6 address %s as blocked", (address) => {
    expect(api.isPrivateAddress(address)).toBe(true)
  })

  it.each([
    "[::7f00:1]",
    "[::127.0.0.1]",
    "[fec0::1]",
  ])("blocks a Google News redirect to %s", async (target) => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(new Response("", {
        status: 302,
        headers: { location: `http://${target}/internal` },
      }))
      .mockResolvedValueOnce(new Response("<html><head><title>Internal</title></head><body></body></html>", {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
      }))

    await expect(api.fetchArticlePreview("https://news.google.com/rss/articles/abc", {
      fetchImpl,
      lookupImpl: publicLookup,
    })).rejects.toMatchObject({ code: "blocked" })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })
})
