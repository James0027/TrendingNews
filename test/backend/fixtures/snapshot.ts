export const fixedNow = Date.UTC(2026, 10, 18, 1, 0, 0)

export const snapshotFixture = {
  version: 1,
  generatedAt: Date.UTC(2026, 10, 18, 0, 0, 0),
  feeds: {
    "weibo": {
      id: "weibo",
      status: "success",
      updatedTime: fixedNow - 10 * 60 * 1000,
      checkedTime: fixedNow - 60 * 1000,
      health: "fresh",
      items: [
        { id: "w1", title: "微博热点一", url: "https://s.weibo.com/weibo?q=hot-1", extra: { hover: "微博摘要" } },
        { id: "w2", title: "微博热点二", url: "https://s.weibo.com/weibo?q=hot-2" },
      ],
    },
    "bbc-sport": {
      id: "bbc-sport",
      status: "success",
      updatedTime: fixedNow - 20 * 60 * 1000,
      checkedTime: fixedNow - 60 * 1000,
      health: "fresh",
      items: [
        { id: "b1", title: "BBC Sport One", url: "https://www.bbc.com/sport/one" },
        { id: "b2", title: "BBC Sport Two", url: "https://www.bbc.com/sport/two" },
      ],
    },
    "guardian-sport": {
      id: "guardian-sport",
      status: "success",
      updatedTime: fixedNow - 30 * 60 * 1000,
      checkedTime: fixedNow - 60 * 1000,
      health: "stale",
      items: [
        { id: "g1", title: "Guardian Sport", url: "https://www.theguardian.com/sport/one" },
      ],
    },
    "bbc-business": {
      id: "bbc-business",
      status: "success",
      updatedTime: fixedNow - 40 * 60 * 1000,
      checkedTime: fixedNow - 60 * 1000,
      health: "fresh",
      items: [
        { id: "biz1", title: "<script>alert(1)</script> Business", url: "https://www.bbc.com/news/business/one" },
      ],
    },
    "npr-health": {
      id: "npr-health",
      status: "cache",
      updatedTime: 0,
      checkedTime: fixedNow,
      health: "unavailable",
      items: [],
    },
  },
}
