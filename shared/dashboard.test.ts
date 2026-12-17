import { groupNews, matches, safeUrl, rankChange } from './dashboard'
import type { FeedState } from './dashboard'
describe('radar evidence semantics', () => {
  it('matches any keyword case-insensitively and gives exclusions priority', () => { expect(matches('OpenAI release', ['openai', '科技'])).toBe(true); expect(matches('AI 抽奖', ['AI'], ['抽奖'])).toBe(false); expect(matches('anything', [''])).toBe(false) })
  it('rejects unsafe links', () => { expect(safeUrl('javascript:alert(1)')).toBeUndefined(); expect(safeUrl('https://example.com')).toBe('https://example.com/') })
  it('merges identical titles without merging unrelated topics', () => {
    const make = (title: string) => ({ items: [{ id: 1, title, url: 'https://example.com' }], updatedTime: 1, health: 'fresh' } as FeedState)
    const results = groupNews({ weibo: make('AI 新闻！'), zhihu: make('AI 新闻'), bbc: make('AI different event') }, ['AI'], [])
    expect(results).toHaveLength(2); expect(results[0].mentions).toHaveLength(2)
  })
  it('compares ranks only by the same source and URL', () => { expect(rankChange({ weibo: [{ title: 'x', url: 'https://x.com', rank: 8 }] }, 'weibo', 'https://x.com', 3)).toBe(5); expect(rankChange({}, 'weibo', 'https://x.com', 3)).toBeUndefined() })
})
