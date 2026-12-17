import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { projectDir } from '../../shared/dir'

const iconAssetsPath = '../../src/components/dashboard/icon-assets'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getModule = async (): Promise<any> => import(/* @vite-ignore */ iconAssetsPath)

describe('local platform icons', () => {
  it('declares every shipped PNG and SVG asset exactly once', async () => {
    const { PNG_ICON_ASSETS, SVG_ICON_ASSETS } = await getModule()
    const directory = join(projectDir, 'public', 'icons')
    const onDisk = readdirSync(directory)
    const pngs = onDisk.filter(file => file.endsWith('.png')).map(file => file.slice(0, -4)).sort()
    const svgs = onDisk.filter(file => file.endsWith('.svg')).map(file => file.slice(0, -4)).sort()

    expect([...PNG_ICON_ASSETS].sort()).toEqual(pngs)
    expect([...SVG_ICON_ASSETS].sort()).toEqual(svgs)
    expect([...PNG_ICON_ASSETS].filter(name => SVG_ICON_ASSETS.has(name))).toEqual([])
  })
})
