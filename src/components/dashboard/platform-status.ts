import type { FeedState } from '@shared/dashboard'
import type {
  BoardRole,
  PlatformGroup,
  RegionId,
  SectionId,
  SourceMeta,
  TopicId,
} from '../../utils/taxonomy'
import { getSourceMeta } from '../../utils/taxonomy'
import { needsAuthorization } from './content-kind'

export type BoardHealth = 'fresh' | 'stale' | 'unavailable' | 'waiting'
export type PlatformHealth = BoardHealth | 'mixed'

export type PlatformBoardDetail = {
  sourceId: string
  label: string
  section: SectionId
  region: RegionId
  topic: TopicId
  boardRole: BoardRole
  contentKind: SourceMeta['contentKind']
  health: BoardHealth
  itemCount: number
  followed: boolean
  preview: string[]
}

export type PlatformDirectoryItem = {
  id: string
  name: string
  home?: string
  boards: number
  followedBoards: number
  totalItems: number
  freshBoards: number
  staleBoards: number
  unavailableBoards: number
  waitingBoards: number
  status: PlatformHealth
  sections: SectionId[]
  regions: RegionId[]
  topics: TopicId[]
  requiresApi: boolean
  boardDetails: PlatformBoardDetail[]
}

export function getBoardHealth(feed: FeedState | undefined): BoardHealth {
  if (!feed) return 'waiting'
  if (feed.health === 'unavailable' && !feed.items.length) return 'unavailable'
  if (feed.health === 'stale' || feed.health === 'unavailable' || !feed.updatedTime) return 'stale'
  return 'fresh'
}

function boardDetail(
  board: PlatformGroup['boards'][number],
  feeds: Record<string, FeedState>,
  followed: Set<string>,
): PlatformBoardDetail {
  const meta = getSourceMeta(board.sourceId)
  const feed = feeds[board.sourceId]
  return {
    sourceId: board.sourceId,
    label: board.label || meta.boardLabel,
    section: board.section || meta.section,
    region: board.region || meta.region,
    topic: board.topic || meta.topic,
    boardRole: board.boardRole || meta.boardRole,
    contentKind: meta.contentKind,
    health: getBoardHealth(feed),
    itemCount: feed?.items.length ?? 0,
    followed: followed.has(board.sourceId),
    preview: (feed?.items ?? []).slice(0, 3).map(item => item.title),
  }
}

export function summarizePlatform(
  group: PlatformGroup,
  feeds: Record<string, FeedState>,
  followedIds: readonly string[],
): PlatformDirectoryItem {
  const followed = new Set(followedIds)
  const boardDetails = group.boards.map(board => boardDetail(board, feeds, followed))
  const health = boardDetails.map(board => board.health)
  const freshBoards = health.filter(value => value === 'fresh').length
  const staleBoards = health.filter(value => value === 'stale').length
  const unavailableBoards = health.filter(value => value === 'unavailable').length
  const waitingBoards = health.filter(value => value === 'waiting').length
  const totalItems = boardDetails.reduce((total, board) => total + board.itemCount, 0)
  const status: PlatformHealth = freshBoards && freshBoards === group.boards.length
    ? 'fresh'
    : freshBoards > 0
      ? 'mixed'
      : staleBoards
        ? 'stale'
        : unavailableBoards && unavailableBoards === group.boards.length
          ? 'unavailable'
          : waitingBoards && waitingBoards === group.boards.length
            ? 'waiting'
            : 'stale'

  return {
    id: group.id,
    name: group.name,
    home: group.home,
    boards: group.boards.length,
    followedBoards: group.boards.filter(board => followed.has(board.sourceId)).length,
    totalItems,
    freshBoards,
    staleBoards,
    unavailableBoards,
    waitingBoards,
    status,
    sections: group.sections,
    regions: [...new Set(boardDetails.map(board => board.region))],
    topics: [...new Set(boardDetails.map(board => board.topic))],
    requiresApi: needsAuthorization(group.id),
    boardDetails,
  }
}

export function buildPlatformDirectory(
  groups: readonly PlatformGroup[],
  feeds: Record<string, FeedState>,
  followedIds: readonly string[],
): PlatformDirectoryItem[] {
  return groups
    .map(group => summarizePlatform(group, feeds, followedIds))
    .sort((a, b) => b.totalItems - a.totalItems || b.followedBoards - a.followedBoards || a.name.localeCompare(b.name, 'zh-CN'))
}
