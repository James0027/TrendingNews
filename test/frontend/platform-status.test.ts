import { describe, expect, it } from 'vitest'
import type { FeedState } from '../../shared/dashboard'
import type { PlatformGroup } from '../../shared/content-taxonomy'

const platformStatusPath = '../../src/components/dashboard/platform-status'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getModule = async (): Promise<any> => import(/* @vite-ignore */ platformStatusPath)

const weiboGroup: PlatformGroup = {
  id: 'weibo',
  name: '微博',
  boards: [
    { sourceId: 'weibo', label: '热搜', section: 'china' },
    { sourceId: 'weibo-technology', label: '科技榜', section: 'tech' },
  ],
  sections: ['china', 'tech'],
}

function feed(id: string, health: FeedState['health'], count: number): FeedState {
  return {
    id: id as FeedState['id'],
    items: Array.from({ length: count }, (_, index) => ({
      id: `${id}-${index}`,
      title: `${id} ${index}`,
      url: `https://example.com/${id}/${index}`,
    })),
    status: health === 'fresh' ? 'success' : 'cache',
    updatedTime: health === 'fresh' ? Date.now() : 0,
    checkedTime: Date.now(),
    health,
  }
}

describe('platform status', () => {
  it('distinguishes fresh, stale, unavailable and missing feeds', async () => {
    const { getBoardHealth } = await getModule()
    expect(getBoardHealth(undefined)).toBe('waiting')
    expect(getBoardHealth(feed('weibo', 'fresh', 2))).toBe('fresh')
    expect(getBoardHealth(feed('weibo', 'stale', 1))).toBe('stale')
    expect(getBoardHealth(feed('weibo', 'unavailable', 0))).toBe('unavailable')
  })

  it('summarizes boards, content and followed state for a platform', async () => {
    const { summarizePlatform } = await getModule()
    const summary = summarizePlatform(
      weiboGroup,
      {
        weibo: feed('weibo', 'fresh', 3),
        'weibo-technology': feed('weibo-technology', 'unavailable', 0),
      },
      ['weibo'],
    )
    expect(summary).toMatchObject({
      id: 'weibo',
      boards: 2,
      followedBoards: 1,
      totalItems: 3,
      freshBoards: 1,
      unavailableBoards: 1,
      status: 'mixed',
      requiresApi: false,
    })
  })

  it('marks an unlicensed video platform as requiring API access', async () => {
    const { summarizePlatform } = await getModule()
    const summary = summarizePlatform(
      {
        id: 'youtube',
        name: 'YouTube',
        boards: [{ sourceId: 'youtube', label: '热门', section: 'entertainment' }],
        sections: ['entertainment'],
      },
      {},
      [],
    )
    expect(summary.status).toBe('waiting')
    expect(summary.requiresApi).toBe(true)
  })

  it('keeps restricted platform labeling even if such content unexpectedly appears', async () => {
    const { summarizePlatform } = await getModule()
    const summary = summarizePlatform(
      {
        id: 'youtube',
        name: 'YouTube',
        boards: [{ sourceId: 'youtube', label: '热门', section: 'entertainment' }],
        sections: ['entertainment'],
      },
      { youtube: feed('youtube', 'fresh', 2) },
      [],
    )
    expect(summary.status).toBe('fresh')
    expect(summary.requiresApi).toBe(true)
  })


  it('reports every native board with category, health and previews for any platform shape', async () => {
    const { summarizePlatform } = await getModule()
    const group: PlatformGroup = {
      id: 'fixture-platform',
      name: '动态平台',
      boards: [
        { sourceId: 'fixture-alpha', label: '总榜', section: 'top' },
        { sourceId: 'fixture-beta', label: '科技题材榜', section: 'tech' },
        { sourceId: 'fixture-gamma', label: '体育榜', section: 'sports' },
      ],
      sections: ['top', 'tech', 'sports'],
    }
    const previewFeed = feed('fixture-alpha', 'fresh', 3)
    previewFeed.items = previewFeed.items.map((item, index) => ({ ...item, title: `预览 ${index + 1}` }))
    const summary = summarizePlatform(group, { 'fixture-alpha': previewFeed }, ['fixture-beta'])
    expect(summary.boards).toBe(3)
    expect(summary.boardDetails).toHaveLength(3)
    expect(summary.boardDetails.map((board: { label: string }) => board.label)).toEqual(['总榜', '科技题材榜', '体育榜'])
    expect(summary.boardDetails.map((board: { section: string }) => board.section)).toEqual(['top', 'tech', 'sports'])
    expect(summary.boardDetails[0].preview).toEqual(['预览 1', '预览 2', '预览 3'])
    expect(summary.boardDetails[0].health).toBe('fresh')
    expect(summary.boardDetails[1].followed).toBe(true)
    expect(summary.boardDetails[2].health).toBe('waiting')
    expect(summary.totalItems).toBe(3)
  })

  it('does not assume any platform has a single board', async () => {
    const { buildPlatformDirectory } = await getModule()
    const groups: PlatformGroup[] = [
      {
        id: 'many',
        name: '多榜平台',
        boards: [
          { sourceId: 'many-a', label: 'A', section: 'top' },
          { sourceId: 'many-b', label: 'B', section: 'china' },
          { sourceId: 'many-c', label: 'C', section: 'world' },
          { sourceId: 'many-d', label: 'D', section: 'tech' },
        ],
        sections: ['top', 'china', 'world', 'tech'],
      },
      {
        id: 'single',
        name: '单榜平台',
        boards: [{ sourceId: 'single-a', label: '唯一榜', section: 'tech' }],
        sections: ['tech'],
      },
    ]
    const directory = buildPlatformDirectory(groups, {}, [])
    expect(directory.find((item: { id: string }) => item.id === 'many')?.boards).toBe(4)
    expect(directory.find((item: { id: string }) => item.id === 'many')?.boardDetails).toHaveLength(4)
    expect(directory.find((item: { id: string }) => item.id === 'single')?.boards).toBe(1)
    expect(directory.find((item: { id: string }) => item.id === 'single')?.boardDetails[0].label).toBe('唯一榜')
  })

  it('sorts the directory by content, then followed boards and name', async () => {
    const { buildPlatformDirectory } = await getModule()
    const directory = buildPlatformDirectory(
      [
        weiboGroup,
        {
          id: 'github',
          name: 'GitHub',
          boards: [{ sourceId: 'weibo', label: '临时', section: 'tech' }],
          sections: ['tech'],
        },
      ],
      { weibo: feed('weibo', 'fresh', 4) },
      [],
    )
    expect(directory[0].name).toBe('微博')
  })
})


