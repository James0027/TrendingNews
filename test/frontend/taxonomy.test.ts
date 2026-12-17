import { describe, expect, it } from 'vitest'

const taxonomyPath = '../../src/utils/taxonomy'
const dashboardPath = '../../shared/dashboard'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const load = async (): Promise<any> => ({
  ...(await import(/* @vite-ignore */ taxonomyPath)),
  ...(await import(/* @vite-ignore */ dashboardPath)),
})

describe('platform-native taxonomy', () => {
  it('groups multiple native boards under one platform', async () => {
    const { catalog, getPlatformGroups } = await load()
    const groups = getPlatformGroups(catalog)
    const weibo = groups.find((group: any) => group.id === 'weibo')
    expect(weibo).toBeTruthy()
    expect(weibo!.boards.length).toBeGreaterThan(1)
    expect(new Set(weibo!.boards.map((board: any) => board.sourceId)).size).toBe(weibo!.boards.length)
    expect(weibo!.boards.every((board: any) => board.label.length > 0)).toBe(true)
  })

  it('maps every catalog source to a valid section and platform', async () => {
    const { catalog, getSourceMeta, sectionIds } = await load()
    for (const source of catalog) {
      const meta = getSourceMeta(source.id)
      expect(meta.platformId.length).toBeGreaterThan(0)
      expect(meta.platformName.length).toBeGreaterThan(0)
      expect(meta.boardLabel.length).toBeGreaterThan(0)
      expect(sectionIds).toContain(meta.section)
    }
  })

  it('covers all configured cross-platform sections with at least one board', async () => {
    const { catalog, getPlatformGroups, sectionIds } = await load()
    const groups = getPlatformGroups(catalog)
    const covered = new Set(groups.flatMap((group: any) => group.sections))
    expect([...covered].sort()).toEqual([...sectionIds].sort())
  })
})
