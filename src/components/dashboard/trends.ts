import type { FeedState, Snapshot } from '@shared/dashboard'
import { normalizeTitle, safeUrl } from '@shared/dashboard'
import type { NewsItem } from '@shared/types'

export type TrendMention = {
  sourceId: string
  rank: number
  previousRank?: number
  delta?: number
}

export type TrendMover = TrendMention & {
  item: NewsItem
  previousRank: number
  delta: number
}

export type TrendStory = {
  key: string
  item: NewsItem
  mentions: TrendMention[]
  sourceCount: number
  maxRise: number
  maxFall: number
}

export type TrendBoard = {
  hasHistory: boolean
  comparableCount: number
  stories: TrendStory[]
  rising: TrendMover[]
  falling: TrendMover[]
}

type PreviousRank = NonNullable<Snapshot['previous']>[string][number]

export function hasTrendHistory(previous: Snapshot['previous']): boolean {
  return Object.values(previous ?? {}).some(rows => Array.isArray(rows) && rows.length > 0)
}

function previousIndex(rows: readonly PreviousRank[] | undefined) {
  return new Map(rows?.map(row => [row.url, row]) ?? [])
}

export function buildTrendBoard(
  feeds: Record<string, FeedState>,
  previous: Snapshot['previous'],
  sourceIds?: readonly string[],
): TrendBoard {
  if (!hasTrendHistory(previous)) {
    return { hasHistory: false, comparableCount: 0, stories: [], rising: [], falling: [] }
  }

  const allowed = sourceIds ? new Set(sourceIds) : null
  const groups = new Map<string, { item: NewsItem; mentions: TrendMention[] }>()
  const movers: TrendMover[] = []
  let comparableCount = 0

  for (const [sourceId, feed] of Object.entries(feeds)) {
    if (allowed && !allowed.has(sourceId)) continue
    const prior = previousIndex(previous?.[sourceId])
    feed.items.forEach((item, index) => {
      if (!safeUrl(item.url)) return
      const rank = index + 1
      const old = prior.get(item.url)
      const mention: TrendMention = old
        ? { sourceId, rank, previousRank: old.rank, delta: old.rank - rank }
        : { sourceId, rank }
      if (old) comparableCount++

      const key = normalizeTitle(item.title)
      if (key) {
        const group = groups.get(key) ?? { item, mentions: [] }
        group.mentions.push(mention)
        groups.set(key, group)
      }

      if (old && old.rank !== rank) {
        movers.push({ ...mention, item, previousRank: old.rank, delta: old.rank - rank })
      }
    })
  }

  const stories = [...groups.entries()]
    .map(([key, group]): TrendStory => {
      const sourceCount = new Set(group.mentions.map(mention => mention.sourceId)).size
      const changes = group.mentions.flatMap(mention => mention.delta === undefined ? [] : [mention.delta])
      return {
        key,
        item: group.item,
        mentions: group.mentions.sort((a, b) => a.rank - b.rank || a.sourceId.localeCompare(b.sourceId)),
        sourceCount,
        maxRise: Math.max(0, ...changes),
        maxFall: Math.max(0, ...changes.map(change => -change)),
      }
    })
    .filter(story => story.sourceCount > 1 && story.mentions.some(mention => mention.previousRank !== undefined))
    .sort((a, b) =>
      b.sourceCount - a.sourceCount
      || b.maxRise - a.maxRise
      || b.mentions.reduce((sum, mention) => sum + Math.abs(mention.delta ?? 0), 0)
        - a.mentions.reduce((sum, mention) => sum + Math.abs(mention.delta ?? 0), 0),
    )

  return {
    hasHistory: true,
    comparableCount,
    stories,
    rising: movers.filter(mover => mover.delta > 0).sort((a, b) => b.delta - a.delta || a.rank - b.rank),
    falling: movers.filter(mover => mover.delta < 0).sort((a, b) => a.delta - b.delta || a.rank - b.rank),
  }
}

