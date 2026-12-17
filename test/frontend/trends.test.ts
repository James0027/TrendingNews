import { describe, expect, it } from 'vitest'
import type { FeedState, Snapshot } from '../../shared/dashboard'

const trendsPath = '../../src/components/dashboard/trends'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getModule = async (): Promise<any> => import(/* @vite-ignore */ trendsPath)

function feed(id: string, items: FeedState['items']): FeedState {
  return {
    id: id as FeedState['id'],
    items,
    status: 'success',
    updatedTime: 1_700_000_000_000,
    checkedTime: 1_700_000_000_000,
    health: 'fresh',
  }
}

const previous: NonNullable<Snapshot['previous']> = {
  zhihu: [
    { title: '共同故事', url: 'https://example.com/shared', rank: 5 },
    { title: '下降条目', url: 'https://example.com/fall', rank: 2 },
  ],
  hackernews: [
    { title: '共同故事', url: 'https://example.com/shared', rank: 8 },
    { title: '上升条目', url: 'https://example.com/rise', rank: 8 },
  ],
  bbc: [
    { title: '共同故事', url: 'https://example.com/shared', rank: 1 },
  ],
}

describe('trend history', () => {
  it('requires at least one prior rank row', async () => {
    const { hasTrendHistory } = await getModule()
    expect(hasTrendHistory(undefined)).toBe(false)
    expect(hasTrendHistory({})).toBe(false)
    expect(hasTrendHistory({ zhihu: [] })).toBe(false)
    expect(hasTrendHistory(previous)).toBe(true)
  })

  it('returns an honest empty model without previous ranks', async () => {
    const { buildTrendBoard } = await getModule()
    const board = buildTrendBoard({
      zhihu: feed('zhihu', [
        { id: 1, title: '共同故事', url: 'https://example.com/shared' },
      ]),
    }, undefined)
    expect(board).toMatchObject({
      hasHistory: false,
      comparableCount: 0,
      stories: [],
      rising: [],
      falling: [],
    })
  })
})

describe('buildTrendBoard', () => {
  const feeds = {
    zhihu: feed('zhihu', [
      { id: 1, title: '共同故事', url: 'https://example.com/shared' },
      { id: 2, title: '全新条目', url: 'https://example.com/new' },
      { id: 3, title: '下降条目', url: 'https://example.com/fall' },
    ]),
    hackernews: feed('hackernews', [
      { id: 4, title: '共同故事', url: 'https://example.com/shared' },
      { id: 5, title: '上升条目', url: 'https://example.com/rise' },
    ]),
    bbc: feed('bbc', [
      { id: 6, title: '另一条', url: 'https://example.com/other-a' },
      { id: 7, title: '又一条', url: 'https://example.com/other-b' },
      { id: 8, title: '共同故事', url: 'https://example.com/shared' },
    ]),
  }

  it('groups cross-platform stories only when a prior URL rank exists', async () => {
    const { buildTrendBoard } = await getModule()
    const board = buildTrendBoard(feeds, previous)
    expect(board.stories).toHaveLength(1)
    expect(board.stories[0].sourceCount).toBe(3)
    expect(new Set(board.stories[0].mentions.map((mention: { sourceId: string }) => mention.sourceId))).toEqual(
      new Set(['bbc', 'zhihu', 'hackernews']),
    )
    expect(board.stories[0].maxRise).toBe(7)
    expect(board.stories[0].maxFall).toBe(2)
  })

  it('reports verifiable rises and falls and excludes new entries', async () => {
    const { buildTrendBoard } = await getModule()
    const board = buildTrendBoard(feeds, previous)
    expect(board.comparableCount).toBe(5)
    expect(board.rising.map((mover: { item: { url: string } }) => mover.item.url)).toContain('https://example.com/rise')
    expect(board.falling.map((mover: { item: { url: string } }) => mover.item.url)).toContain('https://example.com/fall')
    expect(board.rising.some((mover: { item: { url: string } }) => mover.item.url === 'https://example.com/new')).toBe(false)
    expect(board.falling.some((mover: { item: { url: string } }) => mover.item.url === 'https://example.com/new')).toBe(false)
  })

  it('can restrict comparison to the active catalog source ids', async () => {
    const { buildTrendBoard } = await getModule()
    const board = buildTrendBoard(feeds, previous, ['zhihu'])
    expect(board.stories).toHaveLength(0)
    expect(board.rising.map((mover: { sourceId: string }) => mover.sourceId)).toEqual(['zhihu'])
    expect(board.falling.map((mover: { sourceId: string }) => mover.sourceId)).toEqual(['zhihu'])
  })
})

