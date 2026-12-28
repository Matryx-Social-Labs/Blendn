/*
 * <RadioCard> and <LookingForCard> (guidelines/components/RadioCard.html,
 * LookingForCard.html): a choice that deserves a picture. Selected is the 2 pt
 * ring in the screen's hue, the card's fill stepping to the hue's, and the check disc; H.select on a change, never on the selected
 * card or a disabled one; Android has no ripple (the ring is the feedback).
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native'
import * as Reanimated from 'react-native-reanimated'

import { LookingForCard } from '../components/ds/LookingForCard'
import { RadioCard } from '../components/ds/RadioCard'
import { HueProvider, SELECTION } from '../components/ds/shared'
import { COLOR, MATERIAL, MAX_FONT_SCALE, RADIUS, SPACE, TYPE } from '../lib/design/tokens'
import { H } from '../lib/haptics'
import { OPACITY, tint } from '../lib/theme'

jest.mock('react-native-reanimated', () => ({ ...jest.requireActual('react-native-reanimated'), __esModule: true, useReducedMotion: jest.fn(() => false) }))

const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)
const on = (os: 'ios' | 'android') => Object.defineProperty(Platform, 'OS', { value: os, configurable: true })

let select: jest.SpyInstance
beforeEach(() => {
  on('ios')
  select = jest.spyOn(H, 'select').mockImplementation(() => {})
})

const card = (props: Partial<React.ComponentProps<typeof RadioCard>> = {}) => (
  <RadioCard title="Nickname" hint="Nobody here sees your name or photo." icon="user" onPress={jest.fn()} testID="r" {...props} />
)

describe('<RadioCard>', () => {
  it('is a surface card, radius 24, with the consequence under the title', async () => {
    await render(card())
    expect(flat('r')).toMatchObject({ borderRadius: RADIUS.sheet, backgroundColor: COLOR.surface })
    expect(StyleSheet.flatten(screen.getByText('Nobody here sees your name or photo.').props.style).color).toBe(COLOR.textSecondary)
  })

  it('selected: the 2 pt ember ring, the card’s fill stepped to the hue, the check disc in the glyph colour', async () => {
    await render(card({ selected: true }))
    expect(flat('r-ring')).toMatchObject({ borderWidth: 2, borderColor: COLOR.brandOrange, opacity: 1 })
    expect(flat('r').backgroundColor).toBe(COLOR.selectionEmberFill)
    expect(flat('r-check')).toMatchObject({ backgroundColor: COLOR.selectionEmberGlyph, opacity: 1 })
  })

  it('off: the ring and the check are drawn at 0 opacity, so they fade rather than appear', async () => {
    await render(card())
    expect(flat('r-ring').opacity).toBe(0)
    expect(flat('r-check').opacity).toBe(0)
    expect(flat('r').backgroundColor).toBe(COLOR.surface)
    expect(String(StyleSheet.flatten(screen.getByTestId('r', { includeHiddenElements: true }).props.jestInlineStyle).transition)).toContain('background-color 160ms')
  })

  it.each(['ember', 'rose', 'violet'] as const)('under the %s hue the ring, the fill and the disc follow it', async (hue) => {
    await render(
      <HueProvider value={hue}>
        <RadioCard title="A" selected onPress={jest.fn()} testID="r" />
      </HueProvider>
    )
    expect(flat('r-ring').borderColor).toBe(SELECTION[hue].edge)
    expect(flat('r').backgroundColor).toBe(SELECTION[hue].fill)
    expect(flat('r-check').backgroundColor).toBe(SELECTION[hue].glyph)
  })

  it('the ✓ is ink on the disc, and draws once when the card is picked (never on mount)', async () => {
    const timing = jest.spyOn(Reanimated, 'withTiming')
    await render(card({ selected: true }))
    expect(screen.getByTestId('r-check-glyph', { includeHiddenElements: true })).toBeTruthy()
    expect(timing).not.toHaveBeenCalled()
    await screen.rerender(card({ selected: false }))
    expect(timing).not.toHaveBeenCalled()
    await screen.rerender(card({ selected: true }))
    expect(timing).toHaveBeenCalled()
    timing.mockRestore()
  })

  it('is a radio button that reads its title and consequence', async () => {
    await render(card({ selected: true }))
    const radio = screen.getByRole('radio', { name: 'Nickname, Nobody here sees your name or photo.' })
    expect(radio.props.accessibilityState).toMatchObject({ checked: true })
  })

  it('plays H.select on a change, and nothing on the selected card', async () => {
    const onPress = jest.fn()
    await render(card({ onPress }))
    await fireEvent.press(screen.getByTestId('r'))
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(select).toHaveBeenCalledTimes(1)
    await render(card({ selected: true, onPress }))
    await fireEvent.press(screen.getByTestId('r'))
    expect(select).toHaveBeenCalledTimes(1)
  })

  it('deselectable: a tap on the selected card clears it, plays H.select, and it reads as a checkbox', async () => {
    const onPress = jest.fn()
    await render(card({ selected: true, deselectable: true, onPress }))
    await fireEvent.press(screen.getByTestId('r'))
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(select).toHaveBeenCalledTimes(1)
    const box = screen.getByRole('checkbox', { name: 'Nickname, Nobody here sees your name or photo.' })
    expect(box.props.accessibilityState).toMatchObject({ checked: true })
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('deselectable stays opt-in: the default selected card is still inert', async () => {
    const onPress = jest.fn()
    await render(card({ selected: true, onPress }))
    await fireEvent.press(screen.getByTestId('r'))
    expect(onPress).not.toHaveBeenCalled()
  })

  it('disabled (blocked) dims to 60% so the reason stays readable, and does nothing', async () => {
    const onPress = jest.fn()
    await render(card({ disabled: true, hint: 'Add a photo to your profile first.', onPress }))
    expect(flat('r').opacity).toBe(0.6)
    // One layer, so Android does not fade the well and the card separately into a darker disc (r7 L7).
    expect(screen.getByTestId('r').props.needsOffscreenAlphaCompositing).toBe(true)
    await fireEvent.press(screen.getByTestId('r'))
    expect(onPress).not.toHaveBeenCalled()
    expect(select).not.toHaveBeenCalled()
  })

  it('focused draws the ring', async () => {
    await render(card({ previewState: 'focused' }))
    expect(screen.getByTestId('r-focus')).toBeTruthy()
  })
})

const ART = { uri: 'looking-friendship' }
const tile = (props: Partial<React.ComponentProps<typeof LookingForCard>> = {}) => (
  <LookingForCard label="Friendship" image={ART} onPress={jest.fn()} testID="l" {...props} />
)

describe('<LookingForCard>', () => {
  it('is a 112 pt photo tile, radius 24, the word on a scrim', async () => {
    await render(tile())
    expect(flat('l-tile')).toMatchObject({ height: 112, borderRadius: RADIUS.sheet, overflow: 'hidden' })
    // The DS PhotoScrim, over the lower 70% (DS-21: the CSS background image was not seen on the device).
    expect(flat('l-scrim')).toMatchObject({ position: 'absolute', top: '30%' })
    expect(screen.getByText('Friendship').props.maxFontSizeMultiplier).toBe(1.3)
  })

  it('on: the 2 pt hue ring outside the tile, and the check disc', async () => {
    await render(tile({ selected: true }))
    expect(flat('l-ring')).toMatchObject({ borderWidth: 2, borderColor: COLOR.brandOrange })
    expect(screen.getByTestId('l-check', { includeHiddenElements: true })).toBeTruthy()
  })

  it('is a checkbox named by its word, checked or not: any of them at once, and a tap clears one (SCRUM-1025)', async () => {
    await render(tile({ selected: true }))
    expect(screen.getByRole('checkbox', { name: 'Friendship' }).props.accessibilityState).toMatchObject({ checked: true })
  })

  it('tall (Flow 4 `.icd`): 132 pt, radius 12 (RADIUS.tile, D-070), the ring inside the tile, the word on two lines 12 in and 10 up', async () => {
    await render(tile({ size: 'tall', selected: true }))
    expect(flat('l-tile')).toMatchObject({ height: 132, borderRadius: RADIUS.tile })
    const ring = screen.getByTestId('l-ring', { includeHiddenElements: true })
    expect(StyleSheet.flatten(ring.props.style)).toMatchObject({ position: 'absolute', top: 0, left: 0, borderWidth: 2, borderRadius: RADIUS.tile })
    const word = screen.getByText('Friendship')
    expect(word.props.numberOfLines).toBe(2)
    expect(StyleSheet.flatten(word.props.style)).toMatchObject({ left: 12, right: 12, bottom: 10, fontSize: 15, lineHeight: 20, fontFamily: 'Satoshi_500Medium' })
    expect(flat('l-check')).toMatchObject({ top: 12, right: 12 })
  })

  it('multi-select: H.select on every change, on and off', async () => {
    const onPress = jest.fn()
    await render(tile({ selected: true, onPress }))
    await fireEvent.press(screen.getByTestId('l'))
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(select).toHaveBeenCalledTimes(1)
  })

  it('disabled: 45%, does nothing', async () => {
    const onPress = jest.fn()
    await render(tile({ disabled: true, onPress }))
    expect(flat('l').opacity).toBe(OPACITY.disabled)
    await fireEvent.press(screen.getByTestId('l'))
    expect(onPress).not.toHaveBeenCalled()
  })
})

describe('Increase Contrast', () => {
  it('unselected cards take the 50% hairline; the consequence goes white', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await render(card())
    await act(async () => {})
    expect(flat('r-ring')).toMatchObject({ borderWidth: 1, borderColor: MATERIAL.hairlineIncreaseContrast })
    expect(StyleSheet.flatten(screen.getByText('Nobody here sees your name or photo.').props.style).color).toBe(COLOR.textPrimary)
    await render(tile())
    expect(flat('l-ring')).toMatchObject({ borderWidth: 1, borderColor: MATERIAL.hairlineIncreaseContrast })
  })
})

describe('<RadioCard> in a row of two (the Board composer, A61)', () => {
  it('grows to its slot but never takes a zero basis: it is as tall as its well, title and consequence', async () => {
    await render(card())
    const style = StyleSheet.flatten(screen.getByTestId('r').props.style)
    // `flex: 1` collapsed it to its padding in an auto-height row; the well and the words spilled out.
    expect(style.flexGrow).toBe(1)
    expect(style.flex).toBeUndefined()
    expect(style.flexBasis).toBeUndefined()
  })
})

describe('<RadioCard layout="lead"> (Flow 4 `.rc`, SCRUM-1025)', () => {
  const lead = (props: Partial<React.ComponentProps<typeof RadioCard>> = {}) =>
    card({ layout: 'lead', icon: undefined, detail: 'Quiet Lynx', hint: 'That’s all people here see, plus what you have in common.', ...props })

  it('left-aligned: the title, the value in its own one-line slot, the sentence; all three are read', async () => {
    await render(lead())
    expect(flat('r')).toMatchObject({ alignItems: 'flex-start', gap: 4, padding: 16 })
    expect(screen.getByTestId('r-detail').props).toMatchObject({ numberOfLines: 1, ellipsizeMode: 'tail', children: 'Quiet Lynx' })
    // The card's width, so a long value ellipsizes at the card's edge.
    expect(StyleSheet.flatten(screen.getByTestId('r-detail').props.style)).toMatchObject({ alignSelf: 'stretch' })
    expect(StyleSheet.flatten(screen.getByText('Nickname').props.style)).toMatchObject({ fontSize: TYPE.rowTitle.fontSize, lineHeight: TYPE.rowTitle.lineHeight, marginTop: 8 })
    expect(screen.getByRole('radio', { name: 'Nickname, Quiet Lynx, That’s all people here see, plus what you have in common.' })).toBeTruthy()
  })

  it('selected: the sentence goes white at 80% on the fill, and the check sits 12 in', async () => {
    // Increase Contrast off (the shared answer is cached from the test above it).
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(false)
    await render(lead({ selected: true }))
    await act(async () => {})
    expect(StyleSheet.flatten(screen.getByText(/^That’s all/).props.style).color).toBe(tint(COLOR.textPrimary, 0.8))
    expect(flat('r-check')).toMatchObject({ top: 12, right: 12 })
  })

  it('no value: no slot', async () => {
    await render(lead({ detail: undefined }))
    expect(screen.queryByTestId('r-detail')).toBeNull()
  })

  /*
   * Flow 4 audit D-1 (SCRUM-1045): a blocked card said what was missing ("Add a photo to your profile first") with
   * nothing to tap. Its way out is a link inside it, the card's one live part: a link a screen reader reaches on its
   * own, while the card is still read as the blocked radio it is.
   */
  it('a blocked card with an action: a link in the card under the sentence, its own element, the card still blocked', async () => {
    const onPress = jest.fn()
    const go = jest.fn()
    await render(lead({ disabled: true, hint: 'Add a photo to your profile first.', onPress, action: { label: 'Add a photo', onPress: go } }))
    const radio = screen.getByRole('radio', { name: 'Nickname, Quiet Lynx, Add a photo to your profile first.' })
    expect(radio.props.accessibilityState).toMatchObject({ disabled: true })
    await fireEvent.press(screen.getByRole('link', { name: 'Add a photo' }))
    expect(go).toHaveBeenCalledTimes(1)
    expect(onPress).not.toHaveBeenCalled()
    // The board's `.addp`: 15/20, in the hue's glyph colour, 8 under the sentence (the card's 4 and 4 more).
    expect(StyleSheet.flatten(screen.getByText('Add a photo').props.style)).toMatchObject({ fontSize: 15, lineHeight: 20, color: SELECTION.ember.glyph })
    expect(flat('r-action')).toMatchObject({ marginTop: 4 })
    // An action grows with the text as far as a button does (driven at AX5: capped like the value slot, it stayed small).
    expect(screen.getByText('Add a photo').props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.button)
  })

  it('no action: no link, and the card is the one element it was (control)', async () => {
    await render(lead({ disabled: true, hint: 'Add a photo to your profile first.' }))
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByTestId('r').props.accessibilityRole).toBe('radio')
  })
})

describe('<RadioCard layout="row"> (mock-up 23, "Just here": 01b item 21)', () => {
  const row = (props: Partial<React.ComponentProps<typeof RadioCard>> = {}) => card({ layout: 'row', icon: undefined, title: 'Just here', hint: 'no matching', deselectable: true, ...props })

  it('is one line in a 16% edge with no fill: 72 tall, radius 16, 20 in, the title left and the hint grey on the right', async () => {
    await render(row())
    expect(flat('r')).toMatchObject({ flexDirection: 'row', alignItems: 'center', minHeight: 72, borderRadius: RADIUS.card, paddingHorizontal: 20, backgroundColor: 'transparent' })
    expect(flat('r').height).toBeUndefined()
    expect(flat('r-ring')).toMatchObject({ borderWidth: 1, borderColor: COLOR.hairlineStrong, borderRadius: RADIUS.card, opacity: 1 })
    expect(StyleSheet.flatten(screen.getByText('Just here').props.style)).toMatchObject({ fontSize: 16, color: COLOR.textPrimary, fontFamily: 'Satoshi_500Medium' })
    expect(StyleSheet.flatten(screen.getByText('no matching').props.style)).toMatchObject({ fontSize: 14, color: COLOR.textSecondary })
    expect(screen.getByRole('checkbox', { name: 'Just here, no matching' })).toBeTruthy()
  })

  it('picked, it takes the hue’s fill and ring and shows the check in the place kept for it: nothing moves', async () => {
    await render(row())
    const place = flat('r-check-place')
    expect(place).toMatchObject({ width: 24, height: 24 })
    expect(flat('r-check').opacity).toBe(0)
    await render(row({ selected: true }))
    expect(flat('r-check-place')).toEqual(place)
    expect(flat('r-check').opacity).toBe(1)
    expect(flat('r').backgroundColor).not.toBe('transparent')
    expect(flat('r-ring').borderWidth).toBe(2)
  })

  it('its words shrink before they push each other out, so at the largest text they wrap and the row grows', async () => {
    await render(row())
    for (const word of ['Just here', 'no matching']) expect(StyleSheet.flatten(screen.getByText(word).props.style).flexShrink).toBe(1)
  })

  // jest has no layout, so both cases pin the same thing: what lets the hint take a line of its own. That the short words stay on
  // one line, and that the long hint lands under its title and not beside it, only a frame shows (SCRUM-1723).
  it.each([
    ['onboarding’s words', 'Just here', 'no matching'],
    ['Event preferences’ longer words', 'Just here for the event', 'Not looking to meet anyone'],
  ])('%s: the row may wrap, 4 between its lines, and the title with the check’s place is one item, the hint another', async (_case, title, hint) => {
    await render(row({ title, hint }))
    expect(flat('r')).toMatchObject({ flexWrap: 'wrap', alignContent: 'center', columnGap: SPACE.md, rowGap: SPACE.xs })
    // The check's empty place goes with the title: alone, it could take a line of its own.
    const head = within(screen.getByTestId('r-head'))
    expect(head.getByText(title)).toBeTruthy()
    expect(head.getByTestId('r-check-place', { includeHiddenElements: true })).toBeTruthy()
    expect(head.queryByText(hint)).toBeNull()
    // It fills its line, which keeps a hint that fits at the right edge.
    expect(flat('r-head')).toMatchObject({ flexDirection: 'row', alignItems: 'center', flexGrow: 1, flexShrink: 1, gap: SPACE.md })
  })

  it('control: the picture card keeps its surface, its radius and no edge at rest', async () => {
    await render(card())
    expect(flat('r')).toMatchObject({ backgroundColor: COLOR.surface, borderRadius: RADIUS.sheet })
    expect(flat('r-ring').opacity).toBe(0)
    expect(screen.queryByTestId('r-check-place', { includeHiddenElements: true })).toBeNull()
  })
})

describe('a start (kind="start"): the choice that acts at once, as the Lobby’s two starts (buttons board C leftovers)', () => {
  it('is a button named by its title and consequence, with no checked state and no check disc, and it acts on every tap', async () => {
    const onPress = jest.fn()
    await render(<RadioCard kind="start" title="I’m looking" hint="Going alone? Find someone to go with." icon="search" onPress={onPress} testID="s" />)
    const start = screen.getByRole('button', { name: 'I’m looking, Going alone? Find someone to go with.' })
    expect(start.props.accessibilityState?.checked).toBeUndefined()
    expect(screen.queryByRole('radio')).toBeNull()
    await fireEvent.press(start)
    await fireEvent.press(start)
    expect(onPress).toHaveBeenCalledTimes(2)
  })
})
