import { describe, expect, it } from 'vitest'

const catalogOrderPath = '../../src/components/dashboard/catalog-order'
const taxonomyPath = '../../src/utils/taxonomy'
const dashboardPath = '../../shared/dashboard'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getModule = async (): Promise<any> => import(/* @vite-ignore */ catalogOrderPath)

describe('catalog-driven ordering and sections', () => {
  it('orders the default grid by product priority while keeping every source', async () => {
    const { orderByHotPlatform } = await getModule()
    const fixture = [
      { id: 'bbc', platformId: 'bbc' },
      { id: 'weibo-tech', platformId: 'weibo' },
      { id: 'douyin', platformId: 'douyin' },
      { id: 'github', platformId: 'github' },
      { id: 'bilibili-hot-search', platformId: 'bilibili' },
      { id: 'zhihu', platformId: 'zhihu' },
    ]
    const ordered = orderByHotPlatform(fixture, (item: { platformId: string }) => item.platformId)
    expect(ordered.map((item: { id: string }) => item.id)).toEqual([
      'douyin',
      'weibo-tech',
      'zhihu',
      'bilibili-hot-search',
      'bbc',
      'github',
    ])
    expect(ordered).toHaveLength(fixture.length)
  })

  it('derives section pills from the current catalog rather than a fixed list', async () => {
    const { sectionsPresent } = await getModule()
    const { sectionIds } = await import(/* @vite-ignore */ taxonomyPath)
    const fixtures = [
      { section: 'sports' },
      { section: 'tech' },
      { section: 'sports' },
    ]
    expect(sectionsPresent(fixtures, sectionIds)).toEqual(['tech', 'sports'])
    expect(sectionsPresent([], sectionIds)).toEqual([])
    expect(sectionsPresent([{ section: 'military' }], sectionIds)).toEqual(['military'])
  })

  it('reflects the real catalog board and platform counts dynamically', async () => {
    const { sectionsPresent } = await getModule()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { getPlatformGroups, getSourceMeta, sectionIds }: any = await import(/* @vite-ignore */ taxonomyPath)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { catalog }: any = await import(/* @vite-ignore */ dashboardPath)
    const groups = getPlatformGroups(catalog)
    const metas = catalog.map((source: { id: string }) => getSourceMeta(source.id))
    const sections = sectionsPresent(metas, sectionIds)
    expect(groups.length).toBe(new Set(metas.map((meta: { platformId: string }) => meta.platformId)).size)
    expect(groups.every((group: { boards: unknown[] }) => group.boards.length > 0)).toBe(true)
    expect(sections.length).toBe(new Set(metas.map((meta: { section: string }) => meta.section)).size)
    expect(catalog.length).toBe(groups.reduce((total: number, group: { boards: unknown[] }) => total + group.boards.length, 0))
  })
})
