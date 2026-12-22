/*
 * The frame every onboarding step sits in, as mock-ups 22 to 27 draw it (D-070): flat ink, a bare back in line with the
 * words, five segments, one white question, and a dock with no backing whose foot is 40 from the bottom of the phone.
 */
import { act, render, screen } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, StyleSheet, View, type ViewStyle } from 'react-native'

import { COLOR, MATERIAL, TYPE } from '../lib/design/tokens'

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() }, useFocusEffect: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 62, bottom: 34, left: 0, right: 0 }) }))
jest.mock('expo-linear-gradient', () => ({ LinearGradient: jest.requireActual('react-native').View }))
// Any glass or blur says so: a bare dock draws neither (control: the same dock with its bar).
jest.mock('expo-glass-effect', () => {
  const { View: V } = jest.requireActual('react-native')
  return { GlassView: ({ children, ...props }: { children?: React.ReactNode }) => <V {...props}><V testID="glass" />{children}</V>, isGlassEffectAPIAvailable: () => true, isLiquidGlassAvailable: () => true }
})
jest.mock('expo-blur', () => {
  const { View: V } = jest.requireActual('react-native')
  return { BlurView: ({ children, ...props }: { children?: React.ReactNode }) => <V {...props}><V testID="glass" />{children}</V> }
})
// Every creature in the app is drawn by this one component: a marker in its place makes "no creature on onboarding" checkable.
jest.mock('../components/ds/Creature', () => {
  const { View: MockView } = jest.requireActual('react-native')
  return { ...jest.requireActual('../components/ds/Creature'), Creature: () => <MockView testID="creature-glyph" /> }
})

import { OnboardingScreen } from '../components/onboarding/OnboardingScreen'

const HIDDEN = { includeHiddenElements: true }
const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, HIDDEN).props.style) as ViewStyle
const content = () => StyleSheet.flatten(screen.getByTestId('onboarding-scroll').props.contentContainerStyle) as ViewStyle

const frame = (step: Parameters<typeof OnboardingScreen>[0]['step'], extra: Partial<Parameters<typeof OnboardingScreen>[0]> = {}) =>
  render(<OnboardingScreen step={step} title="What brings you out?" ctaLabel="Continue" onContinue={jest.fn()} {...extra} />)

describe('segmented progress', () => {
  it('draws five segments, 4 tall, with the steps so far lit, and says "Step 2 of 5" to a screen reader without printing it', async () => {
    await frame('preferences')
    const bar = screen.getByRole('progressbar')
    expect(bar.props.accessibilityLabel).toBe('Step 2 of 5')
    // No numeric value: both platforms would read it as a percentage ("Step 2 of 5, 25 percent").
    expect(bar.props.accessibilityValue).toBeUndefined()
    const segments = [0, 1, 2, 3, 4].map((i) => flat(`onboarding-progress-segment-${i}`))
    expect(segments.map((s) => s.backgroundColor)).toEqual([COLOR.textPrimary, COLOR.textPrimary, COLOR.hairline, COLOR.hairline, COLOR.hairline])
    expect(segments.map((s) => s.height)).toEqual([4, 4, 4, 4, 4])
    expect(screen.queryByText('Step 2 of 5')).toBeNull()
  })

  it('Increase Contrast: the ones to come take its 50% line, so "of 5" is still there to see', async () => {
    const contrast = jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await frame('preferences')
    await act(async () => {})
    expect(flat('onboarding-progress-segment-4').backgroundColor).toBe(MATERIAL.hairlineIncreaseContrast)
    expect(flat('onboarding-progress-segment-0').backgroundColor).toBe(COLOR.textPrimary)
    contrast.mockResolvedValue(false)
  })

  it('the payoff draws no segments: it answers nothing (control: the last question draws all five)', async () => {
    await frame('ready')
    expect(screen.queryByRole('progressbar')).toBeNull()
    await frame('location')
    expect(screen.getByRole('progressbar').props.accessibilityLabel).toBe('Step 5 of 5')
  })
})

describe('the header', () => {
  it('has no backing, starts at y 64, and its back is the bare glyph in line with the words', async () => {
    await frame('preferences', { onBack: jest.fn() })
    expect(flat('onboarding-header')).toMatchObject({ paddingTop: 64, paddingHorizontal: 24 })
    expect(flat('onboarding-header').backgroundColor).toBeUndefined()
    // The 44 box starts 12 outside the gutter, so the glyph in its middle sits on it.
    expect(flat('onboarding-back-place').marginLeft).toBe(-12)
    expect(screen.queryByTestId('onboarding-back-ring', HIDDEN)).toBeNull()
  })

  it('its way out is grey, 15/500, its last letter on the gutter', async () => {
    await frame('basics', { headerAction: { label: 'Not you?', accessibilityLabel: 'Not you? Sign out', onPress: jest.fn() } })
    expect(StyleSheet.flatten(screen.getByText('Not you?').props.style)).toMatchObject({ color: COLOR.textSecondary, fontSize: TYPE.control.fontSize })
    // The button pads its label by 16; the place takes that back.
    expect(flat('onboarding-header-action-place').marginRight).toBe(-16)
  })
})

describe('the question', () => {
  it('is one white header, 32 under the segments, its sentence 12 under it', async () => {
    await frame('preferences', { subtitle: 'It shapes who you’re introduced to.' })
    const title = screen.getByRole('header', { name: 'What brings you out?' })
    expect(StyleSheet.flatten(title.props.style)).toMatchObject({ color: COLOR.textPrimary, fontSize: 32, lineHeight: 40 })
    // No word of it in a colour of its own.
    expect(title.props.children).toBe('What brings you out?')
    expect(content().paddingTop).toBe(32)
    expect(flat('onboarding-headline').gap).toBe(12)
  })

  it('under a hero the page starts 16 under the header, and the question 32 under the hero', async () => {
    await frame('ready', { hero: <View testID="hero" /> })
    expect(screen.getByTestId('hero')).toBeTruthy()
    expect(content().paddingTop).toBe(16)
    expect(flat('onboarding-headline').marginTop).toBe(32)
    await frame('location')
    expect(flat('onboarding-headline').marginTop).toBeUndefined()
  })
})

describe('the page', () => {
  it('fills the screen to the dock when the body is a picture, and a form keeps room under it (control)', async () => {
    await frame('location', { fill: true, children: <View /> })
    expect(content()).toMatchObject({ flexGrow: 1, paddingBottom: 0 })
    expect(flat('onboarding-body').flexGrow).toBe(1)
    await frame('details', { children: <View /> })
    expect(content().paddingBottom).toBe(32)
    expect(content().flexGrow).toBeUndefined()
    expect(flat('onboarding-body').flexGrow).toBeUndefined()
  })

  it('a payoff fills it too, so its picture can take what the words leave', async () => {
    await frame('ready', { hero: <View /> })
    expect(content()).toMatchObject({ flexGrow: 1, paddingBottom: 0 })
  })

  it('can always scroll, so a payoff taller than the phone is not cut at the largest text', async () => {
    await frame('ready', { hero: <View /> })
    expect(screen.getByTestId('onboarding-scroll').props.scrollEnabled).not.toBe(false)
    expect(screen.getByTestId('onboarding-scroll').props.alwaysBounceVertical).toBe(false)
  })
})

describe('the dock', () => {
  it('has no panel: 16 over the primary, 40 under the last button, 8 between them', async () => {
    await frame('preferences', { secondaryLabel: 'Skip', onSecondary: jest.fn() })
    expect(flat('onboarding-dock')).toMatchObject({ paddingTop: 16, paddingHorizontal: 24, paddingBottom: 40, gap: 8 })
    expect(flat('onboarding-dock').backgroundColor).toBeUndefined()
    expect(flat('onboarding-dock').borderTopLeftRadius).toBeUndefined()
    expect(screen.queryByTestId('glass', HIDDEN)).toBeNull()
    expect(StyleSheet.flatten(screen.getByText('Skip').props.style).color).toBe(COLOR.textSecondary)
    expect(flat('onboarding-secondary').height).toBe(44)
  })

  it('carried up by the keyboard it is still the page’s ink, so the form does not show between its buttons', async () => {
    await frame('basics')
    expect(flat('keyboard-page-dock-frame').backgroundColor).toBe(COLOR.ink)
  })

  it('its caption sits 12 over the primary, which is the gradient', async () => {
    await frame('details', { dockCaption: '3 picked' })
    expect(StyleSheet.flatten(screen.getByText('3 picked').props.style)).toMatchObject({ textAlign: 'center', marginBottom: 4 })
    expect(screen.getByTestId('onboarding-primary-fill', HIDDEN)).toBeTruthy()
  })
})

it('draws no lights, no grain and no creature behind any step', async () => {
  for (const step of ['basics', 'preferences', 'details', 'media', 'location', 'ready'] as const) {
    await frame(step)
    await act(async () => {})
    for (const id of ['onboarding-lights', 'grain', 'creature-glyph']) expect(screen.queryByTestId(id, HIDDEN)).toBeNull()
  }
})
