import { useEffect, useMemo, useRef, useState } from 'react'
import { catalog, defaultSources, safeUrl } from '@shared/dashboard'
import type { NewsItem } from '@shared/types'
import { useDashboardData } from './hooks/use-dashboard-data'
import { ArticleDrawer, type ActiveArticle } from './components/dashboard/ArticleDrawer'
import type { BoardCardModel } from './components/dashboard/board-model'
import { orderByHotPlatform } from './components/dashboard/catalog-order'
import { FacetFilterBar } from './components/dashboard/FacetFilterBar'
import { FeedCard } from './components/dashboard/FeedCard'
import {
  computeFacetCounts,
  emptyFacetFilters,
  filterCardRows,
  hasActiveFilters,
  matchQuery,
  metaMatchesFacets,
  metaMatchesSearch,
  sourcesForView,
  type FacetFilters,
} from './components/dashboard/filter'
import { PlatformDirectoryDialog } from './components/dashboard/PlatformDirectoryDialog'
import { PlatformsView } from './components/dashboard/PlatformsView'
import { getBoardHealth } from './components/dashboard/platform-status'
import { PushCenterDialog } from './components/dashboard/PushCenterDialog'
import { SourceDialog } from './components/dashboard/SourceDialog'
import { buildTrendBoard } from './components/dashboard/trends'
import { TrendsView } from './components/dashboard/TrendsView'
import type { Saved } from './components/dashboard/storage'
import { parseBoolean, parseIds, parseSaved, useStoredValue } from './components/dashboard/storage'
import { Empty, formatTime, Icon, SourceMark } from './components/dashboard/ui'
import {
  getDefaultHotSources,
  getPlatformGroups,
  getSourceMeta,
  regionLabels,
  topicLabels,
  type SourceMeta,
} from './utils/taxonomy'

type View = 'hot' | 'trends' | 'platforms' | 'saved' | 'following'

const base = import.meta.env.BASE_URL
const primaryNav: Array<{ id: View; label: string; icon: string }> = [
  { id: 'hot', label: '热点', icon: 'hot' },
  { id: 'trends', label: '趋势', icon: 'trend' },
  { id: 'platforms', label: '平台', icon: 'platform' },
  { id: 'saved', label: '收藏', icon: 'bookmark' },
  { id: 'following', label: '关注', icon: 'star' },
]
const viewCopy: Record<View, { title: string; description: string }> = {
  hot: {
    title: '今日热点',
    description: '默认每个平台只展示主榜；搜索或选择任一条件时，自动进入全部原生榜。',
  },
  trends: {
    title: '趋势发现',
    description: '只比较当前榜单与上一轮成功快照，跨平台复用和涨跌都保留可核验依据。',
  },
  platforms: {
    title: '平台目录',
    description: '按平台查看主榜状态、原生榜单数量与最新预热点。',
  },
  saved: {
    title: '我的收藏',
    description: '收藏保存在当前浏览器；标题仍打开站内阅读抽屉，原文入口始终保留。',
  },
  following: {
    title: '我的关注',
    description: '这里展示你主动保留的来源，并可继续用同一组条件筛选。',
  },
}
const kindLabels: Record<SourceMeta['contentKind'], string> = {
  ranked: '热榜',
  feed: '资讯',
  video: '视频',
  social: '社媒',
}

function sourceLookup(id: string) {
  return catalog.find(source => source.id === id)
}

function sourceName(id: string) {
  return sourceLookup(id)?.name ?? id
}

export function Dashboard() {
  const [view, setView] = useState<View>('hot')
  const [filters, setFilters] = useState<FacetFilters>(emptyFacetFilters)
  const [readingArticle, setReadingArticle] = useState<ActiveArticle | null>(null)
  const [manage, setManage] = useState(false)
  const [directoryOpen, setDirectoryOpen] = useState(false)
  const [pushOpen, setPushOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [clock, setClock] = useState(Date.now())
  const [selected, saveSelected, sourcesWarning] = useStoredValue(
    'tn:sources:v1',
    [...defaultSources],
    parseIds(catalog.map(source => source.id)),
  )
  const [bookmarks, saveBookmarks, savedWarning] = useStoredValue<Saved[]>('tn:saved:v1', [], parseSaved)
  const [dark, saveDark, themeWarning] = useStoredValue('tn:theme:v2', true, parseBoolean)
  const { snapshot, loading, error, storageWarning, refresh, staticMode } = useDashboardData()
  const main = useRef<HTMLElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)

  const feeds = snapshot?.feeds ?? {}
  const platformGroups = useMemo(() => getPlatformGroups(catalog), [])
  const primaryIds = useMemo(() => new Set(getDefaultHotSources(catalog)), [])
  const savedUrls = useMemo(() => new Set(bookmarks.map(item => item.url)), [bookmarks])
  const warnings = [...new Set([sourcesWarning, savedWarning, themeWarning, storageWarning].filter(Boolean))]
  const isBoardView = view === 'hot' || view === 'following'
  const stale = !!snapshot && (
    !snapshot.generatedAt || clock - snapshot.generatedAt > 2 * 60 * 60_000
  )
  const freshBoards = catalog.filter(source => getBoardHealth(feeds[source.id]) === 'fresh').length
  const filtersActive = hasActiveFilters(filters)
  const query = filters.query
  const searchPool = useMemo(
    () => view === 'following'
      ? sourcesForView(catalog, selected, 'following')
      : catalog,
    [selected, view],
  )

  const queryMatchedIds = useMemo(() => {
    if (!query.trim()) return new Set(catalog.map(source => source.id))
    const matched = new Set<string>()
    for (const source of searchPool) {
      const meta = getSourceMeta(source.id)
      const boardMatches = metaMatchesSearch(meta, source.name, query)
      const itemMatches = (feeds[source.id]?.items ?? []).some(item =>
        matchQuery(item.title, source.name, query, meta.boardLabel, meta.platformName),
      )
      if (boardMatches || itemMatches) matched.add(source.id)
    }
    return matched
  }, [feeds, query, searchPool])

  const candidateSources = useMemo(() => {
    if (view === 'following') return sourcesForView(catalog, selected, 'following')
    if (view !== 'hot') return []
    return filtersActive
      ? [...catalog]
      : catalog.filter(source => primaryIds.has(source.id))
  }, [filtersActive, primaryIds, selected, view])

  const filteredSources = useMemo(
    () => candidateSources.filter(source => {
      if (!queryMatchedIds.has(source.id)) return false
      return metaMatchesFacets(getSourceMeta(source.id), filters)
    }),
    [candidateSources, filters, queryMatchedIds],
  )

  const boardCards = useMemo<BoardCardModel[]>(() => filteredSources.map(source => {
    const meta = getSourceMeta(source.id)
    const feed = feeds[source.id]
    return {
      source,
      meta,
      feed,
      rows: filterCardRows(
        feed?.items ?? [],
        source.name,
        () => true,
        query,
        meta.boardLabel,
        meta.platformName,
      ),
    }
  }), [feeds, filteredSources, query])

  const displayCards = useMemo(
    () => query.trim() ? boardCards.filter(card => card.rows.length > 0) : boardCards,
    [boardCards, query],
  )
  const visibleCards = useMemo(
    () => orderByHotPlatform(displayCards, card => card.meta.platformId),
    [displayCards],
  )

  const facetCounts = useMemo(() => {
    const entries = searchPool
      .filter(source => queryMatchedIds.has(source.id))
      .map(source => ({ meta: getSourceMeta(source.id), sourceName: source.name }))
    return computeFacetCounts(entries, filters)
  }, [filters, queryMatchedIds, searchPool])

  const totalRows = visibleCards.reduce((total, card) => total + card.rows.length, 0)
  const totalFeeds = Object.keys(feeds).length
  const latestChecked = Math.max(0, ...Object.values(feeds).map(feed => feed.checkedTime))
  const trendBoard = useMemo(
    () => buildTrendBoard(feeds, snapshot?.previous, catalog.map(source => source.id)),
    [feeds, snapshot?.previous],
  )
  const savedRows = useMemo(
    () => bookmarks
      .filter(item => matchQuery(item.title, sourceName(item.source), query))
      .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0)),
    [bookmarks, query],
  )
  const searchPlaceholder = view === 'hot'
    ? `搜索 ${catalog.length} 个原生榜、平台或标题`
    : view === 'following'
      ? `搜索 ${selected.length} 个关注来源`
      : view === 'trends'
        ? '搜索趋势标题或平台'
        : view === 'platforms'
          ? '搜索平台名称或原生榜'
          : '搜索收藏'
  const scopeSummary = view === 'hot'
    ? filtersActive
      ? `全部 ${catalog.length} 个榜单参与筛选`
      : `${visibleCards.length} 个平台主榜`
    : view === 'following'
      ? `${selected.length} 个关注来源`
      : view === 'platforms'
        ? `${platformGroups.length} 个平台`
        : view === 'saved'
          ? `${bookmarks.length} 条收藏`
          : `${trendBoard.stories.length} 组跨平台故事`

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])

  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4200)
    return () => clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      const editing = target && (
        target.tagName === 'INPUT'
        || target.tagName === 'TEXTAREA'
        || target.tagName === 'SELECT'
        || target.isContentEditable
      )
      if (event.key === '/' && !editing && !event.metaKey && !event.ctrlKey && !event.altKey && !document.querySelector('dialog[open]')) {
        event.preventDefault()
        searchInput.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function navigate(next: View) {
    setView(next)
    setFilters(emptyFacetFilters)
    requestAnimationFrame(() => {
      main.current?.focus({ preventScroll: true })
      window.scrollTo({ top: 0 })
    })
  }

  function updateFilters(next: FacetFilters) {
    setFilters(next)
  }

  function resetFilters() {
    setFilters(emptyFacetFilters)
  }

  function clearSearch(focus = true) {
    setFilters(current => ({ ...current, query: '' }))
    if (focus) requestAnimationFrame(() => searchInput.current?.focus())
  }

  function save(item: NewsItem, sourceId: string) {
    const wasSaved = savedUrls.has(item.url)
    const next = wasSaved
      ? bookmarks.filter(entry => entry.url !== item.url)
      : [{ ...item, source: sourceId, savedAt: Date.now() }, ...bookmarks]
    if (saveBookmarks(next)) {
      setNotice(wasSaved ? '已取消收藏。' : '已保存到此浏览器的收藏。')
      if (view === 'saved' && wasSaved) {
        requestAnimationFrame(() => (document.querySelector('.saved-item .save-button') as HTMLElement | null)?.focus())
      }
    } else {
      setNotice('收藏未能保存，请检查浏览器存储权限或空间。')
    }
  }

  function openArticle(item: NewsItem, sourceId: string) {
    setReadingArticle({
      item,
      sourceId,
      sourceName: sourceName(sourceId),
      meta: getSourceMeta(sourceId),
    })
  }

  function openPlatform(platformId: string) {
    setFilters({ ...emptyFacetFilters, platformIds: [platformId] })
    setView('hot')
    requestAnimationFrame(() => {
      main.current?.focus({ preventScroll: true })
      window.scrollTo({ top: 0 })
    })
  }

  const boardEmpty = !candidateSources.length
    ? (
        <Empty
          title="还没有关注来源"
          text="在“来源”中保留要跟踪的原生榜；热点首页不使用关注范围。"
          icon="star"
        >
          <button className="button primary" onClick={() => setManage(true)}>
            <Icon name="settings" />
            管理关注来源
          </button>
        </Empty>
      )
    : !visibleCards.length
      ? (
          <Empty
            title={query.trim()
              ? `没有找到匹配“${query.trim()}”的内容`
              : '当前组合筛选没有匹配的榜单'}
            text={query.trim()
              ? '搜索会匹配标题、平台名和原生榜名；清空搜索仍保留已选分类。'
              : '同组条件取并集，不同组之间取交集。清除筛选后恢复每平台主榜。'}
            icon="search"
          >
            {query.trim() && <button className="button primary" onClick={() => clearSearch()}>清空搜索</button>}
            {filtersActive && <button className="button" onClick={resetFilters}>清除全部筛选</button>}
          </Empty>
        )
      : null

  return (
    <div className="app-shell" data-view={view}>
      <a className="skip-link" href="#main">跳到内容</a>

      <header className="site-header">
        <div className="header-row">
          <a
            className="brand"
            href={base}
            onClick={event => {
              event.preventDefault()
              navigate('hot')
            }}
            aria-label="TrendingNews 首页"
          >
            <span className="brand-mark" aria-hidden="true">TN</span>
            <span className="brand-copy">
              <strong>TrendingNews</strong>
              <small>原生热榜聚合</small>
            </span>
          </a>

          <nav className="primary-nav" aria-label="主导航">
            {primaryNav.map(entry => (
              <button
                key={entry.id}
                type="button"
                data-nav={entry.id}
                className={view === entry.id ? 'is-active' : ''}
                aria-current={view === entry.id ? 'page' : undefined}
                onClick={() => navigate(entry.id)}
              >
                <Icon name={entry.icon} size={15} />
                {entry.label}
              </button>
            ))}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="header-action"
              id="open-platform-directory"
              aria-haspopup="dialog"
              onClick={() => setDirectoryOpen(true)}
              aria-label="打开平台目录浮窗"
            >
              <Icon name="layers" size={16} />
              <span>平台目录</span>
            </button>
            <button
              type="button"
              className="header-action"
              id="open-push-center"
              aria-haspopup="dialog"
              onClick={() => setPushOpen(true)}
              aria-label="打开推送中心浮窗"
            >
              <Icon name="bookmark" size={16} />
              <span>推送中心</span>
            </button>
            <button
              type="button"
              className="header-action"
              onClick={() => setManage(true)}
              aria-label="管理关注来源"
            >
              <Icon name="settings" size={16} />
              <span>来源</span>
            </button>
            <button
              type="button"
              className="icon-button theme-toggle"
              aria-label={dark ? '切换浅色主题' : '切换深色主题'}
              onClick={() => {
                if (saveDark(!dark)) setNotice(dark ? '已切换浅色主题。' : '已切换深色主题。')
              }}
            >
              <Icon name={dark ? 'sun' : 'moon'} />
            </button>
          </div>
        </div>
      </header>

      <main id="main" ref={main} tabIndex={-1}>
        <section className="filter-shell" aria-labelledby="view-title">
          <div className="view-caption">
            <div>
              <p className="view-kicker">
                <span className="live-dot" aria-hidden="true" />
                {staticMode ? '已发布快照' : '实时热榜'}
                <span>·</span>
                {scopeSummary}
                <span>·</span>
                {freshBoards}/{catalog.length} 已采集
              </p>
              <h1 id="view-title">{viewCopy[view].title}</h1>
            </div>
            <div className="view-caption-actions">
              <span title={viewCopy[view].description}>{viewCopy[view].description}</span>
              <button
                type="button"
                className={`refresh-button ${loading ? 'is-loading' : ''}`}
                disabled={loading}
                onClick={() => void refresh()}
              >
                <Icon name="refresh" size={14} />
                {loading ? '检查中…' : '检查更新'}
              </button>
            </div>
          </div>

          <div className="command-bar">
            <div className="search-field">
              <Icon name="search" size={16} />
              <label className="sr-only" htmlFor="board-search">搜索标题、来源或平台</label>
              <input
                ref={searchInput}
                id="board-search"
                type="search"
                aria-label="搜索标题、来源或平台"
                aria-keyshortcuts="/"
                placeholder={searchPlaceholder}
                value={query}
                onChange={event => updateFilters({ ...filters, query: event.target.value })}
                onKeyDown={event => {
                  if (event.key === 'Escape' && query) {
                    event.preventDefault()
                    clearSearch(false)
                  }
                  if (event.key === 'Enter' && query.trim()) {
                    const target = document.querySelector<HTMLElement>(
                      '.board-card .news-copy a, .story-head a, .mover-list a, .saved-copy a',
                    )
                    target?.focus()
                  }
                }}
              />
              {query
                ? (
                    <button type="button" className="clear-search" aria-label="清空搜索" onClick={() => clearSearch()}>
                      <Icon name="close" size={13} />
                      清空
                    </button>
                  )
                : <kbd aria-hidden="true">/</kbd>}
            </div>

            {isBoardView && (
              <FacetFilterBar
                filters={filters}
                groups={platformGroups}
                counts={facetCounts}
                onChange={updateFilters}
              />
            )}

            {filtersActive && (
              <button type="button" className="reset-filters" onClick={resetFilters}>
                <Icon name="filter" size={14} />
                清除全部
              </button>
            )}
          </div>
        </section>

        {(error || stale) && (
          <div className="notice-bar" role="status">
            <span>
              {error || '快照整理时间已超过 2 小时或未知；卡片中的成功时间优先于整页快照时间。'}
            </span>
            <button type="button" className="text-button" disabled={loading} onClick={() => void refresh()}>
              重试检查
            </button>
          </div>
        )}
        {warnings.map(warning => <div className="storage-error" role="alert" key={warning}>{warning}</div>)}

        {isBoardView && (
          <div className="result-strip" aria-live="polite">
            <span>
              <strong>{visibleCards.length}</strong> 个榜单
              <span className="result-divider">/</span>
              <strong>{totalRows}</strong> 条内容
            </span>
            <span>
              {filtersActive ? '筛选范围：全部原生榜' : view === 'hot' ? '视图：每平台主榜' : '视图：关注来源'}
              <span className="result-divider">/</span>
              {totalFeeds ? `最近检查 ${formatTime(latestChecked)}` : '等待首次检查'}
            </span>
          </div>
        )}

        {isBoardView && (boardEmpty ?? (
          <div className="board-grid" data-board-grid>
            {visibleCards.map(card => (
              <FeedCard
                key={card.source.id}
                source={card.source}
                meta={card.meta}
                feed={card.feed}
                rows={card.rows}
                savedUrls={savedUrls}
                onSave={save}
                onRead={openArticle}
                previous={snapshot?.previous}
                loading={loading}
              />
            ))}
          </div>
        ))}

        {view === 'trends' && (
          <TrendsView
            trends={trendBoard}
            previous={snapshot?.previous}
            generatedAt={snapshot?.generatedAt}
            query={query}
            loading={loading}
            sourceName={sourceName}
            onRead={openArticle}
            onRefresh={() => void refresh()}
          />
        )}

        {view === 'platforms' && (
          <PlatformsView
            groups={platformGroups}
            feeds={feeds}
            followedIds={selected}
            query={query}
            onOpenPlatform={openPlatform}
          />
        )}

        {view === 'saved' && (
          savedRows.length
            ? (
                <section className="saved-list" aria-label="收藏内容">
                  {savedRows.map(item => {
                    const meta = getSourceMeta(item.source)
                    return (
                      <article className="saved-item" key={item.url}>
                        <SourceMark id={item.source} name={sourceName(item.source)} />
                        <div className="saved-copy">
                          <a
                            href={safeUrl(item.url)}
                            target="_blank"
                            rel="noreferrer noopener"
                            onClick={event => {
                              if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                                event.preventDefault()
                                openArticle(item, item.source)
                              }
                            }}
                          >
                            {item.title}
                          </a>
                          <p>
                            {sourceName(item.source)} · {regionLabels[meta.region]} · {topicLabels[meta.topic]} · {formatTime(item.savedAt)} 收藏
                          </p>
                        </div>
                        <span className={`content-kind kind-${meta.contentKind}`}>
                          {kindLabels[meta.contentKind]}
                        </span>
                        <button
                          type="button"
                          className="save-button is-saved"
                          aria-pressed="true"
                          aria-label={`取消收藏：${item.title}`}
                          onClick={() => save(item, item.source)}
                        >
                          <Icon name="bookmark" size={16} />
                        </button>
                      </article>
                    )
                  })}
                </section>
              )
            : (
                <Empty
                  title={bookmarks.length ? `没有找到匹配“${query.trim()}”的收藏` : '还没有收藏内容'}
                  text={bookmarks.length
                    ? '清空搜索后查看保存在此浏览器的全部收藏。'
                    : '在任意原生榜卡片中点击书签，内容会留在此浏览器。'}
                  icon="bookmark"
                >
                  {query.trim() && <button className="button primary" onClick={() => clearSearch()}>清空搜索</button>}
                  {!bookmarks.length && <button className="button" onClick={() => navigate('hot')}>浏览今日热点</button>}
                </Empty>
              )
        )}

        <footer className="page-footer">
          <div>
            <strong>TrendingNews</strong>
            <span>快照生成时间与各来源成功时间分开显示。</span>
          </div>
          <div>
            <span>推送中心仅做站内预览，不发送邮件，也不请求通知权限。</span>
            <a href="https://github.com/ourongxing/newsnow" target="_blank" rel="noreferrer noopener">
              基于 NewsNow · 开源许可
            </a>
          </div>
        </footer>
      </main>

      <nav className="mobile-nav" aria-label="移动主导航">
        {primaryNav.map(entry => (
          <button
            key={entry.id}
            type="button"
            className={view === entry.id ? 'is-active' : ''}
            aria-current={view === entry.id ? 'page' : undefined}
            onClick={() => navigate(entry.id)}
          >
            <Icon name={entry.icon} size={19} />
            <span>{entry.label}</span>
          </button>
        ))}
      </nav>

      {readingArticle && (
        <ArticleDrawer
          article={readingArticle}
          isSaved={savedUrls.has(readingArticle.item.url)}
          onSave={save}
          onDismiss={() => setReadingArticle(null)}
        />
      )}
      {manage && (
        <SourceDialog
          selected={selected}
          onDismiss={() => setManage(false)}
          onSave={ids => {
            if (!saveSelected(ids)) return false
            setNotice(`已保存 ${ids.length} 个关注来源；热点首页不受影响。`)
            return true
          }}
        />
      )}
      {directoryOpen && (
        <PlatformDirectoryDialog
          groups={platformGroups}
          feeds={feeds}
          followedIds={selected}
          onDismiss={() => setDirectoryOpen(false)}
          onOpenPlatform={platformId => {
            setDirectoryOpen(false)
            openPlatform(platformId)
          }}
        />
      )}
      {pushOpen && (
        <PushCenterDialog
          groups={platformGroups}
          feeds={feeds}
          generatedAt={snapshot?.generatedAt}
          onDismiss={() => setPushOpen(false)}
          onOpenPlatform={platformId => {
            setPushOpen(false)
            openPlatform(platformId)
          }}
        />
      )}
      {notice && <div className="toast" role="status">{notice}</div>}
    </div>
  )
}
