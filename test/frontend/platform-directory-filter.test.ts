import { describe, expect, it } from 'vitest'

const filterPath = '../../src/components/dashboard/filter'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getModule = async (): Promise<any> => import(/* @vite-ignore */ filterPath)

type Board = {
  sourceId: string
  label: string
  section: string
  region: 'cn' | 'global'
  topic: string
  boardRole: 'primary' | 'category'
  contentKind: 'ranked' | 'feed' | 'video'
  health: string
  itemCount: number
  followed: boolean
  preview: string[]
}

function platform(id: string, name: string, boards: Board[], sections: string[] = []) {
  return {
    id,
    name,
    boards: boards.length,
    followedBoards: 0,
    totalItems: boards.reduce((total, board) => total + board.itemCount, 0),
    freshBoards: 0,
    staleBoards: 0,
    unavailableBoards: 0,
    waitingBoards: boards.length,
    status: 'waiting',
    sections,
    requiresApi: false,
    boardDetails: boards,
  }
}

function board(
  sourceId: string,
  label: string,
  section: string,
  contentKind: Board['contentKind'],
  preview: string[] = [],
): Board {
  const topic = section === 'china' || section === 'world' ? 'top' : section
  return {
    sourceId,
    label,
    section,
    region: section === 'world' ? 'global' : 'cn',
    topic,
    boardRole: sourceId === section ? 'primary' : 'category',
    contentKind,
    health: 'waiting',
    itemCount: preview.length,
    followed: false,
    preview,
  }
}

const weiboLike = platform('weibo', '微博', [
  board('weibo', '热搜总榜', 'china', 'ranked', ['国内新闻一号']),
  board('weibo-technology', '科技题材榜', 'tech', 'ranked', ['模型发布二号']),
  board('weibo-sports', '体育榜', 'sports', 'ranked', []),
], ['china', 'tech', 'sports'])

const douyinLike = platform('douyin', '抖音', [
  board('douyin', '热点榜', 'china', 'video', ['短视频热榜']),
], ['china'])

const bbcLike = platform('bbc', 'BBC News', [
  board('bbc', '国际资讯', 'world', 'feed', ['全球报道']),
], ['world'])

const directory = [weiboLike, douyinLike, bbcLike]

describe('platform directory filtering', () => {
  it('keeps every native board when the platform name matches', async () => {
    const { filterPlatformDirectory } = await getModule()
    const matched = filterPlatformDirectory(directory, { query: '微博' })
    expect(matched).toHaveLength(1)
    expect(matched[0].boardDetails).toHaveLength(3)
    expect(matched[0].boardDetails.map((item: Board) => item.label)).toEqual(['热搜总榜', '科技题材榜', '体育榜'])
  })

  it('narrows to the matching board without rewriting the platform board count', async () => {
    const { filterPlatformDirectory } = await getModule()
    const matched = filterPlatformDirectory(directory, { query: '科技题材' })
    expect(matched).toHaveLength(1)
    expect(matched[0].id).toBe('weibo')
    expect(matched[0].boards).toBe(3)
    expect(matched[0].boardDetails).toHaveLength(1)
    expect(matched[0].boardDetails[0].sourceId).toBe('weibo-technology')
  })

  it('matches section labels and preview titles', async () => {
    const { filterPlatformDirectory } = await getModule()
    const bySectionLabel = filterPlatformDirectory(directory, { query: '体育' })
    expect(bySectionLabel.map((item: { id: string }) => item.id)).toEqual(['weibo'])
    expect(bySectionLabel[0].boardDetails.map((item: Board) => item.label)).toEqual(['体育榜'])

    const byPreview = filterPlatformDirectory(directory, { query: '模型发布' })
    expect(byPreview).toHaveLength(1)
    expect(byPreview[0].boardDetails[0].sourceId).toBe('weibo-technology')
  })

  it('filters sections across every platform and drops platforms with no matching board', async () => {
    const { filterPlatformDirectory } = await getModule()
    const china = filterPlatformDirectory(directory, { section: 'china' })
    expect(china.map((item: { id: string }) => item.id).sort()).toEqual(['douyin', 'weibo'])
    expect(china.find((item: { id: string }) => item.id === 'weibo').boardDetails).toHaveLength(1)
    expect(china.find((item: { id: string }) => item.id === 'weibo').boards).toBe(3)
  })

  it('keeps the social kind inclusive of douyin and excludes feeds', async () => {
    const { filterPlatformDirectory } = await getModule()
    const social = filterPlatformDirectory(directory, { kind: 'social' })
    expect(social.map((item: { id: string }) => item.id)).toContain('douyin')
    expect(social.map((item: { id: string }) => item.id)).not.toContain('bbc')
    expect(social.find((item: { id: string }) => item.id === 'weibo').boardDetails).toHaveLength(3)
  })

  it('returns the untouched directory for an empty filter', async () => {
    const { filterPlatformDirectory } = await getModule()
    const all = filterPlatformDirectory(directory, {})
    expect(all).toHaveLength(directory.length)
    expect(all[0].boardDetails).toHaveLength(3)
  })

  it('returns an empty list when nothing matches rather than inventing boards', async () => {
    const { filterPlatformDirectory } = await getModule()
    expect(filterPlatformDirectory(directory, { query: '不存在的平台' })).toEqual([])
    expect(filterPlatformDirectory(directory, { section: 'military' })).toEqual([])
  })
})
