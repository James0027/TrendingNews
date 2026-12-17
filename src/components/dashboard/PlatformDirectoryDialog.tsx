import { useMemo, useState } from 'react'
import { safeUrl } from '@shared/dashboard'
import type { FeedState } from '@shared/dashboard'
import {
  regionLabels,
  regionOrder,
  topicLabels,
  topicOrder,
  type PlatformGroup,
  type RegionId,
  type TopicId,
} from '../../utils/taxonomy'
import type { KindFilter } from './content-kind'
import { filterPlatformDirectory } from './filter'
import { buildPlatformDirectory, type BoardHealth } from './platform-status'
import { Icon, Modal, SourceMark } from './ui'

const healthLabels: Record<BoardHealth, string> = {
  fresh: '已采集',
  stale: '历史内容',
  unavailable: '暂不可用',
  waiting: '尚无采集',
}

const platformStatusLabels = {
  fresh: '已采集',
  mixed: '部分可用',
  stale: '历史内容',
  unavailable: '暂不可用',
  waiting: '尚无采集',
} as const

const kindLabels = { ranked: '热榜', feed: '资讯', video: '视频', social: '社媒' } as const

const kindOptions: Array<{ value: KindFilter; label: string }> = [
  { value: 'all', label: '全部类型' },
  { value: 'ranked', label: '热榜' },
  { value: 'feed', label: '资讯' },
  { value: 'video', label: '视频' },
  { value: 'social', label: '社媒' },
]

function toggleValue<T extends string>(values: readonly T[], value: T): T[] {
  return values.includes(value)
    ? values.filter(item => item !== value)
    : [...values, value]
}

export function PlatformDirectoryDialog({
  groups,
  feeds,
  followedIds,
  onOpenPlatform,
  onDismiss,
}: {
  groups: PlatformGroup[]
  feeds: Record<string, FeedState>
  followedIds: string[]
  onOpenPlatform: (platformId: string) => void
  onDismiss: () => void
}) {
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState<KindFilter>('all')
  const [regions, setRegions] = useState<RegionId[]>([])
  const [topics, setTopics] = useState<TopicId[]>([])

  const directory = useMemo(
    () => buildPlatformDirectory(groups, feeds, followedIds),
    [feeds, followedIds, groups],
  )
  const visible = useMemo(
    () => filterPlatformDirectory(directory, { query: search, kind, regions, topics }),
    [directory, kind, regions, search, topics],
  )
  const availableTopics = useMemo(() => {
    const present = new Set(directory.flatMap(platform => platform.topics))
    return topicOrder.filter(topic => present.has(topic))
  }, [directory])
  const boards = visible.reduce((total, platform) => total + platform.boardDetails.length, 0)
  const items = visible.reduce(
    (total, platform) => total + platform.boardDetails.reduce((sum, board) => sum + board.itemCount, 0),
    0,
  )

  function reset() {
    setSearch('')
    setKind('all')
    setRegions([])
    setTopics([])
  }

  return (
    <Modal title="平台目录" id="platform-directory" className="platform-dialog" onDismiss={onDismiss}>
      <div className="platform-dialog-intro">
        <p>每个平台保留真实原生榜数量；筛选只收缩列表，不改写目录。</p>
        <span>{visible.length} 个平台 · {boards} 个原生榜 · {items} 条当前内容</span>
      </div>

      <div className="dialog-search">
        <label htmlFor="platform-search-input">搜索平台、原生榜、题材、地区或标题</label>
        <input
          id="platform-search-input"
          type="search"
          aria-label="搜索平台目录"
          placeholder="例如：微博、政治、体育、BBC"
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
      </div>

      <div className="directory-facet-bar">
        <label className="directory-select">
          内容类型
          <select value={kind} onChange={event => setKind(event.target.value as KindFilter)}>
            {kindOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <div className="directory-chip-group" role="group" aria-label="地区筛选">
          <span>地区</span>
          {regionOrder.map(region => (
            <button
              key={region}
              type="button"
              className={regions.includes(region) ? 'is-active' : ''}
              aria-pressed={regions.includes(region)}
              onClick={() => setRegions(current => toggleValue(current, region))}
            >
              {regionLabels[region]}
            </button>
          ))}
        </div>
        <div className="directory-chip-group is-scrollable" role="group" aria-label="题材筛选">
          <span>题材</span>
          {availableTopics.map(topic => (
            <button
              key={topic}
              type="button"
              className={topics.includes(topic) ? 'is-active' : ''}
              aria-pressed={topics.includes(topic)}
              onClick={() => setTopics(current => toggleValue(current, topic))}
            >
              {topicLabels[topic]}
            </button>
          ))}
        </div>
        <button type="button" className="text-button" onClick={reset}>重置筛选</button>
      </div>

      <div className="directory-body">
        {visible.map(platform => {
          const home = safeUrl(platform.home ?? '')
          return (
            <article className="platform-board" key={platform.id} data-platform-entry={platform.id}>
              <header>
                <SourceMark id={platform.id} name={platform.name} platformId={platform.id} />
                <div>
                  <h3>{platform.name}</h3>
                  <p>{platform.boards} 个原生榜 · 已关注 {platform.followedBoards}</p>
                </div>
                <span className={`platform-status status-${platform.requiresApi ? 'restricted' : platform.status}`}>
                  <i aria-hidden="true" />
                  {platform.requiresApi ? '需要 API/授权' : platformStatusLabels[platform.status]}
                </span>
              </header>

              <ul className="platform-board-list">
                {platform.boardDetails.map(board => (
                  <li key={board.sourceId} data-board-detail={board.sourceId}>
                    <div className="platform-board-head">
                      <strong>{board.label}</strong>
                      <span>
                        {regionLabels[board.region]} · {topicLabels[board.topic]} · {kindLabels[board.contentKind]}
                        {board.boardRole === 'primary' ? ' · 主榜' : ''}
                      </span>
                      <em className={`health health-${board.health}`}>{healthLabels[board.health]}</em>
                      <small>{board.itemCount} 条{board.followed ? ' · 已关注' : ''}</small>
                    </div>
                    {board.preview.length
                      ? (
                          <ol className="platform-board-previews">
                            {board.preview.map((title, index) => (
                              <li key={`${board.sourceId}-${index}`} title={title}>{title}</li>
                            ))}
                          </ol>
                        )
                      : (
                          <p className="platform-board-empty">
                            {board.health === 'unavailable'
                              ? '该原生榜当前不可用，没有可展示的内容。'
                              : '当前快照还没有该原生榜的内容。'}
                          </p>
                        )}
                  </li>
                ))}
              </ul>

              <footer>
                <button type="button" className="platform-open" onClick={() => onOpenPlatform(platform.id)}>
                  在热点页查看全部原生榜
                  <Icon name="arrowRight" size={14} />
                </button>
                {home && (
                  <a href={home} target="_blank" rel="noreferrer noopener" aria-label={`访问 ${platform.name} 首页`}>
                    <Icon name="external" size={14} />
                    平台首页
                  </a>
                )}
              </footer>
            </article>
          )
        })}
        {!visible.length && (
          <div className="directory-empty" role="status">
            <p>没有符合当前筛选的平台或原生榜。</p>
            <button type="button" className="button" onClick={reset}>重置筛选</button>
          </div>
        )}
      </div>
    </Modal>
  )
}
