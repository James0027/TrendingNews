import { loadApi } from "./load-api"
import { fixedNow, snapshotFixture } from "./fixtures/snapshot"

let buildDigestContent: any
let renderDigest: any

beforeAll(async () => {
  const api = await loadApi("api/_lib/digest-content.js")
  buildDigestContent = api.buildDigestContent
  renderDigest = api.renderDigest
})

describe("digest selection", () => {
  it("selects sections as a union with explicit boards and excludes unavailable feeds", () => {
    const content = buildDigestContent({
      snapshot: snapshotFixture,
      now: fixedNow,
      preferences: {
        sections: ["sports"],
        platformIds: [],
        sourceIds: ["bbc-business", "npr-health"],
      },
    })
    expect(content.boards).toBe(3)
    expect(content.sections.map((section: any) => section.id)).toEqual(expect.arrayContaining(["sports", "business"]))
    expect(content.sections.flatMap((section: any) => section.boards.map((board: any) => board.sourceId))).toEqual(
      expect.arrayContaining(["bbc-sport", "guardian-sport", "bbc-business"]),
    )
    expect(content.sections.flatMap((section: any) => section.boards.map((board: any) => board.sourceId))).not.toContain("npr-health")
  })

  it("selects a whole platform and caps each board", () => {
    const content = buildDigestContent({
      snapshot: snapshotFixture,
      now: fixedNow,
      preferences: {
        sections: [],
        platformIds: ["weibo"],
        sourceIds: [],
      },
      maxItemsPerBoard: 1,
    })
    expect(content.boards).toBe(1)
    expect(content.sections[0].boards[0].items).toHaveLength(1)
  })

  it("marks stale snapshots and escapes untrusted titles in email HTML", () => {
    const stale = {
      ...snapshotFixture,
      generatedAt: fixedNow - 48 * 60 * 60 * 1000,
    }
    const content = buildDigestContent({
      snapshot: stale,
      now: fixedNow,
      preferences: { sections: ["business"], platformIds: [], sourceIds: [] },
    })
    expect(content.snapshotFresh).toBe(false)
    const rendered = renderDigest(content, { unsubscribeUrl: "https://example.com/api/digest/unsubscribe?token=abc" })
    expect(rendered.html).toContain("&lt;script&gt;")
    expect(rendered.html).not.toContain("<script>alert(1)</script>")
  })
})
