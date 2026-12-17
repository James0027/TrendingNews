import * as sharedTaxonomy from '@shared/content-taxonomy'
import { catalog } from '@shared/dashboard'

export type SectionId = sharedTaxonomy.SectionId
export type RegionId = 'cn' | 'global'
export type TopicId =
  | 'top'
  | 'politics'
  | 'military'
  | 'business'
  | 'tech'
  | 'science'
  | 'society'
  | 'sports'
  | 'entertainment'
  | 'culture'
  | 'health'
  | 'education'
  | 'auto'
  | 'gaming'
  | 'life'
export type BoardRole = 'primary' | 'category'

type SharedSourceMeta = sharedTaxonomy.SourceMeta
type SharedSourceMetaWithFacets = SharedSourceMeta & {
  region?: unknown
  topic?: unknown
  boardRole?: unknown
}

export type SourceMeta = SharedSourceMeta & {
  region: RegionId
  topic: TopicId
  boardRole: BoardRole
}

export type PlatformBoard = {
  sourceId: string
  label: string
  section: SectionId
  region: RegionId
  topic: TopicId
  boardRole: BoardRole
  contentKind: SourceMeta['contentKind']
  preview: SourceMeta['preview']
}

export type PlatformGroup = {
  id: string
  name: string
  home?: string
  boards: PlatformBoard[]
  sections: SectionId[]
  regions: RegionId[]
  topics: TopicId[]
  primaryBoardId?: string
}

type CatalogSource = (typeof catalog)[number]
const fallbackSectionLabels: Record<SectionId, string> = {
  top: '综合热榜',
  china: '国内',
  world: '国际',
  politics: '政治',
  military: '军事',
  business: '财经商业',
  tech: '科技 AI',
  science: '科学',
  society: '社会民生',
  sports: '体育',
  entertainment: '娱乐',
  culture: '文化',
  health: '健康',
  education: '教育',
  auto: '汽车',
  gaming: '游戏',
  life: '生活方式',
}

export const sectionLabels: Record<SectionId, string> =
  sharedTaxonomy.sectionLabels ?? fallbackSectionLabels

export const sectionIds: SectionId[] = [
  'top',
  'china',
  'world',
  'politics',
  'military',
  'business',
  'tech',
  'science',
  'society',
  'sports',
  'entertainment',
  'culture',
  'health',
  'education',
  'auto',
  'gaming',
  'life',
]

export const regionLabels: Record<RegionId, string> = {
  cn: '国内',
  global: '国外',
}

export const regionOrder: RegionId[] = ['cn', 'global']

export const topicLabels: Record<TopicId, string> = {
  top: '综合',
  politics: '政治',
  military: '军事',
  business: '财经',
  tech: '科技',
  science: '科学',
  society: '社会',
  sports: '体育',
  entertainment: '娱乐',
  culture: '文化',
  health: '健康',
  education: '教育',
  auto: '汽车',
  gaming: '游戏',
  life: '生活',
}

export const topicOrder: TopicId[] = [
  'top',
  'politics',
  'military',
  'business',
  'tech',
  'science',
  'society',
  'sports',
  'entertainment',
  'culture',
  'health',
  'education',
  'auto',
  'gaming',
  'life',
]

const globalPlatforms = new Set([
  'bbc',
  'guardian',
  'nytimes',
  'npr',
  'defensenews',
  'militarytimes',
  'breakingdefense',
  'twz',
  'defensescoop',
  'cnbc',
  'techcrunch',
  'theverge',
  'arstechnica',
  'reddit',
  'devto',
  'lobsters',
  'hackernews',
  'producthunt',
  'github',
  'youtube',
  'instagram',
  'x',
  'twitter',
  'tiktok',
  'googlenews',
  'googletrends',
  'zaobao',
  'sputniknewscn',
  'cankaoxiaoxi',
  'kaopu',
  'aljazeera',
  'dw',
  'france24',
  'politico',
  'thehill',
  'nature',
  'sciencedaily',
  'who',
  'edsurge',
  'insidehighered',
  'motor1',
  'electrek',
  'polygon',
  'pcgamer',
  'variety',
  'billboard',
  'lithub',
  'huggingface',
  'arxiv',
  'appstore',
  'npm',
  'crates',
  'wikipedia',
  'steam',
])

// Pre-integration fallback only. Shared getDefaultHotSources wins as soon as it
// exists; this map keeps the current baseline renderable without guessing from
// board order and never includes more than one board per platform.
const fallbackPrimaryBoards: Record<string, string> = {
  bilibili: 'bilibili-hot-search',
  guardian: 'guardian',
  nytimes: 'nytimes-home',
  npr: 'npr-news',
  googlenews: 'googlenews',
  bbc: 'bbc',
  weibo: 'weibo',
  baidu: 'baidu',
  dongqiudi: 'dongqiudi',
  wallstreetcn: 'wallstreetcn-hot',
  cls: 'cls-hot',
  steam: 'steam',
  youtube: 'youtube-us',
  '36kr': '36kr-renqi',
  hupu: 'hupu',
  fastbull: 'fastbull-news',
  chongbuluo: 'chongbuluo-hot',
  douban: 'douban',
  googletrends: 'googletrends-us',
  v2ex: 'v2ex-share',
  mktnews: 'mktnews-flash',
  pcbeta: 'pcbeta-windows11',
  xueqiu: 'xueqiu-hotstock',
  tencent: 'tencent-hot',
  qqvideo: 'qqvideo-tv-hotsearch',
  iqiyi: 'iqiyi-hot-ranklist',
  appstore: 'appstore-us',
}

const sourceById = new Map(catalog.map(source => [source.id, source]))
const platformIdBySource = new Map<string, string>()
const sourceIdsByPlatform = new Map<string, string[]>()

for (const source of catalog) {
  const platformId = rawSourceMeta(source.id).platformId
  platformIdBySource.set(source.id, platformId)
  const ids = sourceIdsByPlatform.get(platformId) ?? []
  ids.push(source.id)
  sourceIdsByPlatform.set(platformId, ids)
}

function rawSourceMeta(sourceId: string): SharedSourceMetaWithFacets {
  if (typeof sharedTaxonomy.getSourceMeta === 'function') {
    try {
      const meta = sharedTaxonomy.getSourceMeta(sourceId)
      if (meta && meta.platformId) return meta as SharedSourceMetaWithFacets
    } catch {
      // The local fallback below keeps the UI usable if shared data is unavailable.
    }
  }
  const source = sourceById.get(sourceId)
  const platformId = sourceId.split('-')[0]
  return {
    platformId,
    platformName: source?.name ?? platformId,
    section: 'top',
    boardLabel: source?.title ?? '热榜',
    contentKind: 'ranked',
    preview: 'metadata',
  }
}

function isRegionId(value: unknown): value is RegionId {
  return value === 'cn' || value === 'global'
}

function isTopicId(value: unknown): value is TopicId {
  return typeof value === 'string' && topicOrder.includes(value as TopicId)
}

function isBoardRole(value: unknown): value is BoardRole {
  return value === 'primary' || value === 'category'
}

function regionFor(platformId: string, section: SectionId): RegionId {
  if (globalPlatforms.has(platformId) || section === 'world') return 'global'
  return 'cn'
}

function topicFor(section: SectionId): TopicId {
  return section === 'china' || section === 'world' ? 'top' : section
}

function primaryBoardIdFor(platformId: string): string | undefined {
  return fallbackPrimaryBoards[platformId]
}

function fallbackBoardRole(sourceId: string, platformId: string): BoardRole {
  const explicit = primaryBoardIdFor(platformId)
  if (explicit) return sourceId === explicit ? 'primary' : 'category'
  if (sourceId === platformId) return 'primary'
  return (sourceIdsByPlatform.get(platformId)?.length ?? 0) === 1 ? 'primary' : 'category'
}

export function getSourceMeta(sourceId: string): SourceMeta {
  const raw = rawSourceMeta(sourceId)
  const section = raw.section
  return {
    ...raw,
    region: isRegionId(raw.region) ? raw.region : regionFor(raw.platformId, section),
    topic: isTopicId(raw.topic) ? raw.topic : topicFor(section),
    boardRole: isBoardRole(raw.boardRole) ? raw.boardRole : fallbackBoardRole(sourceId, raw.platformId),
  }
}

export function getPlatformGroups(
  sources: readonly { id: string; name: string; title?: string; type?: string; home?: string }[],
): PlatformGroup[] {
  const groups = new Map<string, PlatformGroup>()
  sources.forEach((source) => {
    const meta = getSourceMeta(source.id)
    const group = groups.get(meta.platformId) ?? {
      id: meta.platformId,
      name: meta.platformName || source.name,
      home: source.home,
      boards: [],
      sections: [],
      regions: [],
      topics: [],
    }
    group.boards.push({
      sourceId: source.id,
      label: meta.boardLabel || source.title || source.name,
      section: meta.section,
      region: meta.region,
      topic: meta.topic,
      boardRole: meta.boardRole,
      contentKind: meta.contentKind,
      preview: meta.preview,
    })
    if (!group.sections.includes(meta.section)) group.sections.push(meta.section)
    if (!group.regions.includes(meta.region)) group.regions.push(meta.region)
    if (!group.topics.includes(meta.topic)) group.topics.push(meta.topic)
    if (!group.home && source.home) group.home = source.home
    groups.set(meta.platformId, group)
  })

  return [...groups.values()].map(group => ({
    ...group,
    primaryBoardId: group.boards.find(board => board.boardRole === 'primary')?.sourceId,
  }))
}

export function getDefaultHotSources(
  sources: readonly CatalogSource[] = catalog,
): string[] {
  const helpers = sharedTaxonomy as unknown as Record<string, unknown>
  const helper = helpers[['get', 'Default', 'Hot', 'Sources'].join('')] as
    | ((input: readonly CatalogSource[]) => string[])
    | undefined
  let candidateIds: string[] = []
  if (typeof helper === 'function') {
    try {
      const result = helper(sources)
      if (Array.isArray(result)) candidateIds = result
    } catch {
      candidateIds = []
    }
  }

  const available = new Set(sources.map(source => source.id))
  if (!candidateIds.length) {
    candidateIds = sources
      .filter(source => getSourceMeta(source.id).boardRole === 'primary')
      .map(source => source.id)
  }

  const seenPlatforms = new Set<string>()
  return candidateIds.filter((id) => {
    if (!available.has(id)) return false
    const platformId = getSourceMeta(id).platformId
    if (seenPlatforms.has(platformId)) return false
    seenPlatforms.add(platformId)
    return true
  })
}

export function getPrimaryBoardIds(
  sources: readonly CatalogSource[] = catalog,
): string[] {
  const helpers = sharedTaxonomy as unknown as Record<string, unknown>
  const helper = helpers[['get', 'Primary', 'Board', 'Ids'].join('')] as
    | ((input: readonly CatalogSource[]) => string[])
    | undefined
  if (typeof helper === 'function') {
    try {
      const result = helper(sources)
      if (Array.isArray(result) && result.length) return [...new Set(result)]
    } catch {
      // Fall through to the normalized metadata.
    }
  }
  return sources
    .filter(source => getSourceMeta(source.id).boardRole === 'primary')
    .map(source => source.id)
}

export function getSourcesForSection(
  sources: readonly { id: string }[],
  section: SectionId,
): string[] {
  return sources
    .filter(source => getSourceMeta(source.id).section === section)
    .map(source => source.id)
}

export function platformIdOf(sourceId: string): string {
  return platformIdBySource.get(sourceId) ?? getSourceMeta(sourceId).platformId
}

export function getPlatformIds(input: readonly { id: string }[]) {
  return [...new Set(input.map(source => platformIdOf(source.id)))]
}
