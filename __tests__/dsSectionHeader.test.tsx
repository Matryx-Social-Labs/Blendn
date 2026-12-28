/*
 * <SectionHeader> (guidelines/components/SectionHeader.html): the heading at
 * 20, an optional count in Satoshi 14/20 at textTertiary, 8 after the title,
 * and at the right a text action in 500 14 at textSecondary (mock-ups 05, 28,
 * 35, 36; D-070) or a built slot; an optional caption under it.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, Dimensions, Platform, StyleSheet, Text } from 'react-native'

import { CONTROL_FONT_CAP, font, HueProvider, SELECTION } from '../components/ds/shared'
import { SectionHeader } from '../components/ds/SectionHeader'
import { androidSpToDp } from '../lib/design/androidFontScale'
import { COLOR, FONT_FAMILY, MAX_FONT_SCALE, SIZE, TYPE } from '../lib/design/tokens'
import { H } from '../lib/haptics'
import { OPACITY } from '../lib/theme'

// The jest preset starts at fontScale 2, an accessibility size (AX_FONT_SCALE): these tests are the default size's layout.
// The accessibility sizes are __tests__/axTextSize.test.tsx's.
const defaultWindow = Dimensions.get('window')
beforeEach(() => Dimensions.set({ window: { ...defaultWindow, fontScale: 1 }, screen: { ...defaultWindow, fontScale: 1 } }))
afterAll(() => Dimensions.set({ window: defaultWindow, screen: defaultWindow }))

const style = (t: string) => StyleSheet.flatten(screen.getByText(t, { includeHiddenElements: true }).props.style)
const on = (os: 'ios' | 'android') => Object.defineProperty(Platform, 'OS', { value: os, configurable: true })

beforeEach(() => on('ios'))

it('the title is heading 20, white, and never ellipsized beside a slot: it holds its width and may take two lines', async () => {
  await render(<SectionHeader title="People you might have missed tonight" action={{ label: 'See all', onPress: jest.fn() }} testID="h" />)
  const title = screen.getByText('People you might have missed tonight', { includeHiddenElements: true })
  expect(StyleSheet.flatten(title.props.style)).toMatchObject({ fontFamily: TYPE.heading.fontFamily, fontSize: TYPE.heading.fontSize, color: COLOR.textPrimary, flexShrink: 0 })
  expect(title.props.numberOfLines).toBe(2)
})

it('the row wraps: the title’s side holds its size (capped at the row), the slot yields and rides to the right edge (audit D4)', async () => {
  await render(<SectionHeader title="Crews here" right={<Text>chip</Text>} testID="h" />)
  const row = StyleSheet.flatten(screen.getByTestId('h').props.style)
  expect(row).toMatchObject({ flexWrap: 'wrap', justifyContent: 'space-between' })
  const left = StyleSheet.flatten(screen.getByRole('header').props.style)
  expect(left).toMatchObject({ flexShrink: 0, maxWidth: '100%' })
  const slot = StyleSheet.flatten(screen.getByText('chip').parent?.props.style)
  expect(slot).toMatchObject({ flexShrink: 1, minWidth: 0, marginLeft: 'auto' })
})

it('the count is the number alone, Satoshi 14/20 at 400, tabular, at textTertiary, 8 after the title; the heading reads "{title}, {N}"', async () => {
  await render(<SectionHeader title="Everyone here" count={14} />)
  expect(style('14')).toMatchObject({ fontFamily: FONT_FAMILY.brand[400], fontSize: 14, lineHeight: 20, color: COLOR.textTertiary, fontVariant: ['tabular-nums'] })
  expect(screen.queryByText('·', { includeHiddenElements: true })).toBeNull()
  const left = StyleSheet.flatten(screen.getByRole('header').props.style)
  expect(left.gap + style('14').marginLeft).toBe(8)
  expect(screen.getByText('14').props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.meta)
  expect(screen.getByRole('header', { name: 'Everyone here, 14' })).toBeTruthy()
})

describe('countStyle="lit"', () => {
  const lit = (count: number, hue: 'ember' | 'rose' | 'violet' = 'rose') =>
    render(
      <HueProvider value={hue}>
        <SectionHeader title="Waiting on you" count={count} countStyle="lit" testID="h" />
      </HueProvider>
    )

  it.each(['ember', 'rose', 'violet'] as const)('draws the count as a 22 pt capsule in the %s fill with its 1 pt edge, the number white in Geist Mono 700', async (hue) => {
    await lit(3, hue)
    expect(StyleSheet.flatten(screen.getByTestId('h-count').props.style)).toMatchObject({
      minHeight: 22,
      minWidth: 22,
      borderWidth: 1,
      backgroundColor: SELECTION[hue].fill,
      borderColor: SELECTION[hue].edge,
    })
    expect(style('3')).toMatchObject({ fontFamily: FONT_FAMILY.mono[700], fontSize: 12, lineHeight: 16, color: COLOR.textPrimary, fontVariant: ['tabular-nums'] })
  })

  it('has no “·”, and the reader still hears “Waiting on you, 3”', async () => {
    await lit(3)
    expect(screen.queryByText('·', { includeHiddenElements: true })).toBeNull()
    expect(screen.getByRole('header', { name: 'Waiting on you, 3' })).toBeTruthy()
  })

  it('keeps its own 4 pt after the title: only the plain count moved to 8 (control)', async () => {
    await lit(3)
    expect(StyleSheet.flatten(screen.getByRole('header').props.style).gap).toBe(4)
    expect(StyleSheet.flatten(screen.getByTestId('h-count').props.style).marginLeft).toBeUndefined()
  })

  it('one digit fits the 22 as a circle: 6 a side, the edge and a ~7.5 pt mono digit stay inside it', async () => {
    await lit(3)
    const capsule = StyleSheet.flatten(screen.getByTestId('h-count').props.style)
    expect(capsule.paddingHorizontal).toBe(6)
    const DIGIT = 7.5
    expect(2 * capsule.paddingHorizontal + 2 * capsule.borderWidth + DIGIT).toBeLessThanOrEqual(capsule.minWidth)
  })

  it('a three-digit count grows the capsule rather than clipping it', async () => {
    await lit(128)
    expect(StyleSheet.flatten(screen.getByTestId('h-count').props.style).minWidth).toBe(22)
    expect(StyleSheet.flatten(screen.getByTestId('h-count').props.style).width).toBeUndefined()
    expect(style('128')).toBeTruthy()
  })

  it('without a count there is no capsule; plain is the default', async () => {
    await render(<SectionHeader title="Everyone here" count={14} countStyle="plain" testID="h" />)
    expect(screen.queryByTestId('h-count')).toBeNull()
    expect(style('14').color).toBe(COLOR.textTertiary)
  })
})

it('the action is its own button, 500 14 at textSecondary, silent, reaching the 44 pt target', async () => {
  const onPress = jest.fn()
  const haptics = Object.keys(H).map((k) => jest.spyOn(H, k as keyof typeof H).mockImplementation(() => {}))
  await render(<SectionHeader title="Tonight" action={{ label: 'See all', onPress }} testID="h" />)
  expect(style('See all')).toMatchObject({ fontFamily: FONT_FAMILY.brand[500], fontSize: TYPE.meta.fontSize, color: COLOR.textSecondary })
  const button = screen.getByRole('button', { name: 'See all' })
  await fireEvent.press(button)
  expect(onPress).toHaveBeenCalledTimes(1)
  for (const spy of haptics) expect(spy).not.toHaveBeenCalled()
  const slop = screen.getByTestId('h-action').props.hitSlop
  expect(TYPE.meta.lineHeight + slop.top + slop.bottom).toBeGreaterThanOrEqual(SIZE.targetIos)
  on('android')
  await render(<SectionHeader title="Tonight" action={{ label: 'See all', onPress }} testID="h" />)
  const a = screen.getByTestId('h-action').props.hitSlop
  expect(TYPE.meta.lineHeight + a.top + a.bottom).toBeGreaterThanOrEqual(SIZE.targetAndroid)
})

it('a short action (“Edit”) is still a 44 / 48 pt wide target, and a keyboard focus rings it', async () => {
  await render(<SectionHeader title="Interests" action={{ label: 'Edit', onPress: jest.fn() }} testID="h" />)
  expect(StyleSheet.flatten(screen.getByTestId('h-action').props.style).minWidth).toBe(SIZE.targetIos)
  await fireEvent(screen.getByTestId('h-action'), 'focus')
  expect(screen.getByTestId('h-action-focus', { includeHiddenElements: true })).toBeTruthy()
  on('android')
  await render(<SectionHeader title="Interests" action={{ label: 'Edit', onPress: jest.fn() }} testID="h" />)
  expect(StyleSheet.flatten(screen.getByTestId('h-action').props.style).minWidth).toBe(SIZE.targetAndroid)
})

it('a busy action is 45%, disabled and says so', async () => {
  const onPress = jest.fn()
  await render(<SectionHeader title="Interests" action={{ label: 'Saving…', onPress, busy: true }} testID="h" />)
  const button = screen.getByTestId('h-action')
  expect(StyleSheet.flatten(button.props.style).opacity).toBe(OPACITY.disabled)
  expect(button.props.accessibilityState).toMatchObject({ disabled: true, busy: true })
  await fireEvent.press(button)
  expect(onPress).not.toHaveBeenCalled()
})

it('takes a live dot, a caption under it and a built right slot', async () => {
  await render(
    <SectionHeader title="Live now" live caption="Select all that apply to you — up to three." right={<Text>Liking as</Text>} testID="h" />
  )
  expect(StyleSheet.flatten(screen.getByTestId('h-live', { includeHiddenElements: true }).props.style).backgroundColor).toBe(COLOR.live)
  expect(style('Select all that apply to you — up to three.')).toMatchObject({ fontSize: TYPE.meta.fontSize, color: COLOR.textSecondary })
  expect(screen.getByText('Liking as')).toBeTruthy()
  expect(StyleSheet.flatten(screen.getByTestId('h').props.style).alignItems).toBe('center')
})

it('Bold Text steps the title to 900 and the action to 900', async () => {
  jest.spyOn(AccessibilityInfo, 'isBoldTextEnabled').mockResolvedValue(true)
  await render(<SectionHeader title="Tonight" action={{ label: 'See all', onPress: jest.fn() }} />)
  await act(async () => {})
  expect(style('Tonight').fontFamily).toBe(FONT_FAMILY.brand[700])
  expect(style('See all').fontFamily).toBe(FONT_FAMILY.brand[700])
})

it('the action is a control: it stops at the control cap, so "Nights out" and "See all" never run together at AX (You hand-off 1)', async () => {
  await render(<SectionHeader title="Nights out" action={{ label: 'See all', onPress: jest.fn() }} />)
  expect(screen.getByText('See all').props.maxFontSizeMultiplier).toBe(CONTROL_FONT_CAP)
})

it('a count that is a floor prints "N+" and is heard the same (BAR-10), plain or lit', async () => {
  await render(<SectionHeader title="Tonight" count={50} more testID="h" />)
  expect(screen.getByText('50+')).toBeTruthy()
  expect(screen.getByRole('header').props.accessibilityLabel).toBe('Tonight, 50+')
  await render(<SectionHeader title="Waiting" count={1204} more countStyle="lit" testID="l" />)
  // Compact on screen past 999 (owner 2026-11-05); the floor keeps its plus.
  expect(screen.getByText('1.2k+')).toBeTruthy()
  await render(<SectionHeader title="Exact" count={7} testID="e" />)
  expect(screen.getByText('7')).toBeTruthy()
})

// D-070: the mock-ups' quiet list label (`ul-label` on 03, 04, 06, 07, 08, 10): 14/20 at 500 in textTertiary, 24 above and 8
// below, sentence case as written. The 20 pt heading stays the default (control).
describe('<SectionHeader variant="label">', () => {
  // Bold Text off: an earlier test turned it on, and its answer is cached until this render's query settles.
  beforeEach(() => jest.spyOn(AccessibilityInfo, 'isBoldTextEnabled').mockResolvedValue(false))
  const draw = async (ui: React.ReactElement) => {
    await render(ui)
    await act(async () => {})
  }
  it('is the section label: 14/20/500 in textTertiary, 24 above and 8 below, read as a heading', async () => {
    await draw(<SectionHeader variant="label" title="Privacy & safety" testID="h" />)
    expect(style('Privacy & safety')).toMatchObject({ fontSize: 14, lineHeight: 20, fontFamily: FONT_FAMILY.brand[500], color: COLOR.textTertiary })
    expect(StyleSheet.flatten(screen.getByTestId('h-block').props.style)).toMatchObject({ paddingTop: 24, paddingBottom: 8 })
    expect(screen.getByRole('header', { name: 'Privacy & safety' })).toBeTruthy()
    expect(screen.getByText('Privacy & safety').props.maxFontSizeMultiplier).toBe(2)
  })

  it('its count sits in the same quiet type, "· N" as before: item 15 changed the heading only (control)', async () => {
    await draw(<SectionHeader variant="label" title="Past" count={12} testID="h" />)
    expect(style('·')).toMatchObject({ fontSize: 14, color: COLOR.textTertiary })
    expect(style('12').marginLeft).toBeUndefined()
    expect(style('12')).toMatchObject({ fontSize: 14, color: COLOR.textTertiary })
    expect(screen.getByRole('header', { name: 'Past, 12' })).toBeTruthy()
  })

  it('the default is still the 20 pt heading in white, with no label padding (control)', async () => {
    await draw(<SectionHeader title="Privacy & safety" testID="h" />)
    expect(style('Privacy & safety')).toMatchObject({ fontSize: TYPE.heading.fontSize, color: COLOR.textPrimary })
    expect(StyleSheet.flatten(screen.getByTestId('h-block').props.style).paddingTop).toBeUndefined()
  })
})

describe('Android 14+ past the default size: the 20 pt heading keeps the foot of its y, g and p (01b item 30, SCRUM-1109)', () => {
  const was = { OS: Platform.OS, Version: Platform.Version }
  const phone = (OS: string, Version: number, fontScale: number) => {
    Object.defineProperty(Platform, 'OS', { value: OS, configurable: true })
    Object.defineProperty(Platform, 'Version', { value: Version, configurable: true })
    Dimensions.set({ window: { ...defaultWindow, fontScale }, screen: { ...defaultWindow, fontScale } })
  }
  afterEach(() => phone(was.OS, was.Version as number, 1))

  it.each([1.3, 1.5, 1.8, 2])('at %s the line is drawn as many times the letters as the role’s own', async (scale) => {
    phone('android', 34, scale)
    await render(<SectionHeader title="Any day" testID="h" />)
    const { fontSize, lineHeight } = style('Any day')
    expect(fontSize).toBe(TYPE.heading.fontSize)
    expect(androidSpToDp(lineHeight, scale) / androidSpToDp(fontSize, scale)).toBeCloseTo(TYPE.heading.lineHeight / TYPE.heading.fontSize)
  })

  it.each([
    ['the default size', 'android', 34, 1],
    ['Android 13', 'android', 33, 2],
    ['an iPhone', 'ios', 27, 2],
  ])('%s keeps the role’s line', async (_, os, version, scale) => {
    phone(os, version, scale)
    await render(<SectionHeader title="Any day" testID="h" />)
    expect(style('Any day').lineHeight).toBe(TYPE.heading.lineHeight)
  })

  it.each([1.3, 1.5, 1.8, 2])('the 32 pt display role too, at %s', (scale) => {
    phone('android', 34, scale)
    const { fontSize, lineHeight } = font('display', false)
    expect(fontSize).toBe(TYPE.display.fontSize)
    expect(androidSpToDp(lineHeight, scale) / androidSpToDp(fontSize, scale)).toBeCloseTo(TYPE.display.lineHeight / TYPE.display.fontSize)
  })

  it('no other role changes, nor either of these set in mono, whose digits have no foot to lose', () => {
    phone('android', 34, 2)
    expect(font('display', false, FONT_FAMILY.mono[700]).lineHeight).toBe(TYPE.display.lineHeight)
    expect(font('body', false).lineHeight).toBe(TYPE.body.lineHeight)
    expect(font('heading', false, FONT_FAMILY.mono[700]).lineHeight).toBe(TYPE.heading.lineHeight)
  })
})
