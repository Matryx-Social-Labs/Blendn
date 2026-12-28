/**
 * The pinned bar, from the TopBar page and every frame (a 59 pt status bar, circles at `top: 62`, glass to 116, a page at
 * 124): the circle row starts 2 pt under the safe-area top (a design exception: the nearest scale value to the frame's 3),
 * the glass reaches 10 pt under the circle, a page starts 8 pt below that.
 */
import { act, renderHook } from '@testing-library/react-native'
import { Platform, type LayoutChangeEvent } from 'react-native'

import { BAR_BOTTOM, BAR_TOP_GAP, barCircleBottom, barHeight, barTop } from '../lib/barGeometry'
import { topBarHeight, useTopBarOverlay } from '../lib/useTopBarState'

const mockInsets = { top: 62, bottom: 34, left: 0, right: 0 }
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => mockInsets }))
afterEach(() => jest.restoreAllMocks())

it('the row starts 2 pt under the inset: off the edge, never the old 8', () => {
  expect(BAR_TOP_GAP).toBe(2)
  expect(barTop(59)).toBe(61)
  // A device with no inset at all (a notch-less Android) still gets a small gap.
  expect(barTop(0)).toBe(2)
})

it('is the frame’s 115 under a 59 pt status bar (116 in the kit), and its page starts at 123 (124)', () => {
  expect(topBarHeight(59, false)).toBe(115)
  expect(topBarHeight(59, false) + 8).toBe(123)
  expect(BAR_BOTTOM).toBe(10)
})

it('Android: the 48 dp circle', () => {
  expect(topBarHeight(24, true)).toBe(24 + 2 + 48 + 10)
  expect(barHeight(59, true)).toBe(59 + 2 + 48 + 10)
})

it('the circles end a circle below the row’s top (the Me column and the hero’s pips are measured from here)', () => {
  expect(barCircleBottom(59, false)).toBe(105)
  expect(barCircleBottom(59, false) + 18).toBe(123)
})

// 01b item 14, header pattern B (mock-ups 06–10, under a 62 pt status bar): the chevron's 40 at y 64, the title's 36 at 112, the
// first row at 160.
describe('useTopBarOverlay under <TopBar large>', () => {
  const layout = (height: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width: 402, height } } }) as LayoutChangeEvent

  it.each(['ios', 'android'] as const)('%s: the first frame already has the title’s room, and the page starts 12 under it', async (os) => {
    jest.replaceProperty(Platform, 'OS', os)
    const { result } = await renderHook(() => useTopBarOverlay({ large: true }))
    expect(result.current.indicatorTop).toBe(62 + 2 + 40 + 8 + 36 + 10)
    expect(result.current.contentTop).toBe(160)
  })

  it('a bar grown by large text pushes the page down with it, still 12 under the title', async () => {
    const { result } = await renderHook(() => useTopBarOverlay({ large: true }))
    await act(async () => result.current.onBarLayout(layout(200)))
    expect(result.current.indicatorTop).toBe(200)
    expect(result.current.contentTop).toBe(202)
  })

  it('without it the page starts where it did, 8 under the bar (control)', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios')
    const { result } = await renderHook(() => useTopBarOverlay())
    expect(result.current.indicatorTop).toBe(topBarHeight(62, false))
    expect(result.current.contentTop).toBe(topBarHeight(62, false) + 8)
    await act(async () => result.current.onBarLayout(layout(200)))
    expect(result.current.contentTop).toBe(208)
  })
})

// SCRUM-1059 A: the hook measures the bar, so every screen that pins one must hand it the bar's layout. A screen that
// forgets keeps the fixed top, and its content runs under a bar grown by the largest text.
describe('every pinned TopBar is measured by useTopBarOverlay', () => {
  const fs = require('fs') as typeof import('fs')
  const nodePath = require('path') as typeof import('path')
  const root = nodePath.join(__dirname, '..')
  const walk = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(nodePath.join(dir, d.name)) : /\.tsx?$/.test(d.name) ? [nodePath.join(dir, d.name)] : []))
  const callers = [...walk(nodePath.join(root, 'app')), ...walk(nodePath.join(root, 'components'))].filter((f) => fs.readFileSync(f, 'utf8').match(/= useTopBarOverlay\(/))

  // 12 since Manage (app/plus-manage.tsx) went with Blend'n+ (launch gate 5); 14 with Edit profile and Edit about you (SCRUM-1602).
  it('finds the 14 screens', () => {
    expect(callers.length).toBe(14)
  })

  it.each(callers.map((f) => [nodePath.relative(root, f), f]))('%s hands the bar its layout and keeps no local copy', (_, f) => {
    const src = fs.readFileSync(f, 'utf8')
    expect(src).toContain('onLayout={bar.onBarLayout}')
    expect(src).not.toMatch(/barDrawn/)
  })
})
