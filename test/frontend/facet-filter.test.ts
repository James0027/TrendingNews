import { describe, expect, it } from 'vitest'

const filterPath = '../../src/components/dashboard/filter'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getModule = async (): Promise<any> => import(/* @vite-ignore */ filterPath)

type SourceMeta = {
  platformId: string
  platformName: string
  section: string
  region: string
  topic: string
  boardRole: string
  boardLabel: string
  contentKind: string
  preview: string
}

type FacetFilters = {
  platformIds: readonly string[]
  kinds: readonly string[]
  topics: readonly string[]
  regions: readonly string[]
  query: string
}

function meta(overrides: Partial<SourceMeta> = {}): SourceMeta {
  return {
    platformId: 'weibo',
    platformName: '微博',
    section: 'top',
    region: 'cn',
    topic: 'top',
    boardRole: 'primary',
    boardLabel: '实时热搜',
    contentKind: 'ranked',
    preview: 'metadata',
    ...overrides,
  }
}

function filters(overrides: Partial<FacetFilters> = {}): FacetFilters {
  return {
    platformIds: [],
    kinds: [],
    topics: [],
    regions: [],
    query: '',
    ...overrides,
  }
}

const politicsCn = meta({
  platformId: 'thepaper',
  platformName: '澎湃新闻',
  region: 'cn',
  topic: 'politics',
  boardLabel: '时政',
})
const politicsGlobal = meta({
  platformId: 'bbc',
  platformName: 'BBC',
  region: 'global',
  topic: 'politics',
  boardLabel: 'Politics · RSS',
  contentKind: 'feed',
  preview: 'article',
})
const techCn = meta({
  platformId: 'zhihu',
  platformName: '知乎',
  region: 'cn',
  topic: 'tech',
  section: 'tech',
  boardLabel: '科技',
})
const socialVideo = meta({
  platformId: 'douyin',
  platformName: '抖音',
  topic: 'entertainment',
  contentKind: 'video',
})
const entries = [politicsCn, politicsGlobal, techCn, socialVideo].map(item => ({
  meta: item,
  sourceName: item.platformName,
}))

describe('facet filtering', () => {
  it('uses OR within a dimension and AND across dimensions', async () => {
    const { metaMatchesFacets } = await getModule()
    const selected = filters({ regions: ['cn', 'global'], topics: ['politics'] })
    expect(entries.filter(entry => metaMatchesFacets(entry.meta, selected))).toHaveLength(2)

    const cnOnly = filters({ platformIds: ['thepaper', 'bbc'], regions: ['cn'] })
    expect(entries.filter(entry => metaMatchesFacets(entry.meta, cnOnly)).map(entry => entry.meta.platformId))
      .toEqual(['thepaper'])
  })

  it('lets social include social-first video platforms', async () => {
    const { metaMatchesFacets } = await getModule()
    const selected = filters({ kinds: ['social'] })
    expect(entries.filter(entry => metaMatchesFacets(entry.meta, selected)).map(entry => entry.meta.platformId))
      .toEqual(['zhihu', 'douyin'])
  })

  it('treats any selected facet or non-empty query as active', async () => {
    const { hasActiveFilters } = await getModule()
    expect(hasActiveFilters(filters())).toBe(false)
    expect(hasActiveFilters(filters({ query: '   ' }))).toBe(false)
    expect(hasActiveFilters(filters({ query: 'AI' }))).toBe(true)
    expect(hasActiveFilters(filters({ regions: ['cn'] }))).toBe(true)
  })

  it('searches platform name, source name, and native board label', async () => {
    const { metaMatchesSearch } = await getModule()
    expect(metaMatchesSearch(politicsGlobal, 'BBC News', 'politics')).toBe(true)
    expect(metaMatchesSearch(politicsGlobal, 'BBC News', 'bbc')).toBe(true)
    expect(metaMatchesSearch(politicsGlobal, 'BBC News', 'npr')).toBe(false)
  })

  it('derives option counts from the remaining active facets', async () => {
    const { computeFacetCounts } = await getModule()
    const selected = filters({ topics: ['politics'] })
    const counts = computeFacetCounts(entries, selected)
    expect(counts.regions.get('cn')).toBe(1)
    expect(counts.regions.get('global')).toBe(1)
    expect(counts.kinds.get('ranked')).toBe(1)
    expect(counts.kinds.get('feed')).toBe(1)
    expect(counts.platforms.get('bbc')).toBe(1)
    expect(counts.platforms.get('zhihu')).toBeUndefined()
  })
})
