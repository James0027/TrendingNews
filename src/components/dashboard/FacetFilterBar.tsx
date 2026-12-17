import { useEffect, useMemo, useRef, useState } from 'react'
import type { FacetCounts, FacetFilters } from './filter'
import { platformPriority } from './catalog-order'
import { Icon } from './ui'
import {
  regionLabels,
  regionOrder,
  topicLabels,
  topicOrder,
  type PlatformGroup,
  type RegionId,
  type SourceMeta,
  type TopicId,
} from '../../utils/taxonomy'

type FacetKey = 'platforms' | 'kinds' | 'topics' | 'regions'
type Option<T extends string = string> = {
  value: T
  label: string
  count: number
}

const kindLabels: Record<SourceMeta['contentKind'], string> = {
  ranked: '热榜',
  feed: '资讯',
  video: '视频',
  social: '社媒',
}

const kindOrder: SourceMeta['contentKind'][] = ['ranked', 'feed', 'video', 'social']

function toggleValue<T extends string>(current: readonly T[], value: T): T[] {
  return current.includes(value)
    ? current.filter(item => item !== value)
    : [...current, value]
}

export function FacetFilterBar({
  filters,
  groups,
  counts,
  onChange,
}: {
  filters: FacetFilters
  groups: PlatformGroup[]
  counts: FacetCounts
  onChange: (filters: FacetFilters) => void
}) {
  const [openFacet, setOpenFacet] = useState<FacetKey | null>(null)
  const pickerRef = useRef<HTMLDivElement>(null)
  const triggers = useRef<Partial<Record<FacetKey, HTMLButtonElement | null>>>({})

  const platforms = useMemo(
    () => [...groups]
      .sort((a, b) => platformPriority(a.id) - platformPriority(b.id)
        || a.name.localeCompare(b.name, 'zh-CN'))
      .map(group => ({
        value: group.id,
        label: group.name,
        count: counts.platforms.get(group.id) ?? 0,
      })),
    [counts.platforms, groups],
  )

  const kindOptions = kindOrder.map(kind => ({
    value: kind,
    label: kindLabels[kind],
    count: counts.kinds.get(kind) ?? 0,
  }))
  const topicOptions = topicOrder
    .filter(topic => (counts.topics.get(topic) ?? 0) > 0 || filters.topics.includes(topic))
    .map(topic => ({
      value: topic,
      label: topicLabels[topic],
      count: counts.topics.get(topic) ?? 0,
    }))
  const regionOptions = regionOrder.map(region => ({
    value: region,
    label: regionLabels[region],
    count: counts.regions.get(region) ?? 0,
  }))

  useEffect(() => {
    const currentOpen = openFacet
    if (!currentOpen) return
    const trigger = triggers.current[currentOpen]
    function onPointerDown(event: PointerEvent) {
      if (pickerRef.current?.contains(event.target as Node)) return
      setOpenFacet(null)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpenFacet(null)
      trigger?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [openFacet])

  function closeAndRestore(key: FacetKey) {
    setOpenFacet(null)
    triggers.current[key]?.focus()
  }

  function menuProps(key: FacetKey) {
    return {
      id: `facet-${key}`,
      open: openFacet === key,
      triggerRef: (node: HTMLButtonElement | null) => {
        triggers.current[key] = node
      },
      onToggleOpen: () => setOpenFacet(current => current === key ? null : key),
      onClose: () => closeAndRestore(key),
    }
  }

  return (
    <div className="facet-filter-bar" ref={pickerRef} role="group" aria-label="组合筛选">
      <FacetMenu
        {...menuProps('platforms')}
        label="平台"
        selected={filters.platformIds}
        options={platforms}
        searchable
        onToggle={value => onChange({ ...filters, platformIds: toggleValue(filters.platformIds, value) })}
        onClear={() => onChange({ ...filters, platformIds: [] })}
      />
      <FacetMenu
        {...menuProps('kinds')}
        label="内容"
        selected={filters.kinds}
        options={kindOptions}
        onToggle={value => onChange({
          ...filters,
          kinds: toggleValue(filters.kinds as SourceMeta['contentKind'][], value as SourceMeta['contentKind']),
        })}
        onClear={() => onChange({ ...filters, kinds: [] })}
      />
      <FacetMenu
        {...menuProps('topics')}
        label="题材"
        selected={filters.topics}
        options={topicOptions}
        onToggle={value => onChange({ ...filters, topics: toggleValue(filters.topics as TopicId[], value as TopicId) })}
        onClear={() => onChange({ ...filters, topics: [] })}
      />
      <FacetMenu
        {...menuProps('regions')}
        label="地区"
        selected={filters.regions}
        options={regionOptions}
        onToggle={value => onChange({ ...filters, regions: toggleValue(filters.regions as RegionId[], value as RegionId) })}
        onClear={() => onChange({ ...filters, regions: [] })}
      />
    </div>
  )
}

function FacetMenu({
  id,
  label,
  selected,
  options,
  open,
  searchable = false,
  triggerRef,
  onToggleOpen,
  onClose,
  onToggle,
  onClear,
}: {
  id: string
  label: string
  selected: readonly string[]
  options: readonly Option[]
  open: boolean
  searchable?: boolean
  triggerRef: (node: HTMLButtonElement | null) => void
  onToggleOpen: () => void
  onClose: () => void
  onToggle: (value: string) => void
  onClear: () => void
}) {
  const [search, setSearch] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const normalizedSearch = search.trim().toLocaleLowerCase()
  const visibleOptions = normalizedSearch
    ? options.filter(option => option.label.toLocaleLowerCase().includes(normalizedSearch))
    : options

  useEffect(() => {
    if (!open) {
      setSearch('')
      return
    }
    const target = searchable
      ? searchRef.current
      : menuRef.current?.querySelector<HTMLInputElement>('input:not(:disabled)')
    target?.focus({ preventScroll: true })
  }, [open, searchable])

  return (
    <div className="facet-menu-wrap">
      <button
        ref={triggerRef}
        type="button"
        className={`facet-trigger ${selected.length ? 'has-selection' : ''}`.trim()}
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggleOpen}
      >
        <span>{label}</span>
        {selected.length > 0 && <em>{selected.length}</em>}
        <Icon name="chevronDown" size={12} />
      </button>
      {open && (
        <div className="facet-popover" id={id} ref={menuRef} role="dialog" aria-label={`${label}筛选`}>
          <header>
            <strong>{label}</strong>
            {selected.length > 0
              ? <button type="button" className="text-button" onClick={onClear}>清空此项</button>
              : <span>可多选</span>}
          </header>
          {searchable && (
            <label className="facet-search">
              <Icon name="search" size={14} />
              <span className="sr-only">搜索平台</span>
              <input
                ref={searchRef}
                type="search"
                value={search}
                placeholder="搜索平台"
                onChange={event => setSearch(event.target.value)}
              />
            </label>
          )}
          <div className="facet-options">
            {visibleOptions.map(option => {
              const checked = selected.includes(option.value)
              return (
                <label
                  className={`facet-option ${checked ? 'is-checked' : ''}`.trim()}
                  key={option.value}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggle(option.value)}
                  />
                  <span>{option.label}</span>
                  <em>{option.count}</em>
                </label>
              )
            })}
            {!visibleOptions.length && <p className="facet-empty">没有匹配的选项。</p>}
          </div>
          <footer>
            <button type="button" className="text-button" onClick={onClose}>完成</button>
          </footer>
        </div>
      )}
    </div>
  )
}
