/*
 * <Button> (guidelines/components/Button.html): five kinds at 56 / 48 / 36,
 * pressed per platform, focused, disabled, loading after a 300 ms grace,
 * refused (#20), the haptic only where the page puts one, and the
 * accessibility matrix.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import React, { Profiler } from 'react'
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native'
import * as Reanimated from 'react-native-reanimated'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { Button } from '../components/ds/Button'
import { Dock } from '../components/ds/Dock'
import { GroundProvider, HueProvider, SELECTION, type Ground, type Hue } from '../components/ds/shared'
import { COLOR, FONT_FAMILY, GRADIENT, MATERIAL, RADIUS, SIZE, SPACE } from '../lib/design/tokens'
import { H } from '../lib/haptics'
import { OPACITY } from '../lib/theme'

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated')
  return {
    ...actual,
    __esModule: true,
    useReducedMotion: jest.fn(() => false),
    withSequence: jest.fn(actual.withSequence),
    withSpring: jest.fn(actual.withSpring),
  }
})
jest.mock('expo-linear-gradient', () => {
  const { View } = jest.requireActual('react-native')
  return { LinearGradient: (props: object) => <View {...props} testID="gradient" /> }
})

const reduceMotion = Reanimated.useReducedMotion as jest.Mock
const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style)

function on(os: 'ios' | 'android') {
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true })
}

let haptics: Record<'primary' | 'destructive' | 'error' | 'select', jest.SpyInstance>
beforeEach(() => {
  on('ios')
  reduceMotion.mockReturnValue(false)
  haptics = {
    primary: jest.spyOn(H, 'primary').mockImplementation(() => {}),
    destructive: jest.spyOn(H, 'destructive').mockImplementation(() => {}),
    error: jest.spyOn(H, 'error').mockImplementation(() => {}),
    select: jest.spyOn(H, 'select').mockImplementation(() => {}),
  }
})
afterEach(() => jest.useRealTimers())

const draw = (props: Partial<React.ComponentProps<typeof Button>> = {}) =>
  render(<Button label="I’m going" onPress={jest.fn()} testID="b" {...props} />)

describe('a price after the label', () => {
  it('sets the amount in Geist Mono and the unit small, and reads as the whole it is given', async () => {
    await draw({ label: 'Start Blend’n+ —', price: { amount: '₹199', per: '/ month' }, accessibilityLabel: 'Start Blend’n+ — ₹199 / month' })
    expect(screen.getByLabelText('Start Blend’n+ — ₹199 / month')).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByText('₹199').props.style).fontFamily).toMatch(/mono/i)
    expect(screen.getByText('/ month', { exact: false })).toBeTruthy()
  })
})

describe('kinds and sizes', () => {
  it.each([
    ['lg', SIZE.primary],
    ['md', SIZE.control],
    ['sm', 36],
    ['pill', 40],
  ] as const)('%s is %i pt tall', async (size, height) => {
    await draw({ size })
    expect(flat('b').height).toBe(height)
  })

  it('pill is the board’s `.db.sm`: 40 tall, 16 in, hugging its label in control 700, no row-action minimum', async () => {
    await draw({ size: 'pill' })
    expect(flat('b')).toMatchObject({ height: 40, paddingHorizontal: SPACE.lg })
    expect(flat('b').minWidth).toBeUndefined()
    expect(StyleSheet.flatten(screen.getByText('I’m going').props.style)).toMatchObject({ fontSize: 15, lineHeight: 20, fontFamily: FONT_FAMILY.brand[500] })
  })

  it('primary is the fill gradient with a white label', async () => {
    await draw({ kind: 'primary' })
    expect(screen.getByTestId('gradient').props.colors).toBe(GRADIENT.fill.colors)
    expect(StyleSheet.flatten(screen.getByText('I’m going').props.style).color).toBe(COLOR.textOnGradient)
  })

  // D-070 (the mock-ups' unslop.css): no shadow and no glow under any button, on either platform.
  it.each(['ios', 'android'] as const)('on %s the primary casts no glow', async (os) => {
    on(os)
    Object.defineProperty(Platform, 'Version', { value: 34, configurable: true })
    await draw({ kind: 'primary' })
    expect(screen.queryByTestId('b-glow')).toBeNull()
    expect(flat('b').boxShadow).toBeUndefined()
  })

  // Mock-ups 01, 05, 35: 52 / 48 / 44 at radius 16; 06, 37: 40 / 36 at radius 12. Never the capsule (height / 2).
  it.each([
    ['lg', RADIUS.button],
    ['md', RADIUS.button],
    ['raised', RADIUS.button],
    ['dock', RADIUS.button],
    ['pill', RADIUS.control],
    ['sm', RADIUS.control],
  ] as const)('%s rests at radius %i, not a capsule', async (size, radius) => {
    await draw({ size })
    const style = flat('b')
    expect(style.borderRadius).toBe(radius)
    expect(style.borderRadius).not.toBe(style.height / 2)
  })

  it('lg sets its label in button 17/23 at 500; md and raised in control 15/20 at 500', async () => {
    await draw({ size: 'lg' })
    expect(StyleSheet.flatten(screen.getByText('I’m going').props.style)).toMatchObject({ fontSize: 17, lineHeight: 23, fontFamily: FONT_FAMILY.brand[500] })
    for (const size of ['md', 'raised'] as const) {
      await draw({ size, kind: 'secondary' })
      expect(StyleSheet.flatten(screen.getByText('I’m going').props.style)).toMatchObject({ fontSize: 15, lineHeight: 20, fontFamily: FONT_FAMILY.brand[500] })
    }
  })

  // Mock-up 05's two 48 pt buttons (01b item 16): the only 48 with a glyph any mock-up draws.
  it.each([
    ['md', 16],
    ['raised', 16],
    ['pill', 16],
    ['sm', 16],
    ['dock', 18],
    ['lg', 20],
  ] as const)('%s draws its glyph at %i', async (size, glyph) => {
    await draw({ size, kind: 'secondary', icon: 'eye' })
    expect(screen.root!.queryAll((n) => n.type === 'RNSVGSvgView').map((n) => n.props.bbWidth)).toEqual([glyph])
  })

  it('md on the page is the raised tier with the 38% rim kept; lg on the page stays on surface (control)', async () => {
    await draw({ size: 'md', kind: 'secondary' })
    expect(flat('b').backgroundColor).toBe(COLOR.surfaceRaised)
    expect(flat('b-rim').borderColor).toBe(COLOR.inputBorder)
    expect(flat('b').paddingHorizontal).toBe(SPACE.lg)
    await draw({ size: 'lg', kind: 'secondary' })
    expect(flat('b').backgroundColor).toBe(COLOR.surface)
  })

  it('light is the light fill with an ink label, no rim (mock-up 01)', async () => {
    await draw({ kind: 'light' })
    expect(flat('b').backgroundColor).toBe(COLOR.lightFill)
    expect(StyleSheet.flatten(screen.getByText('I’m going').props.style).color).toBe(COLOR.ink)
    expect(screen.queryByTestId('b-rim')).toBeNull()
    expect(screen.queryByTestId('gradient')).toBeNull()
  })

  it('line has no fill, only the mock-ups’ 16% rim, and a white label (mock-ups 01, 20, 35; decided per advisor)', async () => {
    await draw({ kind: 'line', size: 'md' })
    expect(flat('b').backgroundColor).toBe('transparent')
    expect(flat('b-rim')).toMatchObject({ borderWidth: 1, borderColor: COLOR.hairlineStrong })
    // Negative control: not the secondary's 38% rim, which the secondary keeps.
    expect(flat('b-rim').borderColor).not.toBe(COLOR.inputBorder)
    await draw({ kind: 'secondary', size: 'md' })
    expect(flat('b-rim').borderColor).toBe(COLOR.inputBorder)
    expect(StyleSheet.flatten(screen.getByText('I’m going').props.style).color).toBe(COLOR.textOnGradient)
  })

  it('destructive is destructiveFill, never the text red', async () => {
    await draw({ kind: 'destructive' })
    expect(flat('b').backgroundColor).toBe(COLOR.destructiveFill)
  })

  it('a small tertiary is the label alone on the gutter: no side padding, the hit area reaches out instead', async () => {
    await draw({ kind: 'tertiary', size: 'sm' })
    expect(flat('b').paddingHorizontal).toBe(0)
    expect(screen.getByTestId('b').props.hitSlop).toMatchObject({ left: SPACE.lg, right: SPACE.lg, top: 4, bottom: 4 })
    // A filled small button keeps its pad; a large tertiary is untouched.
    await draw({ kind: 'secondary', size: 'sm' })
    expect(flat('b').paddingHorizontal).toBe(SPACE.lg)
  })

  it('muted sets a tertiary label in textSecondary, and only a tertiary', async () => {
    await draw({ kind: 'tertiary', muted: true })
    expect(StyleSheet.flatten(screen.getByText('I’m going').props.style).color).toBe(COLOR.textSecondary)
    await draw({ kind: 'primary', muted: true })
    expect(StyleSheet.flatten(screen.getByText('I’m going').props.style).color).toBe(COLOR.textOnGradient)
  })

  it('a 36 pt row action reaches the target through slop above and below', async () => {
    await draw({ size: 'sm' })
    expect(screen.getByTestId('b').props.hitSlop).toEqual({ top: 4, bottom: 4 })
  })

  it('secondary is surface, 8% white on glass, raised at 36', async () => {
    await draw({ kind: 'secondary' })
    expect(flat('b').backgroundColor).toBe(COLOR.surface)
    await draw({ kind: 'secondary', onGlass: true })
    expect(flat('b').backgroundColor).toBe(MATERIAL.fillOnGlass)
    await draw({ kind: 'secondary', size: 'sm' })
    expect(flat('b').backgroundColor).toBe(COLOR.surfaceRaised)
  })
})

/*
 * The neutral on a sheet (Me + settings A drive, 2026-11-18): Android's solid sheet is `surface`, and so was the secondary's
 * fill, so Sign out and Done read as plain text there while iOS drew a pill. The fill now steps one tier up from the ground
 * it sits on (the board's `.n9neu`: `surface-raised` on a `surface` sheet), and a rim carries the boundary at 3:1 on every
 * ground (`themeContrast.test.ts`), as the lit rim does for a positive.
 */
describe('the neutral reads as a button on every ground', () => {
  const onGround = (ground: Ground, props: Partial<React.ComponentProps<typeof Button>> = {}) =>
    render(
      <GroundProvider value={ground}>
        <Button label="Sign out" kind="secondary" onPress={jest.fn()} testID="b" {...props} />
      </GroundProvider>
    )

  it.each([
    ['ink', COLOR.surface],
    ['surface', COLOR.surfaceRaised],
    ['glass', MATERIAL.fillOnGlass],
  ] as const)('on %s its fill is %s, never the ground itself', async (ground, fill) => {
    await onGround(ground)
    expect(flat('b').backgroundColor).toBe(fill)
  })

  it('a surface card or an Android sheet: never the surface it sits on (the drive’s bug)', async () => {
    await onGround('surface')
    expect(flat('b').backgroundColor).not.toBe(COLOR.surface)
  })

  it.each(['ink', 'surface', 'glass'] as const)('on %s it carries the 1 pt rim at rest', async (ground) => {
    await onGround(ground)
    expect(flat('b-rim')).toMatchObject({ borderWidth: 1, borderColor: COLOR.inputBorder })
  })

  it('Increase Contrast swaps the rim for the 50% hairline, not a second one', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await onGround('surface')
    await act(async () => {})
    expect(flat('b-contrast').borderColor).toBe(MATERIAL.hairlineIncreaseContrast)
    expect(screen.queryByTestId('b-rim')).toBeNull()
  })

  it.each(['primary', 'lit', 'tertiary', 'destructive'] as const)('control: %s draws no neutral rim', async (kind) => {
    await onGround('surface', { kind, size: 'md' })
    expect(screen.queryByTestId('b-rim')).toBeNull()
  })
})

describe('kind lit: every positive action, one look (buttons board C, owner 2026-11-17)', () => {
  const HUES: Hue[] = ['ember', 'rose', 'violet']
  const drawLit = (hue: Hue, props: Partial<React.ComponentProps<typeof Button>> = {}) =>
    render(
      <HueProvider value={hue}>
        <Button label="Accept" kind="lit" size="sm" icon="user-check" onPress={jest.fn()} testID="b" {...props} />
      </HueProvider>
    )
  const transform = (id: string) => JSON.stringify(flat(id).transform ?? [])
  const gradients = () => screen.getAllByTestId('gradient', { includeHiddenElements: true }).map((g) => g.props.colors)

  it.each(HUES)('under %s: the gradient rim, the lit tint inside it 1.5 pt in, a white label and a white glyph (no hue)', async (hue) => {
    await drawLit(hue)
    // The rim is the full gradient; the tint is GRADIENT.lit; the pour is GRADIENT.litPressed. None is the hue.
    expect(gradients()).toEqual([GRADIENT.fill.colors, GRADIENT.lit.colors, GRADIENT.litPressed.colors])
    expect(flat('b-lit-inset')).toMatchObject({ top: 1.5, left: 1.5, right: 1.5, bottom: 1.5 })
    expect(flat('b').backgroundColor).toBe('transparent')
    expect(StyleSheet.flatten(screen.getByText('Accept').props.style).color).toBe(COLOR.textPrimary)
    const json = JSON.stringify(screen.toJSON())
    // (The hue's edge is not checked: violet's is the gradient's own end stop.)
    for (const tone of [SELECTION[hue].fill, SELECTION[hue].glyph, SELECTION[hue].flare]) expect(json).not.toContain(tone)
  })

  it('control: a secondary draws none of it', async () => {
    await draw({ kind: 'secondary' })
    expect(screen.queryByTestId('b-lit', { includeHiddenElements: true })).toBeNull()
    expect(screen.queryAllByTestId('gradient', { includeHiddenElements: true })).toHaveLength(0)
  })

  it('rests with the pour drained, pours litPressed in on press-in over press, and drains it over quick on release', async () => {
    await drawLit('rose')
    expect(flat('b-flare').opacity).toBe(0)
    expect(transform('b-flare')).toContain('-101%')
    const transition = () => String(StyleSheet.flatten(screen.getByTestId('b-flare').props.jestInlineStyle).transition)
    await fireEvent(screen.getByTestId('b'), 'pressIn')
    expect(flat('b-flare').opacity).toBe(1)
    expect(transform('b-flare')).toContain('0%')
    expect(transform('b-flare')).not.toContain('-101%')
    expect(transition()).toBe('transform 100ms cubic-bezier(0.23, 1, 0.32, 1), opacity 100ms cubic-bezier(0.33, 1, 0.68, 1)')
    await fireEvent(screen.getByTestId('b'), 'pressOut')
    expect(flat('b-flare').opacity).toBe(0)
    expect(transition()).toBe('transform 160ms cubic-bezier(0.2, 0, 0, 1), opacity 160ms cubic-bezier(0.33, 1, 0.68, 1)')
  })

  it('busy holds the pour, and the spinner is white after the 300 ms grace', async () => {
    jest.useFakeTimers()
    await drawLit('violet', { loading: true })
    expect(flat('b-flare').opacity).toBe(1)
    expect(screen.queryByTestId('b-spinner', { includeHiddenElements: true })).toBeNull()
    await act(async () => jest.advanceTimersByTime(300))
    const arc = StyleSheet.flatten(screen.getByTestId('b-spinner', { includeHiddenElements: true }).props.style)
    expect(arc.borderTopColor).toBe(COLOR.textPrimary)
    expect(screen.getByTestId('b').props.accessibilityState).toMatchObject({ busy: true })
  })

  it('Reduce Motion: the pour never translates, it crosses over opacity', async () => {
    reduceMotion.mockReturnValue(true)
    await drawLit('rose')
    expect(transform('b-flare')).not.toContain('translateX')
    await fireEvent(screen.getByTestId('b'), 'pressIn')
    expect(transform('b-flare')).not.toContain('translateX')
    expect(flat('b-flare').opacity).toBe(1)
    expect(String(StyleSheet.flatten(screen.getByTestId('b-flare').props.jestInlineStyle).transition)).toBe('opacity 160ms cubic-bezier(0.33, 1, 0.68, 1)')
  })

  it('disabled dims the whole pill to 45%, rim and all', async () => {
    await drawLit('rose', { disabled: true })
    expect(flat('b').opacity).toBe(OPACITY.disabled)
  })

  it('plays no press haptic unless a page names one', async () => {
    await drawLit('rose')
    await fireEvent(screen.getByTestId('b'), 'pressIn')
    for (const spy of Object.values(haptics)) expect(spy).not.toHaveBeenCalled()
    await drawLit('rose', { pressHaptic: H.primary })
    await fireEvent(screen.getByTestId('b'), 'pressIn')
    expect(haptics.primary).toHaveBeenCalledTimes(1)
  })

  it('the other kinds draw no pour', async () => {
    await draw({ kind: 'secondary' })
    expect(screen.queryByTestId('b-flare')).toBeNull()
  })

  it('warns once in development that lit is never lg', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    await drawLit('rose', { size: 'lg' })
    await drawLit('rose', { size: 'lg' })
    expect(warn.mock.calls.filter((c) => String(c[0]).includes('never size="lg"'))).toHaveLength(1)
    warn.mockRestore()
  })

  it('a small lit button still takes the caller’s alignSelf', async () => {
    await drawLit('rose', { style: { alignSelf: 'center' } })
    expect(StyleSheet.flatten(screen.getByTestId('b').parent?.props.style).alignSelf).toBe('center')
  })
})

describe('haptics: only where the page puts one', () => {
  const pressIn = () => fireEvent(screen.getByTestId('b'), 'pressIn')

  it('the primary plays H.primary on press-in', async () => {
    await draw({ kind: 'primary' })
    await pressIn()
    expect(haptics.primary).toHaveBeenCalledTimes(1)
  })

  it('a primary whose outcome haptic follows plays nothing (I’m going, §10.2)', async () => {
    await draw({ kind: 'primary', pressHaptic: false })
    await pressIn()
    expect(haptics.primary).not.toHaveBeenCalled()
  })

  it('the destructive button in a confirm plays H.destructive', async () => {
    await draw({ kind: 'destructive' })
    await pressIn()
    expect(haptics.destructive).toHaveBeenCalledTimes(1)
  })

  it('plays the cue a page names instead of its kind’s own (H.primary on “Use at the door”)', async () => {
    await draw({ kind: 'secondary', pressHaptic: H.primary })
    await pressIn()
    expect(haptics.primary).toHaveBeenCalledTimes(1)
    await draw({ kind: 'primary', pressHaptic: H.select })
    await pressIn()
    expect(haptics.select).toHaveBeenCalledTimes(1)
    expect(haptics.primary).toHaveBeenCalledTimes(1)
  })

  it.each(['secondary', 'tertiary'] as const)('%s is silent', async (kind) => {
    await draw({ kind })
    await pressIn()
    for (const spy of Object.values(haptics)) expect(spy).not.toHaveBeenCalled()
  })
})

describe('the disabled primary takes its fill from the ground, not a dimmed gradient (C1, decided per advisor)', () => {
  const onGround = (ground: Ground, props: Partial<React.ComponentProps<typeof Button>> = {}) =>
    render(
      <GroundProvider value={ground}>
        <Button label="Next" disabled onPress={jest.fn()} testID="b" {...props} />
      </GroundProvider>
    )
  const labelColor = () => StyleSheet.flatten(screen.getByText('Next').props.style).color

  it('draws no gradient, at full opacity, with the tertiary label', async () => {
    await onGround('ink')
    // The expo-linear-gradient mock above stamps every gradient `gradient`.
    expect(screen.queryByTestId('gradient')).toBeNull()
    expect(flat('b').opacity).toBe(1)
    expect(labelColor()).toBe(COLOR.textTertiary)
  })

  // (d): always the raised tier, so the step shows on every ground, a dock's bar included; glass keeps its own fill.
  it.each([
    ['ink', COLOR.surfaceRaised],
    ['surface', COLOR.surfaceRaised],
    ['sheet', COLOR.surfaceRaised],
    ['glass', MATERIAL.fillOnGlass],
  ] as const)('on %s its fill is %s', async (ground, fill) => {
    await onGround(ground)
    expect(flat('b').backgroundColor).toBe(fill)
  })

  it.each([
    ['sm on ink', { size: 'sm' }, 'ink', COLOR.surfaceRaised],
    ['on glass', { onGlass: true }, 'ink', MATERIAL.fillOnGlass],
  ] as const)('%s it keeps that fill', async (_, props, ground, fill) => {
    await onGround(ground, props)
    expect(flat('b').backgroundColor).toBe(fill)
  })

  it('in a Dock (the Android bar, ~#1D1B1B) it is the raised tier, never the surface that vanishes there', async () => {
    on('android')
    await render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 34 } }}>
        <Dock testID="dock">
          <Button label="Next" disabled onPress={jest.fn()} testID="b" />
        </Dock>
      </SafeAreaProvider>
    )
    expect(flat('b').backgroundColor).toBe(COLOR.surfaceRaised)
  })

  it('refused keeps its own rim over the quiet fill', async () => {
    await onGround('ink', { refused: true })
    expect(screen.getByTestId('b-refused')).toBeTruthy()
    expect(flat('b').backgroundColor).toBe(COLOR.surfaceRaised)
  })

  it('busy (disabled while loading) keeps its gradient and the spinner: a save never reads as refused', async () => {
    jest.useFakeTimers()
    const onPress = jest.fn()
    await onGround('ink', { loading: true, onPress })
    await act(async () => jest.advanceTimersByTime(300))
    expect(screen.getByTestId('gradient')).toBeTruthy()
    expect(flat('b').backgroundColor).toBe('transparent')
    expect(screen.queryByTestId('b-spinner', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByTestId('b').props.accessibilityState).toMatchObject({ disabled: true, busy: true })
    await fireEvent.press(screen.getByTestId('b'))
    expect(onPress).not.toHaveBeenCalled()
  })

  it('is announced disabled and not pressable', async () => {
    const onPress = jest.fn()
    await onGround('ink', { onPress })
    expect(screen.getByTestId('b').props.accessibilityState).toMatchObject({ disabled: true })
    await fireEvent.press(screen.getByTestId('b'))
    expect(onPress).not.toHaveBeenCalled()
  })

  it('stays apart from the secondary: no neutral rim, no white label', async () => {
    await onGround('sheet')
    expect(screen.queryByTestId('b-rim')).toBeNull()
    expect(labelColor()).not.toBe(COLOR.textOnGradient)
  })

  it('Increase Contrast adds the 50% hairline', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await onGround('sheet')
    await act(async () => {})
    expect(flat('b-contrast')).toMatchObject({ borderWidth: 1, borderColor: MATERIAL.hairlineIncreaseContrast })
  })

  it('control: the enabled primary keeps its gradient and white label, and has no hairline under Increase Contrast', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await onGround('sheet', { disabled: false })
    await act(async () => {})
    expect(screen.getByTestId('gradient')).toBeTruthy()
    expect(flat('b').backgroundColor).toBe('transparent')
    expect(labelColor()).toBe(COLOR.textOnGradient)
    expect(screen.queryByTestId('b-contrast')).toBeNull()
  })
})

describe('states', () => {
  it('is a button named by its label', async () => {
    const onPress = jest.fn()
    await draw({ onPress })
    const b = screen.getByRole('button', { name: 'I’m going' })
    await fireEvent.press(b)
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('disabled (any kind but primary): dimmed to 45%, announced, not pressable', async () => {
    const onPress = jest.fn()
    await draw({ kind: 'secondary', disabled: true, onPress })
    expect(screen.getByTestId('b').props.accessibilityState).toMatchObject({ disabled: true })
    expect(flat('b').opacity).toBe(OPACITY.disabled)
    await fireEvent.press(screen.getByTestId('b'))
    expect(onPress).not.toHaveBeenCalled()
  })

  it('enabled ↔ disabled crosses over quick on the gentle curve, so a count arriving or a field becoming valid never snaps', async () => {
    await draw({ kind: 'secondary' })
    expect(flat('b').opacity).toBe(1)
    const transition = (id: string) => String(StyleSheet.flatten(screen.getByTestId(id).props.jestInlineStyle).transition)
    expect(transition('b')).toBe('opacity 160ms cubic-bezier(0.33, 1, 0.68, 1)')
    await screen.rerender(<Button label="I’m going" kind="secondary" onPress={jest.fn()} disabled testID="b" />)
    expect(flat('b').opacity).toBe(OPACITY.disabled)
    expect(transition('b')).toBe('opacity 160ms cubic-bezier(0.33, 1, 0.68, 1)')
  })

  it('loading: busy at once, the spinner only after 300 ms, the label kept for width and name', async () => {
    jest.useFakeTimers()
    const onPress = jest.fn()
    await draw({ loading: true, onPress })
    const b = screen.getByTestId('b')
    expect(b.props.accessibilityState).toMatchObject({ busy: true })
    expect(b.props.accessibilityLabel).toBe('I’m going')
    const spinner = () => screen.queryByTestId('b-spinner', { includeHiddenElements: true })
    expect(spinner()).toBeNull()
    await act(async () => jest.advanceTimersByTime(300))
    // Drawn, and hidden from screen readers: the busy state is what they hear.
    expect(spinner()).toBeTruthy()
    expect(screen.queryByTestId('b-spinner')).toBeNull()
    expect(screen.getByText('I’m going')).toBeTruthy()
    await fireEvent.press(b)
    expect(onPress).not.toHaveBeenCalled()
  })

  it('the label keeps one parent while the spinner comes and goes, so a save that leaves cannot move it (SCRUM-1048)', async () => {
    jest.useFakeTimers()
    await draw({ loading: true })
    /** The host View the label sits in: the one Android would flatten away when it has no opacity. */
    const holder = () => {
      let node = screen.getByText('I’m going').parent
      while (node && node.type !== 'View') node = node.parent
      if (!node) throw new Error('the label has no View above it')
      return node
    }
    expect(holder().props.collapsable).toBe(false)
    await act(async () => jest.advanceTimersByTime(300))
    // Control: this is the view the spinner hides, by opacity, which is what toggles Android's flattening.
    expect(StyleSheet.flatten(holder().props.style).opacity).toBe(0)
    expect(holder().props.collapsable).toBe(false)
    await screen.rerender(<Button label="I’m going" onPress={jest.fn()} testID="b" />)
    expect(StyleSheet.flatten(holder().props.style).opacity).toBeUndefined()
    expect(holder().props.collapsable).toBe(false)
  })

  it('refused: the destructive border, H.error once at t0, and the shake', async () => {
    await draw({ refused: false })
    expect(screen.queryByTestId('b-refused')).toBeNull()
    await screen.rerender(<Button label="I’m going" onPress={jest.fn()} testID="b" refused />)
    expect(StyleSheet.flatten(screen.getByTestId('b-refused').props.style).borderColor).toBe(COLOR.destructive)
    expect(haptics.error).toHaveBeenCalledTimes(1)
    expect(Reanimated.withSequence).toHaveBeenCalled()
  })

  it('refused under Reduce Motion: no shake, the haptic and the border kept', async () => {
    reduceMotion.mockReturnValue(true)
    await draw({ refused: false })
    await screen.rerender(<Button label="I’m going" onPress={jest.fn()} testID="b" refused />)
    expect(Reanimated.withSequence).not.toHaveBeenCalled()
    expect(haptics.error).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('b-refused')).toBeTruthy()
  })

  it('focused draws the ring', async () => {
    await draw()
    expect(screen.queryByTestId('b-focus')).toBeNull()
    await fireEvent(screen.getByTestId('b'), 'focus')
    expect(screen.getByTestId('b-focus')).toBeTruthy()
  })
})

describe('platform press', () => {
  it('iOS scales to 0.97 on M.press', async () => {
    await draw()
    await fireEvent(screen.getByTestId('b'), 'pressIn')
    expect(Reanimated.withSpring).toHaveBeenCalledWith(0.97, expect.anything())
  })

  it('Android does not scale: it squares off to 12 dp', async () => {
    on('android')
    await draw()
    await fireEvent(screen.getByTestId('b'), 'pressIn')
    expect(Reanimated.withSpring).toHaveBeenCalledWith(RADIUS.pressedAndroid, expect.anything())
    expect(Reanimated.withSpring).not.toHaveBeenCalledWith(0.97, expect.anything())
  })
})

describe('accessibility settings', () => {
  it('caps Dynamic Type at 1.3×; the label wraps to two lines on Android only', async () => {
    await draw()
    expect(screen.getByText('I’m going').props).toMatchObject({ maxFontSizeMultiplier: 1.3, numberOfLines: 1 })
    on('android')
    await draw()
    expect(screen.getByText('I’m going').props.numberOfLines).toBe(2)
  })

  it('Bold Text steps the label 700 → 900', async () => {
    jest.spyOn(AccessibilityInfo, 'isBoldTextEnabled').mockResolvedValue(true)
    await draw()
    await act(async () => {})
    expect(StyleSheet.flatten(screen.getByText('I’m going').props.style).fontFamily).toBe(FONT_FAMILY.brand[700])
  })

  it('Increase Contrast adds the 50% hairline to secondary and tertiary only', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await draw({ kind: 'secondary' })
    await act(async () => {})
    expect(StyleSheet.flatten(screen.getByTestId('b-contrast').props.style).borderColor).toBe(MATERIAL.hairlineIncreaseContrast)
    await draw({ kind: 'primary' })
    await act(async () => {})
    expect(screen.queryByTestId('b-contrast')).toBeNull()
  })
})

describe('a count in the label ("Show {n} places")', () => {
  it('the words, the rolling number (grouped, mono) and the words after; read as the whole sentence once settled', async () => {
    jest.useFakeTimers()
    await render(<Button label="Show {n} places" count={6422} testID="b" />)
    expect(screen.getByText('Show')).toBeTruthy()
    expect(screen.getByText('places')).toBeTruthy()
    expect(screen.getByTestId('b-count')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Show 6,422 places' })).toBeTruthy()
    await screen.rerender(<Button label="Show {n} places" count={212} testID="b" />)
    // Still rolling: the screen reader keeps the last settled sentence, then the new one.
    expect(screen.getByRole('button', { name: 'Show 6,422 places' })).toBeTruthy()
    await act(async () => jest.advanceTimersByTime(400))
    expect(screen.getByRole('button', { name: 'Show 212 places' })).toBeTruthy()
    expect(screen.getByTestId('b').props.accessibilityLiveRegion).toBe('polite')
  })

  it('a unit glued to the number ("Resend in {n}s") is drawn against it, not a word space away', async () => {
    await render(<Button label="Resend in {n}s" count={30} testID="b" />)
    const unit = screen.getByText('s')
    expect(StyleSheet.flatten(unit.props.style).marginLeft).toBe(-SPACE.xs)
    // A word after a space keeps the row's word space.
    await render(<Button label="Show {n} places" count={3} testID="b" />)
    expect(StyleSheet.flatten(screen.getByText('places').props.style).marginLeft).toBeUndefined()
  })

  it('the sentence keeps the width it first took, so a count losing a digit (10 → 9) moves nothing but the digits', async () => {
    await render(<Button label="Resend in {n}s" count={30} testID="b" />)
    const sentence = screen.getByTestId('b-sentence')
    await act(async () => sentence.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 118, height: 20 } } }))
    await screen.rerender(<Button label="Resend in {n}s" count={9} testID="b" />)
    await act(async () => screen.getByTestId('b-sentence').props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 109, height: 20 } } }))
    expect(StyleSheet.flatten(screen.getByTestId('b-sentence').props.style).minWidth).toBe(118)
  })

  it('a count change never plays the label swap: the words stay put while the digits roll', async () => {
    jest.useFakeTimers()
    await render(<Button label="Resend in {n}s" count={30} testID="b" />)
    await screen.rerender(<Button label="Resend in {n}s" count={29} testID="b" />)
    await act(async () => jest.advanceTimersByTime(1000))
    const words = screen.getByText('Resend in')
    // Plain text: not the swap's animated label, so nothing fades or lifts.
    expect(StyleSheet.flatten(words.props.style).opacity).toBeUndefined()
    expect(screen.getByTestId('b-count')).toBeTruthy()
  })

  it('without a count the label is a plain label and nothing is a live region', async () => {
    await render(<Button label="Show places" testID="b" />)
    expect(screen.getByTestId('b').props.accessibilityLiveRegion).toBeUndefined()
    expect(screen.queryByTestId('b-count')).toBeNull()
  })
})

describe('a small button’s placement', () => {
  const place = async (style?: object) => {
    await render(<Button size="sm" kind="secondary" label="Withdraw" style={style} testID="b" />)
  }
  const wrapperStyle = () => {
    const wrapper = screen.getByTestId('b').parent
    return StyleSheet.flatten(wrapper?.props.style)
  }

  it('hugs its label (flex-start) when the caller says nothing', async () => {
    await place()
    expect(wrapperStyle().alignSelf).toBe('flex-start')
  })

  it('takes the caller’s alignSelf instead, so a row can centre it', async () => {
    await place({ alignSelf: 'center' })
    expect(wrapperStyle().alignSelf).toBe('center')
  })

  it('leaves a large button to its parent', async () => {
    await render(<Button label="Share" testID="b" />)
    expect(wrapperStyle().alignSelf).toBeUndefined()
  })
})

describe('the press state is the lit flare’s alone (L3)', () => {
  const commits = async (kind: 'primary' | 'secondary' | 'lit') => {
    let count = 0
    await render(
      <Profiler id="b" onRender={() => (count += 1)}>
        <Button kind={kind} size="sm" label="Go" onPress={jest.fn()} testID="b" />
      </Profiler>
    )
    const before = count
    await fireEvent(screen.getByTestId('b'), 'pressIn')
    await fireEvent(screen.getByTestId('b'), 'pressOut')
    return count - before
  }

  it.each(['primary', 'secondary'] as const)('a %s press re-renders nothing', async (kind) => {
    expect(await commits(kind)).toBe(0)
  })

  it('a lit press does: its flare pours and drains', async () => {
    expect(await commits('lit')).toBeGreaterThan(0)
  })
})

describe('danger (Me + settings A 07): Delete account outlined in red, never filled', () => {
  it('draws a 1.5 pt destructive rim and a destructive label on no fill', async () => {
    await render(<Button kind="danger" label="Delete account" onPress={() => {}} testID="del" />)
    const rim = StyleSheet.flatten(screen.getByTestId('del-rim', { includeHiddenElements: true }).props.style)
    expect(rim.borderColor).toBe(COLOR.destructive)
    expect(rim.borderWidth).toBe(1.5)
    const tree = JSON.stringify(screen.toJSON())
    // Negative control: kind="destructive" puts destructiveFill in the tree and draws no rim.
    expect(tree).not.toContain(COLOR.destructiveFill)
    expect(StyleSheet.flatten(screen.getByText('Delete account').props.style).color).toBe(COLOR.destructive)
  })

  it('destructive is still the fill, for every other irreversible confirm', async () => {
    await render(<Button kind="destructive" label="Leave" onPress={() => {}} testID="leave" />)
    expect(JSON.stringify(screen.toJSON())).toContain(COLOR.destructiveFill)
    expect(screen.queryByTestId('leave-rim', { includeHiddenElements: true })).toBeNull()
  })
})
