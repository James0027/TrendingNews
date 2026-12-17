import { describe, expect, it } from 'vitest'
import type { NewsItem } from '../shared/types'

const filterPath = '../src/components/dashboard/filter'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getModule = async (): Promise<any> => import(/* @vite-ignore */ filterPath)

describe('matchQuery', () => {
  it('matches title case-insensitively', async () => {
    const { matchQuery } = await getModule()
    expect(matchQuery('OpenAI 发布最新 GPT 模型', '知乎', 'openai')).toBe(true)
    expect(matchQuery('OpenAI 发布最新 GPT 模型', '知乎', 'GPT')).toBe(true)
    expect(matchQuery('微软推出 Copilot', '36氪', 'apple')).toBe(false)
  })

  it('matches source name case-insensitively', async () => {
    const { matchQuery } = await getModule()
    expect(matchQuery('今天天气真好', 'BBC News', 'bbc')).toBe(true)
    expect(matchQuery('社区讨论更新', 'GitHub Trending', 'github')).toBe(true)
    expect(matchQuery('社区讨论更新', '知乎', '微博')).toBe(false)
  })

  it('trims whitespace and handles empty queries as matching all', async () => {
    const { matchQuery } = await getModule()
    expect(matchQuery('任何新闻', '任何来源', '')).toBe(true)
    expect(matchQuery('任何新闻', '任何来源', '   ')).toBe(true)
    expect(matchQuery('全球动态分析', '路透', '  全球  ')).toBe(true)
  })
})

describe('filterCardRows', () => {
  const items: NewsItem[] = [
    { id: 1, title: 'AI 编程助手大幅提升效率', url: 'https://example.com/1' },
    { id: 2, title: '国内新能源汽车出口创新高', url: 'https://example.com/2' },
    { id: 3, title: '开源模型在多模态领域的突破', url: 'https://example.com/3' },
  ]

  it('filters rows matching query and topic', async () => {
    const { filterCardRows } = await getModule()
    const rows = filterCardRows(items, '36氪', () => true, 'AI')
    expect(rows).toHaveLength(1)
    expect(rows[0].item.title).toBe('AI 编程助手大幅提升效率')
    expect(rows[0].rank).toBe(1)
  })

  it('matches all rows when query matches source name', async () => {
    const { filterCardRows } = await getModule()
    const rows = filterCardRows(items, '36氪', () => true, '36氪')
    expect(rows).toHaveLength(3)
  })

  it('returns empty when no row matches', async () => {
    const { filterCardRows } = await getModule()
    const rows = filterCardRows(items, '36氪', () => true, '不存在的关键词')
    expect(rows).toHaveLength(0)
  })
})

describe('filterRadarGroups', () => {
  const groups = [
    {
      item: { id: 'r1', title: '大模型推理加速架构优化', url: 'https://example.com/r1' },
      mentions: [{ source: 'zhihu', rank: 1 }, { source: 'hackernews', rank: 4 }],
    },
    {
      item: { id: 'r2', title: '全球半导体供应链最新观察', url: 'https://example.com/r2' },
      mentions: [{ source: 'bbc', rank: 2 }],
    },
  ]
  const sourceName = (id: string) => id === 'zhihu' ? '知乎' : id === 'hackernews' ? 'Hacker News' : 'BBC'
  const sourceType = () => 'realtime'

  it('filters radar groups by title keyword', async () => {
    const { filterRadarGroups } = await getModule()
    const matched = filterRadarGroups(groups, sourceName, sourceType, 'all', 'all', () => true, '半导体')
    expect(matched).toHaveLength(1)
    expect(matched[0].item.title).toContain('半导体')
  })

  it('filters radar groups by mention source name', async () => {
    const { filterRadarGroups } = await getModule()
    const matched = filterRadarGroups(groups, sourceName, sourceType, 'all', 'all', () => true, 'hacker')
    expect(matched).toHaveLength(1)
    expect(matched[0].item.title).toContain('大模型')
  })
})

describe('filterSavedItems', () => {
  const bookmarks = [
    { id: 's1', title: '深度解析现代前端架构', url: 'https://example.com/s1', source: 'github', savedAt: 1000 },
    { id: 's2', title: '每日财经早报精要', url: 'https://example.com/s2', source: 'wallstreetcn', savedAt: 2000 },
  ]
  const sourceName = (id: string) => id === 'github' ? 'GitHub' : '华尔街见闻'
  const sourceType = () => 'realtime'

  it('filters bookmarks by query and source name', async () => {
    const { filterSavedItems } = await getModule()
    expect(filterSavedItems(bookmarks, sourceName, sourceType, 'all', 'all', () => true, '华尔街')).toHaveLength(1)
    expect(filterSavedItems(bookmarks, sourceName, sourceType, 'all', 'all', () => true, '前端')).toHaveLength(1)
    expect(filterSavedItems(bookmarks, sourceName, sourceType, 'all', 'all', () => true, 'no-match')).toHaveLength(0)
  })
})
