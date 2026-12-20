/*
 * <Toggle> (mock 07, D-070): one 52 × 32 switch on both platforms; off is the #3D3838 track under a 24 pt #B3AEAD
 * thumb, on the #F4F1F0 light fill under an ink thumb, 4 pt in; 28 pressed; H.toggle as it changes; M.snap travel
 * that Reduce Motion drops.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native'
import * as Reanimated from 'react-native-reanimated'

import { HueProvider, SELECTION } from '../components/ds/shared'
import { Toggle } from '../components/ds/Toggle'
import { COLOR, MATERIAL, SPRING } from '../lib/design/tokens'
import { H } from '../lib/haptics'
import { OPACITY } from '../lib/theme'

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated')
  return { ...actual, __esModule: true, useReducedMotion: jest.fn(() => false), withSpring: jest.fn(actual.withSpring) }
})

const reduceMotion = Reanimated.useReducedMotion as jest.Mock
const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)
const animated = (id: string) => Reanimated.getAnimatedStyle(screen.getByTestId(id, { includeHiddenElements: true }))
/** One frame: a jump has landed by then, a spring has not. */
const FRAME = 16
/** The far end of the track: 52 − 24 − 4. */
const FAR = 52 - 24 - 4
/** Reanimated's interpolated colour for a #RRGGBB token. */
const rgba = (hex: string) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')}, 1)`
const on = (os: 'ios' | 'android') => Object.defineProperty(Platform, 'OS', { value: os, configurable: true })

let toggle: jest.SpyInstance
beforeEach(() => {
  on('ios')
  reduceMotion.mockReturnValue(false)
  toggle = jest.spyOn(H, 'toggle').mockImplementation(() => {})
})

const draw = (props: Partial<React.ComponentProps<typeof Toggle>> = {}) =>
  render(<Toggle value={false} onValueChange={jest.fn()} accessibilityLabel="Event updates" testID="t" {...props} />)

describe('<Toggle>', () => {
  it('52 × 32, radius 16 (mock 07); off is the #3D3838 track under a 24 pt #B3AEAD thumb 4 pt in', async () => {
    await draw()
    expect(flat('t-track')).toMatchObject({ width: 52, height: 32, borderRadius: 16, backgroundColor: COLOR.switchOffTrack })
    expect(flat('t-thumb')).toMatchObject({ width: 24, height: 24, top: 4 })
    expect(animated('t-thumb').left).toBe(4)
    expect(animated('t-thumb').backgroundColor).toBe(rgba(COLOR.textSecondary))
    // Negative control: not the old UISwitch 51 × 31 under a 27 pt white thumb.
    expect(flat('t-track').width).not.toBe(51)
    expect(flat('t-thumb').width).not.toBe(27)
    expect(animated('t-thumb').backgroundColor).not.toBe(rgba(COLOR.textPrimary))
  })

  it('on: the light #F4F1F0 track under an ink thumb, 4 pt in from the far end, whatever the hue', async () => {
    await render(
      <HueProvider value="violet">
        <Toggle value onValueChange={jest.fn()} accessibilityLabel="Event updates" testID="t" />
      </HueProvider>
    )
    expect(animated('t-on').opacity).toBe(1)
    expect(flat('t-on').backgroundColor).toBe(COLOR.lightFill)
    expect(flat('t-on').backgroundColor).not.toBe(SELECTION.violet.edge)
    expect(animated('t-thumb').backgroundColor).toBe(rgba(COLOR.ink))
    expect(animated('t-thumb').left).toBe(52 - 24 - 4)
  })

  it.each(['ember', 'rose', 'violet'] as const)('on under %s: the track is still the light fill; off is unchanged', async (hue) => {
    await render(
      <HueProvider value={hue}>
        <Toggle value onValueChange={jest.fn()} accessibilityLabel="x" testID="t" />
      </HueProvider>
    )
    expect(flat('t-on').backgroundColor).toBe(COLOR.lightFill)
    expect(flat('t-track').backgroundColor).toBe(COLOR.switchOffTrack)
  })

  it('Android draws the same switch: no outlined off track', async () => {
    on('android')
    await draw()
    expect(flat('t-track')).toMatchObject({ width: 52, height: 32, backgroundColor: COLOR.switchOffTrack })
    expect(flat('t-track').borderWidth).toBeUndefined()
    expect(flat('t-thumb')).toMatchObject({ width: 24, height: 24 })
    await draw({ value: true })
    expect(animated('t-thumb').left).toBe(52 - 24 - 4)
  })

  it('pressed: the thumb grows to 28, 2 pt in, on either platform', async () => {
    await draw({ previewState: 'pressed' })
    expect(flat('t-thumb')).toMatchObject({ width: 28, height: 28, top: 2 })
    on('android')
    await draw({ value: true, pressed: true })
    expect(flat('t-thumb')).toMatchObject({ width: 28, height: 28 })
    expect(animated('t-thumb').left).toBe(52 - 28 - 2)
  })

  it('is a switch: a tap flips it and plays H.toggle with the new state', async () => {
    const onValueChange = jest.fn()
    await draw({ onValueChange })
    const sw = screen.getByRole('switch', { name: 'Event updates' })
    expect(sw.props.accessibilityState).toMatchObject({ checked: false })
    await fireEvent.press(sw)
    expect(onValueChange).toHaveBeenCalledWith(true)
    expect(toggle).toHaveBeenCalledWith(true)
  })

  it('the thumb travels on M.snap; Reduce Motion jumps it', async () => {
    await draw()
    await screen.rerender(<Toggle value onValueChange={jest.fn()} accessibilityLabel="Event updates" testID="t" />)
    expect(Reanimated.withSpring).toHaveBeenCalledWith(1, expect.objectContaining({ stiffness: SPRING.snap.stiffness }))

    jest.mocked(Reanimated.withSpring).mockClear()
    reduceMotion.mockReturnValue(true)
    await draw()
    await screen.rerender(<Toggle value onValueChange={jest.fn()} accessibilityLabel="Event updates" testID="t" />)
    expect(Reanimated.withSpring).not.toHaveBeenCalled()
  })

  it('lands at the far end, and back when the value flips back mid-travel', async () => {
    jest.useFakeTimers()
    await draw()
    await screen.rerender(<Toggle value onValueChange={jest.fn()} accessibilityLabel="Event updates" testID="t" />)
    await act(async () => jest.advanceTimersByTime(1000))
    expect(animated('t-thumb').left).toBe(FAR)
    await screen.rerender(<Toggle value onValueChange={jest.fn()} accessibilityLabel="Event updates" testID="t" />)
    await screen.rerender(<Toggle value={false} onValueChange={jest.fn()} accessibilityLabel="Event updates" testID="t" />)
    await act(async () => jest.advanceTimersByTime(1000))
    expect(animated('t-thumb').left).toBe(4)
    expect(animated('t-on').opacity).toBe(0)
    jest.useRealTimers()
  })

  it('Reduce Motion: the thumb is at the far end on the next frame; with motion it is still travelling', async () => {
    jest.useFakeTimers()
    await draw()
    await screen.rerender(<Toggle value onValueChange={jest.fn()} accessibilityLabel="Event updates" testID="t" />)
    await act(async () => jest.advanceTimersByTime(FRAME))
    expect(animated('t-thumb').left).toBeLessThan(FAR)

    reduceMotion.mockReturnValue(true)
    await draw()
    await screen.rerender(<Toggle value onValueChange={jest.fn()} accessibilityLabel="Event updates" testID="t" />)
    await act(async () => jest.advanceTimersByTime(FRAME))
    expect(animated('t-thumb').left).toBe(FAR)
    jest.useRealTimers()
  })

  it('drawn by its row (no onValueChange): not focusable, silent', async () => {
    await render(<Toggle value testID="t" />)
    expect(screen.getByTestId('t').props.focusable).toBe(false)
    await fireEvent.press(screen.getByTestId('t'))
    expect(toggle).not.toHaveBeenCalled()
  })

  it('disabled: 45%, does nothing', async () => {
    const onValueChange = jest.fn()
    await draw({ disabled: true, onValueChange })
    expect(flat('t').opacity).toBe(OPACITY.disabled)
    await fireEvent.press(screen.getByTestId('t'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(toggle).not.toHaveBeenCalled()
  })

  it('reaches the 44 pt target', async () => {
    await draw()
    expect(screen.getByTestId('t').props.hitSlop).toMatchObject({ top: 6, bottom: 6 })
  })

  it('focused draws the ring', async () => {
    await draw({ previewState: 'focused' })
    expect(screen.getByTestId('t-focus')).toBeTruthy()
  })

  it('Increase Contrast outlines the off track at 50%', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await draw()
    await act(async () => {})
    expect(flat('t-track')).toMatchObject({ borderWidth: 1, borderColor: MATERIAL.hairlineIncreaseContrast })
  })

  it('Increase Contrast leaves the light on track bare: it needs no edge', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await draw({ value: true })
    await act(async () => {})
    expect(flat('t-on').borderWidth).toBeUndefined()
  })
})
