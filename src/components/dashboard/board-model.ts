import type { FeedState } from '@shared/dashboard'
import type { SourceMeta } from '../../utils/taxonomy'
import type { BoardSource, RankedItem } from './FeedCard'

// One card per native board; every platform may expose any number of boards,
// so the grid renders this flat list instead of assuming one board per platform.
export type BoardCardModel = {
  source: BoardSource
  meta: SourceMeta
  feed?: FeedState
  rows: RankedItem[]
}
