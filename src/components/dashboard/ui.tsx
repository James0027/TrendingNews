import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { ICON_ASSETS, SVG_ICON_ASSETS } from './icon-assets'

const iconPaths: Record<string, string> = {
  hot: 'M12 2c1 4-2 5-2 8 0 1.6 1.1 2.8 2.7 2.8 2 0 3.3-1.7 3.3-3.8 0-.8-.2-1.5-.5-2.2 2.3 1.8 3.6 4.5 3.6 7.2A7.1 7.1 0 0 1 12 21a7.1 7.1 0 0 1-7.1-7c0-3.4 2-6.4 4.9-8.6-.1 2.3.6 3.4 1.4 3.9C11.1 6.7 11.8 4.1 12 2Z',
  trend: 'M4 17 9.5 11.5l3.2 3.2L20 7.5M15 7.5h5v5',
  platform: 'M4 5h16M4 12h16M4 19h16M7 3v4m10 3v4M7 17v4',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  star: 'm12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.9z',
  refresh: 'M20 8a8 8 0 1 0 1 8M20 3v5h-5',
  close: 'm6 6 12 12M6 18 18 6',
  check: 'm5 12 4 4L19 6',
  settings: 'M4 7h16M4 17h16M8 4v6m8 4v6',
  sun: 'M12 3v2m0 14v2M3 12h2m14 0h2M6 6l1 1m10 10 1 1M6 18l1-1M17 7l1-1M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  moon: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm10 2-4.35-4.35',
  external: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-13v5l3 2',
  video: 'M4 6h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm13 4 5-3v10l-5-3',
  social: 'M4 4h16v12H8l-4 4V4zm4 5h8M8 12h5',
  news: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5',
  radar: 'M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12l9-9',
  arrowRight: 'M5 12h14m-6-6 6 6-6 6',
  arrowUp: 'M12 20V4m-6 6 6-6 6 6',
  arrowDown: 'M12 4v16m6-6-6 6-6-6',
  filter: 'M3 5h18l-7 8v6l-4 2v-8z',
  collapse: 'm6 15 6-6 6 6',
  expand: 'm6 9 6 6 6-6',
  layers: 'M12 2 2 7l10 5 10-5-10-5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  chevronDown: 'm6 9 6 6 6-6',
}

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={iconPaths[name] ?? iconPaths.news} />
    </svg>
  )
}

export function Modal({
  title,
  id,
  children,
  onDismiss,
  className,
}: {
  title: string
  id: string
  children: ReactNode
  onDismiss: () => void
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const close = useRef(onDismiss)
  close.current = onDismiss

  useEffect(() => {
    const prior = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.showModal()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      close.current()
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      document.body.style.overflow = previousOverflow
      if (prior?.isConnected) prior.focus({ preventScroll: true })
    }
  }, [])

  return (
    <dialog
      id={id}
      className={`tn-dialog ${className ?? ''}`.trim()}
      ref={ref}
      aria-labelledby={`${id}-title`}
      onCancel={event => {
        event.preventDefault()
        close.current()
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
          close.current()
        }
      }}
    >
      <header className="dialog-heading">
        <h2 id={`${id}-title`}>{title}</h2>
        <button type="button" className="icon-button" onClick={onDismiss} aria-label={`关闭${title}`}>
          <Icon name="close" />
        </button>
      </header>
      {children}
    </dialog>
  )
}

export function formatTime(value: number | string | undefined) {
  const time = Number(value)
  return Number.isFinite(time) && time > 0
    ? new Date(time).toLocaleString('zh-CN', {
        timeZone: 'Asia/Shanghai',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
    : '未知'
}

export function formatDate(value: number | string | undefined) {
  const time = Number(value)
  return Number.isFinite(time) && time > 0
    ? new Date(time).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit' })
    : ''
}

export function age(value: number | string) {
  const time = Number(value)
  if (!time) return '成功时间未知'
  const minutes = Math.max(0, Math.floor((Date.now() - time) / 60_000))
  return minutes < 1
    ? '1 分钟内更新'
    : minutes < 60
      ? `${minutes} 分钟前更新`
      : minutes < 1440
        ? `${Math.floor(minutes / 60)} 小时前更新`
        : `${Math.floor(minutes / 1440)} 天前更新`
}

export function Empty({
  title,
  text,
  icon = 'radar',
  children,
}: {
  title: string
  text: string
  icon?: string
  children?: ReactNode
}) {
  return (
    <section className="empty-state" role="region" aria-label="提示信息">
      <span className="empty-icon"><Icon name={icon} size={26} /></span>
      <h2>{title}</h2>
      <p>{text}</p>
      {children && <div className="empty-actions">{children}</div>}
    </section>
  )
}

const platformColors: Record<string, string> = {
  douyin: '#e57583',
  weibo: '#e18766',
  zhihu: '#668fd6',
  bilibili: '#d17ca2',
  kuaishou: '#dc805d',
  toutiao: '#d75e58',
  baidu: '#7186d4',
  hupu: '#c99b5e',
  bbc: '#ce5b5d',
  guardian: '#6e8fb1',
  nytimes: '#b2aca2',
  npr: '#759a8f',
  reddit: '#db784f',
  youtube: '#d86666',
  instagram: '#bd7899',
  x: '#bbb8b0',
  googlenews: '#689488',
  hackernews: '#ce864c',
  github: '#8d959f',
  producthunt: '#ce7b5e',
  techcrunch: '#6d9778',
  theverge: '#a87962',
  arstechnica: '#8e7eb2',
  wallstreetcn: '#5f8a7e',
  '36kr': '#8972b9',
  cls: '#b85e5f',
  xueqiu: '#6487ac',
  steam: '#60798d',
  dongqiudi: '#65a68d',
  thepaper: '#b86159',
  tencent: '#5f8cc8',
  qqvideo: '#70a4cc',
  iqiyi: '#7f9e61',
}

export function platformBrandColor(platformId: string) {
  return platformColors[platformId] ?? '#a38a76'
}

export function SourceMark({
  id,
  name,
  platformId,
  size = 'default',
}: {
  id: string
  name: string
  platformId?: string
  size?: 'large' | 'default' | 'small'
}) {
  const resolvedPlatformId = platformId ?? id.split('-')[0]
  const color = platformBrandColor(resolvedPlatformId)
  const initials = name.replace(/\s+/g, '').slice(0, 2) || 'TN'
  const iconName = resolvedPlatformId
  const extension = SVG_ICON_ASSETS.has(iconName) ? 'svg' : 'png'
  const src = ICON_ASSETS.has(iconName)
    ? `${import.meta.env.BASE_URL}icons/${iconName}.${extension}`
    : null
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])
  return (
    <span
      className={`source-mark ${size === 'small' ? 'is-small' : size === 'large' ? 'is-large' : ''}`.trim()}
      aria-hidden="true"
      style={{ '--mark-color': color } as CSSProperties}
    >
      {failed || !src
        ? initials
        : (
            <img
              src={src}
              alt=""
              className={extension === 'svg' ? 'is-vector' : undefined}
              width={size === 'small' ? 17 : size === 'large' ? 44 : 36}
              height={size === 'small' ? 17 : size === 'large' ? 44 : 36}
              loading={size === 'small' ? 'lazy' : 'eager'}
              onError={() => setFailed(true)}
            />
          )}
    </span>
  )
}

