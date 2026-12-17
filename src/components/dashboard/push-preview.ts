import type { FeedState } from '@shared/dashboard'
import type { PlatformGroup, SectionId } from '../../utils/taxonomy'
import type { PushPreferences } from './storage'

export type PushPreviewRow = {
  sourceId: string
  title: string
  boardLabel: string
  platformId: string
  platformName: string
  section: SectionId
}

// Builds the in-site preview from the current snapshot only. It never sends
// anything, so an empty selection simply yields an empty preview.
export function collectPushPreview(
  groups: readonly PlatformGroup[],
  feeds: Record<string, FeedState>,
  prefs: PushPreferences,
  limit = 12,
): PushPreviewRow[] {
  const boards = new Set(prefs.boards)
  const sections = new Set(prefs.sections)
  if (!boards.size) return []

  const rows: PushPreviewRow[] = []
  for (const group of groups) {
    for (const board of group.boards) {
      if (!boards.has(board.sourceId)) continue
      if (sections.size && !sections.has(board.section)) continue
      for (const item of feeds[board.sourceId]?.items ?? []) {
        rows.push({
          sourceId: board.sourceId,
          title: item.title,
          boardLabel: board.label,
          platformId: group.id,
          platformName: group.name,
          section: board.section,
        })
        if (rows.length >= limit) return rows
      }
    }
  }
  return rows
}
