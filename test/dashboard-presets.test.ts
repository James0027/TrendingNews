import { describe, expect, it } from 'vitest'
import { groupNews, matches } from '../shared/dashboard'
import type { FeedState } from '../shared/dashboard'
import {
  defaultExclusionIds,
  defaultTopicIds,
  exclusionPresets,
  getPresetExclusions,
  getPresetKeywords,
  topicPresets,
} from '../shared/dashboard-presets'

describe('finite radar presets', () => {
  it.each([
    ['ai', 'OpenAI 发布新一代大模型'],
    ['tech', '新款手机采用国产芯片'],
    ['opensource', 'GitHub 上的开源开发者工具'],
    ['finance', '上市公司财报与融资观察'],
    ['society', '城市公共交通与医疗服务调整'],
    ['world', '联合国讨论国际外交议题'],
  ])('matches a representative title for %s without requiring typed keywords', (id, title) => {
    expect(matches(title, getPresetKeywords([id]))).toBe(true)
    expect(matches('周末烘焙食谱分享', getPresetKeywords([id]))).toBe(false)
  })

  it('combines themes with OR semantics and matches English case-insensitively', () => {
    const keywords = getPresetKeywords(['ai', 'finance'])
    expect(matches('openai model release', keywords)).toBe(true)
    expect(matches('企业融资动态', keywords)).toBe(true)
    expect(matches('周末烘焙食谱分享', keywords)).toBe(false)
  })

  it('ignores unknown or cross-catalog IDs instead of treating them as typed words', () => {
    expect(getPresetKeywords(['任意关键词', 'jobs', '__proto__', 'AI'])).toEqual([])
    expect(getPresetExclusions(['任意排除词', 'ai', 'constructor'])).toEqual([])
    expect(getPresetKeywords(['unknown', 'ai'])).toEqual(getPresetKeywords(['ai']))
    expect(getPresetExclusions(['unknown', 'jobs'])).toEqual(getPresetExclusions(['jobs']))
  })

  it('allows no selection and yields no keyword matches', () => {
    expect(getPresetKeywords([])).toEqual([])
    expect(getPresetExclusions([])).toEqual([])
    expect(matches('OpenAI 发布大模型', getPresetKeywords([]))).toBe(false)
  })

  it('deduplicates repeated selections and overlapping keywords deterministically', () => {
    const combined = getPresetKeywords(['ai', 'tech'])
    expect(getPresetKeywords(['ai', 'tech', 'ai', 'tech'])).toEqual(combined)
    expect(combined.filter(word => word === 'AI')).toHaveLength(1)
    expect(combined).toEqual([...new Set(combined)])
    expect(getPresetExclusions(['jobs', 'promotion', 'jobs'])).toEqual(getPresetExclusions(['jobs', 'promotion']))
  })

  it('defaults to AI with literal recruitment exclusions taking priority', () => {
    const keywords = getPresetKeywords(defaultTopicIds)
    const excluded = getPresetExclusions(defaultExclusionIds)
    expect(defaultTopicIds).toEqual(['ai'])
    expect(defaultExclusionIds).toEqual(['jobs'])
    expect(matches('AI 大模型研究成果', keywords, excluded)).toBe(true)
    expect(matches('AI 大模型团队招聘', keywords, excluded)).toBe(false)
    expect(matches('OpenAI is HIRING engineers', keywords, excluded)).toBe(false)
    expect(matches('AI 大模型体验抽奖', keywords, excluded)).toBe(true)
    expect(matches('AI 大模型体验抽奖', keywords, getPresetExclusions(['jobs', 'promotion']))).toBe(false)
  })

  it('filters fixture feeds before title grouping and can return an explicit zero result', () => {
    // Synthetic fixtures validate matching semantics, not live source coverage.
    const feed = (id: 'weibo' | 'zhihu', titles: string[]): FeedState => ({
      id, status: 'success', health: 'fresh', updatedTime: 1, checkedTime: 1,
      items: titles.map((title, index) => ({ id: `${id}-${index}`, title, url: `https://example.com/${id}/${index}` })),
    })
    const feeds = {
      weibo: feed('weibo', ['OpenAI 发布大模型！', 'AI 团队招聘', '企业融资动态']),
      zhihu: feed('zhihu', ['OpenAI 发布大模型', 'AI 体验抽奖']),
    }
    const results = groupNews(feeds, getPresetKeywords(['ai', 'finance']), getPresetExclusions(['jobs', 'promotion']))
    expect(results.map(result => result.item.title)).toEqual(['OpenAI 发布大模型！', '企业融资动态'])
    expect(results[0].mentions.map(mention => mention.source)).toEqual(['weibo', 'zhihu'])
    expect(groupNews(feeds, getPresetKeywords(['world']), [])).toEqual([])
  })

  it('returns independent arrays so callers cannot change later preset results', () => {
    const keywords = getPresetKeywords(['ai'])
    const excluded = getPresetExclusions(['jobs'])
    keywords.push('烘焙')
    excluded.push('研究成果')
    expect(matches('烘焙食谱', getPresetKeywords(['ai']))).toBe(false)
    expect(matches('AI 研究成果', getPresetKeywords(['ai']), getPresetExclusions(['jobs']))).toBe(true)
  })

  it('provides finite nonempty, uniquely identified choices for selection controls', () => {
    expect(topicPresets).toHaveLength(6)
    expect(exclusionPresets).toHaveLength(2)
    for (const choices of [topicPresets, exclusionPresets]) {
      expect(new Set(choices.map(choice => choice.id)).size).toBe(choices.length)
      expect(choices.every(choice => choice.label.trim() && choice.keywords.length && choice.keywords.every(word => word.trim()))).toBe(true)
    }
  })
})
