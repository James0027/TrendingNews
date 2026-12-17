import { describe, expect, it } from 'vitest'
import { catalog } from '../../shared/dashboard'

const taxonomyPath = '../../src/utils/taxonomy'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getModule = async (): Promise<any> => import(/* @vite-ignore */ taxonomyPath)

describe('default hot boards', () => {
  it('returns at most one primary board per platform', async () => {
    const { getDefaultHotSources, getSourceMeta } = await getModule()
    const ids = getDefaultHotSources(catalog)
    const platforms = ids.map((id: string) => getSourceMeta(id).platformId)
    expect(new Set(platforms).size).toBe(platforms.length)
    expect(ids.length).toBeGreaterThan(0)
    expect(ids.every((id: string) => getSourceMeta(id).boardRole === 'primary')).toBe(true)
  })

  it('covers every platform in the active catalog', async () => {
    const { getDefaultHotSources, getPlatformGroups, getSourceMeta } = await getModule()
    const groups = getPlatformGroups(catalog)
    const ids = getDefaultHotSources(catalog)
    expect(new Set(ids.map((id: string) => getSourceMeta(id).platformId)).size).toBe(groups.length)
  })

  it('keeps region, topic, and board role on every platform board', async () => {
    const { getPlatformGroups } = await getModule()
    const groups = getPlatformGroups(catalog)
    for (const group of groups) {
      expect(group.boards.length).toBeGreaterThan(0)
      expect(group.boards.filter((board: { boardRole: string }) => board.boardRole === 'primary')).toHaveLength(1)
      expect(group.boards.every((board: { region: string }) => board.region === 'cn' || board.region === 'global')).toBe(true)
      expect(group.boards.every((board: { topic: string }) => board.topic.length > 0)).toBe(true)
    }
  })
})
