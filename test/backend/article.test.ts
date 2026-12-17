import { loadApi } from "./load-api"

const publicLookup = async () => [{ address: "93.184.216.34", family: 4 }]
let api: any

beforeAll(async () => {
  api = await loadApi("api/_lib/article.js")
})

describe("article URL safety", () => {
  it.each([
    "http://127.0.0.1/private",
    "http://10.0.0.1/private",
    "http://169.254.169.254/latest/meta-data",
    "http://[::1]/private",
    "http://localhost/private",
    "file:///etc/passwd",
    "https://www.bbc.com:8443/news",
    "https://user:pass@www.bbc.com/news",
  ])("blocks %s", (value) => {
    expect(() => api.validateArticleUrl(value)).toThrow(api.ArticleError)
  })

  it("blocks non-allowlisted public domains", () => {
    expect(() => api.validateArticleUrl("https://example.com/article")).toThrow(expect.objectContaining({ code: "unsupported_domain" }))
  })

  it("allows active article domains and public IP ranges", () => {
    expect(api.validateArticleUrl("https://www.bbc.com/news/world").hostname).toBe("www.bbc.com")
    expect(api.validateArticleUrl("https://news.google.com/rss/articles/abc").hostname).toBe("news.google.com")
    expect(api.validateArticleUrl("https://www.aljazeera.com/news/2026/11/example").hostname).toBe("www.aljazeera.com")
    expect(api.validateArticleUrl("https://www.nature.com/articles/example").hostname).toBe("www.nature.com")
    expect(api.validateArticleUrl("https://www.dw.com/en/example/a-1").hostname).toBe("www.dw.com")
    expect(api.isPrivateAddress("93.184.216.34")).toBe(false)
    expect(api.isPrivateAddress("198.51.100.1")).toBe(true)
    expect(api.isPrivateAddress("fd00::1")).toBe(true)
  })

  it.each([
    "::7f00:1",
    "::127.0.0.1",
    "fec0::1",
    "::ffff:127.0.0.1",
    "64:ff9b::7f00:1",
    "2002:7f00:1::",
    "2001:0000:4136:e378:8000:63bf:3fff:fdd2",
    "2001:db8::1",
    "fd00::1",
    "fe80::1",
    "ff02::1",
    "::",
    "::1",
  ])("classifies the non-global address %s as private", (address) => {
    expect(api.isPrivateAddress(address)).toBe(true)
  })

  it.each([
    "2606:4700:4700::1111",
    "2001:4860:4860::8888",
  ])("accepts the global IPv6 address %s", (address) => {
    expect(api.isPrivateAddress(address)).toBe(false)
  })

  it.each([
    "http://[::7f00:1]/private",
    "http://[::127.0.0.1]/private",
    "http://[fec0::1]/private",
    "http://[::ffff:127.0.0.1]/private",
    "http://[64:ff9b::7f00:1]/private",
  ])("blocks the bracketed private IPv6 URL %s", (value) => {
    expect(() => api.validateArticleUrl(value, { allowExternalHosts: true })).toThrow(expect.objectContaining({ code: "blocked" }))
  })
})

describe("article HTML extraction", () => {
  it("strips active content and bounds the excerpt", () => {
    const paragraph = "这是用于测试摘要边界的正文段落，包含足够多的文字以避免被短段落过滤。".repeat(80)
    const result = api.sanitizeArticleHtml(`<!doctype html>
      <html><head>
        <title>测试标题</title>
        <meta property="og:site_name" content="测试站点">
        <meta name="description" content="简短说明">
        <meta property="og:image" content="javascript:alert(1)">
      </head><body>
        <script>alert('xss')</script>
        <article><p>${paragraph}</p></article>
      </body></html>`, new URL("https://www.bbc.com/news/test"), "2026-11-18T00:00:00.000Z")
    expect(result.title).toBe("测试标题")
    expect(result.siteName).toBe("测试站点")
    expect(result.image).toBeUndefined()
    expect(result.excerpt).not.toContain("alert")
    expect(result.excerpt.length).toBeLessThanOrEqual(1_200)
    expect(result.truncated).toBe(true)
    expect(result.contentMode).toBe("excerpt")
  })

  it("does not expose loopback image URLs from page metadata", () => {
    const result = api.sanitizeArticleHtml(`<html><head>
      <title>Title</title>
      <meta property="og:image" content="http://127.0.0.1/private.png">
    </head><body><article><p>${"Readable paragraph text. ".repeat(20)}</p></article></body></html>`, new URL("https://www.bbc.com/news/test"))
    expect(result.image).toBeUndefined()
  })

  it.each([
    "http://[::7f00:1]/private.png",
    "http://[::127.0.0.1]/private.png",
    "http://[fec0::1]/private.png",
  ])("does not expose non-global IPv6 image URL %s", (imageUrl) => {
    const result = api.sanitizeArticleHtml(`<html><head>
      <title>Title</title>
      <meta property="og:image" content="${imageUrl}">
    </head><body><article><p>${"Readable paragraph text. ".repeat(20)}</p></article></body></html>`, new URL("https://www.bbc.com/news/test"))
    expect(result.image).toBeUndefined()
  })
})

describe("article fetch limits", () => {
  it("revalidates redirect targets before following them", async () => {
    const fetchImpl = vi.fn(async () => new Response("", {
      status: 302,
      headers: { location: "http://127.0.0.1/internal" },
    }))
    await expect(api.fetchArticlePreview("https://www.bbc.com/news/start", {
      fetchImpl,
      lookupImpl: publicLookup,
    })).rejects.toMatchObject({ code: "blocked" })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it("rejects oversized responses before reading the body", async () => {
    const fetchImpl = vi.fn(async () => new Response("<html>large</html>", {
      status: 200,
      headers: {
        "content-type": "text/html",
        "content-length": String(2 * 1024 * 1024),
      },
    }))
    await expect(api.fetchArticlePreview("https://www.bbc.com/news/large", {
      fetchImpl,
      lookupImpl: publicLookup,
    })).rejects.toMatchObject({ code: "too_large" })
  })

  it("bounds hostname resolution by the overall timeout", async () => {
    await expect(api.fetchArticlePreview("https://www.bbc.com/news/slow-dns", {
      lookupImpl: async () => new Promise(() => {}),
      timeoutMs: 20,
    })).rejects.toMatchObject({ code: "timeout" })
  })

  it("returns a sanitized success payload", async () => {
    const fetchImpl = vi.fn(async () => new Response(`<html><head><title>Story</title></head><body><article><p>${"Readable text ".repeat(60)}</p></article></body></html>`, {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
    }))
    const result = await api.fetchArticlePreview("https://www.bbc.com/news/story", {
      fetchImpl,
      lookupImpl: publicLookup,
    })
    expect(result.ok).toBe(true)
    expect(result.title).toBe("Story")
    expect(result.excerpt.length).toBeGreaterThan(100)
    expect(result.excerpt.length).toBeLessThanOrEqual(1_200)
  })

  it("bounds article handler requests per instance", () => {
    let now = 0
    const limiter = api.createArticleRateLimiter({ limit: 2, windowMs: 1_000, clock: () => now })
    expect(limiter.take()).toBe(true)
    expect(limiter.take()).toBe(true)
    expect(limiter.take()).toBe(false)
    now = 1_001
    expect(limiter.take()).toBe(true)
  })

  it("returns 429 once the handler rate limit is exhausted", async () => {
    const headers: Record<string, string> = {}
    let body = ""
    const res = {
      statusCode: 0,
      setHeader(name: string, value: string) {
        headers[name.toLocaleLowerCase()] = value
      },
      end(value: string) {
        body = value
      },
    }
    await api.handleArticleRequest(
      { method: "GET", url: "/api/article?url=https%3A%2F%2Fwww.bbc.com%2Fnews%2Fx", headers: {} },
      res,
      { rateLimiter: { take: () => false } },
    )
    expect(res.statusCode).toBe(429)
    expect(JSON.parse(body)).toEqual({ ok: false, error: "rate_limited" })
    expect(headers["cache-control"]).toBe("no-store")
    expect(headers["retry-after"]).toBe("60")
  })
})

describe("google News redirect bridge", () => {
  it("allows an initial Google News URL to reach an external publisher", async () => {
    const html = `<html><head><title>Publisher Story</title></head><body><article><p>${"Readable publisher text. ".repeat(40)}</p></article></body></html>`
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(new Response("", {
        status: 302,
        headers: { location: "https://example.com/story" },
      }))
      .mockResolvedValueOnce(new Response(html, {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
      }))

    const result = await api.fetchArticlePreview("https://news.google.com/rss/articles/abc", {
      fetchImpl,
      lookupImpl: publicLookup,
    })

    expect(result.ok).toBe(true)
    expect(result.url).toBe("https://example.com/story")
    expect(result.title).toBe("Publisher Story")
    expect(result.excerpt.length).toBeGreaterThan(100)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it("does not bridge redirects that did not start at Google News", async () => {
    const fetchImpl = vi.fn(async () => new Response("", {
      status: 302,
      headers: { location: "https://example.com/story" },
    }))

    await expect(api.fetchArticlePreview("https://www.bbc.com/news/start", {
      fetchImpl,
      lookupImpl: publicLookup,
    })).rejects.toMatchObject({ code: "unsupported_domain" })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it("still blocks private redirect targets after a Google News start", async () => {
    const fetchImpl = vi.fn(async () => new Response("", {
      status: 302,
      headers: { location: "http://127.0.0.1/internal" },
    }))

    await expect(api.fetchArticlePreview("https://news.google.com/rss/articles/private", {
      fetchImpl,
      lookupImpl: publicLookup,
    })).rejects.toMatchObject({ code: "blocked" })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it.each([
    "[::7f00:1]",
    "[::127.0.0.1]",
    "[fec0::1]",
    "[64:ff9b::7f00:1]",
    "[2002:7f00:1::]",
  ])("still blocks Google News redirects to private IPv6 target %s", async (target) => {
    const fetchImpl = vi.fn(async () => new Response("", {
      status: 302,
      headers: { location: `http://${target}/internal` },
    }))

    await expect(api.fetchArticlePreview("https://news.google.com/rss/articles/private-v6", {
      fetchImpl,
      lookupImpl: publicLookup,
    })).rejects.toMatchObject({ code: "blocked" })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it("still blocks credential-bearing redirect targets after a Google News start", async () => {
    const fetchImpl = vi.fn(async () => new Response("", {
      status: 302,
      headers: { location: "https://user:pass@example.com/story" },
    }))

    await expect(api.fetchArticlePreview("https://news.google.com/rss/articles/credentials", {
      fetchImpl,
      lookupImpl: publicLookup,
    })).rejects.toMatchObject({ code: "blocked" })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it("still blocks external redirects that resolve to private DNS after a Google News start", async () => {
    const fetchImpl = vi.fn(async () => new Response("", {
      status: 302,
      headers: { location: "https://publisher.example/story" },
    }))
    const privateLookup = async (hostname: string) => [{
      address: hostname === "news.google.com" ? "93.184.216.34" : "10.0.0.5",
      family: 4,
    }]

    await expect(api.fetchArticlePreview("https://news.google.com/rss/articles/dns", {
      fetchImpl,
      lookupImpl: privateLookup,
    })).rejects.toMatchObject({ code: "blocked" })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it("keeps the three-redirect limit for Google News bridges", async () => {
    let count = 0
    const fetchImpl = vi.fn(async () => {
      count += 1
      return new Response("", {
        status: 302,
        headers: { location: `https://example.com/step-${count}` },
      })
    })

    await expect(api.fetchArticlePreview("https://news.google.com/rss/articles/redirects", {
      fetchImpl,
      lookupImpl: publicLookup,
    })).rejects.toMatchObject({ code: "fetch_failed" })
    expect(fetchImpl).toHaveBeenCalledTimes(4)
  })

  it("recognizes Google News subdomains as bridge starts", () => {
    expect(api.isGoogleNewsHostname("news.google.com")).toBe(true)
    expect(api.isGoogleNewsHostname("edition.news.google.com")).toBe(true)
    expect(api.isGoogleNewsHostname("example.com")).toBe(false)
  })
})
