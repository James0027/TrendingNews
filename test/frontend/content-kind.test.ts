import { describe, expect, it } from 'vitest'

const contentKindPath = '../../src/components/dashboard/content-kind'
const taxonomyPath = '../../src/utils/taxonomy'
const dashboardPath = '../../shared/dashboard'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getModule = async (): Promise<any> => import(/* @vite-ignore */ contentKindPath)

describe('content kind filtering', () => {
  it('keeps the social filter inclusive of social platforms classified as video', async () => {
    const { kindMatches } = await getModule()
    expect(kindMatches({ contentKind: 'video', platformId: 'douyin' }, 'social')).toBe(true)
    expect(kindMatches({ contentKind: 'video', platformId: 'kuaishou' }, 'social')).toBe(true)
    expect(kindMatches({ contentKind: 'video', platformId: 'bilibili' }, 'social')).toBe(false)
    expect(kindMatches({ contentKind: 'feed', platformId: 'bbc' }, 'social')).toBe(false)
    expect(kindMatches({ contentKind: 'ranked', platformId: 'hupu' }, 'ranked')).toBe(true)
    expect(kindMatches({ contentKind: 'ranked', platformId: 'hupu' }, 'all')).toBe(true)
  })

  it('does not hardcode platform membership beyond the shared taxonomy', async () => {
    const { kindMatches } = await getModule()
    const fakeMeta = { contentKind: 'feed' as const, platformId: 'some-new-platform' }
    expect(kindMatches(fakeMeta, 'feed')).toBe(true)
    expect(kindMatches(fakeMeta, 'social')).toBe(false)
  })

  it('includes douyin for the real catalog social direction', async () => {
    const { kindMatches, SOCIAL_PLATFORM_IDS } = await getModule()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { getSourceMeta }: any = await import(/* @vite-ignore */ taxonomyPath)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { catalog }: any = await import(/* @vite-ignore */ dashboardPath)
    expect(SOCIAL_PLATFORM_IDS.has('douyin')).toBe(true)
    expect(kindMatches(getSourceMeta('douyin'), 'social')).toBe(true)
    expect(catalog.some((source: { id: string }) => source.id === 'douyin')).toBe(true)
  })
})
