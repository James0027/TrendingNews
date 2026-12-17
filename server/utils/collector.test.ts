import { createCollector } from './collector'
const item = { id: '1', title: 'Actual headline', url: 'https://example.com/1' }
describe('collector reliability', () => {
  it('retains the original success timestamp inside TTL', async () => {
    const get = vi.fn(async () => ({ updated: 100, items: [item] })); const set = vi.fn(); const upstream = vi.fn()
    const result = await createCollector({ get, set }, () => 200)('weibo', 1000, upstream)
    expect(result.updatedTime).toBe(100); expect(upstream).not.toHaveBeenCalled(); expect(result.health).toBe('fresh')
  })
  it('coalesces concurrent callers into one upstream request', async () => {
    const upstream = vi.fn(async () => { await new Promise(r => setTimeout(r, 10)); return [item] })
    const collect = createCollector({ get: async () => undefined, set: async () => undefined })
    const results = await Promise.all([collect('weibo', 1000, upstream), collect('weibo', 1000, upstream)])
    expect(upstream).toHaveBeenCalledTimes(1); expect(results[0]).toEqual(results[1])
  })
  it('retains a successful snapshot on empty result and backs off', async () => {
    const upstream = vi.fn(async () => []); const set = vi.fn()
    const collect = createCollector({ get: async () => ({ updated: 100, items: [item] }), set }, () => 10000)
    const first = await collect('weibo', 1000, upstream); await collect('weibo', 1000, upstream)
    expect(first.health).toBe('stale'); expect(first.updatedTime).toBe(100); expect(first.items).toEqual([item]); expect(set).not.toHaveBeenCalled(); expect(upstream).toHaveBeenCalledTimes(1)
  })
  it('reports unavailable without fabricating headlines', async () => {
    const result = await createCollector({ get: async () => undefined, set: async () => undefined })('weibo', 1000, async () => { throw new Error('upstream') })
    expect(result.items).toEqual([]); expect(result.health).toBe('unavailable'); expect(result.updatedTime).toBe(0)
  })
})
