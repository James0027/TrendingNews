import { useMemo, useState } from 'react'
import type { FeedState } from '@shared/dashboard'
import type { PlatformGroup, SectionId } from '../../utils/taxonomy'
import { sectionIds, sectionLabels } from '../../utils/taxonomy'
import { collectPushPreview } from './push-preview'
import { parsePush, useStoredValue, type PushPreferences } from './storage'
import { Icon, Modal, SourceMark, formatTime } from './ui'

export function PushCenterDialog({
  groups,
  feeds,
  generatedAt,
  onDismiss,
  onOpenPlatform,
}: {
  groups: PlatformGroup[]
  feeds: Record<string, FeedState>
  generatedAt?: number
  onDismiss: () => void
  onOpenPlatform: (platformId: string) => void
}) {
  const [search, setSearch] = useState('')
  const boards = useMemo(
    () => groups.flatMap(group => group.boards.map(board => ({
      ...board,
      platformId: group.id,
      platformName: group.name,
      section: board.section,
    }))),
    [groups],
  )
  const allowedBoards = useMemo(() => boards.map(board => board.sourceId), [boards])
  const [prefs, commit, warning] = useStoredValue<PushPreferences>(
    'tn:push:v1',
    { boards: [], sections: [] },
    parsePush(allowedBoards, sectionIds),
  )
  const preview = useMemo(() => collectPushPreview(groups, feeds, prefs, 12), [feeds, groups, prefs])

  const presentSections = useMemo(() => {
    const present = new Set<SectionId>()
    groups.forEach(group => group.sections.forEach(section => present.add(section)))
    return sectionIds.filter(section => present.has(section))
  }, [groups])

  const query = search.trim().toLocaleLowerCase()
  const visibleBoards = useMemo(
    () => boards.filter(board => !query
      || board.label.toLocaleLowerCase().includes(query)
      || board.platformName.toLocaleLowerCase().includes(query)),
    [boards, query],
  )
  const visibleGroups = useMemo(() => groups
    .map(group => ({ group, boards: visibleBoards.filter(board => board.platformId === group.id) }))
    .filter(entry => entry.boards.length > 0), [groups, visibleBoards])

  function toggleBoard(sourceId: string) {
    commit({
      ...prefs,
      boards: prefs.boards.includes(sourceId)
        ? prefs.boards.filter(id => id !== sourceId)
        : [...prefs.boards, sourceId],
    })
  }

  function toggleSection(section: SectionId) {
    commit({
      ...prefs,
      sections: prefs.sections.includes(section)
        ? prefs.sections.filter(id => id !== section)
        : [...prefs.sections, section],
    })
  }

  return (
    <Modal title="推送中心" id="push-center" className="push-dialog" onDismiss={onDismiss}>
      <div className="platform-dialog-intro">
        <p>推送中心只做站内预览：选择关注的 board 和方向，设置保存在本浏览器。不会发送邮件，也不会请求通知权限。</p>
        <span>{prefs.boards.length} 个 board · {prefs.sections.length} 个方向 · 快照 {formatTime(generatedAt)}</span>
      </div>

      <div className="dialog-search">
        <label htmlFor="push-search-input">搜索要关注的 board 或平台</label>
        <input
          id="push-search-input"
          type="search"
          aria-label="搜索推送 board"
          placeholder="例如：微博、科技、体育"
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
      </div>

      <div className="push-layout">
        <section className="push-section" aria-label="关注方向">
          <h3>关注方向</h3>
          <div className="push-chips">
            {presentSections.map(section => (
              <button
                key={section}
                type="button"
                className={`push-chip ${prefs.sections.includes(section) ? 'is-active' : ''}`}
                data-push-section={section}
                aria-pressed={prefs.sections.includes(section)}
                onClick={() => toggleSection(section)}
              >
                {sectionLabels[section]}
              </button>
            ))}
          </div>
        </section>

        <section className="push-section push-boards" aria-label="关注 board">
          <h3>关注 board</h3>
          <div className="push-board-scroll">
            {visibleGroups.map(({ group, boards: groupBoards }) => (
              <div className="push-platform" key={group.id}>
                <header>
                  <SourceMark id={group.id} name={group.name} platformId={group.id} size="small" />
                  <span>{group.name}</span>
                </header>
                <div className="push-chips">
                  {groupBoards.map(board => (
                    <button
                      key={board.sourceId}
                      type="button"
                      className={`push-chip ${prefs.boards.includes(board.sourceId) ? 'is-active' : ''}`}
                      data-push-board={board.sourceId}
                      aria-pressed={prefs.boards.includes(board.sourceId)}
                      title={`${sectionLabels[board.section]} · ${board.label}`}
                      onClick={() => toggleBoard(board.sourceId)}
                    >
                      {board.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {!visibleGroups.length && <p className="directory-empty">没有匹配的 board，清空搜索可恢复全部 board。</p>}
          </div>
        </section>

        <section className="push-section push-preview" aria-label="当前快照预览">
          <header>
            <h3>当前快照预览</h3>
            <span>{preview.length} 条 · 最多展示 12 条</span>
          </header>
          {preview.length
            ? (
                <ol className="push-preview-list">
                  {preview.map((row, index) => (
                    <li key={`${row.sourceId}-${index}`} data-push-preview={row.sourceId}>
                      <a
                        href={`#feed-${row.sourceId}`}
                        onClick={event => {
                          event.preventDefault()
                          onOpenPlatform(row.platformId)
                        }}
                      >
                        {row.title}
                      </a>
                      <small>{row.platformName} · {row.boardLabel} · {sectionLabels[row.section]}</small>
                    </li>
                  ))}
                </ol>
              )
            : (
                <p className="directory-empty">
                  {prefs.boards.length
                    ? '当前快照里，所选 board 与方向还没有内容。'
                    : '先选择至少一个 board，这里会显示当前快照中的站内预览。'}
                </p>
              )}
        </section>
      </div>

      {warning && <p className="storage-error" role="alert">{warning}</p>}

      <footer className="dialog-footer">
        <span>仅保存在本浏览器，不会对外发送。</span>
        <div>
          <button
            type="button"
            className="button"
            onClick={() => commit({ boards: [], sections: [] })}
            disabled={!prefs.boards.length && !prefs.sections.length}
          >
            清空推送关注
          </button>
          <button type="button" className="button primary" onClick={onDismiss}>
            <Icon name="check" size={14} />
            完成
          </button>
        </div>
      </footer>
    </Modal>
  )
}
