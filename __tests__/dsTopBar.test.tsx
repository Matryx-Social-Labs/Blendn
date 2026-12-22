/*
 * <TopBar> (guidelines/components/TopBar.html): no bar at rest; the bar glass
 * mounted behind once scrolled (glass never fades, §5.2); a condensed 17 pt
 * centred title; glass circles on the right; the Save pill; and the
 * accessibility matrix.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, Dimensions, Platform, StyleSheet } from 'react-native'

import { TopBar } from '../components/ds/TopBar'
import { COLOR, FONT_FAMILY, MATERIAL, MAX_FONT_SCALE, RADIUS, SIZE, SPACE, TYPE } from '../lib/design/tokens'
import { H } from '../lib/haptics'
import { AX_XXXL, uncapped } from './helpers/ax'

const window = Dimensions.get('window')
const atScale = (fontScale: number) => act(async () => Dimensions.set({ window: { ...window, fontScale }, screen: { ...window, fontScale } }))
afterEach(() => Dimensions.set({ window, screen: window }))

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('expo-glass-effect', () => {
  const { View } = jest.requireActual('react-native')
  return {
    GlassView: (props: object) => <View {...props} testID="glass" />,
    isGlassEffectAPIAvailable: jest.fn(() => true),
    isLiquidGlassAvailable: jest.fn(() => true),
  }
})
jest.mock('expo-blur', () => {
  const { View } = jest.requireActual('react-native')
  return { BlurView: (props: object) => <View testID="blur" {...props} /> }
})
jest.mock('expo-linear-gradient', () => {
  const { View } = jest.requireActual('react-native')
  return { LinearGradient: (props: object) => <View {...props} testID="gradient" /> }
})

const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)
const on = (os: 'ios' | 'android') => Object.defineProperty(Platform, 'OS', { value: os, configurable: true })

let haptics: Record<'select' | 'primary', jest.SpyInstance>
beforeEach(() => {
  on('ios')
  haptics = {
    select: jest.spyOn(H, 'select').mockImplementation(() => {}),
    primary: jest.spyOn(H, 'primary').mockImplementation(() => {}),
  }
})

const draw = (props: Partial<React.ComponentProps<typeof TopBar>> = {}) =>
  render(<TopBar title="Edit profile" onBack={jest.fn()} testID="top" {...props} />)

describe('<TopBar> row top (every frame: the back circle just under the safe-area top, `top: 62` under a 59 pt status bar)', () => {
  const INSET = 59 // the frame kit's status bar
  beforeEach(() => {
    jest.spyOn(jest.requireMock('react-native-safe-area-context'), 'useSafeAreaInsets').mockReturnValue({ top: INSET, bottom: 34, left: 0, right: 0 })
  })
  afterEach(() => jest.restoreAllMocks())

  it('the row starts 2 pt under the inset (a design exception for the frame’s 3), and the glass reaches 10 pt under the circle', async () => {
    await draw()
    const header = StyleSheet.flatten(screen.getByTestId('top').props.style)
    expect(header.paddingTop).toBe(INSET + 2)
    expect(header.paddingBottom).toBe(10)
  })

  it('the condensed title is centred on the circle row, which starts at the same place', async () => {
    await draw({ state: 'condensed' })
    expect(flat('top-condensed').top).toBe(INSET + 2)
    expect(flat('top-condensed').height).toBe(44)
  })
})

// D-070, the mock-ups' two pushed headers. A (`bl-header`, 11–21): the 44 hairline circle 24 in, the title 20/500 12 after
// it (x 80). B (06–10): the bare 24 chevron 24 in, the large title 28/36 under it, left-aligned.
describe('<TopBar> header patterns', () => {
  const title = () => StyleSheet.flatten(screen.getByRole('header', { name: 'Edit profile' }).props.style)

  it('A: 24 in, the hairline circle, the title in heading 20/28 at 500, 12 after the circle', async () => {
    await draw()
    expect(flat('top').paddingHorizontal).toBe(SPACE.xl)
    expect(flat('top-row').gap).toBe(SPACE.md)
    expect(screen.getByTestId('top-back-ring', { includeHiddenElements: true })).toBeTruthy()
    expect(title()).toMatchObject({ fontSize: 20, lineHeight: 28, fontFamily: FONT_FAMILY.brand[500] })
    expect(screen.queryByTestId('top-large')).toBeNull()
  })

  it('B: the bare chevron, its glyph on the 24 pt edge, and the large title 28/36 at 500 under the row', async () => {
    await draw({ large: true })
    expect(screen.queryByTestId('top-back-ring', { includeHiddenElements: true })).toBeNull()
    expect(flat('top-back')).toMatchObject({ width: SIZE.circleButtonSm, height: SIZE.circleButtonSm })
    // The 40 pt box is 8 wider than the 24 glyph on each side: pulled 8 left, the glyph lines up with the title.
    expect(flat('top-back-box').marginLeft).toBe(-SPACE.sm)
    expect(title()).toMatchObject({ fontSize: 28, lineHeight: 36, fontFamily: FONT_FAMILY.brand[500] })
    expect(flat('top-large').marginTop).toBe(SPACE.sm)
    // The title is not in the circle row (A's place for it).
    expect(within(screen.getByTestId('top-row')).queryByRole('header')).toBeNull()
  })

  // Mock-ups 06 (the ⋯, a bare 40 box at x 346 to 386) and 09 (Save, 72 × 40 at x 306 to 378): 01b items 17 and 17a.
  const action = { icon: 'ellipsis', label: 'More', onPress: jest.fn() } as const
  const box = (name: string) => screen.getByRole('button', { name })
  const boxStyle = (name: string) => StyleSheet.flatten(box(name).props.style)
  const reach = (name: string) => boxStyle(name).height + box(name).props.hitSlop.top + box(name).props.hitSlop.bottom

  it.each([['ios', 44], ['android', 48]] as const)('B on %s: the action and Save are 40 tall, so the row holds 40 and the title keeps its place; touch still reaches %i', async (os, target) => {
    on(os)
    await draw({ large: true, actions: [action], save: { onPress: jest.fn() } })
    expect(flat('top-row').minHeight).toBe(40)
    for (const name of ['More', 'Save']) {
      expect(boxStyle(name).height).toBe(40)
      expect(reach(name)).toBeGreaterThanOrEqual(target)
    }
  })

  it('B: an action is the bare glyph, its box 8 past the gutter as the chevron’s is', async () => {
    await draw({ large: true, actions: [action] })
    expect(boxStyle('More')).toMatchObject({ width: 40, height: 40 })
    expect(flat('top-right').marginRight).toBe(-SPACE.sm)
  })

  it('B: Save is the 12-cornered pill, at least 72 wide, its edge on the gutter even beside an action', async () => {
    await draw({ large: true, save: { onPress: jest.fn() } })
    expect(boxStyle('Save')).toMatchObject({ height: 40, borderRadius: RADIUS.control })
    expect(StyleSheet.flatten(box('Save').parent!.props.style).minWidth).toBe(72)
    expect(flat('top-right').marginRight).toBeUndefined()
    await draw({ large: true, actions: [action], save: { onPress: jest.fn() } })
    expect(flat('top-right').marginRight).toBeUndefined()
  })

  it.each([['ios', 44], ['android', 48]] as const)('A on %s keeps its %i pt circle and Save, on the gutter (control)', async (os, size) => {
    on(os)
    await draw({ actions: [action], save: { onPress: jest.fn() } })
    expect(flat('top-row').minHeight).toBe(size)
    expect(boxStyle('More')).toMatchObject({ width: size, height: size })
    expect(boxStyle('Save')).toMatchObject({ height: size, borderRadius: RADIUS.button })
    expect(flat('top-right').marginRight).toBeUndefined()
  })

  // 17b: they were centred on the 44 / 48 circle, 2 low on iOS and 4 on Android.
  it.each(['ios', 'android'] as const)('B, %s: the condensed title and the pager are centred on the 40 row', async (os) => {
    on(os)
    await draw({ large: true, state: 'condensed', progress: '2 of 5' })
    expect(flat('top-row').minHeight).toBe(40)
    expect(flat('top-condensed')).toMatchObject({ top: flat('top').paddingTop, height: 40 })
    expect(StyleSheet.flatten(screen.getByTestId('top-progress').parent!.props.style)).toMatchObject({ top: flat('top').paddingTop, height: 40 })
  })

  it.each([['ios', 44], ['android', 48]] as const)('A, %s: they stay centred on the %i circle (control)', async (os, circle) => {
    on(os)
    await draw({ state: 'condensed', progress: '2 of 5' })
    expect(flat('top-row').minHeight).toBe(circle)
    expect(flat('top-condensed')).toMatchObject({ top: flat('top').paddingTop, height: circle })
    expect(StyleSheet.flatten(screen.getByTestId('top-progress').parent!.props.style)).toMatchObject({ top: flat('top').paddingTop, height: circle })
  })

  it('B condensed: the large title gives way to the centred one, as A does', async () => {
    await draw({ large: true, state: 'condensed' })
    expect(screen.queryByTestId('top-large')).toBeNull()
    expect(screen.getByTestId('top-condensed')).toBeTruthy()
  })
})

describe('<TopBar>', () => {
  it('at rest: no bar, a back circle and the title as a heading', async () => {
    await draw()
    expect(screen.queryByTestId('top-bar')).toBeNull()
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy()
    const title = screen.getByRole('header', { name: 'Edit profile' })
    expect(StyleSheet.flatten(title.props.style)).toMatchObject({ fontSize: TYPE.heading.fontSize, color: COLOR.textPrimary })
  })

  it('back is silent and calls back', async () => {
    const onBack = jest.fn()
    await draw({ onBack })
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(haptics.select).not.toHaveBeenCalled()
    expect(haptics.primary).not.toHaveBeenCalled()
  })

  it('scrolled: the bar glass tier is mounted behind, never faded', async () => {
    await draw({ state: 'scrolled' })
    expect(screen.getByTestId('top-bar')).toBeTruthy()
    expect(screen.getAllByTestId('glass').length).toBeGreaterThan(0)
    expect(flat('top-bar').opacity).toBeUndefined()
  })

  it('condensed: a 16 pt centred title in 500 (D-070: 400 and 500 only)', async () => {
    await draw({ state: 'condensed' })
    const title = StyleSheet.flatten(screen.getByRole('header', { name: 'Edit profile' }).props.style)
    expect(title).toMatchObject({ fontSize: TYPE.bodyStrong.fontSize, fontFamily: FONT_FAMILY.brand[500], textAlign: 'center' })
  })

  it('condensed: the centred title keeps clear of the wider side', async () => {
    await draw({ state: 'condensed', save: { onPress: jest.fn() } })
    await fireEvent(screen.getByTestId('top-right'), 'layout', { nativeEvent: { layout: { width: 100, height: 48, x: 0, y: 0 } } })
    // 24 in, the 100 pt Save, 12 to the title: the same on both sides, so the title stays centred.
    expect(flat('top-condensed')).toMatchObject({ left: 136, right: 136 })
  })

  it('Android: the arrow back, and the solid bar once scrolled', async () => {
    on('android')
    await draw({ state: 'scrolled' })
    expect(screen.queryByTestId('glass')).toBeNull()
    expect(screen.getByTestId('top-bar')).toBeTruthy()
  })

  it('right actions are glass circles named by what they do', async () => {
    const onPress = jest.fn()
    await draw({ actions: [{ icon: 'user-plus', label: 'Add a friend', onPress }] })
    await fireEvent.press(screen.getByRole('button', { name: 'Add a friend' }))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('Save is the gradient pill with H.primary on press-in; saving reads busy', async () => {
    const onSave = jest.fn()
    await draw({ save: { onPress: onSave } })
    const save = screen.getByRole('button', { name: 'Save' })
    await fireEvent(save, 'pressIn')
    await fireEvent.press(save)
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(haptics.primary).toHaveBeenCalledTimes(1)
    await draw({ save: { onPress: onSave, saving: true } })
    expect(screen.getByRole('button', { name: 'Save' }).props.accessibilityState).toMatchObject({ busy: true })
  })

  it('the title caps at 1.3× and truncates; the sub line stops at the meta cap in two lines, so it never runs under the content (B-R4, C4, P2)', async () => {
    await draw({ title: 'Nebula', sub: '4 people · 2 here now' })
    const title = screen.getByText('Nebula')
    expect(title.props.maxFontSizeMultiplier).toBe(1.3)
    expect(title.props.numberOfLines).toBe(1)
    const sub = screen.getByText('4 people · 2 here now')
    expect(sub.props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.meta)
    expect(sub.props.numberOfLines).toBe(2)
    expect(StyleSheet.flatten(sub.props.style).color).toBe(COLOR.textSecondary)
  })

  it('the sub’s leading count is set in Geist Mono, the words after it in the sans ("60 waiting")', async () => {
    await draw({ title: 'Requests', sub: '60 waiting' })
    expect(StyleSheet.flatten(screen.getByText('60').props.style)).toMatchObject({ fontFamily: FONT_FAMILY.mono[500], fontVariant: ['tabular-nums'] })
    expect(StyleSheet.flatten(screen.getByText('60 waiting').props.style).fontFamily).toBe(TYPE.meta.fontFamily)
    await draw({ title: 'Friends', sub: '1,002 friends' })
    expect(screen.getByText('1,002')).toBeTruthy()
    // No count, no mono run: the line is one string. A count must be a whole word ("90s Night" is a title).
    for (const sub of ['Offering and looking', '90s Night']) {
      await draw({ title: 'Board', sub })
      expect(screen.getByText(sub).children.every((c) => typeof c === 'string')).toBe(true)
    }
  })

  it('at AX XXXL nothing in the bar is uncapped', async () => {
    await atScale(AX_XXXL)
    await draw({ title: 'Requests', sub: '60 waiting', progress: '2 of 5', actions: [{ icon: 'search', label: 'Search', onPress: jest.fn() }] })
    expect(uncapped(screen.toJSON())).toEqual([])
  })

  it('Increase Contrast: the 50% hairline under the scrolled bar', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await draw({ state: 'scrolled' })
    await act(async () => {})
    expect(flat('top-bar-contrast')).toMatchObject({ backgroundColor: MATERIAL.hairlineIncreaseContrast })
  })
})

describe('the Save pill’s height is the circle’s', () => {
  it.each([['ios', 44], ['android', 48]] as const)('%s: %i pt, level with the circle beside it', async (os, height) => {
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true })
    await draw({ save: { onPress: jest.fn() }, testID: 'bar' })
    const style = StyleSheet.flatten(screen.getByRole('button', { name: 'Save' }).props.style)
    expect(style.height).toBe(height)
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true })
  })
})

describe('progress: where you are in a short run of steps (Rate)', () => {
  it('is Geist Mono 13/20 at textSecondary, centred in the circle row (Flow 4 `.pg3`), read as "Step 2 of 5", its growth capped', async () => {
    await draw({ progress: '2 of 5', testID: 'bar' })
    const text = screen.getByTestId('bar-progress')
    expect(text.props.children).toBe('2 of 5')
    expect(text.props.accessibilityLabel).toBe('Step 2 of 5')
    expect(text.props.maxFontSizeMultiplier).toBeDefined()
    const style = StyleSheet.flatten(text.props.style)
    expect(style).toMatchObject({ fontFamily: FONT_FAMILY.mono[500], fontSize: 13, lineHeight: TYPE.meta.lineHeight, color: COLOR.textSecondary, textAlign: 'center' })
    // Not in the actions' column at the right: its own layer over the row, so it is centred whatever is beside it.
    expect(within(screen.getByTestId('bar-right')).queryByTestId('bar-progress')).toBeNull()
  })

  it('is not drawn when there is none', async () => {
    await draw({ testID: 'bar' })
    expect(screen.queryByTestId('bar-progress')).toBeNull()
  })

  it('beside actions, still centred: the actions keep the right and the pager its own layer', async () => {
    await draw({ progress: '1 of 3', actions: [{ icon: 'share', label: 'Share', onPress: () => {} }], testID: 'bar' })
    expect(within(screen.getByTestId('bar-right')).getByRole('button', { name: 'Share' })).toBeTruthy()
    expect(within(screen.getByTestId('bar-right')).queryByTestId('bar-progress')).toBeNull()
    expect(screen.getByTestId('bar-progress')).toBeTruthy()
  })
})

describe('subLines (Lobby, L-A: the event under "Lobby" is one line, ellipsized)', () => {
  const long = 'Kerala Design Festival 2026: Late Night Print Fair, Riso Workshop & Closing Party Edition'
  it('draws the sub in one line when asked; the default stays two (control)', async () => {
    await render(<TopBar title="Lobby" sub={long} subLines={1} onBack={() => {}} />)
    expect(screen.getByText(long).props.numberOfLines).toBe(1)
    await render(<TopBar title="Lobby" sub={long} onBack={() => {}} />)
    expect(screen.getByText(long).props.numberOfLines).toBe(2)
  })
})

// SCRUM-1059 A: at the large sizes a title and a two-line sub make a block far taller than the circle; centred, the back
// circle floats mid-block. It sits level with the title instead: the row is top-aligned and the title line is centred on
// the circle. Default text keeps today's centred row.
describe('the back circle level with the title at the large sizes (SCRUM-1059 A)', () => {
  it.each([['ios', 44], ['android', 48]] as const)('%s: top-aligned, the title line centred on the %i pt circle; default stays centred (control)', async (os, circle) => {
    on(os)
    try {
      await atScale(1) // the jest Dimensions mock defaults to fontScale 2
      await draw({ title: 'Message requests', sub: '12,480 waiting' })
      expect(flat('top-row').alignItems).toBe('center')
      expect(flat('top-titles').paddingTop ?? 0).toBe(0)
      await atScale(AX_XXXL)
      expect(flat('top-row').alignItems).toBe('flex-start')
      // The title is capped at 1.3×: a 33.8 pt line on the 26 pt heading.
      expect(flat('top-titles').paddingTop).toBeCloseTo((circle - TYPE.heading.lineHeight * 1.3) / 2, 5)
    } finally {
      on('ios')
    }
  })
})
