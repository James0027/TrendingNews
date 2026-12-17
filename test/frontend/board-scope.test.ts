import { describe, expect, it } from 'vitest'
import { catalog } from '../../shared/dashboard'

const filterPath = '../../src/components/dashboard/filter'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getModule = async (): Promise<any> => import(/* @vite-ignore */ filterPath)

describe('board source scope', () => {
  it('keeps the default hot scope independent from followed sources', async () => {
    const { sourcesForView } = await getModule()
    const sources = [{ id: 'one' }, { id: 'two' }, { id: 'three' }]
    expect(sourcesForView(sources, ['one'], 'all')).toEqual(sources)
    expect(sourcesForView(sources, ['one'], 'following')).toEqual([{ id: 'one' }])
  })

  it('uses the complete active catalog for the all scope', async () => {
    const { sourcesForView } = await getModule()
    expect(catalog.length).toBeGreaterThan(20)
    expect(sourcesForView(catalog, ['weibo'], 'all')).toHaveLength(catalog.length)
  })

  it('narrows visible cards to the selected taxonomy section', async () => {
    const { cardsForSection } = await getModule()
    const cards = [
      { meta: { section: 'world' }, id: 'world-board' },
      { meta: { section: 'business' }, id: 'business-board' },
      { meta: { section: 'world' }, id: 'other-world-board' },
    ]
    expect(cardsForSection(cards, 'world').map((card: { id: string }) => card.id)).toEqual([
      'world-board',
      'other-world-board',
    ])
    expect(cardsForSection(cards, 'all')).toEqual(cards)
  })
})

