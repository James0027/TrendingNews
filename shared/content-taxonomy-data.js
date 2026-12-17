export const taxonomySectionIds = [
  "top",
  "china",
  "world",
  "politics",
  "military",
  "business",
  "tech",
  "science",
  "society",
  "sports",
  "entertainment",
  "culture",
  "health",
  "education",
  "auto",
  "gaming",
  "life",
]

export const taxonomySectionLabels = {
  top: "综合热榜",
  china: "国内",
  world: "国际",
  politics: "政治",
  military: "军事",
  business: "财经商业",
  tech: "科技 AI",
  science: "科学",
  society: "社会民生",
  sports: "体育",
  entertainment: "娱乐",
  culture: "文化",
  health: "健康",
  education: "教育",
  auto: "汽车",
  gaming: "游戏",
  life: "生活方式",
}

export const taxonomyRegionIds = ["cn", "global"]

export const taxonomyRegionLabels = {
  cn: "国内",
  global: "国际",
}

export const taxonomyTopicIds = [
  "top",
  "politics",
  "military",
  "business",
  "tech",
  "science",
  "society",
  "sports",
  "entertainment",
  "culture",
  "health",
  "education",
  "auto",
  "gaming",
  "life",
]

export const taxonomyTopicLabels = {
  top: "综合",
  politics: "政治",
  military: "军事",
  business: "财经商业",
  tech: "科技 AI",
  science: "科学",
  society: "社会民生",
  sports: "体育",
  entertainment: "娱乐",
  culture: "文化",
  health: "健康",
  education: "教育",
  auto: "汽车",
  gaming: "游戏",
  life: "生活方式",
}

export const taxonomyBoardRoles = ["primary", "category"]

export const hotPlatformIds = ["douyin", "weibo", "zhihu", "bilibili", "kuaishou", "toutiao", "baidu", "hupu"]

export const platformNames = {
  "bbc": "BBC",
  "guardian": "The Guardian",
  "nytimes": "纽约时报",
  "npr": "NPR",
  "defensenews": "Defense News",
  "militarytimes": "Military Times",
  "breakingdefense": "Breaking Defense",
  "twz": "The War Zone",
  "defensescoop": "DefenseScoop",
  "cnbc": "CNBC",
  "techcrunch": "TechCrunch",
  "theverge": "The Verge",
  "arstechnica": "Ars Technica",
  "reddit": "Reddit",
  "devto": "DEV Community",
  "lobsters": "Lobsters",
  "v2ex": "V2EX",
  "zhihu": "知乎",
  "weibo": "微博",
  "coolapk": "酷安",
  "mktnews": "MKTNews",
  "wallstreetcn": "华尔街见闻",
  "36kr": "36氪",
  "douyin": "抖音",
  "hupu": "虎扑",
  "dongqiudi": "懂球帝",
  "aihot": "AIHOT",
  "tieba": "百度贴吧",
  "toutiao": "今日头条",
  "ithome": "IT之家",
  "thepaper": "澎湃新闻",
  "sputniknewscn": "卫星通讯社",
  "cankaoxiaoxi": "参考消息",
  "pcbeta": "远景论坛",
  "cls": "财联社",
  "xueqiu": "雪球",
  "gelonghui": "格隆汇",
  "fastbull": "法布财经",
  "solidot": "Solidot",
  "hackernews": "Hacker News",
  "producthunt": "Product Hunt",
  "github": "GitHub",
  "bilibili": "哔哩哔哩",
  "kuaishou": "快手",
  "kaopu": "靠谱新闻",
  "jin10": "金十数据",
  "baidu": "百度",
  "linuxdo": "LINUX DO",
  "ghxi": "果核剥壳",
  "smzdm": "什么值得买",
  "nowcoder": "牛客",
  "sspai": "少数派",
  "juejin": "稀土掘金",
  "ifeng": "凤凰网",
  "chongbuluo": "虫部落",
  "douban": "豆瓣",
  "steam": "Steam",
  "tencent": "腾讯新闻",
  "freebuf": "Freebuf",
  "qqvideo": "腾讯视频",
  "iqiyi": "爱奇艺",
  "googlenews": "Google News",
  "googletrends": "Google Trends",
  "youtube": "YouTube",
  "instagram": "Instagram",
  "aljazeera": "Al Jazeera",
  "dw": "DW",
  "france24": "France 24",
  "politico": "Politico",
  "thehill": "The Hill",
  "nature": "Nature",
  "sciencedaily": "ScienceDaily",
  "who": "WHO",
  "edsurge": "EdSurge",
  "insidehighered": "Inside Higher Ed",
  "motor1": "Motor1",
  "electrek": "Electrek",
  "polygon": "Polygon",
  "pcgamer": "PC Gamer",
  "variety": "Variety",
  "billboard": "Billboard",
  "lithub": "Literary Hub",
  "huggingface": "Hugging Face",
  "arxiv": "arXiv",
  "appstore": "App Store",
  "npm": "npm",
  "crates": "crates.io",
  "wikipedia": "Wikipedia",
}

const videoPlatforms = new Set(["bilibili", "douyin", "kuaishou", "qqvideo", "iqiyi", "youtube"])
const socialPlatforms = new Set(["weibo", "zhihu", "douyin", "kuaishou", "reddit", "instagram"])
const articlePlatforms = new Set([
  "bbc",
  "guardian",
  "nytimes",
  "npr",
  "techcrunch",
  "theverge",
  "arstechnica",
  "thepaper",
  "cankaoxiaoxi",
  "sputniknewscn",
  "zaobao",
  "ifeng",
  "tencent",
  "googlenews",
  "defensenews",
  "militarytimes",
  "breakingdefense",
  "twz",
  "defensescoop",
  "cnbc",
  "kaopu",
  "aljazeera",
  "dw",
  "france24",
  "politico",
  "thehill",
  "nature",
  "sciencedaily",
  "who",
  "edsurge",
  "insidehighered",
  "motor1",
  "electrek",
  "polygon",
  "pcgamer",
  "variety",
  "billboard",
  "lithub",
  "huggingface",
  "arxiv",
])

const overrides = {
  "googlenews": { section: "world", contentKind: "feed", preview: "article" },
  "googlenews-china": { section: "china", contentKind: "feed", preview: "article" },
  "googlenews-politics": { section: "politics", contentKind: "feed", preview: "article" },
  "googlenews-business": { section: "business", contentKind: "feed", preview: "article" },
  "googlenews-technology": { section: "tech", contentKind: "feed", preview: "article" },
  "googlenews-sports": { section: "sports", contentKind: "feed", preview: "article" },
  "googlenews-entertainment": { section: "entertainment", contentKind: "feed", preview: "article" },
  "googlenews-health": { section: "health", contentKind: "feed", preview: "article" },
  "googlenews-science": { section: "science", contentKind: "feed", preview: "article" },
  "googlenews-education": { section: "education", contentKind: "feed", preview: "article" },
  "defensenews": { section: "military", contentKind: "feed", preview: "article" },
  "militarytimes": { section: "military", contentKind: "feed", preview: "article" },
  "breakingdefense": { section: "military", contentKind: "feed", preview: "article" },
  "twz": { section: "military", contentKind: "feed", preview: "article" },
  "defensescoop": { section: "military", contentKind: "feed", preview: "article" },
  "cnbc-top": { section: "business", contentKind: "feed", preview: "article" },
  "bbc": { platformId: "bbc", platformName: "BBC", section: "world", boardLabel: "World · RSS", contentKind: "feed", preview: "article" },
  "guardian": { platformId: "guardian", platformName: "The Guardian", section: "world", boardLabel: "World · RSS", contentKind: "feed", preview: "article" },
  "nytimes": { platformId: "nytimes", platformName: "纽约时报", section: "world", boardLabel: "World · RSS", contentKind: "feed", preview: "article" },
  "npr": { platformId: "npr", platformName: "NPR", section: "world", boardLabel: "World · RSS", contentKind: "feed", preview: "article" },
  "techcrunch": { platformId: "techcrunch", platformName: "TechCrunch", section: "tech", boardLabel: "科技资讯 · RSS", contentKind: "feed", preview: "article" },
  "theverge": { platformId: "theverge", platformName: "The Verge", section: "tech", boardLabel: "科技资讯 · RSS", contentKind: "feed", preview: "article" },
  "arstechnica": { platformId: "arstechnica", platformName: "Ars Technica", section: "tech", boardLabel: "科技资讯 · RSS", contentKind: "feed", preview: "article" },
  "reddit": { platformId: "reddit", platformName: "Reddit", section: "world", boardLabel: "Popular · RSS", contentKind: "feed", preview: "article" },
  "devto": { platformId: "devto", platformName: "DEV Community", section: "tech", boardLabel: "开发者 · RSS", contentKind: "feed", preview: "article" },
  "lobsters": { platformId: "lobsters", platformName: "Lobsters", section: "tech", boardLabel: "技术社区 · RSS", contentKind: "feed", preview: "article" },
  "weibo": { section: "china", preview: "metadata" },
  "weibo-entertainment": { section: "entertainment", preview: "metadata" },
  "weibo-society": { section: "society", preview: "metadata" },
  "weibo-technology": { section: "tech", preview: "metadata" },
  "weibo-life": { section: "life", preview: "metadata" },
  "weibo-sports": { section: "sports", preview: "metadata" },
  "weibo-gaming": { section: "gaming", preview: "metadata" },
  "bbc-politics": { section: "politics", contentKind: "feed", preview: "article" },
  "bbc-business": { section: "business", contentKind: "feed", preview: "article" },
  "bbc-technology": { section: "tech", contentKind: "feed", preview: "article" },
  "bbc-sport": { section: "sports", contentKind: "feed", preview: "article" },
  "bbc-entertainment": { section: "entertainment", contentKind: "feed", preview: "article" },
  "bbc-health": { section: "health", contentKind: "feed", preview: "article" },
  "bbc-science": { section: "science", contentKind: "feed", preview: "article" },
  "bbc-education": { section: "education", contentKind: "feed", preview: "article" },
  "guardian-business": { section: "business", contentKind: "feed", preview: "article" },
  "guardian-technology": { section: "tech", contentKind: "feed", preview: "article" },
  "guardian-sport": { section: "sports", contentKind: "feed", preview: "article" },
  "guardian-culture": { section: "culture", contentKind: "feed", preview: "article" },
  "guardian-politics": { section: "politics", contentKind: "feed", preview: "article" },
  "guardian-science": { section: "science", contentKind: "feed", preview: "article" },
  "guardian-education": { section: "education", contentKind: "feed", preview: "article" },
  "guardian-lifeandstyle": { section: "life", contentKind: "feed", preview: "article" },
  "guardian-health": { section: "health", contentKind: "feed", preview: "article" },
  "guardian-motoring": { section: "auto", contentKind: "feed", preview: "article" },
  "guardian-automotive-industry": { section: "auto", contentKind: "feed", preview: "article" },
  "nytimes-home": { section: "top", contentKind: "feed", preview: "article" },
  "nytimes-business": { section: "business", contentKind: "feed", preview: "article" },
  "nytimes-technology": { section: "tech", contentKind: "feed", preview: "article" },
  "nytimes-arts": { section: "entertainment", contentKind: "feed", preview: "article" },
  "nytimes-health": { section: "health", contentKind: "feed", preview: "article" },
  "nytimes-science": { section: "science", contentKind: "feed", preview: "article" },
  "nytimes-education": { section: "education", contentKind: "feed", preview: "article" },
  "nytimes-politics": { section: "politics", contentKind: "feed", preview: "article" },
  "nytimes-automobiles": { section: "auto", contentKind: "feed", preview: "article" },
  "npr-news": { section: "top", contentKind: "feed", preview: "article" },
  "npr-business": { section: "business", contentKind: "feed", preview: "article" },
  "npr-technology": { section: "tech", contentKind: "feed", preview: "article" },
  "npr-sports": { section: "sports", contentKind: "feed", preview: "article" },
  "npr-arts": { section: "entertainment", contentKind: "feed", preview: "article" },
  "npr-health": { section: "health", contentKind: "feed", preview: "article" },
  "npr-science": { section: "science", contentKind: "feed", preview: "article" },
  "npr-education": { section: "education", contentKind: "feed", preview: "article" },
  "npr-politics": { section: "politics", contentKind: "feed", preview: "article" },
  "v2ex": { section: "tech", contentKind: "feed", preview: "metadata" },
  "v2ex-share": { section: "tech", contentKind: "feed", preview: "metadata" },
  "zhihu": { section: "top", preview: "metadata" },
  "zaobao": { section: "world", contentKind: "feed", preview: "article" },
  "coolapk": { section: "tech", contentKind: "ranked", preview: "metadata" },
  "mktnews-flash": { section: "business", contentKind: "feed", preview: "metadata" },
  "wallstreetcn-quick": { section: "business", contentKind: "feed", preview: "metadata" },
  "wallstreetcn-news": { section: "business", contentKind: "feed", preview: "article" },
  "wallstreetcn-hot": { section: "business", contentKind: "ranked", preview: "metadata" },
  "36kr-quick": { section: "tech", contentKind: "feed", preview: "article" },
  "36kr-renqi": { section: "business", contentKind: "ranked", preview: "article" },
  "douyin": { section: "entertainment", preview: "metadata" },
  "hupu": { section: "life", contentKind: "ranked", preview: "metadata" },
  "hupu-football": { section: "sports", contentKind: "ranked", preview: "metadata" },
  "dongqiudi": { section: "sports", contentKind: "feed", preview: "metadata" },
  "dongqiudi-premierleague": { section: "sports", contentKind: "feed", preview: "metadata" },
  "dongqiudi-seriea": { section: "sports", contentKind: "feed", preview: "metadata" },
  "dongqiudi-laliga": { section: "sports", contentKind: "feed", preview: "metadata" },
  "dongqiudi-bundesliga": { section: "sports", contentKind: "feed", preview: "metadata" },
  "aihot": { section: "tech", contentKind: "feed", preview: "article" },
  "tieba": { section: "society", contentKind: "ranked", preview: "metadata" },
  "toutiao": { section: "top", contentKind: "ranked", preview: "metadata" },
  "ithome": { section: "tech", contentKind: "feed", preview: "article" },
  "thepaper": { section: "china", contentKind: "ranked", preview: "article" },
  "thepaper-shishi": { section: "politics", contentKind: "feed", preview: "article" },
  "sputniknewscn": { section: "world", contentKind: "feed", preview: "article" },
  "cankaoxiaoxi": { section: "world", contentKind: "feed", preview: "article" },
  "pcbeta-windows11": { section: "tech", contentKind: "feed", preview: "metadata" },
  "cls-telegraph": { section: "business", contentKind: "feed", preview: "metadata" },
  "cls-depth": { section: "business", contentKind: "feed", preview: "article" },
  "cls-hot": { section: "business", contentKind: "ranked", preview: "metadata" },
  "xueqiu-hotstock": { section: "business", contentKind: "ranked", preview: "metadata" },
  "gelonghui": { section: "business", contentKind: "feed", preview: "article" },
  "fastbull-express": { section: "business", contentKind: "feed", preview: "metadata" },
  "fastbull-news": { section: "business", contentKind: "feed", preview: "article" },
  "solidot": { section: "tech", contentKind: "feed", preview: "article" },
  "hackernews": { section: "tech", contentKind: "ranked", preview: "metadata" },
  "producthunt": { section: "tech", contentKind: "feed", preview: "article" },
  "github-trending-today": { section: "tech", contentKind: "ranked", preview: "metadata" },
  "bilibili-hot-search": { section: "china", preview: "metadata" },
  "bilibili-hot-video": { section: "entertainment", preview: "metadata" },
  "bilibili-ranking": { section: "entertainment", preview: "metadata" },
  "bilibili-ranking-animation": { section: "entertainment", preview: "metadata" },
  "bilibili-ranking-music": { section: "entertainment", preview: "metadata" },
  "bilibili-ranking-game": { section: "gaming", preview: "metadata" },
  "bilibili-ranking-entertainment": { section: "entertainment", preview: "metadata" },
  "bilibili-ranking-knowledge": { section: "education", preview: "metadata" },
  "bilibili-ranking-tech": { section: "tech", preview: "metadata" },
  "bilibili-ranking-sports": { section: "sports", preview: "metadata" },
  "bilibili-ranking-auto": { section: "auto", preview: "metadata" },
  "bilibili-ranking-life": { section: "life", preview: "metadata" },
  "bilibili-ranking-food": { section: "life", preview: "metadata" },
  "bilibili-ranking-fashion": { section: "life", preview: "metadata" },
  "bilibili-ranking-movie": { section: "entertainment", preview: "metadata" },
  "bilibili-ranking-tv": { section: "entertainment", preview: "metadata" },
  "bilibili-ranking-documentary": { section: "culture", preview: "metadata" },
  "bilibili-ranking-guichu": { section: "entertainment", preview: "metadata" },
  "bilibili-ranking-dance": { section: "entertainment", preview: "metadata" },
  "bilibili-ranking-cinema": { section: "entertainment", preview: "metadata" },
  "bilibili-ranking-guichu-theater": { section: "entertainment", preview: "metadata" },
  "bilibili-ranking-esports": { section: "gaming", preview: "metadata" },
  "bilibili-ranking-science": { section: "science", preview: "metadata" },
  "kuaishou": { section: "entertainment", preview: "metadata" },
  "kaopu": { section: "world", contentKind: "feed", preview: "article" },
  "jin10": { section: "business", contentKind: "feed", preview: "metadata" },
  "baidu": { section: "china", contentKind: "ranked", preview: "metadata" },
  "baidu-novel": { section: "culture", contentKind: "ranked", preview: "metadata" },
  "baidu-movie": { section: "entertainment", contentKind: "ranked", preview: "metadata" },
  "baidu-teleplay": { section: "entertainment", contentKind: "ranked", preview: "metadata" },
  "baidu-car": { section: "auto", contentKind: "ranked", preview: "metadata" },
  "baidu-game": { section: "gaming", contentKind: "ranked", preview: "metadata" },
  "linuxdo": { section: "tech", contentKind: "feed", preview: "metadata" },
  "ghxi": { section: "tech", contentKind: "feed", preview: "article" },
  "smzdm": { section: "life", contentKind: "ranked", preview: "metadata" },
  "nowcoder": { section: "tech", contentKind: "ranked", preview: "metadata" },
  "sspai": { section: "tech", contentKind: "ranked", preview: "article" },
  "juejin": { section: "tech", contentKind: "ranked", preview: "article" },
  "ifeng": { section: "china", contentKind: "ranked", preview: "article" },
  "chongbuluo-latest": { section: "tech", contentKind: "feed", preview: "metadata" },
  "chongbuluo-hot": { section: "tech", contentKind: "ranked", preview: "metadata" },
  "douban": { section: "entertainment", contentKind: "ranked", preview: "metadata" },
  "douban-tv": { section: "entertainment", contentKind: "ranked", preview: "metadata" },
  "steam": { section: "gaming", contentKind: "ranked", preview: "metadata" },
  "steam-top-sellers": { section: "gaming", contentKind: "ranked", preview: "metadata" },
  "steam-new-releases": { section: "gaming", contentKind: "ranked", preview: "metadata" },
  "tencent-hot": { section: "china", contentKind: "ranked", preview: "article" },
  "freebuf": { section: "tech", contentKind: "ranked", preview: "article" },
  "qqvideo-tv-hotsearch": { section: "entertainment", preview: "metadata" },
  "iqiyi-hot-ranklist": { section: "entertainment", preview: "metadata" },
  "aljazeera": { section: "world", contentKind: "feed", preview: "article" },
  "dw": { section: "world", contentKind: "feed", preview: "article" },
  "france24": { section: "world", contentKind: "feed", preview: "article" },
  "politico": { section: "politics", contentKind: "feed", preview: "article" },
  "thehill": { section: "politics", contentKind: "feed", preview: "article" },
  "nature": { section: "science", contentKind: "feed", preview: "article" },
  "sciencedaily": { section: "science", contentKind: "feed", preview: "article" },
  "who": { section: "health", contentKind: "feed", preview: "article" },
  "edsurge": { section: "education", contentKind: "feed", preview: "article" },
  "insidehighered": { section: "education", contentKind: "feed", preview: "article" },
  "motor1": { section: "auto", contentKind: "feed", preview: "article" },
  "electrek": { section: "auto", contentKind: "feed", preview: "article" },
  "polygon": { section: "gaming", contentKind: "feed", preview: "article" },
  "pcgamer": { section: "gaming", contentKind: "feed", preview: "article" },
  "variety": { section: "entertainment", contentKind: "feed", preview: "article" },
  "billboard": { section: "entertainment", contentKind: "feed", preview: "article" },
  "lithub": { section: "culture", contentKind: "feed", preview: "article" },
  "googletrends-us": { section: "top", contentKind: "ranked", preview: "metadata" },
  "googletrends-tw": { section: "top", contentKind: "ranked", preview: "metadata" },
  "huggingface": { section: "tech", contentKind: "feed", preview: "article" },
  "arxiv-ai": { section: "science", contentKind: "feed", preview: "article" },
  "appstore-us": { section: "tech", contentKind: "ranked", preview: "metadata" },
  "npm": { section: "tech", contentKind: "ranked", preview: "metadata" },
  "crates": { section: "tech", contentKind: "ranked", preview: "metadata" },
  "wikipedia": { section: "culture", contentKind: "ranked", preview: "metadata" },
  "youtube-us": { section: "entertainment", contentKind: "video", preview: "metadata" },
  "youtube-gb": { section: "entertainment", contentKind: "video", preview: "metadata" },
  "youtube-tw": { section: "entertainment", contentKind: "video", preview: "metadata" },
}

const sourceFacets = {
  "bbc": { region: "global", topic: "top", boardRole: "primary" },
  "bbc-politics": { region: "global", topic: "politics", boardRole: "category" },
  "bbc-business": { region: "global", topic: "business", boardRole: "category" },
  "bbc-technology": { region: "global", topic: "tech", boardRole: "category" },
  "bbc-sport": { region: "global", topic: "sports", boardRole: "category" },
  "bbc-entertainment": { region: "global", topic: "entertainment", boardRole: "category" },
  "bbc-health": { region: "global", topic: "health", boardRole: "category" },
  "bbc-science": { region: "global", topic: "science", boardRole: "category" },
  "bbc-education": { region: "global", topic: "education", boardRole: "category" },
  "guardian": { region: "global", topic: "top", boardRole: "primary" },
  "guardian-business": { region: "global", topic: "business", boardRole: "category" },
  "guardian-technology": { region: "global", topic: "tech", boardRole: "category" },
  "guardian-sport": { region: "global", topic: "sports", boardRole: "category" },
  "guardian-culture": { region: "global", topic: "culture", boardRole: "category" },
  "guardian-politics": { region: "global", topic: "politics", boardRole: "category" },
  "guardian-science": { region: "global", topic: "science", boardRole: "category" },
  "guardian-education": { region: "global", topic: "education", boardRole: "category" },
  "guardian-lifeandstyle": { region: "global", topic: "life", boardRole: "category" },
  "guardian-health": { region: "global", topic: "health", boardRole: "category" },
  "guardian-motoring": { region: "global", topic: "auto", boardRole: "category" },
  "guardian-automotive-industry": { region: "global", topic: "auto", boardRole: "category" },
  "nytimes": { region: "global", topic: "top", boardRole: "primary" },
  "nytimes-home": { region: "global", topic: "top", boardRole: "category" },
  "nytimes-business": { region: "global", topic: "business", boardRole: "category" },
  "nytimes-technology": { region: "global", topic: "tech", boardRole: "category" },
  "nytimes-arts": { region: "global", topic: "entertainment", boardRole: "category" },
  "nytimes-health": { region: "global", topic: "health", boardRole: "category" },
  "nytimes-science": { region: "global", topic: "science", boardRole: "category" },
  "nytimes-education": { region: "global", topic: "education", boardRole: "category" },
  "nytimes-politics": { region: "global", topic: "politics", boardRole: "category" },
  "nytimes-automobiles": { region: "global", topic: "auto", boardRole: "category" },
  "npr": { region: "global", topic: "top", boardRole: "primary" },
  "npr-news": { region: "global", topic: "top", boardRole: "category" },
  "npr-business": { region: "global", topic: "business", boardRole: "category" },
  "npr-technology": { region: "global", topic: "tech", boardRole: "category" },
  "npr-sports": { region: "global", topic: "sports", boardRole: "category" },
  "npr-arts": { region: "global", topic: "entertainment", boardRole: "category" },
  "npr-health": { region: "global", topic: "health", boardRole: "category" },
  "npr-science": { region: "global", topic: "science", boardRole: "category" },
  "npr-education": { region: "global", topic: "education", boardRole: "category" },
  "npr-politics": { region: "global", topic: "politics", boardRole: "category" },
  "googlenews": { region: "global", topic: "top", boardRole: "primary" },
  "googlenews-china": { region: "cn", topic: "top", boardRole: "category" },
  "googlenews-politics": { region: "global", topic: "politics", boardRole: "category" },
  "googlenews-business": { region: "global", topic: "business", boardRole: "category" },
  "googlenews-technology": { region: "global", topic: "tech", boardRole: "category" },
  "googlenews-sports": { region: "global", topic: "sports", boardRole: "category" },
  "googlenews-entertainment": { region: "global", topic: "entertainment", boardRole: "category" },
  "googlenews-health": { region: "global", topic: "health", boardRole: "category" },
  "googlenews-science": { region: "global", topic: "science", boardRole: "category" },
  "googlenews-education": { region: "global", topic: "education", boardRole: "category" },
  "defensenews": { region: "global", topic: "military", boardRole: "primary" },
  "militarytimes": { region: "global", topic: "military", boardRole: "primary" },
  "breakingdefense": { region: "global", topic: "military", boardRole: "primary" },
  "twz": { region: "global", topic: "military", boardRole: "primary" },
  "defensescoop": { region: "global", topic: "military", boardRole: "primary" },
  "cnbc-top": { region: "global", topic: "business", boardRole: "primary" },
  "techcrunch": { region: "global", topic: "tech", boardRole: "primary" },
  "theverge": { region: "global", topic: "tech", boardRole: "primary" },
  "arstechnica": { region: "global", topic: "tech", boardRole: "primary" },
  "reddit": { region: "global", topic: "top", boardRole: "primary" },
  "devto": { region: "global", topic: "tech", boardRole: "primary" },
  "lobsters": { region: "global", topic: "tech", boardRole: "primary" },
  "v2ex-share": { region: "cn", topic: "tech", boardRole: "primary" },
  "zhihu": { region: "cn", topic: "top", boardRole: "primary" },
  "weibo": { region: "cn", topic: "top", boardRole: "primary" },
  "weibo-entertainment": { region: "cn", topic: "entertainment", boardRole: "category" },
  "weibo-society": { region: "cn", topic: "society", boardRole: "category" },
  "weibo-technology": { region: "cn", topic: "tech", boardRole: "category" },
  "weibo-life": { region: "cn", topic: "life", boardRole: "category" },
  "weibo-sports": { region: "cn", topic: "sports", boardRole: "category" },
  "weibo-gaming": { region: "cn", topic: "gaming", boardRole: "category" },
  "zaobao": { region: "global", topic: "top", boardRole: "primary" },
  "coolapk": { region: "cn", topic: "tech", boardRole: "primary" },
  "mktnews-flash": { region: "cn", topic: "business", boardRole: "primary" },
  "wallstreetcn-quick": { region: "cn", topic: "business", boardRole: "category" },
  "wallstreetcn-news": { region: "cn", topic: "business", boardRole: "category" },
  "wallstreetcn-hot": { region: "cn", topic: "business", boardRole: "primary" },
  "36kr-quick": { region: "cn", topic: "tech", boardRole: "primary" },
  "36kr-renqi": { region: "cn", topic: "business", boardRole: "category" },
  "douyin": { region: "cn", topic: "top", boardRole: "primary" },
  "hupu": { region: "cn", topic: "life", boardRole: "primary" },
  "hupu-football": { region: "cn", topic: "sports", boardRole: "category" },
  "dongqiudi": { region: "cn", topic: "sports", boardRole: "primary" },
  "dongqiudi-premierleague": { region: "cn", topic: "sports", boardRole: "category" },
  "dongqiudi-seriea": { region: "cn", topic: "sports", boardRole: "category" },
  "dongqiudi-laliga": { region: "cn", topic: "sports", boardRole: "category" },
  "dongqiudi-bundesliga": { region: "cn", topic: "sports", boardRole: "category" },
  "aihot": { region: "cn", topic: "tech", boardRole: "primary" },
  "tieba": { region: "cn", topic: "society", boardRole: "primary" },
  "toutiao": { region: "cn", topic: "top", boardRole: "primary" },
  "ithome": { region: "cn", topic: "tech", boardRole: "primary" },
  "thepaper": { region: "cn", topic: "top", boardRole: "primary" },
  "thepaper-shishi": { region: "cn", topic: "politics", boardRole: "category" },
  "sputniknewscn": { region: "global", topic: "top", boardRole: "primary" },
  "cankaoxiaoxi": { region: "global", topic: "top", boardRole: "primary" },
  "pcbeta-windows11": { region: "cn", topic: "tech", boardRole: "primary" },
  "cls-telegraph": { region: "cn", topic: "business", boardRole: "category" },
  "cls-depth": { region: "cn", topic: "business", boardRole: "category" },
  "cls-hot": { region: "cn", topic: "business", boardRole: "primary" },
  "xueqiu-hotstock": { region: "cn", topic: "business", boardRole: "primary" },
  "gelonghui": { region: "cn", topic: "business", boardRole: "primary" },
  "fastbull-express": { region: "cn", topic: "business", boardRole: "category" },
  "fastbull-news": { region: "cn", topic: "business", boardRole: "primary" },
  "solidot": { region: "cn", topic: "tech", boardRole: "primary" },
  "hackernews": { region: "global", topic: "tech", boardRole: "primary" },
  "producthunt": { region: "global", topic: "tech", boardRole: "primary" },
  "github-trending-today": { region: "global", topic: "tech", boardRole: "primary" },
  "bilibili-hot-search": { region: "cn", topic: "top", boardRole: "primary" },
  "bilibili-hot-video": { region: "cn", topic: "entertainment", boardRole: "category" },
  "bilibili-ranking": { region: "cn", topic: "entertainment", boardRole: "category" },
  "bilibili-ranking-animation": { region: "cn", topic: "entertainment", boardRole: "category" },
  "bilibili-ranking-music": { region: "cn", topic: "entertainment", boardRole: "category" },
  "bilibili-ranking-game": { region: "cn", topic: "gaming", boardRole: "category" },
  "bilibili-ranking-entertainment": { region: "cn", topic: "entertainment", boardRole: "category" },
  "bilibili-ranking-knowledge": { region: "cn", topic: "education", boardRole: "category" },
  "bilibili-ranking-tech": { region: "cn", topic: "tech", boardRole: "category" },
  "bilibili-ranking-sports": { region: "cn", topic: "sports", boardRole: "category" },
  "bilibili-ranking-auto": { region: "cn", topic: "auto", boardRole: "category" },
  "bilibili-ranking-life": { region: "cn", topic: "life", boardRole: "category" },
  "bilibili-ranking-food": { region: "cn", topic: "life", boardRole: "category" },
  "bilibili-ranking-fashion": { region: "cn", topic: "life", boardRole: "category" },
  "bilibili-ranking-movie": { region: "cn", topic: "entertainment", boardRole: "category" },
  "bilibili-ranking-tv": { region: "cn", topic: "entertainment", boardRole: "category" },
  "bilibili-ranking-documentary": { region: "cn", topic: "culture", boardRole: "category" },
  "bilibili-ranking-guichu": { region: "cn", topic: "entertainment", boardRole: "category" },
  "bilibili-ranking-dance": { region: "cn", topic: "entertainment", boardRole: "category" },
  "bilibili-ranking-cinema": { region: "cn", topic: "entertainment", boardRole: "category" },
  "bilibili-ranking-guichu-theater": { region: "cn", topic: "entertainment", boardRole: "category" },
  "bilibili-ranking-esports": { region: "cn", topic: "gaming", boardRole: "category" },
  "bilibili-ranking-science": { region: "cn", topic: "science", boardRole: "category" },
  "kuaishou": { region: "cn", topic: "top", boardRole: "primary" },
  "kaopu": { region: "global", topic: "top", boardRole: "primary" },
  "jin10": { region: "cn", topic: "business", boardRole: "primary" },
  "baidu": { region: "cn", topic: "top", boardRole: "primary" },
  "baidu-novel": { region: "cn", topic: "culture", boardRole: "category" },
  "baidu-movie": { region: "cn", topic: "entertainment", boardRole: "category" },
  "baidu-teleplay": { region: "cn", topic: "entertainment", boardRole: "category" },
  "baidu-car": { region: "cn", topic: "auto", boardRole: "category" },
  "baidu-game": { region: "cn", topic: "gaming", boardRole: "category" },
  "nowcoder": { region: "cn", topic: "tech", boardRole: "primary" },
  "sspai": { region: "cn", topic: "tech", boardRole: "primary" },
  "juejin": { region: "cn", topic: "tech", boardRole: "primary" },
  "ifeng": { region: "cn", topic: "top", boardRole: "primary" },
  "chongbuluo-latest": { region: "cn", topic: "tech", boardRole: "category" },
  "chongbuluo-hot": { region: "cn", topic: "tech", boardRole: "primary" },
  "douban": { region: "cn", topic: "entertainment", boardRole: "primary" },
  "douban-tv": { region: "cn", topic: "entertainment", boardRole: "category" },
  "steam": { region: "global", topic: "gaming", boardRole: "primary" },
  "steam-top-sellers": { region: "global", topic: "gaming", boardRole: "category" },
  "steam-new-releases": { region: "global", topic: "gaming", boardRole: "category" },
  "tencent-hot": { region: "cn", topic: "top", boardRole: "primary" },
  "freebuf": { region: "cn", topic: "tech", boardRole: "primary" },
  "qqvideo-tv-hotsearch": { region: "cn", topic: "entertainment", boardRole: "primary" },
  "iqiyi-hot-ranklist": { region: "cn", topic: "entertainment", boardRole: "primary" },
  "aljazeera": { region: "global", topic: "top", boardRole: "primary" },
  "dw": { region: "global", topic: "top", boardRole: "primary" },
  "france24": { region: "global", topic: "top", boardRole: "primary" },
  "politico": { region: "global", topic: "politics", boardRole: "primary" },
  "thehill": { region: "global", topic: "politics", boardRole: "primary" },
  "nature": { region: "global", topic: "science", boardRole: "primary" },
  "sciencedaily": { region: "global", topic: "science", boardRole: "primary" },
  "who": { region: "global", topic: "health", boardRole: "primary" },
  "edsurge": { region: "global", topic: "education", boardRole: "primary" },
  "insidehighered": { region: "global", topic: "education", boardRole: "primary" },
  "motor1": { region: "global", topic: "auto", boardRole: "primary" },
  "electrek": { region: "global", topic: "auto", boardRole: "primary" },
  "polygon": { region: "global", topic: "gaming", boardRole: "primary" },
  "pcgamer": { region: "global", topic: "gaming", boardRole: "primary" },
  "variety": { region: "global", topic: "entertainment", boardRole: "primary" },
  "billboard": { region: "global", topic: "entertainment", boardRole: "primary" },
  "lithub": { region: "global", topic: "culture", boardRole: "primary" },
  "googletrends-us": { region: "global", topic: "top", boardRole: "primary" },
  "googletrends-tw": { region: "global", topic: "top", boardRole: "category" },
  "huggingface": { region: "global", topic: "tech", boardRole: "primary" },
  "arxiv-ai": { region: "global", topic: "science", boardRole: "primary" },
  "appstore-us": { region: "global", topic: "tech", boardRole: "primary" },
  "npm": { region: "global", topic: "tech", boardRole: "primary" },
  "crates": { region: "global", topic: "tech", boardRole: "primary" },
  "wikipedia": { region: "global", topic: "culture", boardRole: "primary" },
  "youtube-us": { region: "global", topic: "entertainment", boardRole: "primary" },
  "youtube-gb": { region: "global", topic: "entertainment", boardRole: "category" },
  "youtube-tw": { region: "global", topic: "entertainment", boardRole: "category" },
}

const derivedSourceIds = new Set([
  "googlenews-politics",
  "googlenews-education",
])

const platformPrimaryBoards = {
  "bbc": "bbc",
  "guardian": "guardian",
  "nytimes": "nytimes",
  "npr": "npr",
  "googlenews": "googlenews",
  "defensenews": "defensenews",
  "militarytimes": "militarytimes",
  "breakingdefense": "breakingdefense",
  "twz": "twz",
  "defensescoop": "defensescoop",
  "cnbc": "cnbc-top",
  "techcrunch": "techcrunch",
  "theverge": "theverge",
  "arstechnica": "arstechnica",
  "reddit": "reddit",
  "devto": "devto",
  "lobsters": "lobsters",
  "v2ex": "v2ex-share",
  "zhihu": "zhihu",
  "weibo": "weibo",
  "zaobao": "zaobao",
  "coolapk": "coolapk",
  "mktnews": "mktnews-flash",
  "wallstreetcn": "wallstreetcn-hot",
  "36kr": "36kr-quick",
  "douyin": "douyin",
  "hupu": "hupu",
  "dongqiudi": "dongqiudi",
  "aihot": "aihot",
  "tieba": "tieba",
  "toutiao": "toutiao",
  "ithome": "ithome",
  "thepaper": "thepaper",
  "sputniknewscn": "sputniknewscn",
  "cankaoxiaoxi": "cankaoxiaoxi",
  "pcbeta": "pcbeta-windows11",
  "cls": "cls-hot",
  "xueqiu": "xueqiu-hotstock",
  "gelonghui": "gelonghui",
  "fastbull": "fastbull-news",
  "solidot": "solidot",
  "hackernews": "hackernews",
  "producthunt": "producthunt",
  "github": "github-trending-today",
  "bilibili": "bilibili-hot-search",
  "kuaishou": "kuaishou",
  "kaopu": "kaopu",
  "jin10": "jin10",
  "baidu": "baidu",
  "nowcoder": "nowcoder",
  "sspai": "sspai",
  "juejin": "juejin",
  "ifeng": "ifeng",
  "chongbuluo": "chongbuluo-hot",
  "douban": "douban",
  "steam": "steam",
  "tencent": "tencent-hot",
  "freebuf": "freebuf",
  "qqvideo": "qqvideo-tv-hotsearch",
  "iqiyi": "iqiyi-hot-ranklist",
  "aljazeera": "aljazeera",
  "dw": "dw",
  "france24": "france24",
  "politico": "politico",
  "thehill": "thehill",
  "nature": "nature",
  "sciencedaily": "sciencedaily",
  "who": "who",
  "edsurge": "edsurge",
  "insidehighered": "insidehighered",
  "motor1": "motor1",
  "electrek": "electrek",
  "polygon": "polygon",
  "pcgamer": "pcgamer",
  "variety": "variety",
  "billboard": "billboard",
  "lithub": "lithub",
  "googletrends": "googletrends-us",
  "huggingface": "huggingface",
  "arxiv": "arxiv-ai",
  "appstore": "appstore-us",
  "npm": "npm",
  "crates": "crates",
  "wikipedia": "wikipedia",
  "youtube": "youtube-us",
}

export function getPlatformId(sourceId) {
  const known = Object.keys(platformNames)
    .sort((a, b) => b.length - a.length)
    .find(id => sourceId === id || sourceId.startsWith(`${id}-`))
  return known ?? sourceId.split("-")[0]
}

export function inferSection(sourceId, source) {
  const text = `${sourceId} ${source?.title ?? ""} ${source?.name ?? ""}`.toLocaleLowerCase()
  if (/军事|防务|military|defen[cs]e/.test(text)) return "military"
  if (/政治|时政|politics|election/.test(text)) return "politics"
  if (/体育|足球|篮球|sport/.test(text)) return "sports"
  if (/娱乐|明星|电影|综艺|电视剧|entertainment|movie|tv/.test(text)) return "entertainment"
  if (/财经|商业|金融|股市|business|finance|market/.test(text)) return "business"
  if (/健康|医疗|health|medical/.test(text)) return "health"
  if (/教育|学校|education|school/.test(text)) return "education"
  if (/汽车|出行|auto|car/.test(text)) return "auto"
  if (/游戏|电竞|gaming|game/.test(text)) return "gaming"
  if (/文化|读书|书评|culture|book/.test(text)) return "culture"
  if (/科学|science|space|nature/.test(text)) return "science"
  if (/社会|民生|society|local/.test(text)) return "society"
  if (/生活|美食|旅游|life|travel|food/.test(text)) return "life"
  if (/科技|数码|互联网|开源|ai|tech|developer/.test(text)) return "tech"
  if (/国际|全球|world|global/.test(text)) return "world"
  if (source?.column === "china" || /国内|中国|china/.test(text)) return "china"
  return "top"
}

export function getSourceMetaForSource(sourceId, source) {
  const platformId = getPlatformId(sourceId)
  if (!source) {
    return {
      platformId,
      platformName: platformNames[platformId] ?? sourceId,
      section: "top",
      boardLabel: "热榜",
      contentKind: "ranked",
      preview: "metadata",
      region: "global",
      topic: "top",
      boardRole: "category",
      origin: "native",
    }
  }
  const facet = sourceFacets[sourceId]
  const explicit = overrides[sourceId]
  const isActive = !source.redirect && source.disable !== true
  const origin = derivedSourceIds.has(sourceId) ? "derived" : "native"
  if (!facet && isActive) {
    throw new Error(`Missing explicit taxonomy facet for active source: ${sourceId}`)
  }
  if (isActive && !explicit?.section) {
    throw new Error(`Missing explicit taxonomy section for active source: ${sourceId}`)
  }
  const inferred = {
    platformId,
    platformName: platformNames[platformId] ?? source.name,
    section: isActive ? explicit.section : inferSection(sourceId, source),
    boardLabel: source.title ?? (source.type === "hottest" ? "原生热榜" : "最新资讯"),
    contentKind: videoPlatforms.has(platformId)
      ? "video"
      : socialPlatforms.has(platformId)
        ? "social"
        : source.type === "hottest"
          ? "ranked"
          : "feed",
    preview: articlePlatforms.has(platformId) ? "article" : "metadata",
    origin,
  }
  const section = explicit?.section ?? inferred.section
  const legacyFacet = {
    region: "global",
    topic: section === "china" || section === "world" ? "top" : section,
    boardRole: "category",
  }
  return { ...inferred, ...(explicit ?? {}), ...(facet ?? legacyFacet) }
}

export function getKnownPlatformIds(sourceIds) {
  return [...new Set(sourceIds.map(getPlatformId))]
}

export function getExplicitSourceFacet(sourceId) {
  return sourceFacets[sourceId] ?? null
}

export function getBoardOrigin(sourceId) {
  return derivedSourceIds.has(sourceId) ? "derived" : "native"
}

export function getPlatformPrimaryBoardId(platformId) {
  return platformPrimaryBoards[platformId] ?? null
}

export function getMissingTaxonomyFacetIds(sourceIds) {
  return sourceIds.filter(sourceId => !sourceFacets[sourceId])
}

export function validateTaxonomyFacets(sourceMap) {
  const activeIds = Object.entries(sourceMap)
    .filter(([, source]) => !source.redirect && source.disable !== true)
    .map(([sourceId]) => sourceId)
  const errors = []
  const platformIds = [...new Set(activeIds.map(getPlatformId))]
  const primaryByPlatform = new Map()
  const missingPrimaryMappings = new Set()

  for (const sourceId of activeIds) {
    const facet = sourceFacets[sourceId]
    const platformId = getPlatformId(sourceId)
    if (!overrides[sourceId]?.section) {
      errors.push(`${sourceId}: missing explicit section`)
    }
    if (!facet) {
      errors.push(`${sourceId}: missing region/topic/boardRole`)
      continue
    }
    if (!taxonomyRegionIds.includes(facet.region)) errors.push(`${sourceId}: invalid region ${facet.region}`)
    if (!taxonomyTopicIds.includes(facet.topic)) errors.push(`${sourceId}: invalid topic ${facet.topic}`)
    if (!taxonomyBoardRoles.includes(facet.boardRole)) errors.push(`${sourceId}: invalid boardRole ${facet.boardRole}`)
    if (derivedSourceIds.has(sourceId) && facet.boardRole === "primary") {
      errors.push(`${sourceId}: derived board cannot be primary`)
    }

    const expectedPrimary = platformPrimaryBoards[platformId]
    if (!expectedPrimary) {
      missingPrimaryMappings.add(platformId)
    } else if ((facet.boardRole === "primary") !== (sourceId === expectedPrimary)) {
      errors.push(`${sourceId}: boardRole must be ${sourceId === expectedPrimary ? "primary" : "category"} for ${platformId}`)
    }
    if (facet.boardRole === "primary") {
      if (primaryByPlatform.has(platformId)) {
        errors.push(`${platformId}: multiple primary boards (${primaryByPlatform.get(platformId)}, ${sourceId})`)
      } else {
        primaryByPlatform.set(platformId, sourceId)
      }
    }
  }

  for (const platformId of missingPrimaryMappings) {
    errors.push(`${platformId}: missing explicit primary board mapping`)
  }
  for (const [platformId, primaryId] of Object.entries(platformPrimaryBoards)) {
    if (!activeIds.includes(primaryId)) errors.push(`${platformId}: primary board ${primaryId} is not active`)
    if (!primaryByPlatform.has(platformId)) errors.push(`${platformId}: has no active primary board`)
  }
  for (const platformId of platformIds) {
    if (!primaryByPlatform.has(platformId)) errors.push(`${platformId}: platform has no primary board`)
  }
  for (const sourceId of derivedSourceIds) {
    if (!activeIds.includes(sourceId)) errors.push(`${sourceId}: derived board is not active`)
  }

  const coveredTopics = new Set(activeIds.map(sourceId => sourceFacets[sourceId]?.topic).filter(Boolean))
  const coveredRegions = new Set(activeIds.map(sourceId => sourceFacets[sourceId]?.region).filter(Boolean))
  const nativeIds = activeIds.filter(sourceId => !derivedSourceIds.has(sourceId))
  const nativeTopics = new Set(nativeIds.map(sourceId => sourceFacets[sourceId]?.topic).filter(Boolean))
  const nativeRegions = new Set(nativeIds.map(sourceId => sourceFacets[sourceId]?.region).filter(Boolean))
  for (const topic of taxonomyTopicIds) {
    if (!coveredTopics.has(topic)) errors.push(`topic ${topic} has no active board`)
    if (!nativeTopics.has(topic)) errors.push(`topic ${topic} has no native board`)
  }
  for (const region of taxonomyRegionIds) {
    if (!coveredRegions.has(region)) errors.push(`region ${region} has no active board`)
    if (!nativeRegions.has(region)) errors.push(`region ${region} has no native board`)
  }

  return {
    errors: [...new Set(errors)],
    activeIds,
    platformIds,
    primaryByPlatform: Object.fromEntries(primaryByPlatform),
    coveredTopics: [...coveredTopics].sort(),
    coveredRegions: [...coveredRegions].sort(),
    derivedIds: [...derivedSourceIds].sort(),
    nativeTopics: [...nativeTopics].sort(),
    nativeRegions: [...nativeRegions].sort(),
  }
}
