import type { SectionId } from '../../utils/taxonomy'

// Product priority for the default "hot" grid. Everything else keeps catalog
// order, so this list never limits which platforms or boards are shown.
export const HOT_PLATFORM_PRIORITY = [
  'douyin',
  'weibo',
  'zhihu',
  'bilibili',
  'kuaishou',
  'toutiao',
  'baidu',
  'hupu',
] as const

const priorityIndex = new Map<string, number>(
  HOT_PLATFORM_PRIORITY.map((platformId, index) => [platformId, index]),
)

export function platformPriority(platformId: string): number {
  return priorityIndex.get(platformId) ?? HOT_PLATFORM_PRIORITY.length
}

export function orderByHotPlatform<T>(
  items: readonly T[],
  platformIdOf: (item: T) => string,
): T[] {
  return items
    .map((item, index) => ({ item, index, rank: platformPriority(platformIdOf(item)) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(entry => entry.item)
}

export function sectionsPresent(
  metas: readonly { section: SectionId }[],
  order: readonly SectionId[],
): SectionId[] {
  const present = new Set(metas.map(meta => meta.section))
  return order.filter(section => present.has(section))
}
