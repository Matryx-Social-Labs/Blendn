/*
 * <Chip> and <InterestChip> (D-070: mocks 37, 24 and 02): a clear 12-radius chip with a 1 pt edge for every
 * pick-from-a-set; a solid light fill under ink type when on; dimmed at a cap, never hidden; × on a filter; H.select on
 * every change and nothing else.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native'
import * as Reanimated from 'react-native-reanimated'

import { Chip, InterestChip } from '../components/ds/Chip'
import { GroundProvider, HueProvider } from '../components/ds/shared'
import { COLOR, FONT_FAMILY, ICON, MATERIAL, RADIUS, SIZE } from '../lib/design/tokens'
import { H } from '../lib/haptics'
import { OPACITY } from '../lib/theme'

jest.mock('react-native-reanimated', () => ({ ...jest.requireActual('react-native-reanimated'), __esModule: true, useReducedMotion: jest.fn(() => false) }))
const reduceMotion = Reanimated.useReducedMotion as jest.Mock

const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)
const text = (t: string) => StyleSheet.flatten(screen.getByText(t).props.style)
const on = (os: 'ios' | 'android') => Object.defineProperty(Platform, 'OS', { value: os, configurable: true })

let select: jest.SpyInstance
beforeEach(() => {
  on('ios')
  select = jest.spyOn(H, 'select').mockImplementation(() => {})
  reduceMotion.mockReturnValue(false)
})

const draw = (props: Partial<React.ComponentProps<typeof Chip>> = {}) =>
  render(<Chip label="Live music" onPress={jest.fn()} testID="c" {...props} />)

describe('<Chip>', () => {
  it('off (mock 37): 36 tall, radius 12, no fill, a 1 pt 16% edge, white 14/400 type, 12 either side', async () => {
    await draw()
    expect(flat('c')).toMatchObject({ minHeight: 36, borderRadius: RADIUS.control, backgroundColor: 'transparent', paddingHorizontal: 12, gap: 8 })
    expect(flat('c').height).toBeUndefined()
    expect(flat('c-edge')).toMatchObject({ borderWidth: 1, borderColor: COLOR.hairlineStrong })
    expect(text('Live music')).toMatchObject({ color: COLOR.textPrimary, fontSize: 14, fontFamily: FONT_FAMILY.brand[400] })
    // Negative control: not the old 32 pt surface capsule with a 0.5 pt hairline.
    expect(flat('c').minHeight).not.toBe(SIZE.tag)
    expect(flat('c').borderRadius).not.toBe(RADIUS.capsule)
    expect(flat('c').backgroundColor).not.toBe(COLOR.surface)
    expect(flat('c-edge').borderWidth).not.toBe(0.5)
  })

  it('on (mock 37 `.bf-chip--on`): a white fill under ink 14/500 type; the edge fades out under it', async () => {
    await draw({ selected: true })
    expect(flat('c').backgroundColor).toBe(COLOR.textPrimary)
    expect(flat('c-edge').opacity).toBe(0)
    expect(text('Live music')).toMatchObject({ color: COLOR.ink, fontFamily: FONT_FAMILY.brand[500] })
    expect(screen.queryByTestId('c-light', { includeHiddenElements: true })).toBeNull()
    expect(screen.queryByTestId('c-rim', { includeHiddenElements: true })).toBeNull()
  })

  it('reads “Live music, selected, button”', async () => {
    await draw({ selected: true })
    const chip = screen.getByRole('button', { name: 'Live music' })
    expect(chip.props.accessibilityState).toMatchObject({ selected: true })
  })

  it('plays H.select on a change and calls back', async () => {
    const onPress = jest.fn()
    await draw({ onPress })
    await fireEvent.press(screen.getByTestId('c'))
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(select).toHaveBeenCalledTimes(1)
  })

  it('dimmed at the cap: 45%, does nothing, plays nothing, and says why', async () => {
    const onPress = jest.fn()
    await draw({ dimmed: true, capHint: 'Up to 10', onPress })
    expect(flat('c').opacity).toBe(OPACITY.disabled)
    const chip = screen.getByTestId('c')
    expect(chip.props.accessibilityHint).toBe('Up to 10')
    await fireEvent.press(chip)
    expect(onPress).not.toHaveBeenCalled()
    expect(select).not.toHaveBeenCalled()
  })

  it('a filter carries × and removes itself, with H.select', async () => {
    const onRemove = jest.fn()
    await render(<Chip label="This weekend" selected onRemove={onRemove} testID="c" />)
    await fireEvent.press(screen.getByRole('button', { name: 'This weekend, remove filter' }))
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(select).toHaveBeenCalledTimes(1)
  })

  it('reaches the 44 pt target around a 36 pt chip, and 44 / 48 around the 40 pt one', async () => {
    await draw()
    expect(screen.getByTestId('c').props.hitSlop).toMatchObject({ top: 4, bottom: 4 })
    await draw({ size: 'lg', testID: 'l' })
    expect(screen.getByTestId('l').props.hitSlop).toMatchObject({ top: 2, bottom: 2 })
    on('android')
    await draw()
    expect(screen.getByTestId('c').props.hitSlop).toMatchObject({ top: 6, bottom: 6 })
  })

  it('Android pressed keeps the 12 corner (no squaring)', async () => {
    on('android')
    await draw()
    await fireEvent(screen.getByTestId('c'), 'pressIn')
    expect(flat('c').borderRadius).toBe(RADIUS.control)
    expect(flat('c').borderRadius).not.toBe(RADIUS.thumb)
  })

  it('caps the label at 1.3×', async () => {
    await draw()
    expect(screen.getByText('Live music').props.maxFontSizeMultiplier).toBe(1.3)
  })

  it('focused draws the ring', async () => {
    await draw({ previewState: 'focused' })
    expect(screen.getByTestId('c-focus')).toBeTruthy()
  })
})

describe('<InterestChip>', () => {
  it('is read-only; a shared interest takes a 1 pt white outline and says so', async () => {
    await render(<InterestChip label="Vinyl" shared testID="c" />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(flat('c-edge')).toMatchObject({ borderWidth: 1, borderColor: COLOR.textPrimary })
    expect(screen.getByLabelText('Vinyl, shared')).toBeTruthy()
  })
})

describe('dashed (something offered, not yet yours: a crew’s hashtag ideas, board crews/tags/01 A)', () => {
  it('draws the DashedFrame edge on no fill, and no solid edge', async () => {
    await draw({ variant: 'dashed', onPress: jest.fn() })
    expect(screen.getByTestId('c-dashed', { includeHiddenElements: true })).toBeTruthy()
    expect(flat('c').backgroundColor).toBe('transparent')
    expect(flat('c-edge').borderWidth).toBeUndefined()
  })

  it('control: the default chip has no dashes', async () => {
    await draw({ onPress: jest.fn() })
    expect(screen.queryByTestId('c-dashed', { includeHiddenElements: true })).toBeNull()
  })

  it('a removable chip may say what it removes', async () => {
    await draw({ onRemove: jest.fn(), selected: true, accessibilityLabel: '#runclub, remove tag' })
    expect(screen.getByRole('button', { name: '#runclub, remove tag' })).toBeTruthy()
  })
})

describe('Increase Contrast', () => {
  it('the off hairline goes to 1 pt at 50%', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await draw()
    await act(async () => {})
    expect(flat('c-edge')).toMatchObject({ borderWidth: 1, borderColor: MATERIAL.hairlineIncreaseContrast })
  })
})

describe('the fill crosses over quick (DS Flow 10, 10.2: "fill 0 → 1 on quick")', () => {
  /** Reanimated's jest build keeps a CSS transition only in the inline style it was given (as CountTicks' test reads it). */
  const transition = (id: string) => String(StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.jestInlineStyle).transition)

  it('the pressable carries a CSS transition on its fill: 160 ms on the gentle curve', async () => {
    await draw()
    expect(transition('c')).toBe('background-color 160ms cubic-bezier(0.33, 1, 0.68, 1), opacity 160ms cubic-bezier(0.33, 1, 0.68, 1)')
  })

  it('the hairline fades out as the fill comes in: always drawn, at 0 opacity once selected', async () => {
    await draw({ selected: true })
    expect(flat('c-edge')).toMatchObject({ opacity: 0 })
    expect(transition('c-edge')).toBe('opacity 160ms cubic-bezier(0.33, 1, 0.68, 1)')
    await screen.rerender(<Chip label="Live music" onPress={jest.fn()} testID="c" selected={false} />)
    // Back on: the edge it had (whichever the system’s contrast setting makes it).
    expect(flat('c-edge').opacity).toBe(1)
    expect(flat('c-edge').borderWidth).toBeGreaterThan(0)
  })

  it('a shared (outlined) interest keeps its edge whatever', async () => {
    await render(<Chip label="Jazz" shared testID="c" />)
    expect(flat('c-edge')).toMatchObject({ borderWidth: 1, borderColor: COLOR.textPrimary, opacity: 1 })
  })

  it('the dim at a cap is in the same transition, so it crosses rather than snaps', async () => {
    await draw({ dimmed: true })
    expect(transition('c')).toContain('opacity 160ms')
  })

})

describe('the sizes the mocks draw', () => {
  // The Increase Contrast test above leaves its answer cached in shared.ts: settle it off before reading an edge.
  beforeEach(() => jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(false))
  const settle = () => act(async () => {})
  it('lg (mock 24): 40 tall, 15/500 white, 16 either side without a glyph', async () => {
    await draw({ size: 'lg' })
    await settle()
    expect(flat('c')).toMatchObject({ minHeight: 40, borderRadius: RADIUS.control, paddingHorizontal: 16, gap: 8, backgroundColor: 'transparent' })
    expect(flat('c-edge')).toMatchObject({ borderWidth: 1, borderColor: COLOR.hairlineStrong })
    expect(text('Live music')).toMatchObject({ fontSize: 15, fontFamily: FONT_FAMILY.brand[500], color: COLOR.textPrimary })
    // Negative control: not the old 44 pt capsule in body.
    expect(flat('c').minHeight).not.toBe(44)
    expect(text('Live music').fontSize).not.toBe(16)
  })

  it('lg with the + slot: 12 before it, 16 after the label; the plus is tertiary, the check ink on white', async () => {
    await draw({ size: 'lg', selection: 'multi' })
    expect(flat('c')).toMatchObject({ paddingLeft: 12, paddingRight: 16 })
    expect(JSON.stringify(screen.toJSON())).toContain(COLOR.textTertiary)
    await screen.rerender(<Chip label="Live music" size="lg" selection="multi" selected onPress={jest.fn()} testID="c" />)
    expect(flat('c').backgroundColor).toBe(COLOR.textPrimary)
    expect(text('Live music').color).toBe(COLOR.ink)
  })

  it('header (mock 02 `.bl-pill`): 36, 12 either side, 14/500, a 10% edge, #F4F1F0 when on', async () => {
    await draw({ size: 'header' })
    await settle()
    expect(flat('c')).toMatchObject({ minHeight: 36, paddingHorizontal: 12, gap: 8 })
    expect(flat('c-edge')).toMatchObject({ borderWidth: 1, borderColor: COLOR.hairline })
    expect(text('Live music')).toMatchObject({ fontSize: 14, fontFamily: FONT_FAMILY.brand[500] })
    await screen.rerender(<Chip label="Live music" size="header" selected onPress={jest.fn()} testID="c" />)
    expect(flat('c').backgroundColor).toBe(COLOR.lightFill)
  })

  it('a header picker (mock 02 `.bl-city`): 8 either side, 4 between its parts', async () => {
    await draw({ size: 'header', chevron: true, icon: 'map-pin' })
    expect(flat('c')).toMatchObject({ paddingHorizontal: 8, gap: 4 })
  })
})

describe('cell (mock 20: a topic, one of a two-column grid)', () => {
  const slot = () => StyleSheet.flatten(screen.getByTestId('c').parent!.props.style)

  it('48 tall, radius 12, a 16% edge, 15/500 centred, as wide as its cell', async () => {
    await draw({ size: 'cell' })
    expect(flat('c')).toMatchObject({
      minHeight: 48, borderRadius: 12, backgroundColor: 'transparent', alignSelf: 'stretch', flexGrow: 1, justifyContent: 'center', paddingHorizontal: 12,
    })
    expect(slot()).toMatchObject({ alignSelf: 'stretch', flexGrow: 1 })
    expect(flat('c-edge')).toMatchObject({ borderWidth: 1, borderColor: COLOR.hairlineStrong })
    expect(text('Live music')).toMatchObject({ fontSize: 15, fontFamily: FONT_FAMILY.brand[500], color: COLOR.textPrimary, textAlign: 'center' })
  })

  it('on: white under ink, still 500', async () => {
    await draw({ size: 'cell', selected: true })
    expect(flat('c').backgroundColor).toBe(COLOR.textPrimary)
    expect(text('Live music')).toMatchObject({ color: COLOR.ink, fontFamily: FONT_FAMILY.brand[500] })
  })

  it.each(['ios', 'android'] as const)('%s: 48 is the whole target, so it needs no slop', async (os) => {
    on(os)
    await draw({ size: 'cell' })
    expect(screen.getByTestId('c').props.hitSlop).toMatchObject({ top: 0, bottom: 0 })
  })

  it.each(['md', 'lg', 'header'] as const)('%s stays as wide as its label, from the left (control)', async (size) => {
    await draw({ size })
    for (const box of [flat('c'), slot()]) {
      expect(box.alignSelf).toBe('flex-start')
      expect(box.flexGrow).toBeUndefined()
    }
    expect(flat('c').justifyContent).toBeUndefined()
    expect(text('Live music').textAlign).toBeUndefined()
  })
})

describe('the solid fill (no hue, no pour)', () => {
  const transition = (id: string) => String(StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.jestInlineStyle).transition)

  it.each(['ember', 'rose', 'violet'] as const)('under the %s hue it is the same white fill and ink glyph', async (hue) => {
    await render(
      <HueProvider value={hue}>
        <Chip label="Live music" icon="music-2" selected onPress={jest.fn()} testID="c" />
      </HueProvider>
    )
    expect(flat('c').backgroundColor).toBe(COLOR.textPrimary)
    expect(JSON.stringify(screen.toJSON())).toContain(COLOR.ink)
  })

  it('an off glyph is tertiary; on it is ink', async () => {
    await draw({ icon: 'music-2' })
    expect(JSON.stringify(screen.toJSON())).toContain(COLOR.textTertiary)
    await screen.rerender(<Chip label="Live music" icon="music-2" selected onPress={jest.fn()} testID="c" />)
    expect(JSON.stringify(screen.toJSON())).not.toContain(COLOR.textTertiary)
  })

  it('Reduce Motion: the fill still crosses over quick (a colour is not movement), nothing translates', async () => {
    reduceMotion.mockReturnValue(true)
    await draw({ selected: true })
    expect(flat('c').backgroundColor).toBe(COLOR.textPrimary)
    expect(transition('c')).toContain('background-color 160ms')
    expect(JSON.stringify(screen.toJSON())).not.toContain('translateX')
  })

  it('a shared interest never fills', async () => {
    await render(<Chip label="Jazz" shared selected testID="s" />)
    expect(flat('s').backgroundColor).toBe('transparent')
  })

  it('H.select once per press', async () => {
    await draw()
    await fireEvent.press(screen.getByTestId('c'))
    expect(select).toHaveBeenCalledTimes(1)
  })
})

describe('pick-any: the + / ✓ slot (the sweep, chips.html)', () => {
  const transition = (id: string) => String(StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.jestInlineStyle).transition)
  const multi = (props: Partial<React.ComponentProps<typeof Chip>> = {}) => draw({ selection: 'multi', ...props })

  it('off draws the plus, on draws the check, in a slot of the same 16 pt either way', async () => {
    await multi()
    expect(flat('c-slot')).toMatchObject({ width: ICON.inline, height: ICON.inline })
    expect(flat('c-check').opacity).toBe(0)
    await screen.rerender(<Chip label="Live music" selection="multi" selected onPress={jest.fn()} testID="c" />)
    expect(flat('c-slot')).toMatchObject({ width: ICON.inline, height: ICON.inline })
    expect(flat('c-check').opacity).toBe(1)
    expect(flat('c-check').transform).toBeUndefined()
  })

  it('the check is a drawn ink glyph: it strokes itself in as the plus fades out (SLOT_FADE)', async () => {
    await multi({ selected: true })
    expect(screen.getByTestId('c-check-glyph', { includeHiddenElements: true })).toBeTruthy()
    expect(transition('c-check')).toBe('opacity 160ms cubic-bezier(0.33, 1, 0.68, 1)')
    expect(flat('c-check').transform).toBeUndefined()
  })

  it('choosing it draws the check once, and H.select plays once', async () => {
    const timing = jest.spyOn(Reanimated, 'withTiming')
    await multi()
    await fireEvent.press(screen.getByTestId('c'))
    await screen.rerender(<Chip label="Live music" selection="multi" selected onPress={jest.fn()} testID="c" />)
    expect(select).toHaveBeenCalledTimes(1)
    expect(timing).toHaveBeenCalledTimes(1)
    timing.mockRestore()
  })

  it('mounting chosen draws nothing: the check is already there', async () => {
    const timing = jest.spyOn(Reanimated, 'withTiming')
    await multi({ selected: true })
    expect(timing).not.toHaveBeenCalled()
    timing.mockRestore()
  })

  it('Reduce Motion: the check is drawn still and only the slot crossfades', async () => {
    reduceMotion.mockReturnValue(true)
    const timing = jest.spyOn(Reanimated, 'withTiming')
    await multi()
    await screen.rerender(<Chip label="Live music" selection="multi" selected onPress={jest.fn()} testID="c" />)
    expect(timing).not.toHaveBeenCalled()
    expect(flat('c-check').opacity).toBe(1)
    expect(transition('c-check')).toBe('opacity 160ms cubic-bezier(0.33, 1, 0.68, 1)')
    timing.mockRestore()
  })

  it('a chip with its own glyph shows it in place of the plus', async () => {
    await multi({ icon: 'music' })
    expect(screen.getByTestId('c-slot')).toBeTruthy()
  })

  it('a leading glyph plays its verb once when the chip is chosen, and never on mount', async () => {
    const spring = jest.spyOn(Reanimated, 'withSpring')
    await draw({ icon: 'sparkles', selected: true })
    expect(spring).not.toHaveBeenCalled()
    await screen.rerender(<Chip label="Live music" icon="sparkles" onPress={jest.fn()} testID="c" />)
    await screen.rerender(<Chip label="Live music" icon="sparkles" selected onPress={jest.fn()} testID="c" />)
    expect(spring).toHaveBeenCalledTimes(1)
    spring.mockRestore()
  })

  it('a single chip has no slot, so nothing about it changes', async () => {
    await draw()
    expect(screen.queryByTestId('c-slot')).toBeNull()
  })
})

describe('count, the fold chip, the caller’s label', () => {
  it('a count is Geist Mono: secondary white off, ink on the light fill (pressed or not)', async () => {
    await draw({ count: 12 })
    expect(StyleSheet.flatten(screen.getByTestId('c-count').props.style)).toMatchObject({ fontFamily: FONT_FAMILY.mono[500], color: COLOR.textSecondary })
    await screen.rerender(<Chip label="Live music" selected count={12} onPress={jest.fn()} testID="c" />)
    expect(StyleSheet.flatten(screen.getByTestId('c-count').props.style).color).toBe(COLOR.ink)
    expect(StyleSheet.flatten(screen.getByTestId('c-count').props.style).color).not.toBe(COLOR.selectionEmberGlyph)
    await screen.rerender(<Chip label="Live music" selected count={12} previewState="pressed" onPress={jest.fn()} testID="c" />)
    expect(StyleSheet.flatten(screen.getByTestId('c-count').props.style).color).toBe(COLOR.ink)
  })

  it('an unselected chip’s count stays secondary white when pressed', async () => {
    await draw({ count: 3, previewState: 'pressed' })
    expect(StyleSheet.flatten(screen.getByTestId('c-count').props.style).color).toBe(COLOR.textSecondary)
  })

  it('reads the caller’s label, else “label, count”, else the label', async () => {
    await draw({ label: 'Nightlife', count: 4, accessibilityLabel: 'Nightlife, 4 events' })
    expect(screen.getByRole('button', { name: 'Nightlife, 4 events' })).toBeTruthy()
    await draw({ label: 'Food', count: 7, testID: 'd' })
    expect(screen.getByRole('button', { name: 'Food, 7' })).toBeTruthy()
  })

  it('the fold chip is never selected, and carries a chevron that turns with it', async () => {
    await draw({ kind: 'more', selected: true, label: '+18 more' })
    expect(screen.getByTestId('c').props.accessibilityState.selected).toBeUndefined()
    expect(flat('c').backgroundColor).toBe('transparent')
    await draw({ kind: 'more', expanded: true, label: 'Show fewer', testID: 'e' })
    expect(screen.getByTestId('e').props.accessibilityState.expanded).toBe(true)
  })

  it('never outgrows its row: max width 100% and a shrinking label', async () => {
    await draw({ label: 'A very long label that would not fit on one line of a phone' })
    expect(flat('c').maxWidth).toBe('100%')
    expect(StyleSheet.flatten(screen.getByText(/A very long/).props.style).flexShrink).toBe(1)
  })
})

describe('the ground the chip sits on', () => {
  it.each(['ink', 'surface', 'glass'] as const)('on %s: clear off, white on (the ground no longer tints it)', async (ground) => {
    await render(
      <GroundProvider value={ground}>
        <Chip label="Live music" onPress={jest.fn()} testID="c" />
      </GroundProvider>
    )
    expect(flat('c').backgroundColor).toBe('transparent')
    await screen.rerender(
      <GroundProvider value={ground}>
        <Chip label="Live music" selected onPress={jest.fn()} testID="c" />
      </GroundProvider>
    )
    expect(flat('c').backgroundColor).toBe(COLOR.textPrimary)
  })
})

describe('a long label (You hand-off 3: "Sales & Business Development" cut off at 360 dp and 1.3)', () => {
  const LONG = 'Sales & Business Development'

  it('alone it keeps one line, ellipsized, and is read whole', async () => {
    await render(<Chip label={LONG} onPress={jest.fn()} testID="c" />)
    expect(screen.getByText(LONG).props.numberOfLines).toBe(1)
    expect(screen.getByRole('button', { name: LONG })).toBeTruthy()
  })

  it('lines={2} (a ChipSet’s chip) takes up to two lines in a chip that grows (a minimum height), and is read whole', async () => {
    await render(<Chip label={LONG} lines={2} onPress={jest.fn()} testID="c" />)
    expect(screen.getByText(LONG).props).toMatchObject({ numberOfLines: 2, maxFontSizeMultiplier: 1.3 })
    expect(flat('c').minHeight).toBe(SIZE.tagHeader)
    expect(flat('c').height).toBeUndefined()
    expect(screen.getByRole('button', { name: LONG })).toBeTruthy()
  })
})

