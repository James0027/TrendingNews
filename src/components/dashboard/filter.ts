import type { NewsItem } from '@shared/types'
import type { Saved } from './storage'
import {
  regionLabels,
  sectionLabels,
  topicLabels,
  type RegionId,
  type SectionId,
  type SourceMeta,
  type TopicId,
} from '../../utils/taxonomy'
import { kindMatches, kindsMatch, type KindFilter } from './content-kind'
import type { PlatformDirectoryItem } from './platform-status'

export type FacetFilters = {
  platformIds: readonly string[]
  kinds: readonly SourceMeta['contentKind'][]
  topics: readonly TopicId[]
  regions: readonly RegionId[]
  query: string
}

export type FacetEntry = {
  meta: SourceMeta
  sourceName: string
}

export type FacetCounts = {
  platforms: Map<string, number>
  kinds: Map<SourceMeta['contentKind'], number>
  topics: Map<TopicId, number>
  regions: Map<RegionId, number>
}

export const emptyFacetFilters: FacetFilters = {
  platformIds: [],
  kinds: [],
  topics: [],
  regions: [],
  query: '',
}

export function hasFacetFilters(filters: FacetFilters): boolean {
  return filters.platformIds.length > 0
    || filters.kinds.length > 0
    || filters.topics.length > 0
    || filters.regions.length > 0
}

export function hasActiveFilters(filters: FacetFilters): boolean {
  return hasFacetFilters(filters) || filters.query.trim().length > 0
}

export function metaMatchesFacets(meta: SourceMeta, filters: FacetFilters): boolean {
  const platformMatches = !filters.platformIds.length
    || filters.platformIds.includes(meta.platformId)
  const kindFilterMatches = kindsMatch(meta, filters.kinds)
  const topicMatches = !filters.topics.length || filters.topics.includes(meta.topic)
  const regionMatches = !filters.regions.length || filters.regions.includes(meta.region)
  return platformMatches && kindFilterMatches && topicMatches && regionMatches
}

export function metaMatchesSearch(
  meta: Pick<SourceMeta, 'platformName' | 'boardLabel'>,
  sourceName: string,
  query: string,
): boolean {
  const normalized = query.trim().toLocaleLowerCase()
  if (!normalized) return true
  return sourceName.toLocaleLowerCase().includes(normalized)
    || meta.platformName.toLocaleLowerCase().includes(normalized)
    || meta.boardLabel.toLocaleLowerCase().includes(normalized)
}

export function computeFacetCounts(
  entries: readonly FacetEntry[],
  filters: FacetFilters,
): FacetCounts {
  const counts: FacetCounts = {
    platforms: new Map(),
    kinds: new Map(),
    topics: new Map(),
    regions: new Map(),
  }

  for (const entry of entries) {
    const { meta } = entry
    const platformMatches = !filters.platformIds.length || filters.platformIds.includes(meta.platformId)
    const kindMatchesValue = kindsMatch(meta, filters.kinds)
    const topicMatches = !filters.topics.length || filters.topics.includes(meta.topic)
    const regionMatches = !filters.regions.length || filters.regions.includes(meta.region)

    if (kindMatchesValue && topicMatches && regionMatches) {
      counts.platforms.set(meta.platformId, (counts.platforms.get(meta.platformId) ?? 0) + 1)
    }
    if (platformMatches && topicMatches && regionMatches) {
      counts.kinds.set(meta.contentKind, (counts.kinds.get(meta.contentKind) ?? 0) + 1)
    }
    if (platformMatches && kindMatchesValue && regionMatches) {
      counts.topics.set(meta.topic, (counts.topics.get(meta.topic) ?? 0) + 1)
    }
    if (platformMatches && kindMatchesValue && topicMatches) {
      counts.regions.set(meta.region, (counts.regions.get(meta.region) ?? 0) + 1)
    }
  }

  return counts
}

export function matchQuery(
  title: string,
  sourceName: string,
  query: string,
  boardLabel = '',
  platformName = '',
): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return title.toLowerCase().includes(q)
    || sourceName.toLowerCase().includes(q)
    || (boardLabel ? boardLabel.toLowerCase().includes(q) : false)
    || (platformName ? platformName.toLowerCase().includes(q) : false)
}

export interface FilterCardParams {
  sourceId: string
  sourceName: string
  sourceType: string
  items: NewsItem[]
  sourceFilter: string
  typeFilter: string
  matchesTopic: (title: string) => boolean
  query: string
}

export interface FilteredRow {
  item: NewsItem
  rank: number
}

export function sourcesForView<T extends { id: string }>(
  sources: readonly T[],
  followedIds: readonly string[],
  mode: 'all' | 'following',
): T[] {
  if (mode === 'all') return [...sources]
  const followed = new Set(followedIds)
  return sources.filter(source => followed.has(source.id))
}

export function cardsForSection<T extends { meta: { section: string } }>(
  cards: readonly T[],
  section: string,
): T[] {
  return section === 'all' ? [...cards] : cards.filter(card => card.meta.section === section)
}

export function filterCardRows(
  items: NewsItem[],
  sourceName: string,
  matchesTopic: (title: string) => boolean,
  query: string,
  boardLabel = '',
  platformName = '',
): FilteredRow[] {
  const rows: FilteredRow[] = []
  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    if (matchesTopic(item.title) && matchQuery(item.title, sourceName, query, boardLabel, platformName)) {
      rows.push({ item, rank: i + 1 })
    }
  }
  return rows
}

export interface RadarMention {
  source: string
  rank: number
}

export interface RadarGroupLike {
  item: NewsItem
  mentions: RadarMention[]
}

export function filterRadarGroups<T extends RadarGroupLike>(
  groups: T[],
  sourceName: (id: string) => string,
  sourceType: (id: string) => string,
  sourceFilter: string,
  typeFilter: string,
  matchesTopic: (title: string) => boolean,
  query: string,
): T[] {
  return groups.filter(group => {
    const matchSource = sourceFilter === 'all' || group.mentions.some(m => m.source === sourceFilter)
    if (!matchSource) return false

    const matchType = typeFilter === 'all' || group.mentions.some(m => (sourceFilter === 'all' || m.source === sourceFilter) && sourceType(m.source) === typeFilter)
    if (!matchType) return false

    if (!matchesTopic(group.item.title)) return false

    const q = query.trim().toLowerCase()
    if (!q) return true

    const titleMatches = group.item.title.toLowerCase().includes(q)
    if (titleMatches) return true

    return group.mentions.some(m => sourceName(m.source).toLowerCase().includes(q))
  })
}

export function filterSavedItems(
  bookmarks: Saved[],
  sourceName: (id: string) => string,
  sourceType: (id: string) => string,
  sourceFilter: string,
  typeFilter: string,
  matchesTopic: (title: string) => boolean,
  query: string,
): Saved[] {
  return bookmarks.filter(item => {
    if (sourceFilter !== 'all' && item.source !== sourceFilter) return false
    if (typeFilter !== 'all' && sourceType(item.source) !== typeFilter) return false
    if (!matchesTopic(item.title)) return false
    return matchQuery(item.title, sourceName(item.source), query)
  })
}

export interface PlatformDirectoryFilter {
  query?: string
  section?: SectionId | 'all'
  kind?: KindFilter
  regions?: readonly RegionId[]
  topics?: readonly TopicId[]
}

// Directory filtering keeps platforms whose own boards match the current
// section/kind/search, so a platform never claims boards it does not expose.
export function filterPlatformDirectory(
  items: readonly PlatformDirectoryItem[],
  filters: PlatformDirectoryFilter,
): PlatformDirectoryItem[] {
  const query = (filters.query ?? '').trim().toLocaleLowerCase()
  const section = filters.section ?? 'all'
  const kind = filters.kind ?? 'all'
  const regions = filters.regions ?? []
  const topics = filters.topics ?? []

  return items.flatMap(platform => {
    const boards = platform.boardDetails.filter(board => {
      if (section !== 'all' && board.section !== section) return false
      if (!kindMatches({ contentKind: board.contentKind, platformId: platform.id }, kind)) return false
      if (regions.length && !regions.includes(board.region)) return false
      if (topics.length && !topics.includes(board.topic)) return false
      if (!query) return true
      return board.label.toLocaleLowerCase().includes(query)
        || sectionLabels[board.section].toLocaleLowerCase().includes(query)
        || regionLabels[board.region].toLocaleLowerCase().includes(query)
        || topicLabels[board.topic].toLocaleLowerCase().includes(query)
        || board.preview.some(title => title.toLocaleLowerCase().includes(query))
    })

    if (section !== 'all' || kind !== 'all' || regions.length || topics.length) {
      return boards.length ? [{ ...platform, boardDetails: boards }] : []
    }
    if (!query) return [platform]

    const matchesPlatform = platform.name.toLocaleLowerCase().includes(query)
      || platform.id.toLocaleLowerCase().includes(query)
      || platform.sections.some(id => sectionLabels[id].toLocaleLowerCase().includes(query))
      || platform.regions?.some(id => regionLabels[id].toLocaleLowerCase().includes(query))
      || platform.topics?.some(id => topicLabels[id].toLocaleLowerCase().includes(query))
    return boards.length || matchesPlatform ? [{ ...platform, boardDetails: boards.length ? boards : platform.boardDetails }] : []
  })
}
