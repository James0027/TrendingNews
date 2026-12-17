import { describe, expect, it } from 'vitest'
import type { FeedState } from '../../shared/dashboard'
import type { PlatformGroup } from '../../shared/content-taxonomy'

const pushPreviewPath = '../../src/components/dashboard/push-preview'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getModule = async (): Promise<any> => import(/* @vite-ignore */ pushPreviewPath)

const groups: PlatformGroup[] = [
  {
    id: 'alpha',
    name: '平台甲',
    boards: [
      { sourceId: 'a-one', label: '总榜', section: 'top' },
      { sourceId: 'a-two', label: '科技榜', section: 'tech' },
    ],
    sections: ['top', 'tech'],
  },
  {
    id: 'beta',
    name: '平台乙',
    boards: [{ sourceId: 'b-one', label: '体育榜', section: 'sports' }],
    sections: ['sports'],
  },
]

function feed(id: string, titles: string[]): FeedState {
  return {
    id: id as FeedState['id'],
    items: titles.map((title, index) => ({
      id: `${id}-${index}`,
      title,
      url: `https://example.com/${id}/${index}`,
    })),
    status: 'success',
    updatedTime: Date.now(),
    checkedTime: Date.now(),
    health: 'fresh',
  }
}

const feeds: Record<string, FeedState> = {
  'a-one': feed('a-one', ['甲总榜一', '甲总榜二', '甲总榜三']),
  'a-two': feed('a-two', ['甲科技一']),
  'b-one': feed('b-one', ['乙体育一', '乙体育二']),
}

describe('in-site push preview', () => {
  it('shows nothing when no board is followed', async () => {
    const { collectPushPreview } = await getModule()
    expect(collectPushPreview(groups, feeds, { boards: [], sections: [] })).toEqual([])
    expect(collectPushPreview(groups, feeds, { boards: [], sections: ['tech'] })).toEqual([])
  })

  it('builds rows from the selected board with platform, board and section names', async () => {
    const { collectPushPreview } = await getModule()
    const rows = collectPushPreview(groups, feeds, { boards: ['a-one'], sections: [] })
    expect(rows).toHaveLength(3)
    expect(rows[0]).toMatchObject({
      sourceId: 'a-one',
      title: '甲总榜一',
      boardLabel: '总榜',
      platformId: 'alpha',
      platformName: '平台甲',
      section: 'top',
    })
  })

  it('applies selected directions on top of the followed boards', async () => {
    const { collectPushPreview } = await getModule()
    const rows = collectPushPreview(groups, feeds, { boards: ['a-one', 'a-two', 'b-one'], sections: ['tech'] })
    expect(rows).toHaveLength(1)
    expect(rows[0].sourceId).toBe('a-two')
  })

  it('keeps boards selected through other platforms when their direction is followed', async () => {
    const { collectPushPreview } = await getModule()
    const rows = collectPushPreview(groups, feeds, { boards: ['b-one'], sections: ['sports'] })
    expect(rows.map((row: { title: string }) => row.title)).toEqual(['乙体育一', '乙体育二'])
  })

  it('respects the preview limit and ignores unlisted boards', async () => {
    const { collectPushPreview } = await getModule()
    const limited = collectPushPreview(groups, feeds, { boards: ['a-one'], sections: [] }, 2)
    expect(limited).toHaveLength(2)
    expect(collectPushPreview(groups, feeds, { boards: ['missing-board'], sections: [] })).toEqual([])
  })

  it('returns an empty preview for a followed direction with no matching snapshot content', async () => {
    const { collectPushPreview } = await getModule()
    expect(collectPushPreview(groups, feeds, { boards: ['a-one'], sections: ['sports'] })).toEqual([])
  })
})
