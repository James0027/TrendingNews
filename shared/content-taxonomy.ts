import sources from './sources'
import {
  getSourceMetaForSource,
  getKnownPlatformIds,
  getPlatformId,
  hotPlatformIds,
  taxonomyBoardRoles,
  taxonomyRegionIds,
  taxonomyRegionLabels,
  taxonomySectionIds,
  taxonomySectionLabels,
  taxonomyTopicIds,
  taxonomyTopicLabels,
} from './content-taxonomy-data.js'
import type { Source } from './types'

export type SectionId =
  | 'top'
  | 'china'
  | 'world'
  | 'politics'
  | 'military'
  | 'business'
  | 'tech'
  | 'science'
  | 'society'
  | 'sports'
  | 'entertainment'
  | 'culture'
  | 'health'
  | 'education'
  | 'auto'
  | 'gaming'
  | 'life'

export type RegionId = 'cn' | 'global'

export type TopicId =
  | 'top'
  | 'politics'
  | 'military'
  | 'business'
  | 'tech'
  | 'science'
  | 'society'
  | 'sports'
  | 'entertainment'
  | 'culture'
  | 'health'
  | 'education'
  | 'auto'
  | 'gaming'
  | 'life'

export type BoardRole = 'primary' | 'category'

export type BoardOrigin = 'native' | 'derived'

export type SourceMeta = {
  platformId: string
  platformName: string
  section: SectionId
  region?: RegionId
  topic?: TopicId
  boardRole?: BoardRole
  origin?: BoardOrigin
  boardLabel: string
  contentKind: 'ranked' | 'feed' | 'video' | 'social'
  preview: 'article' | 'metadata' | 'embed'
}

export type ResolvedSourceMeta = SourceMeta & {
  region: RegionId
  topic: TopicId
  boardRole: BoardRole
  origin: BoardOrigin
}

export type PlatformBoard = {
  sourceId: string
  label: string
  section: SectionId
  region?: RegionId
  topic?: TopicId
  boardRole?: BoardRole
  origin?: BoardOrigin
}

export type PlatformGroup = {
  id: string
  name: string
  home?: string
  boards: PlatformBoard[]
  sections: SectionId[]
}

export const sectionIds = taxonomySectionIds
export const sectionLabels = taxonomySectionLabels as Record<SectionId, string>
export const regionIds = taxonomyRegionIds as RegionId[]
export const regionLabels = taxonomyRegionLabels as Record<RegionId, string>
export const topicIds = taxonomyTopicIds as TopicId[]
export const topicLabels = taxonomyTopicLabels as Record<TopicId, string>
export const boardRoles = taxonomyBoardRoles as BoardRole[]
export const hotPlatformOrder = hotPlatformIds as string[]

export function getSourceMeta(sourceId: string): ResolvedSourceMeta {
  return getSourceMetaForSource(sourceId, sources[sourceId as keyof typeof sources] as Source | undefined) as ResolvedSourceMeta
}

export function getPlatformGroups(input: readonly { id: string; name?: string; title?: string; type?: string; home?: string }[]): PlatformGroup[] {
  const groups = new Map<string, PlatformGroup>()
  input.forEach((source) => {
    const meta = getSourceMeta(source.id)
    const group = groups.get(meta.platformId) ?? {
      id: meta.platformId,
      name: meta.platformName || source.name || source.id,
      home: source.home,
      boards: [],
      sections: [],
    }
    group.boards.push({
      sourceId: source.id,
      label: meta.boardLabel || source.title || source.name || source.id,
      section: meta.section,
      region: meta.region,
      topic: meta.topic,
      boardRole: meta.boardRole,
      origin: meta.origin,
    })
    if (!group.sections.includes(meta.section)) group.sections.push(meta.section)
    if (!group.home && source.home) group.home = source.home
    groups.set(meta.platformId, group)
  })
  return [...groups.values()]
}

export function getSourcesForSection(input: readonly { id: string }[], section: SectionId) {
  return input.filter(source => getSourceMeta(source.id).section === section).map(source => source.id)
}

export function getPrimaryBoardIds(input: readonly { id: string }[]) {
  const primaryByPlatform = new Map<string, string>()
  for (const source of input) {
    const meta = getSourceMeta(source.id)
    if (meta.boardRole !== 'primary') continue
    const existing = primaryByPlatform.get(meta.platformId)
    if (existing) throw new Error(`Platform ${meta.platformId} has multiple primary boards: ${existing}, ${source.id}`)
    primaryByPlatform.set(meta.platformId, source.id)
  }
  return [...primaryByPlatform.values()]
}

export function getDefaultHotSources(input: readonly { id: string }[]) {
  const groups = getPlatformGroups(input)
  const byId = new Map(groups.map(group => [group.id, group]))
  const ordered = [
    ...hotPlatformOrder.map(id => byId.get(id)).filter((group): group is PlatformGroup => !!group),
    ...groups.filter(group => !hotPlatformOrder.includes(group.id)),
  ]
  return ordered.map((group) => {
    const primaries = group.boards.filter(board => board.boardRole === 'primary')
    if (primaries.length !== 1) {
      throw new Error(`Platform ${group.id} must have exactly one primary board, found ${primaries.length}`)
    }
    return primaries[0].sourceId
  })
}

export function getPlatformIds(input: readonly { id: string }[]) {
  return getKnownPlatformIds(input.map(source => source.id))
}

export { getPlatformId as platformIdOf }
