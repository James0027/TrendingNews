import type { CSSProperties } from 'react'
import { safeUrl } from '@shared/dashboard'
import { buildPlatformDirectory, type PlatformDirectoryItem } from './platform-status'
import { filterPlatformDirectory } from './filter'
import { orderByHotPlatform } from './catalog-order'
import type { FeedState } from '@shared/dashboard'
import {
  regionLabels,
  topicLabels,
  type PlatformGroup,
} from '../../utils/taxonomy'
import { Empty, Icon, platformBrandColor, SourceMark } from './ui'

const statusLabels = {
  fresh: '已采集',
  mixed: '部分可用',
  stale: '历史内容',
  unavailable: '暂不可用',
  waiting: '尚无采集',
} as const

export function PlatformsView({
  groups,
  feeds,
  followedIds,
  query,
  onOpenPlatform,
}: {
  groups: PlatformGroup[]
  feeds: Record<string, FeedState>
  followedIds: string[]
  query: string
  onOpenPlatform: (platformId: string) => void
}) {
  const directory = orderByHotPlatform(
    buildPlatformDirectory(groups, feeds, followedIds),
    platform => platform.id,
  )
  const visible = filterPlatformDirectory(directory, { query })

  if (!visible.length) {
    return (
      <Empty
        title={`没有找到匹配“${query.trim()}”的平台`}
        text="平台搜索会匹配中文名、原生榜、题材和地区；清空搜索可恢复全部平台。"
        icon="platform"
      />
    )
  }

  return (
    <section className="platform-directory" aria-label="平台卡片目录">
      <div className="platform-summary-row">
        <span>{visible.length} 个平台</span>
        <span>{visible.reduce((total, platform) => total + platform.boards, 0)} 个原生榜</span>
        <span>{visible.reduce((total, platform) => total + platform.totalItems, 0)} 条内容</span>
        <span>{visible.filter(platform => platform.followedBoards > 0).length} 个平台有关注</span>
      </div>
      <div className="platform-grid">
        {visible.map(platform => (
          <PlatformCard
            key={platform.id}
            platform={platform}
            onOpen={() => onOpenPlatform(platform.id)}
          />
        ))}
      </div>
      <p className="platform-footnote">
        当前条数来自本次成功快照。未接入、缺少授权或暂时空白的平台会明确显示状态，不伪造榜单内容。
      </p>
    </section>
  )
}

function PlatformCard({
  platform,
  onOpen,
}: {
  platform: PlatformDirectoryItem
  onOpen: () => void
}) {
  const home = safeUrl(platform.home ?? '')
  const brand = platformBrandColor(platform.id)
  const primary = platform.boardDetails.find(board => board.boardRole === 'primary')
    ?? platform.boardDetails[0]
  const previews = platform.boardDetails
    .flatMap(board => board.preview.map((title, index) => ({ title, board, index })))
    .filter((entry, index, all) => all.findIndex(candidate => candidate.title === entry.title) === index)
    .slice(0, 3)
  const topics = platform.topics.slice(0, 4).map(topic => topicLabels[topic])
  const region = platform.regions.map(value => regionLabels[value]).join(' / ')

  return (
    <article
      className="platform-card"
      data-platform-card={platform.id}
      style={{ '--brand': brand } as CSSProperties}
    >
      <header className="platform-card-head">
        <SourceMark id={platform.id} name={platform.name} platformId={platform.id} size="large" />
        <div className="platform-card-identity">
          <div>
            <h2>{platform.name}</h2>
            <span className={`platform-status status-${platform.requiresApi ? 'restricted' : platform.status}`}>
              <i aria-hidden="true" />
              {platform.requiresApi ? '需要 API/授权' : statusLabels[platform.status]}
            </span>
          </div>
          <p>{primary?.label ?? '原生榜'} · {platform.boards} 个原生榜</p>
        </div>
      </header>

      <div className="platform-card-meta">
        <span>{region || '地区未知'}</span>
        <span>{topics.join(' · ') || '题材未知'}</span>
        <span>关注 {platform.followedBoards}/{platform.boards}</span>
      </div>

      <div className="platform-preview-block">
        <span className="platform-preview-title">预热点</span>
        {previews.length
          ? (
              <ol className="platform-preview-list">
                {previews.map((entry, index) => (
                  <li key={`${entry.board.sourceId}-${index}`}>
                    <span>{String(index + 1).padStart(2, '0')}</span>
                    <p title={entry.title}>{entry.title}</p>
                  </li>
                ))}
              </ol>
            )
          : (
              <div className="platform-preview-empty">
                <Icon name={platform.requiresApi ? 'platform' : 'news'} size={18} />
                <p>{platform.requiresApi ? '需要授权后才能取得公开内容。' : '当前快照还没有可展示的内容。'}</p>
              </div>
            )}
      </div>

      <footer className="platform-card-footer">
        <button type="button" className="platform-open" onClick={onOpen}>
          查看全部 {platform.boards} 个原生榜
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
}
