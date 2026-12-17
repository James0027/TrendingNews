import { safeUrl } from '@shared/dashboard'
import type { Snapshot } from '@shared/dashboard'
import type { NewsItem } from '@shared/types'
import type { TrendBoard, TrendMover, TrendStory } from './trends'
import { matchQuery } from './filter'
import { formatTime, Icon, SourceMark, Empty } from './ui'

function TrendTitle({
  item,
  sourceId,
  onRead,
}: {
  item: NewsItem
  sourceId: string
  onRead: (item: NewsItem, sourceId: string) => void
}) {
  return (
    <a
      href={safeUrl(item.url)}
      target="_blank"
      rel="noreferrer noopener"
      onClick={event => {
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
          event.preventDefault()
          onRead(item, sourceId)
        }
      }}
    >
      {item.title}
    </a>
  )
}

function Movement({ delta }: { delta: number }) {
  return (
    <span className={delta > 0 ? 'movement movement-up' : 'movement movement-down'}>
      <Icon name={delta > 0 ? 'arrowUp' : 'arrowDown'} size={11} />
      {Math.abs(delta)}
    </span>
  )
}

export function TrendsView({
  trends,
  previous,
  generatedAt,
  query,
  loading,
  sourceName,
  onRead,
  onRefresh,
}: {
  trends: TrendBoard
  previous: Snapshot['previous']
  generatedAt?: number
  query: string
  loading: boolean
  sourceName: (id: string) => string
  onRead: (item: NewsItem, sourceId: string) => void
  onRefresh: () => void
}) {
  if (!trends.hasHistory) {
    return (
      <Empty
        title="等待下一次快照"
        text="趋势只读取 snapshot.previous，并与当前成功榜单逐项比较。当前快照没有上一轮排名，因此不生成猜测性趋势；等待下一次成功快照后再比较。"
        icon="trend"
      >
        <button className="button primary" disabled={loading} onClick={onRefresh}>
          <Icon name="refresh" />
          {loading ? '正在检查…' : '检查下一轮快照'}
        </button>
      </Empty>
    )
  }

  const storyMatches = (story: TrendStory) =>
    matchQuery(story.item.title, story.mentions.map(mention => sourceName(mention.sourceId)).join(' '), query)
  const moverMatches = (mover: TrendMover) =>
    matchQuery(mover.item.title, sourceName(mover.sourceId), query)
  const stories = trends.stories.filter(storyMatches)
  const rising = trends.rising.filter(moverMatches)
  const falling = trends.falling.filter(moverMatches)
  const hasResults = stories.length + rising.length + falling.length > 0

  if (!trends.comparableCount) {
    return (
      <Empty
        title="历史排名中暂无可比条目"
        text="已有上一轮快照，但当前条目的 URL 没有与历史记录匹配。趋势不会用标题猜测替代可核验的排名变化。"
        icon="trend"
      >
        <button className="button" disabled={loading} onClick={onRefresh}>
          <Icon name="refresh" />
          检查更新
        </button>
      </Empty>
    )
  }

  if (!hasResults) {
    return (
      <Empty
        title={query.trim() ? `没有找到匹配“${query.trim()}”的趋势` : '本轮没有明显涨跌'}
        text={query.trim()
          ? '趋势搜索只检查已与上一轮排名匹配的条目；清空搜索可恢复全部趋势。'
          : '已有历史，但没有跨平台复用或排名变化达到展示条件。等待下一轮采集后再比较。'}
        icon="trend"
      >
        {query.trim() && <span className="muted-note">在顶部搜索栏清空关键词。</span>}
      </Empty>
    )
  }

  const previousSourceCount = Object.values(previous ?? {}).filter(rows => rows.length).length

  return (
    <div className="trend-layout">
      <section className="trend-overview" aria-label="趋势比较范围">
        <div>
          <span className="trend-label"><Icon name="trend" size={14} />趋势比较</span>
          <p>
            上一轮覆盖 <strong>{previousSourceCount}</strong> 个 board，本轮匹配 <strong>{trends.comparableCount}</strong> 条。
          </p>
        </div>
        <div className="trend-legend">
          <span><i className="legend-dot rise" />上升</span>
          <span><i className="legend-dot fall" />回落</span>
          <span>仅比较相同 URL</span>
        </div>
      </section>

      <div className="trend-columns">
        <section className="trend-panel" aria-labelledby="cross-platform-title">
          <header className="panel-heading">
            <div>
              <h2 id="cross-platform-title">跨平台故事</h2>
              <p>同一标题出现在多个原生榜，且至少一条有上一轮排名。</p>
            </div>
            <span>{stories.length}</span>
          </header>
          {stories.length ? (
            <ol className="story-list">
              {stories.slice(0, 10).map(story => (
                <li key={story.key}>
                  <div className="story-head">
                    <span className="story-count">{story.sourceCount} 平台</span>
                    <TrendTitle
                      item={story.item}
                      sourceId={story.mentions[0].sourceId}
                      onRead={onRead}
                    />
                  </div>
                  <div className="mention-list">
                    {story.mentions.map(mention => (
                      <span key={`${mention.sourceId}-${mention.rank}`} className="mention">
                        <SourceMark id={mention.sourceId} name={sourceName(mention.sourceId)} />
                        <span>{sourceName(mention.sourceId)}</span>
                        <b>#{mention.rank}</b>
                        {mention.delta !== undefined && mention.delta !== 0 && <Movement delta={mention.delta} />}
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          ) : <p className="panel-empty">没有符合当前搜索的跨平台故事。</p>}
        </section>

        <div className="mover-panels">
          <section className="trend-panel" aria-labelledby="rising-title">
            <header className="panel-heading">
              <div>
                <h2 id="rising-title"><Icon name="arrowUp" size={16} />强势上升</h2>
                <p>与上一轮原生排名相比。</p>
              </div>
              <span>{rising.length}</span>
            </header>
            {rising.length ? (
              <ol className="mover-list">
                {rising.slice(0, 8).map(mover => (
                  <li key={`${mover.sourceId}-${mover.item.url}`}>
                    <SourceMark id={mover.sourceId} name={sourceName(mover.sourceId)} />
                    <div>
                      <TrendTitle item={mover.item} sourceId={mover.sourceId} onRead={onRead} />
                      <small>{sourceName(mover.sourceId)} · 上次 #{mover.previousRank} → 当前 #{mover.rank}</small>
                    </div>
                    <Movement delta={mover.delta} />
                  </li>
                ))}
              </ol>
            ) : <p className="panel-empty">暂无上升条目。</p>}
          </section>

          <section className="trend-panel" aria-labelledby="falling-title">
            <header className="panel-heading">
              <div>
                <h2 id="falling-title"><Icon name="arrowDown" size={16} />排名回落</h2>
                <p>并非下榜判断，只表示排名下降。</p>
              </div>
              <span>{falling.length}</span>
            </header>
            {falling.length ? (
              <ol className="mover-list">
                {falling.slice(0, 8).map(mover => (
                  <li key={`${mover.sourceId}-${mover.item.url}`}>
                    <SourceMark id={mover.sourceId} name={sourceName(mover.sourceId)} />
                    <div>
                      <TrendTitle item={mover.item} sourceId={mover.sourceId} onRead={onRead} />
                      <small>{sourceName(mover.sourceId)} · 上次 #{mover.previousRank} → 当前 #{mover.rank}</small>
                    </div>
                    <Movement delta={mover.delta} />
                  </li>
                ))}
              </ol>
            ) : <p className="panel-empty">暂无回落条目。</p>}
          </section>
        </div>
      </div>

      <footer className="trend-footnote">
        <span>快照 {formatTime(generatedAt)}</span>
        <span>新入榜条目不会被单独当作上涨；只展示可验证的同 URL 排名差。</span>
      </footer>
    </div>
  )
}

