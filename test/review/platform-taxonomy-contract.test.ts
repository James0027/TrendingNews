import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import sources from '@shared/sources'
import { catalog } from '@shared/dashboard'
import {
  getPlatformGroups,
  getSourceMeta,
  getSourcesForSection,
  sectionIds,
  sectionLabels,
} from '@shared/content-taxonomy'

const root = process.cwd()
const read = (path: string) => readFileSync(join(root, path), 'utf8')

const activeSources = Object.entries(sources)
  .filter(([, source]) => !source.redirect && source.disable !== true)
  .map(([id, source]) => ({ id, ...source }))
const activeIds = activeSources.map(source => source.id)
const metas = new Map(activeSources.map(source => [source.id, getSourceMeta(source.id)]))
const groups = getPlatformGroups(activeSources)

function walk(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true, recursive: true })
    .filter(entry => entry.isFile() && /\.(ts|tsx)$/.test(entry.name))
    .map(entry => relative(root, join(entry.parentPath, entry.name)))
    .map(path => path.split('\\').join('/'))
}

const productSourceFiles = [...walk('src'), 'shared/content-taxonomy.ts']
const srcFiles = walk('src')

function metaOf(id: string) {
  const meta = metas.get(id)
  if (!meta) throw new Error(`missing active source ${id}`)
  return meta
}

describe('reviewer: taxonomy contract — catalog completeness', () => {
  it('gives every active source a complete five-field taxonomy record', () => {
    expect(activeSources.length).toBeGreaterThan(0)
    for (const source of activeSources) {
      const meta = getSourceMeta(source.id)
      expect(meta.platformId, `${source.id}: platformId`).toBeTruthy()
      expect(meta.platformId, `${source.id}: platformId must not contain whitespace`).not.toMatch(/\s/)
      expect(meta.platformName?.trim(), `${source.id}: platformName`).toBeTruthy()
      expect(sectionIds, `${source.id}: section ${meta.section}`).toContain(meta.section)
      expect(meta.boardLabel?.trim(), `${source.id}: boardLabel`).toBeTruthy()
      expect(['ranked', 'feed', 'video', 'social'], `${source.id}: contentKind`).toContain(meta.contentKind)
      expect(['article', 'metadata', 'embed'], `${source.id}: preview`).toContain(meta.preview)
    }
  })

  it('keeps platform names consistent inside one platform and across platforms', () => {
    for (const group of groups) {
      const names = new Set(
        activeSources
          .filter(source => metaOf(source.id).platformId === group.id)
          .map(source => metaOf(source.id).platformName),
      )
      expect([...names], `platform ${group.id} has inconsistent names`).toHaveLength(1)
    }
    const byName = new Map<string, string[]>()
    for (const group of groups) {
      const key = group.name.trim().toLocaleLowerCase()
      byName.set(key, [...(byName.get(key) ?? []), group.id])
    }
    for (const [name, ids] of byName) {
      expect(ids, `platform name "${name}" is reused by ${ids.join(', ')}`).toHaveLength(1)
    }
  })

  it('covers every taxonomy section with at least one real board', () => {
    for (const section of sectionIds) {
      const boards = activeSources.filter(source => metaOf(source.id).section === section)
      expect(boards.length, `section ${section} (${sectionLabels[section as keyof typeof sectionLabels]}) has no board`).toBeGreaterThan(0)
    }
  })

  it('maps the catalog to platform groups without copying or dropping boards', () => {
    const boardIds = groups.flatMap(group => group.boards.map(board => board.sourceId))
    expect(new Set(boardIds).size, 'a source id was emitted under more than one platform').toBe(boardIds.length)
    expect(boardIds.sort()).toEqual([...activeIds].sort())
    expect(groups.length).toBe(new Set(activeSources.map(source => metaOf(source.id).platformId)).size)
    expect(catalog.length, 'catalog must be the active source list').toBe(activeSources.length)
    for (const group of groups) {
      for (const board of group.boards) {
        expect(metaOf(board.sourceId).platformId, `${board.sourceId} placed under ${group.id}`).toBe(group.id)
        expect(board.section, `${board.sourceId} board section`).toBe(metaOf(board.sourceId).section)
        expect(group.sections, `${group.id} sections must include ${board.section}`).toContain(board.section)
      }
    }
  })
})

describe('reviewer: taxonomy contract — explicit board metadata', () => {
  const taxonomyText = read('shared/content-taxonomy-data.js')
  const overridesStart = taxonomyText.indexOf('const overrides = {')
  const overridesEnd = taxonomyText.indexOf('\n}\n', overridesStart)
  const overridesBlock = taxonomyText.slice(overridesStart, overridesEnd)
  const overrideKeys = new Set([...overridesBlock.matchAll(/^\s{2}"([^"]+)":/gm)].map(match => match[1]))

  it('declares an explicit override for every active board id', () => {
    expect(overridesStart, 'content-taxonomy-data.js must keep an explicit `overrides` table').toBeGreaterThan(-1)
    const missing = activeIds.filter(id => !overrideKeys.has(id))
    expect(missing, `boards without explicit metadata: ${missing.join(', ')}`).toEqual([])
  })

  it('does not expose keyword inference to the application layer', () => {
    const publiclyInferred = productSourceFiles.filter(path => read(path).includes('inferSection'))
    expect(publiclyInferred, 'runtime section inference must stay out of src/ and the public taxonomy module').toEqual([])
  })

  it('does not reclassify a board section from aggregate title keywords', () => {
    const offenders = srcFiles.filter(path => {
      const text = read(path)
      return /section\s*[:=][^\n]{0,80}(?:title|keyword)/i.test(text)
        || /(?:title|keyword)[^\n]{0,80}\.section\s*=/i.test(text)
    })
    expect(offenders, `keyword-based section assignment found in ${offenders.join(', ')}`).toEqual([])
  })
})

describe('reviewer: taxonomy contract — Bilibili native category boards', () => {
  const bilibiliCategories: Array<{ rid: number; id: string; name: string; sections: string[] }> = [
    { rid: 1, id: 'bilibili-ranking-animation', name: '动画', sections: ['entertainment'] },
    { rid: 3, id: 'bilibili-ranking-music', name: '音乐', sections: ['entertainment'] },
    { rid: 4, id: 'bilibili-ranking-game', name: '游戏', sections: ['gaming'] },
    { rid: 5, id: 'bilibili-ranking-entertainment', name: '娱乐', sections: ['entertainment'] },
    { rid: 36, id: 'bilibili-ranking-knowledge', name: '知识', sections: ['education'] },
    { rid: 188, id: 'bilibili-ranking-tech', name: '科技', sections: ['tech'] },
    { rid: 234, id: 'bilibili-ranking-sports', name: '运动', sections: ['sports'] },
    { rid: 223, id: 'bilibili-ranking-auto', name: '汽车', sections: ['auto'] },
    { rid: 160, id: 'bilibili-ranking-life', name: '生活', sections: ['life'] },
    { rid: 211, id: 'bilibili-ranking-food', name: '美食', sections: ['life'] },
    { rid: 155, id: 'bilibili-ranking-fashion', name: '时尚', sections: ['life'] },
    { rid: 23, id: 'bilibili-ranking-movie', name: '电影', sections: ['entertainment'] },
    { rid: 11, id: 'bilibili-ranking-tv', name: '电视剧', sections: ['entertainment'] },
    { rid: 177, id: 'bilibili-ranking-documentary', name: '纪录片', sections: ['culture'] },
    { rid: 119, id: 'bilibili-ranking-guichu', name: '鬼畜', sections: ['entertainment'] },
    { rid: 129, id: 'bilibili-ranking-dance', name: '舞蹈', sections: ['entertainment'] },
    { rid: 181, id: 'bilibili-ranking-cinema', name: '影视', sections: ['entertainment'] },
    { rid: 1007, id: 'bilibili-ranking-guichu-theater', name: '鬼畜剧场', sections: ['entertainment'] },
    { rid: 1008, id: 'bilibili-ranking-esports', name: '电子竞技', sections: ['gaming'] },
    { rid: 1010, id: 'bilibili-ranking-science', name: '科工机械', sections: ['science'] },
  ]

  it('requests every agreed category rid and never the variety-show rid', () => {
    const sourceText = read('server/sources/bilibili.ts')
    const rids = new Set(
      [...sourceText.matchAll(/rid(?:=|:)\s*(\d+)|rankingBoard\(\s*(\d+)\s*\)/g)]
        .map(match => Number(match[1] ?? match[2])),
    )
    const missing = bilibiliCategories.filter(category => !rids.has(category.rid)).map(category => `${category.name}:${category.rid}`)
    expect(missing, `bilibili.ts is missing category rids: ${missing.join(', ')}`).toEqual([])
    expect(rids.has(71), 'rid 71 (综艺/番剧) must not be requested as a news category').toBe(false)
  })

  it('publishes one native board per category with its label, platform and section', () => {
    const bilibili = groups.find(group => group.id === 'bilibili')
    expect(bilibili, 'platform group bilibili').toBeTruthy()
    const boards = bilibili?.boards ?? []
    expect(boards.length, 'bilibili must keep three base boards plus twenty native category boards').toBe(3 + bilibiliCategories.length)
    for (const category of bilibiliCategories) {
      const board = boards.find(item => item.sourceId === category.id)
      expect(board, `bilibili board ${category.id} (${category.name}) must exist`)
      const meta = metaOf(category.id)
      expect(meta.platformId).toBe('bilibili')
      expect(meta.platformName).toBe('哔哩哔哩')
      expect(category.sections, `${category.name} section ${meta.section}`).toContain(meta.section)
      expect(meta.contentKind).toBe('video')
      expect(meta.boardLabel).toContain(category.name)
    }
    const labels = boards.map(board => board.label)
    expect(new Set(labels).size, `duplicate bilibili board labels: ${labels.join(', ')}`).toBe(labels.length)
  })
})

describe('reviewer: taxonomy contract — filtering a native board catalog', () => {
  const kindText = read('src/components/dashboard/content-kind.ts')
  const platformSet = (name: string) => {
    const match = kindText.match(new RegExp(name + '\\s*=\\s*new Set\\(\\[([\\s\\S]*?)\\]\\)'))
    const body = match?.[1] ?? ''
    return new Set([...body.matchAll(/'([a-z0-9-]+)'/g)].map(item => item[1]))
  }
  const socialIds = platformSet('SOCIAL_PLATFORM_IDS')
  const restrictedIds = platformSet('RESTRICTED_PLATFORM_IDS')

  it('includes Douyin in the social filter while keeping video-only boards video', () => {
    expect(socialIds.size, 'content-kind.ts must declare SOCIAL_PLATFORM_IDS').toBeGreaterThan(0)
    for (const id of ['weibo', 'zhihu', 'douyin', 'kuaishou', 'reddit']) {
      if (!metas.has(id)) continue
      expect(socialIds.has(id), `${id} must stay reachable from 社媒`).toBe(true)
    }
    for (const id of ['bilibili', 'youtube']) {
      expect(socialIds.has(id), `${id} is video-only and must not be listed as 社媒`).toBe(false)
    }
    expect(restrictedIds).toEqual(new Set(['youtube', 'instagram', 'x', 'twitter', 'tiktok']))
    expect(kindText).toMatch(/export function kindMatches/)
    expect(kindText).toMatch(/kind === 'social' && SOCIAL_PLATFORM_IDS\.has\(meta\.platformId\)/)
  })

  it('shows all real sports and military boards instead of a keyword-filtered subset', () => {
    const sportsIds = getSourcesForSection(activeSources, 'sports')
    const militaryIds = getSourcesForSection(activeSources, 'military')
    for (const id of ['bbc-sport', 'guardian-sport', 'npr-sports', 'googlenews-sports', 'weibo-sports', 'hupu-football', 'dongqiudi']) {
      expect(sportsIds, `${id} must stay visible in 体育`).toContain(id)
    }
    expect(metaOf('hupu').section, '虎扑主 board 是步行街/生活，不应被强行并入体育').toBe('life')
    for (const id of ['defensenews', 'militarytimes']) {
      expect(militaryIds, `${id} must stay visible in 军事`).toContain(id)
    }
    expect(sportsIds).toEqual(activeSources.filter(source => metaOf(source.id).section === 'sports').map(source => source.id))
    expect(militaryIds).toEqual(activeSources.filter(source => metaOf(source.id).section === 'military').map(source => source.id))
    expect(sportsIds.length).toBeGreaterThanOrEqual(7)
    expect(militaryIds.length).toBeGreaterThanOrEqual(2)
  })

  it('never duplicates a single-board platform into a fabricated second board', () => {
    const seen = new Set<string>()
    let singleBoardPlatforms = 0
    for (const group of groups) {
      const expected = activeSources.filter(source => metaOf(source.id).platformId === group.id)
      expect(group.boards.length, `${group.id} board count`).toBe(expected.length)
      expect(new Set(group.boards.map(board => board.sourceId)).size, `${group.id} repeated a board id`).toBe(group.boards.length)
      for (const board of group.boards) {
        expect(seen.has(board.sourceId), `${board.sourceId} appears under two platform groups`).toBe(false)
        seen.add(board.sourceId)
      }
      if (expected.length === 1) {
        singleBoardPlatforms += 1
        expect(group.boards, `${group.id} must stay a single-board platform`).toHaveLength(1)
      }
    }
    expect(singleBoardPlatforms).toBeGreaterThan(0)
    expect(seen.size).toBe(activeSources.length)
  })

  it('keeps authorization-gated boards unavailable with zero items', () => {
    const livePath = join(root, 'public/data/live.json')
    if (!existsSync(livePath)) return
    const live = JSON.parse(readFileSync(livePath, 'utf8')) as { feeds: Record<string, { items?: unknown[]; health?: string }> }
    const youtube = groups.find(group => group.id === 'youtube')
    expect(youtube, 'youtube group').toBeTruthy()
    expect(youtube?.boards.length).toBe(new Set(youtube?.boards.map(board => board.sourceId)).size)
    for (const board of youtube?.boards ?? []) {
      const feed = live.feeds[board.sourceId]
      expect(feed, `live snapshot must include ${board.sourceId} as unavailable, not omit it`).toBeTruthy()
      expect(feed?.items?.length ?? 0, `${board.sourceId} must not fabricate items without authorization`).toBe(0)
      expect(feed?.health, `${board.sourceId} must report unavailable`).toBe('unavailable')
    }
    expect(activeSources.some(source => metaOf(source.id).platformId === 'instagram'), 'Instagram has no authorized feed and must not get a fabricated board').toBe(false)
  })
})

describe('reviewer: taxonomy contract — dynamic catalog and platform directory', () => {
  it('derives the default home board list from the catalog, not fixed platform or board counts', () => {
    const dashboard = read('src/dashboard.tsx')
    expect(dashboard).toContain('catalog.length')
    expect(dashboard).toContain('platformGroups.length')
    const hardcoded = srcFiles.filter(path => {
      const text = read(path)
      return /\b(117|145|81)\b[\s\S]{0,12}(个)?\s*(平台|board|来源)/i.test(text)
    })
    expect(hardcoded, `hardcoded platform/board counts in ${hardcoded.join(', ')}`).toEqual([])
  })

  it('groups a dynamic fixture of multiple and single board platforms without inflation', () => {
    const fixtureIds = [
      'bbc', 'bbc-sport',
      'weibo', 'weibo-sports',
      'douyin',
      'bilibili-hot-search', 'bilibili-ranking',
      'youtube-us', 'youtube-gb',
    ].filter(id => activeIds.includes(id))
    const fixture = activeSources.filter(source => fixtureIds.includes(source.id))
    expect(fixture.length, 'fixture ids must all exist in the active catalog').toBe(fixtureIds.length)

    const fixtureGroups = getPlatformGroups(fixture)
    expect(fixtureGroups.flatMap(group => group.boards)).toHaveLength(fixture.length)
    const bbc = fixtureGroups.find(group => group.id === 'bbc')
    const douyin = fixtureGroups.find(group => group.id === 'douyin')
    const youtube = fixtureGroups.find(group => group.id === 'youtube')
    expect(bbc?.boards.length).toBe(2)
    expect(douyin?.boards.length).toBe(1)
    expect(youtube?.boards.length).toBe(2)
    expect(fixtureGroups.filter(group => group.boards.length > 1).length, 'fixture must exercise multiple multi-board platforms').toBeGreaterThanOrEqual(3)
    expect(fixtureGroups.filter(group => group.boards.length === 1).length, 'fixture must exercise a single-board platform').toBeGreaterThan(0)

    const statusText = read('src/components/dashboard/platform-status.ts')
    expect(statusText).toMatch(/export function buildPlatformDirectory/)
    expect(statusText).toMatch(/export function summarizePlatform/)
    const dialog = read('src/components/dashboard/PlatformDirectoryDialog.tsx')
    expect(dialog).toMatch(/filterPlatformDirectory\(directory/)
    expect(dialog).toContain('id="platform-search-input"')
  })

  it('searches the platform directory by visible name, section and kind', () => {
    const filterText = read('src/components/dashboard/filter.ts')
    expect(filterText).toMatch(/export function filterPlatformDirectory\(/)
    expect(filterText).toMatch(/query/)
    expect(filterText).toMatch(/section/)
    expect(filterText).toMatch(/kind/)
    const sportsPlatforms = new Set(
      activeSources.filter(source => metaOf(source.id).section === 'sports').map(source => metaOf(source.id).platformId),
    )
    expect(sportsPlatforms.size, '体育 section 必须有可展开的平台').toBeGreaterThan(0)
    expect(sportsPlatforms.has('douyin'), '抖音是社媒，不应出现在体育筛选').toBe(false)
    const socialPlatforms = new Set(
      activeSources.filter(source => metaOf(source.id).platformId === 'douyin').map(source => metaOf(source.id).platformId),
    )
    expect(socialPlatforms.size, '社媒筛选必须包含抖音平台').toBe(1)
  })

  it('keeps section counts equal to the sum of their cards', () => {
    const filterText = read('src/components/dashboard/filter.ts')
    expect(filterText).toMatch(/export function cardsForSection/)
    expect(filterText).toMatch(/section === 'all' \? \[\.\.\.cards\] : cards\.filter\(card => card\.meta\.section === section\)/)
    const counts = sectionIds.map(section => activeSources.filter(source => metaOf(source.id).section === section).length)
    expect(counts.reduce((total, count) => total + count, 0)).toBe(activeSources.length)
    for (const section of sectionIds) {
      expect(counts[sectionIds.indexOf(section)]).toBe(activeSources.filter(source => metaOf(source.id).section === section).length)
    }
  })
})

describe('reviewer: taxonomy contract — local push center and reader', () => {
  it('never asks for notification permission', () => {
    const offenders = srcFiles.filter(path => /Notification\s*\.\s*requestPermission/.test(read(path)))
    expect(offenders, `notification permission requests in ${offenders.join(', ')}`).toEqual([])
  })

  it('keeps the email digest dialog out of the reachable dashboard', () => {
    const dashboard = read('src/dashboard.tsx')
    expect(dashboard.includes('DigestDialog'), '邮箱简报不属于当前范围，不得挂载到 dashboard').toBe(false)
  })

  it('ships a push center that persists locally and previews the current snapshot', () => {
    const pushFiles = srcFiles.filter(path => read(path).includes('推送'))
    expect(pushFiles.length, 'a local 推送中心 entry is required').toBeGreaterThan(0)
    const localOnly = pushFiles.filter(path => /localStorage|useStoredValue/.test(read(path)))
    expect(localOnly.length, 'the push center must persist with localStorage only').toBeGreaterThan(0)
    const networkPush = pushFiles.filter(path => /fetch\(\s*['"`]\/api\/(?:digest|push|notify|email)/.test(read(path)))
    expect(networkPush, `push center must not call a mail/notification API: ${networkPush.join(', ')}`).toEqual([])
  })

  it('opens articles in a dialog without faking video playback', () => {
    const drawer = read('src/components/dashboard/ArticleDrawer.tsx')
    expect(drawer).toContain('<dialog')
    expect(drawer).toContain('/api/article')
    expect(drawer).toMatch(/previousFocus|focus\(/)
    expect(drawer).toMatch(/role="alert"/)
    expect(drawer.includes('<video'), 'video boards must not fake playback').toBe(false)
    expect(drawer.includes('autoPlay'), 'video boards must not autoplay a fabricated embed').toBe(false)
    expect(drawer.includes('<iframe'), 'no unauthorized embed is allowed in the reader').toBe(false)
  })

  it('keeps ArticleDrawer error states explicit when the article API is absent', () => {
    const drawer = read('src/components/dashboard/ArticleDrawer.tsx')
    expect(drawer).toMatch(/article-error/)
    expect(drawer).toMatch(/无法|失败|错误|不可用/)
  })
})