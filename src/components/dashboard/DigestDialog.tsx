import { useEffect, useRef, useState } from 'react'
import type { DigestResult } from '@shared/digest'
import type { PlatformGroup, SectionId } from '../../utils/taxonomy'
import { sectionIds, sectionLabels } from '../../utils/taxonomy'
import { Icon } from './ui'

export interface LocalDigestConfig {
  configured: boolean
  emailMode: 'resend' | 'mock' | 'disabled'
  storage: 'upstash' | 'local' | 'unavailable'
  timezone: 'Asia/Shanghai'
  defaultSendHour?: number
  deliveryHour?: number
  deliveryDescription?: string
}

export function DigestDialog({
  platforms,
  onDismiss,
  onSuccessNotice,
}: {
  platforms: PlatformGroup[]
  onDismiss: () => void
  onSuccessNotice?: (msg: string) => void
}) {
  const [config, setConfig] = useState<LocalDigestConfig | null>(null)
  const [configLoading, setConfigLoading] = useState(true)
  const [email, setEmail] = useState('')
  const [selectedSections, setSelectedSections] = useState<SectionId[]>([
    'top',
    'tech',
    'business',
    'world',
    'china',
  ])
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<DigestResult | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const dismissRef = useRef(onDismiss)
  dismissRef.current = onDismiss

  const fixedHour = config?.deliveryHour ?? config?.defaultSendHour ?? 9
  const deliveryDesc =
    config?.deliveryDescription ||
    `每日 ${String(fixedHour).padStart(2, '0')}:00 统一投递（北京时间 / Asia/Shanghai）`

  useEffect(() => {
    const prior = document.activeElement as HTMLElement | null
    dialogRef.current?.showModal()
    return () => {
      if (prior?.isConnected) prior.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/digest/config', { signal: controller.signal })
      .then(async res => {
        if (!res.ok) throw new Error('config unavailable')
        return res.json()
      })
      .then((data: LocalDigestConfig) => {
        setConfig(data)
      })
      .catch(() => {
        // Fallback default per contract
        setConfig({
          configured: false,
          emailMode: 'disabled',
          storage: 'unavailable',
          timezone: 'Asia/Shanghai',
          defaultSendHour: 9,
          deliveryHour: 9,
          deliveryDescription: '每日 09:00 统一投递（北京时间 / Asia/Shanghai）',
        })
      })
      .finally(() => {
        setConfigLoading(false)
      })
    return () => controller.abort()
  }, [])

  const toggleSection = (id: SectionId) => {
    setSelectedSections(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id],
    )
  }

  const togglePlatform = (id: string) => {
    setSelectedPlatforms(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id],
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email || !email.includes('@')) {
      setResult({ ok: false, error: 'invalid_email', message: '请输入有效的邮箱地址' })
      return
    }
    if (selectedSections.length === 0 && selectedPlatforms.length === 0) {
      setResult({
        ok: false,
        error: 'empty_selection',
        message: '请至少选择一个关注分区或平台',
      })
      return
    }

    // Collect source IDs from selected platforms
    const sourceIds: string[] = []
    platforms.forEach(p => {
      if (selectedPlatforms.includes(p.id)) {
        p.boards.forEach(b => sourceIds.push(b.sourceId))
      }
    })

    setSubmitting(true)
    setResult(null)
    try {
      const res = await fetch('/api/digest/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          sendHour: fixedHour,
          sections: selectedSections,
          platformIds: selectedPlatforms,
          sourceIds: [...new Set(sourceIds)],
        }),
      })
      const json: DigestResult = await res.json()
      setResult(json)
      if (json.ok && json.status === 'confirmation_sent') {
        onSuccessNotice?.(`订阅确认邮件已发送至 ${email}`)
      }
    } catch (err: any) {
      const isFixedError = err.message?.includes('delivery_hour_fixed')
      setResult({
        ok: false,
        error: isFixedError ? 'delivery_hour_fixed' : 'network_error',
        message: isFixedError
          ? `投递时间已固定为每日 ${fixedHour}:00，系统将按固定窗口统筹发送。`
          : err.message || '网络请求失败，请稍后重试',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const isConfigured = config?.configured ?? false
  const emailMode = config?.emailMode ?? 'disabled'

  return (
    <dialog
      className="tn-dialog digest-dialog"
      ref={dialogRef}
      aria-labelledby="digest-dialog-title"
      onCancel={e => {
        e.preventDefault()
        dismissRef.current()
      }}
      onClick={e => {
        if (e.target !== e.currentTarget) return
        const bounds = e.currentTarget.getBoundingClientRect()
        if (
          e.clientX < bounds.left ||
          e.clientX > bounds.right ||
          e.clientY < bounds.top ||
          e.clientY > bounds.bottom
        ) {
          dismissRef.current()
        }
      }}
    >
      <header className="dialog-heading">
        <div className="digest-title-group">
          <Icon name="mail" size={20} />
          <h2 id="digest-dialog-title">每日热点邮件简报</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onDismiss}
          aria-label="关闭订阅简报窗口"
        >
          <Icon name="close" />
        </button>
      </header>

      <div className="digest-body">
        {/* Service Status Notice */}
        <div
          className={`digest-status-banner status-${isConfigured ? emailMode : 'unconfigured'}`}
          role="status"
        >
          <div className="status-badge-row">
            <span className="status-label">发信服务状态：</span>
            {configLoading ? (
              <span className="badge-pill">正在检查配置…</span>
            ) : !isConfigured || emailMode === 'disabled' ? (
              <span className="badge-pill pill-warning">待配置 (setup_required)</span>
            ) : emailMode === 'mock' ? (
              <span className="badge-pill pill-info">开发模拟模式 (mock)</span>
            ) : (
              <span className="badge-pill pill-success">已就绪 (resend)</span>
            )}
          </div>
          <p className="status-explanation">
            {!isConfigured || emailMode === 'disabled'
              ? '当前部署尚未配置订阅存储或真实邮件提供商（如 Upstash / Resend），提交时会明确提示服务待配置，不会假装订阅成功。'
              : emailMode === 'mock'
                ? '当前处于开发模拟模式，提交后系统会生成模拟确认链接，不会产生真实发信费用。'
                : '系统将向您的邮箱发送双向确认邮件，确认后每天于指定时间发送精编热点简报。'}
          </p>
        </div>

        {result && (
          <div
            className={`digest-result-banner ${result.ok ? 'result-success' : 'result-error'}`}
            role="alert"
          >
            {result.ok ? (
              result.status === 'confirmation_sent' ? (
                <p>✓ 确认邮件已发送至 <strong>{email}</strong>，请查收邮件完成订阅。</p>
              ) : result.status === 'mock_confirmation' ? (
                <div className="mock-result-box">
                  <p>✓ <strong>开发/模拟模式：订阅模拟成功！</strong></p>
                  {result.confirmUrl && (
                    <p className="mock-url">
                      确认链接（模拟）：
                      <a href={result.confirmUrl} target="_blank" rel="noreferrer noopener">
                        {result.confirmUrl}
                      </a>
                    </p>
                  )}
                </div>
              ) : (
                <p>✓ 该邮箱已经是每日简报的确认订阅用户。</p>
              )
            ) : (
              <p>✕ 订阅失败：{result.message || result.error}</p>
            )}
          </div>
        )}

        <form className="digest-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="digest-email-input">接收邮箱地址 *</label>
            <input
              id="digest-email-input"
              type="email"
              required
              placeholder="reader@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="form-group">
            <label>每日投递窗口（统一调度）</label>
            <div className="fixed-delivery-box">
              <span className="fixed-delivery-icon">⏰</span>
              <div className="fixed-delivery-info">
                <strong>{deliveryDesc}</strong>
                <small>早报由统一定时调度发送，保证热点汇总的完整度与时效。</small>
              </div>
            </div>
          </div>

          <div className="form-group">
            <div className="group-header">
              <label>订阅分类与领域</label>
              <span className="group-hint">已选 {selectedSections.length} 个</span>
            </div>
            <div className="chip-group">
              {sectionIds.map(secId => {
                const isChecked = selectedSections.includes(secId)
                return (
                  <button
                    type="button"
                    key={secId}
                    className={`chip-button ${isChecked ? 'chip-active' : ''}`}
                    aria-pressed={isChecked}
                    onClick={() => toggleSection(secId)}
                  >
                    {sectionLabels[secId] || secId}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="form-group">
            <div className="group-header">
              <label>指定来源平台（可选）</label>
              <span className="group-hint">
                {selectedPlatforms.length ? `已选 ${selectedPlatforms.length} 个平台` : '全部平台'}
              </span>
            </div>
            <div className="chip-group platform-chips">
              {platforms.map(plat => {
                const isChecked = selectedPlatforms.includes(plat.id)
                return (
                  <button
                    type="button"
                    key={plat.id}
                    className={`chip-button ${isChecked ? 'chip-active' : ''}`}
                    aria-pressed={isChecked}
                    onClick={() => togglePlatform(plat.id)}
                  >
                    {plat.name}
                  </button>
                )
              })}
            </div>
          </div>

          <footer className="dialog-footer">
            <button type="button" className="button" onClick={onDismiss} disabled={submitting}>
              取消
            </button>
            <button type="submit" className="button primary" disabled={submitting}>
              {submitting ? '正在提交…' : '确认订阅每日简报'}
            </button>
          </footer>
        </form>
      </div>
    </dialog>
  )
}
