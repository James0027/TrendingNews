import { useMemo, useState } from 'react'
import { catalog, defaultSources } from '@shared/dashboard'
import {
  getSourceMeta,
  regionLabels,
  regionOrder,
  topicLabels,
  topicOrder,
  type RegionId,
  type TopicId,
} from '../../utils/taxonomy'
import { kindMatches } from './content-kind'
import { Icon, Modal, SourceMark } from './ui'

const kindLabels = { ranked: '热榜', feed: '资讯', video: '视频', social: '社媒' } as const

export function SourceDialog({
  selected,
  onSave,
  onDismiss,
}: {
  selected: string[]
  onSave: (ids: string[]) => boolean
  onDismiss: () => void
}) {
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState([...selected])
  const [region, setRegion] = useState<RegionId | 'all'>('all')
  const [topic, setTopic] = useState<TopicId | 'all'>('all')
  const [kind, setKind] = useState<'all' | keyof typeof kindLabels>('all')
  const [failed, setFailed] = useState(false)
  const q = search.trim().toLocaleLowerCase()

  const visible = useMemo(() => catalog
    .filter(source => {
      const meta = getSourceMeta(source.id)
      const matchesRegion = region === 'all' || meta.region === region
      const matchesTopic = topic === 'all' || meta.topic === topic
      const matchesKind = kindMatches(meta, kind)
      const matchesQuery = !q
        || source.name.toLocaleLowerCase().includes(q)
        || (source.title ?? '').toLocaleLowerCase().includes(q)
        || meta.platformName.toLocaleLowerCase().includes(q)
        || meta.boardLabel.toLocaleLowerCase().includes(q)
        || regionLabels[meta.region].toLocaleLowerCase().includes(q)
        || topicLabels[meta.topic].toLocaleLowerCase().includes(q)
      return matchesRegion && matchesTopic && matchesKind && matchesQuery
    })
    .sort((a, b) => {
      const metaA = getSourceMeta(a.id)
      const metaB = getSourceMeta(b.id)
      return metaA.platformName.localeCompare(metaB.platformName, 'zh-CN')
        || metaA.boardLabel.localeCompare(metaB.boardLabel, 'zh-CN')
    }), [kind, q, region, topic])

  const changed = draft.length !== selected.length || draft.some(id => !selected.includes(id))
  const selectedVisible = visible.filter(source => draft.includes(source.id)).length

  function toggle(id: string) {
    setFailed(false)
    setDraft(current => current.includes(id)
      ? current.filter(item => item !== id)
      : [...current, id])
  }

  function selectVisible() {
    setFailed(false)
    setDraft(current => selectedVisible === visible.length
      ? current.filter(id => !visible.some(source => source.id === id))
      : [...new Set([...current, ...visible.map(source => source.id)])])
  }

  return (
    <Modal title="管理关注来源" id="sources-dialog" onDismiss={onDismiss}>
      <div className="source-dialog-intro">
        <p>
          热点首页默认展示每平台主榜；这里的关注来源用于“关注”视图，并保留 {catalog.length} 个原生榜的完整可选范围。
        </p>
        <span>{draft.length} / {catalog.length} 已关注</span>
      </div>

      <div className="dialog-search">
        <label htmlFor="source-search-input">搜索平台、原生榜、题材或地区</label>
        <input
          id="source-search-input"
          type="search"
          aria-label="搜索来源"
          placeholder="例如：微博、科技、财经"
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
      </div>

      <div className="dialog-filters">
        <label>
          地区
          <select value={region} onChange={event => setRegion(event.target.value as RegionId | 'all')}>
            <option value="all">全部地区</option>
            {regionOrder.map(id => <option key={id} value={id}>{regionLabels[id]}</option>)}
          </select>
        </label>
        <label>
          题材
          <select value={topic} onChange={event => setTopic(event.target.value as TopicId | 'all')}>
            <option value="all">全部题材</option>
            {topicOrder.map(id => <option key={id} value={id}>{topicLabels[id]}</option>)}
          </select>
        </label>
        <label>
          内容类型
          <select value={kind} onChange={event => setKind(event.target.value as typeof kind)}>
            <option value="all">全部类型</option>
            <option value="ranked">热榜</option>
            <option value="feed">资讯</option>
            <option value="video">视频</option>
            <option value="social">社媒</option>
          </select>
        </label>
      </div>

      <div className="directory-meta">
        <span>找到 {visible.length} 个 board · 已选 {selectedVisible}</span>
        <div>
          <button type="button" className="text-button" onClick={selectVisible} disabled={!visible.length}>
            {selectedVisible === visible.length && visible.length ? '取消当前结果' : '关注当前结果'}
          </button>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setRegion('all')
              setTopic('all')
              setKind('all')
              setSearch('')
            }}
          >
            重置目录筛选
          </button>
        </div>
      </div>

      <div className="source-options">
        {visible.map(source => {
          const meta = getSourceMeta(source.id)
          const chosen = draft.includes(source.id)
          return (
            <button
              key={source.id}
              type="button"
              className={`source-option ${chosen ? 'is-chosen' : ''}`}
              aria-pressed={chosen}
              data-source-option={source.id}
              onClick={() => toggle(source.id)}
            >
              <SourceMark id={source.id} name={meta.platformName || source.name} />
              <span className="source-option-copy">
                <strong>{meta.platformName || source.name} · {meta.boardLabel || source.title}</strong>
                <small>{regionLabels[meta.region]} · {topicLabels[meta.topic]} · {kindLabels[meta.contentKind]}{meta.boardRole === 'primary' ? ' · 主榜' : ''}</small>
              </span>
              <span className="checkbox" aria-hidden="true">{chosen && <Icon name="check" size={12} />}</span>
            </button>
          )
        })}
        {!visible.length && <p className="directory-empty">没有符合筛选的 board，请更换关键词或重置筛选。</p>}
      </div>

      <div className="directory-actions">
        <button
          type="button"
          className="text-button"
          onClick={() => {
            setDraft(defaultSources.filter(id => catalog.some(source => source.id === id)))
            setFailed(false)
          }}
        >
          恢复默认关注
        </button>
        <button
          type="button"
          className="text-button"
          onClick={() => {
            setDraft([])
            setFailed(false)
          }}
        >
          清空关注
        </button>
      </div>

      {failed && <p className="storage-error" role="alert">未能保存关注来源，草稿已保留。请检查浏览器存储后重试。</p>}

      <footer className="dialog-footer">
        <span aria-live="polite">{changed ? '有未保存修改' : '未修改'}</span>
        <div>
          <button type="button" className="button" onClick={onDismiss}>取消</button>
          <button
            type="button"
            className="button primary"
            id="save-sources"
            disabled={!changed}
            onClick={() => {
              if (!onSave(draft)) {
                setFailed(true)
                return
              }
              onDismiss()
            }}
          >
            保存关注来源
          </button>
        </div>
      </footer>
    </Modal>
  )
}

