/*
 * <TabBar> (mock 03, D-070): Pulse · Going · the disc · Banter · Me, docked edge to edge, solid ink under a 1 pt
 * hairline with a 40 pt fade above; five 56 pt tabs, the selected one the raised fill, on both platforms; silent tab
 * switches (§10.1); and the accessibility matrix. Each layout check names the old floating capsule it rules out.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, Dimensions, Platform, StyleSheet } from 'react-native'

import * as Reanimated from 'react-native-reanimated'

import { slotCentre, TAB_BAR_HINT_RISE, TabBar, tabBarHeight } from '../components/ds/TabBar'
import { COLOR, FONT_FAMILY, MATERIAL, RADIUS, SIZE, SPACE, SPRING } from '../lib/design/tokens'
import { H } from '../lib/haptics'

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated')
  return { ...actual, __esModule: true, useReducedMotion: jest.fn(() => false), withSpring: jest.fn(actual.withSpring), withTiming: jest.fn(actual.withTiming), withDelay: jest.fn(actual.withDelay) }
})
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
  return { LinearGradient: (props: object) => <View {...props} /> }
})

const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)
const label = (t: string) => StyleSheet.flatten(screen.getByText(t).props.style)
const on = (os: 'ios' | 'android') => Object.defineProperty(Platform, 'OS', { value: os, configurable: true })

const IDLE = { state: 'idle', eventId: null, badge: 0 } as const

const withSpring = Reanimated.withSpring as jest.Mock
const reduceMotion = Reanimated.useReducedMotion as jest.Mock
let haptics: jest.SpyInstance[]
beforeEach(() => {
  on('ios')
  reduceMotion.mockReturnValue(false)
  withSpring.mockClear()
  haptics = (['select', 'primary', 'disc'] as const).map((k) => jest.spyOn(H, k).mockImplementation(() => {}))
})

const draw = (props: Partial<React.ComponentProps<typeof TabBar>> = {}) =>
  render(<TabBar selected="pulse" onSelect={jest.fn()} disc={{ target: IDLE, onPress: jest.fn() }} testID="tabs" {...props} />)

describe('<TabBar>: docked, solid, edge to edge', () => {
  it('spans the screen at its foot, solid ink under a 1 pt hairline: no capsule, no glass, no inset (the floating bar is gone)', async () => {
    await draw()
    expect(flat('tabs')).toMatchObject({ position: 'absolute', left: 0, right: 0, bottom: 0 })
    expect(flat('tabs').borderRadius).toBeUndefined()
    expect(flat('tabs-surface')).toMatchObject({ backgroundColor: COLOR.ink, borderTopWidth: 1, borderTopColor: COLOR.hairline })
    expect(screen.queryByTestId('glass')).toBeNull()
    expect(screen.queryByTestId('blur')).toBeNull()
  })

  it('is 62 pt over the safe area: 96 on a 34 pt home indicator (mock 03), 8 pt under the tabs with none', () => {
    expect(tabBarHeight(34)).toBe(96)
    expect(tabBarHeight(0)).toBe(SIZE.tabBar + SPACE.sm)
    expect(tabBarHeight(48)).toBe(SIZE.tabBar + 48)
    // Negative control: the old capsule was 64 tall and floated 12 dp over Android's gesture bar.
    expect(tabBarHeight(34)).not.toBe(64 + 34)
  })

  it('a 40 pt fade above it, into the bar’s ink, that takes no touches', async () => {
    await draw()
    expect(flat('tabs-fade')).toMatchObject({ position: 'absolute', top: -SIZE.tabBarFade, height: SIZE.tabBarFade })
    expect(screen.getByTestId('tabs-fade').props.pointerEvents).toBe('none')
  })

  it('Android: the same bar, at the screen’s foot (no 12 dp gap over the gesture bar)', async () => {
    on('android')
    await draw()
    expect(flat('tabs').bottom).toBe(0)
    expect(flat('tabs-surface').backgroundColor).toBe(COLOR.ink)
  })

  it('four tabs around the disc, in order; the selected one is selected', async () => {
    await draw({ selected: 'banter' })
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((t) => t.props.accessibilityLabel)).toEqual(['Pulse', 'Going', 'Banter', 'Me'])
    expect(screen.getByRole('tab', { name: 'Banter' }).props.accessibilityState).toMatchObject({ selected: true })
    expect(screen.getByTestId('disc')).toBeTruthy()
  })

  it('each tab is 56 × 56 at radius 16, its row 16 pt in from the edges', async () => {
    await draw()
    expect(flat('tabs-going')).toMatchObject({ width: 56, height: 56, borderRadius: 16 })
    expect(flat('tabs-row')).toMatchObject({ paddingHorizontal: 16, height: 56, justifyContent: 'space-between' })
    expect(flat('tabs-disc-slot')).toMatchObject({ width: 56, height: 56 })
  })

  it.each(['ios', 'android'] as const)('%s: the selected tab is the raised fill, 56 × 56 at radius 16, its label white; the rest textSecondary', async (os) => {
    on(os)
    await draw()
    expect(flat('tabs-pill')).toMatchObject({ width: 56, height: 56, borderRadius: RADIUS.tab, backgroundColor: COLOR.surfaceRaised })
    expect(label('Pulse')).toMatchObject({ fontFamily: FONT_FAMILY.brand[500], fontSize: 12, color: COLOR.textPrimary })
    expect(label('Going')).toMatchObject({ fontFamily: FONT_FAMILY.brand[500], color: COLOR.textSecondary })
    // Negative control: not the 56 × 32 Android indicator, nor the 22% white iOS capsule.
    expect(flat('tabs-pill').height).not.toBe(32)
  })

  it('a tab switch calls back and plays nothing (§10.1 rule 5)', async () => {
    const onSelect = jest.fn()
    await draw({ onSelect })
    await fireEvent.press(screen.getByRole('tab', { name: 'Going' }))
    expect(onSelect).toHaveBeenCalledWith('going')
    for (const h of haptics) expect(h).not.toHaveBeenCalled()
  })

  it('Me is your own face, ringed white when selected', async () => {
    await draw({ selected: 'me', mePhoto: 'https://example.com/me.jpg' })
    expect(flat('tabs-me-avatar-ring').backgroundColor).toBe(COLOR.textPrimary)
  })

  it('Banter carries a dot and says how many are new; with none it has neither (BAR-02)', async () => {
    await draw({ banterUnread: 3 })
    expect(screen.getByTestId('tabs-banter-dot', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Banter, 3 new' })).toBeTruthy()
    await screen.unmount()
    await draw({ banterUnread: 0 })
    expect(screen.queryByTestId('tabs-banter-dot', { includeHiddenElements: true })).toBeNull()
  })

  it('labels cap at 1.3× in the fixed bar; the bar is a tab list', async () => {
    await draw()
    expect(screen.getByText('Pulse').props.maxFontSizeMultiplier).toBe(1.3)
    expect(screen.getByTestId('tabs-row').props.accessibilityRole).toBe('tablist')
  })

  it('hidden while the keyboard is up: kept mounted, not drawn', async () => {
    await draw({ hidden: true })
    expect(flat('tabs').display).toBe('none')
    expect(screen.getByTestId('disc', { includeHiddenElements: true })).toBeTruthy()
  })

  it('the check-in pill rises 38.5 pt over the bar’s top edge (the disc sits 5.5 pt under it)', () => {
    expect(TAB_BAR_HINT_RISE).toBe(SIZE.disc + SPACE.md + SIZE.tag - 61.5)
  })
})

describe('Increase Contrast and Bold Text', () => {
  it('Increase Contrast: the 50% hairline', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await draw()
    await act(async () => {})
    expect(flat('tabs-surface').borderTopColor).toBe(MATERIAL.hairlineIncreaseContrast)
  })

  it('Bold Text makes every label 700, so the fill alone tells them apart', async () => {
    jest.spyOn(AccessibilityInfo, 'isBoldTextEnabled').mockResolvedValue(true)
    await draw()
    await act(async () => {})
    expect(label('Pulse').fontFamily).toBe(FONT_FAMILY.brand[700])
    expect(label('Going').fontFamily).toBe(FONT_FAMILY.brand[700])
  })
})

describe('the fill slides (DS #2), between slots spread edge to edge (mock 03: tabs at 16, 94.5, 173, 251.5, 330)', () => {
  it('places the five slots where the mock does on a 402 pt phone', () => {
    expect([0, 1, 2, 3, 4].map((i) => slotCentre(i, 402) - 28)).toEqual([16, 94.5, 173, 251.5, 330])
  })

  const W = Dimensions.get('window').width
  const tx = () => (StyleSheet.flatten(screen.getByTestId('tabs-pill').props.style).transform as { translateX: number }[])[0].translateX

  it('rests under the selected tab’s slot, the disc’s skipped', async () => {
    await draw({ selected: 'me' })
    expect(tx()).toBeCloseTo(slotCentre(4, W) - SIZE.tab / 2, 6)
  })

  it('a new selection springs to the new slot on SPRING.snap', async () => {
    await draw({ selected: 'pulse' })
    await screen.rerender(<TabBar selected="banter" onSelect={jest.fn()} disc={{ target: IDLE, onPress: jest.fn() }} testID="tabs" />)
    expect(withSpring).toHaveBeenCalledWith(3, SPRING.snap)
  })

  it('Reduce Motion: it jumps, with no spring', async () => {
    reduceMotion.mockReturnValue(true)
    await draw({ selected: 'pulse' })
    await screen.rerender(<TabBar selected="going" onSelect={jest.fn()} disc={{ target: IDLE, onPress: jest.fn() }} testID="tabs" />)
    expect(withSpring).not.toHaveBeenCalled()
  })
})
