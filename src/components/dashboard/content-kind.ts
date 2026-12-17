import type { SourceMeta } from '../../utils/taxonomy'

export type KindFilter = 'all' | SourceMeta['contentKind']

// Shared taxonomy classifies douyin/kuaishou as video before social; the UI's
// social filter must still include those social platforms.
export const SOCIAL_PLATFORM_IDS = new Set([
  'weibo',
  'zhihu',
  'douyin',
  'kuaishou',
  'reddit',
  'instagram',
  'tiktok',
  'x',
  'twitter',
])

export const RESTRICTED_PLATFORM_IDS = new Set(['youtube', 'instagram', 'x', 'twitter', 'tiktok'])

export function kindMatches(
  meta: Pick<SourceMeta, 'contentKind' | 'platformId'>,
  kind: KindFilter,
): boolean {
  if (kind === 'all') return true
  if (meta.contentKind === kind) return true
  return kind === 'social' && SOCIAL_PLATFORM_IDS.has(meta.platformId)
}

export function kindsMatch(
  meta: Pick<SourceMeta, 'contentKind' | 'platformId'>,
  kinds: readonly SourceMeta['contentKind'][],
): boolean {
  if (!kinds.length) return true
  return kinds.some(kind => meta.contentKind === kind)
    || (kinds.includes('social') && SOCIAL_PLATFORM_IDS.has(meta.platformId))
}

export function needsAuthorization(platformId: string): boolean {
  return RESTRICTED_PLATFORM_IDS.has(platformId)
}
