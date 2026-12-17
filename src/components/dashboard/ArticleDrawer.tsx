import { useEffect, useRef, useState } from 'react'
import type { NewsItem } from '@shared/types'
import { safeUrl } from '@shared/dashboard'
import type { SourceMeta } from '../../utils/taxonomy'
import { sectionLabels } from '../../utils/taxonomy'
import { formatTime, Icon, SourceMark } from './ui'

export interface ActiveArticle {
  item: NewsItem
  sourceId: string
  sourceName: string
  meta: SourceMeta
}

interface ArticleResponse {
  ok: boolean
  url?: string
  title?: string
  siteName?: string
  description?: string
  excerpt?: string
  image?: string
  publishedAt?: string
  truncated?: boolean
  contentMode?: string
  error?: string
}

const kindLabels = {
  ranked: '原生热榜',
  feed: '资讯流',
  video: '视频内容',
  social: '社媒动态',
} as const

export function ArticleDrawer({
  article,
  isSaved,
  onSave,
  onDismiss,
}: {
  article: ActiveArticle
  isSaved: boolean
  onSave: (item: NewsItem, source: string) => void
  onDismiss: () => void
}) {
  const { item, sourceId, sourceName, meta } = article
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<ArticleResponse | null>(null)
  const [error, setError] = useState('')
  const [requestVersion, setRequestVersion] = useState(0)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const dismissRef = useRef(onDismiss)
  dismissRef.current = onDismiss

  const targetUrl = safeUrl(item.url)
  const published = item.pubDate ? new Date(item.pubDate) : null
  const isArticle = meta.preview === 'article'
  const isVideo = meta.contentKind === 'video'
  const isSocial = meta.contentKind === 'social'

  useEffect(() => {
    const prior = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.showModal()
    return () => {
      document.body.style.overflow = previousOverflow
      if (prior?.isConnected) prior.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    if (!isArticle || !targetUrl) {
      setLoading(false)
      setData(null)
      setError('')
      return
    }
    const controller = new AbortController()
    setLoading(true)
    setError('')
    setData(null)

    fetch(`/api/article?url=${encodeURIComponent(targetUrl)}`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) {
          const payload = await response.json().catch(() => null) as { error?: string } | null
          throw new Error(payload?.error || `HTTP ${response.status}`)
        }
        return response.json() as Promise<ArticleResponse>
      })
      .then(payload => {
        if (controller.signal.aborted) return
        if (!payload.ok) setError(payload.error || '站内摘要服务返回失败。')
        else setData(payload)
      })
      .catch(reason => {
        if (controller.signal.aborted) return
        setError(reason instanceof Error ? reason.message : '网络连接异常')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [isArticle, requestVersion, targetUrl])

  return (
    <dialog
      className="tn-dialog article-drawer"
      ref={dialogRef}
      aria-labelledby="reading-dialog-title"
      aria-describedby="reading-dialog-summary"
      onCancel={event => {
        event.preventDefault()
        dismissRef.current()
      }}
      onClick={event => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (
          event.clientX < bounds.left
          || event.clientX > bounds.right
          || event.clientY < bounds.top
          || event.clientY > bounds.bottom
        ) {
          dismissRef.current()
        }
      }}
    >
      <header className="dialog-heading reading-header">
        <div className="reading-badges">
          <SourceMark id={sourceId} name={sourceName} />
          <span className="badge badge-platform">{meta.platformName}</span>
          <span className="badge">{meta.boardLabel}</span>
          <span className="badge">{sectionLabels[meta.section] || meta.section}</span>
          <span className={`badge content-kind kind-${meta.contentKind}`}>
            <Icon name={isVideo ? 'video' : isSocial ? 'social' : 'news'} size={12} />
            {kindLabels[meta.contentKind]}
          </span>
        </div>
        <button type="button" className="icon-button" onClick={onDismiss} aria-label="关闭阅读窗口">
          <Icon name="close" />
        </button>
      </header>

      <div className="reading-body">
        <h2 id="reading-dialog-title" className="reading-title">{item.title}</h2>
        <p id="reading-dialog-summary" className="reading-deck">
          {isVideo
            ? '这里展示公开榜单元数据。视频播放、字幕和完整互动由原平台控制。'
            : isSocial
              ? '这里展示公开榜单元数据。动态正文、评论和互动需前往原平台。'
              : '站内摘要依赖站点公开可抓取内容；提取失败时仍可直接访问原文。'}
        </p>

        <dl className="reading-meta-grid">
          <div><dt>来源</dt><dd>{sourceName}</dd></div>
          <div><dt>原生榜</dt><dd>{meta.boardLabel}</dd></div>
          <div><dt>分区</dt><dd>{sectionLabels[meta.section] || meta.section}</dd></div>
          <div>
            <dt>发布</dt>
            <dd>{published && !Number.isNaN(published.getTime()) ? formatTime(published.getTime()) : '原榜未提供'}</dd>
          </div>
        </dl>

        <div className="reading-actions">
          {targetUrl ? (
            <a href={targetUrl} target="_blank" rel="noreferrer noopener" className="button primary">
              <Icon name="external" size={15} />
              在原始平台打开
            </a>
          ) : (
            <span className="button" aria-disabled="true">原文链接不可用</span>
          )}
          <button
            type="button"
            className={`button ${isSaved ? 'is-saved' : ''}`}
            aria-pressed={isSaved}
            aria-label={isSaved ? '取消收藏' : '加入收藏'}
            onClick={() => onSave(item, sourceId)}
          >
            <Icon name="bookmark" size={15} />
            {isSaved ? '已收藏' : '收藏'}
          </button>
        </div>

        {(isVideo || isSocial) && (
          <aside className={`platform-notice ${isVideo ? 'notice-video' : 'notice-social'}`} role="note">
            <span className="notice-icon"><Icon name={isVideo ? 'video' : 'social'} size={19} /></span>
            <div>
              <strong>{isVideo ? '视频播放受原平台限制' : '社媒互动受原平台限制'}</strong>
              <p>
                {isVideo
                  ? '本站不嵌入或伪造播放器。需要登录、App 或地区权限的内容，请在原平台查看。'
                  : '本站不抓取私密账号、评论或互动数据。完整上下文与参与方式请前往原平台。'}
              </p>
            </div>
          </aside>
        )}

        {item.extra?.hover && (
          <section className="reading-summary">
            <span>榜单导读</span>
            <p>{item.extra.hover}</p>
          </section>
        )}

        {isArticle && (
          <section className="article-preview" aria-busy={loading}>
            <div className="preview-heading">
              <h3>站内摘要</h3>
              <span>最多约 1,200 字</span>
            </div>

            {loading && (
              <div className="article-loading" role="status">
                <span className="loading-spinner" aria-hidden="true" />
                <p>正在请求 /api/article…</p>
              </div>
            )}

            {!loading && error && (
              <div className="article-error" role="alert">
                <Icon name="news" size={20} />
                <div>
                  <strong>站内摘要暂不可用</strong>
                  <p>
                    接口未返回可读内容（{error}）。静态部署、登录限制、反爬策略或网络异常都可能导致此状态。
                  </p>
                  <button type="button" className="text-button" onClick={() => setRequestVersion(value => value + 1)}>
                    重试摘要
                  </button>
                </div>
              </div>
            )}

            {!loading && data && (
              <article className="article-content">
                <div className="article-source-line">
                  {data.siteName && <span>{data.siteName}</span>}
                  {data.publishedAt && <time>{formatTime(data.publishedAt)}</time>}
                </div>
                {data.image && (
                  <img
                    src={data.image}
                    alt=""
                    className="article-image"
                    loading="lazy"
                    onError={event => {
                      event.currentTarget.style.display = 'none'
                    }}
                  />
                )}
                {data.description && <p className="article-description">{data.description}</p>}
                {data.excerpt
                  ? data.excerpt
                      .split(/\n\n+/)
                      .filter(Boolean)
                      .map((paragraph, index) => <p key={index}>{paragraph.trim()}</p>)
                  : <p>接口未返回正文摘要，请前往原文阅读。</p>}
                <p className="article-note">
                  {data.truncated ? '摘要已截断；' : ''}
                  排版、完整报道、图片与评论请以原文为准。
                </p>
              </article>
            )}
          </section>
        )}
      </div>

      <footer className="dialog-footer">
        <button type="button" className="button" onClick={onDismiss}>关闭</button>
        {targetUrl && (
          <a href={targetUrl} target="_blank" rel="noreferrer noopener" className="button primary">
            打开原文
            <Icon name="external" size={14} />
          </a>
        )}
      </footer>
    </dialog>
  )
}

