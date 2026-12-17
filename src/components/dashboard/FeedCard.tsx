import type { CSSProperties } from 'react'
import { rankChange, safeUrl } from '@shared/dashboard'
import type { FeedState, Snapshot } from '@shared/dashboard'
import type { NewsItem } from '@shared/types'
import {
  regionLabels,
  topicLabels,
  type SourceMeta,
} from '../../utils/taxonomy'
import { needsAuthorization } from './content-kind'
import { getBoardHealth } from './platform-status'
import { age, formatDate, formatTime, Icon, platformBrandColor, SourceMark } from './ui'

export type RankedItem = { item: NewsItem; rank: number }
export type BoardSource = {
  id: string
  name: string
  title?: string
  type?: string
  home?: string
  interval: number
}

const kindLabels = { ranked: '热榜', feed: '资讯', video: '视频', social: '社媒' } as const
const kindIcons = { ranked: 'trend', feed: 'news', video: 'video', social: 'social' } as const
const healthLabels = {
  fresh: '已采集',
  stale: '历史内容',
  unavailable: '暂不可用',
  waiting: '尚无采集',
} as const

export function FeedCard({
  source,
  meta,
  feed,
  rows,
  savedUrls,
  onSave,
  onRead,
  previous,
  loading,
}: {
  source: BoardSource
  meta: SourceMeta
  feed?: FeedState
  rows: RankedItem[]
  savedUrls: Set<string>
  onSave: (item: NewsItem, source: string) => void
  onRead: (item: NewsItem, sourceId: string) => void
  previous: Snapshot['previous']
  loading: boolean
}) {
  const health = getBoardHealth(feed)
  const stale = health === 'fresh' && feed?.updatedTime
    && Date.now() - Number(feed.updatedTime) > Math.max(source.interval * 3, 2 * 60 * 60_000)
  const displayHealth = stale ? 'stale' : health
  const requiresAuthorization = needsAuthorization(meta.platformId)
  const home = safeUrl(source.home ?? '')
  const boardLabel = meta.boardLabel || source.title || (source.type === 'hottest' ? '原生热榜' : '最新资讯')
  const headerId = `board-${source.id}`
  const brand = platformBrandColor(meta.platformId)
  const ranked = meta.contentKind === 'ranked'

  return (
    <article
      className="board-card"
      id={`feed-${source.id}`}
      data-source={source.id}
      data-board={source.id}
      data-platform={meta.platformId}
      data-region={meta.region}
      data-topic={meta.topic}
      data-board-role={meta.boardRole}
      data-content-kind={meta.contentKind}
      tabIndex={-1}
      aria-labelledby={headerId}
      style={{ '--brand': brand } as CSSProperties}
    >
      <header className="board-card-header">
        <SourceMark
          id={source.id}
          name={meta.platformName || source.name}
          platformId={meta.platformId}
          size="large"
        />
        <div className="board-identity">
          <div className="board-title-line">
            <h3 id={headerId}>{meta.platformName || source.name}</h3>
            {meta.boardRole === 'primary' && <span className="board-role">主榜</span>}
            {home && (
              <a
                className="board-home"
                href={home}
                target="_blank"
                rel="noreferrer noopener"
                aria-label={`访问 ${meta.platformName || source.name} 平台首页`}
              >
                <Icon name="external" size={13} />
              </a>
            )}
          </div>
          <p className="board-label">{boardLabel}</p>
        </div>
        <span className={`content-kind kind-${meta.contentKind}`}>
          <Icon name={kindIcons[meta.contentKind]} size={12} />
          {kindLabels[meta.contentKind]}
        </span>
      </header>

      <div className="board-meta">
        <span className="board-section-label">{regionLabels[meta.region]} · {topicLabels[meta.topic]}</span>
        <span className={`health health-${requiresAuthorization ? 'restricted' : displayHealth}`} title={feed?.error}>
          <i aria-hidden="true" />
          {requiresAuthorization ? '需要 API/授权' : healthLabels[displayHealth]}
        </span>
        <time title={`最近成功采集：${formatTime(feed?.updatedTime)}`}>{age(feed?.updatedTime ?? 0)}</time>
      </div>

      <ol className="board-list">
        {rows.map(({ item, rank }) => {
          const delta = rankChange(previous, source.id, item.url, rank)
          const saved = savedUrls.has(item.url)
          const published = item.pubDate ? formatDate(item.pubDate) : ''
          return (
            <li key={`${item.id}-${rank}`} data-rank={rank}>
              <span className={`rank ${ranked && rank <= 3 ? 'rank-hot' : ''}`}>
                {String(rank).padStart(2, '0')}
              </span>
              <div className="news-copy">
                <a
                  href={safeUrl(item.url)}
                  target="_blank"
                  rel="noreferrer noopener"
                  title={item.extra?.hover || item.title}
                  onClick={event => {
                    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                      event.preventDefault()
                      onRead(item, source.id)
                    }
                  }}
                >
                  {item.title}
                </a>
                {(item.extra?.info || published || (delta !== undefined && delta !== 0)) && (
                  <small className="news-meta">
                    {item.extra?.info && <span>{item.extra.info}</span>}
                    {published && <span>{published}</span>}
                    {delta !== undefined && delta !== 0 && (
                      <span
                        className={delta > 0 ? 'rank-up' : 'rank-down'}
                        aria-label={`较上次${delta > 0 ? '上升' : '下降'} ${Math.abs(delta)} 位`}
                      >
                        <Icon name={delta > 0 ? 'arrowUp' : 'arrowDown'} size={10} />
                        {Math.abs(delta)}
                      </span>
                    )}
                  </small>
                )}
              </div>
              <button
                className={`save-button ${saved ? 'is-saved' : ''}`}
                data-save={item.url}
                aria-pressed={saved}
                aria-label={`${saved ? '取消收藏' : '收藏'}：${item.title}`}
                onClick={() => onSave(item, source.id)}
              >
                <Icon name="bookmark" size={14} />
              </button>
            </li>
          )
        })}
      </ol>

      {!rows.length && (
        <div className="board-empty">
          <Icon name={requiresAuthorization ? 'platform' : 'news'} size={20} />
          <p>
            {loading && !feed
              ? '正在连接来源…'
              : requiresAuthorization
                ? '该平台需要 API 或账号授权，当前不生成内容。'
                : feed?.error || '该原生榜当前没有可用内容。'}
          </p>
          {home && (
            <a href={home} target="_blank" rel="noreferrer noopener">
              前往平台查看
              <Icon name="external" size={12} />
            </a>
          )}
        </div>
      )}

      <footer className="board-footer">
        <span>{rows.length} 条 · {ranked ? '原生顺序' : '来源顺序'}</span>
        {rows.length > 8 && <span className="board-scroll-hint">列表内滚动查看全部</span>}
      </footer>
    </article>
  )
}
