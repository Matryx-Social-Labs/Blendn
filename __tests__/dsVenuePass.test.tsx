/*
 * <VenuePass> (guidelines/components/VenuePass.html): the check-in pass at the
 * foot of Tonight, the sheet tier (solid on Android): thumb, "You're here",
 * the title, N inside now, the taste tease, the hold, the consequence.
 * <DoorCode> (ROUND3 G3, guidelines/round3/r3g.js): the offer's door pass shows
 * the server's 6-character code in Geist Mono with a 30-second ring; staff type
 * it, so nothing is held on the phone.
 */
import { act, render, screen } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, StyleSheet, View } from 'react-native'
import * as Reanimated from 'react-native-reanimated'

import { DoorCode, VenuePass } from '../components/ds/VenuePass'
import { COLOR, FONT_FAMILY, MATERIAL, RADIUS, TYPE } from '../lib/design/tokens'
import { H } from '../lib/haptics'

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated')
  return {
    ...actual,
    __esModule: true,
    useReducedMotion: jest.fn(() => false),
    withTiming: jest.fn(actual.withTiming),
    cancelAnimation: jest.fn(actual.cancelAnimation),
  }
})
jest.mock('expo-linear-gradient', () => {
  const { View } = jest.requireActual('react-native')
  return { LinearGradient: (props: object) => <View {...props} /> }
})
jest.mock('expo-glass-effect', () => {
  const { View } = jest.requireActual('react-native')
  return { GlassView: (props: object) => <View {...props} testID="glass" />, isGlassEffectAPIAvailable: () => true, isLiquidGlassAvailable: () => true }
})
jest.mock('expo-blur', () => {
  const { View } = jest.requireActual('react-native')
  return { BlurView: (props: object) => <View {...props} /> }
})

const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)
const style = (t: string) => StyleSheet.flatten(screen.getByText(t, { includeHiddenElements: true }).props.style)

beforeEach(() => {
  jest.spyOn(H, 'tick').mockImplementation(() => {})
  jest.spyOn(H, 'commit').mockImplementation(() => {})
})
afterEach(() => jest.useRealTimers())

describe('<VenuePass>', () => {
  const pass = (props: Partial<React.ComponentProps<typeof VenuePass>> = {}) =>
    render(<VenuePass title="Vinyl Night" hereCount={14} tasteCount={3} onConfirm={jest.fn()} testID="v" {...props} />)

  it('is the solid sheet at radius 24 (D-075), with the thumb, the label, the title and N inside now', async () => {
    await pass({ cover: 'https://example.com/cover.jpg' })
    expect(flat('v')).toMatchObject({ borderRadius: RADIUS.sheet })
    expect(screen.queryByTestId('glass')).toBeNull()
    expect(flat('v-thumb')).toMatchObject({ width: 56, height: 56, borderRadius: RADIUS.thumb })
    expect(style('YOU’RE HERE')).toMatchObject({ fontFamily: FONT_FAMILY.mono[500], color: COLOR.textSecondary })
    expect(style('Vinyl Night')).toMatchObject({ fontSize: TYPE.title.fontSize, color: COLOR.textPrimary })
    expect(style('14')).toMatchObject({ fontFamily: FONT_FAMILY.mono[500], color: COLOR.textPrimary, fontVariant: ['tabular-nums'] })
  })

  it('reads as one head, then the tease (never who), then the hold with the consequence as its hint', async () => {
    await pass()
    expect(screen.getByLabelText('You’re here. Vinyl Night. 14 inside now.')).toBeTruthy()
    expect(screen.getByLabelText('3 or more people here share your taste')).toBeTruthy()
    expect(screen.getAllByText('?', { includeHiddenElements: true })).toHaveLength(3)
    const hold = screen.getByRole('button', { name: 'Hold to Blend’n' })
    expect(hold.props.accessibilityHint).toBe('Checks you in. Other people at this event will see you.')
  })

  it('the count is a floor, so it reads as one: 3+ and 10+, never “3 people” when 7 share', async () => {
    await pass({ tasteCount: 10 })
    expect(screen.getByText('10+ here share your taste', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.queryByText(/people here/, { includeHiddenElements: true })).toBeNull()
  })

  it('under three is never shown, even from a stale payload: no “1+” pointing at one person', async () => {
    await pass({ tasteCount: 2 })
    expect(screen.queryByText(/share your taste/, { includeHiddenElements: true })).toBeNull()
  })

  it('no taste matches (null, or 0): no tease; nobody in yet: “Be the first one in”', async () => {
    await pass({ tasteCount: null })
    expect(screen.queryByText('?', { includeHiddenElements: true })).toBeNull()
    expect(screen.queryByText(/share your taste/, { includeHiddenElements: true })).toBeNull()
  })

  it('nobody in yet: no tease, and “Be the first one in”', async () => {
    await pass({ tasteCount: 0, hereCount: 0 })
    expect(screen.queryByText('?', { includeHiddenElements: true })).toBeNull()
    expect(screen.getByLabelText('You’re here. Vinyl Night. Be the first one in.')).toBeTruthy()
  })

  it('checking in elsewhere: “Hold to switch” and the line that says so (4.8)', async () => {
    await pass({ holdLabel: 'Hold to switch', note: 'Checking in here takes you out of Fandom.' })
    expect(screen.getByRole('button', { name: 'Hold to switch' }).props.accessibilityHint).toBe('Checking in here takes you out of Fandom.')
  })

  it('outside the fence the hold is dimmed under its own label', async () => {
    await pass({ disabled: true, holdLabel: 'Go live when you’re here · 350 m', note: 'Walk in and the pass arms itself.' })
    expect(screen.getByRole('button').props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('disabled (away from the door): it never claims you are here (SCRUM-882)', async () => {
    await pass({ disabled: true, note: 'You’re too far away' })
    expect(screen.getByLabelText('Live now. Vinyl Night. 14 inside now.')).toBeTruthy()
    expect(screen.queryByText('YOU’RE HERE', { includeHiddenElements: true })).toBeNull()
    expect(screen.getByText('LIVE NOW', { includeHiddenElements: true })).toBeTruthy()
  })

  it('on the server’s yes (#9, the Flow 4 prototype): the hold reads “You’re in”, and the pour floods up inside the panel', async () => {
    await pass({ confirmed: true, pour: <View testID="the-pour" /> })
    expect(screen.getAllByText('You’re in', { includeHiddenElements: true })).toHaveLength(2)
    expect(screen.getByTestId('the-pour', { includeHiddenElements: true })).toBeTruthy()
    // Clipped to the panel: the pour sits inside its rounded, clipping box.
    expect(flat('v')).toMatchObject({ overflow: 'hidden', borderRadius: RADIUS.sheet })
  })

  it('Increase Contrast: the 50% hairline', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await pass()
    await act(async () => {})
    expect(flat('v-contrast')).toMatchObject({ borderWidth: 1, borderColor: MATERIAL.hairlineIncreaseContrast })
  })
})

describe('<DoorCode>', () => {
  const NOW = new Date('2026-10-15T21:40:10Z').getTime()

  it('live, the board\'s code row (flow-4 .cd): SHOW THIS CODE, the code 40/48 in Geist Mono 700, then the small ring and "New code in 0:20"', async () => {
    jest.useFakeTimers({ now: NOW })
    await render(<DoorCode state="live" code="K7QM2X" rotatesAt={NOW + 20_000} testID="d" />)
    expect(screen.getByText('SHOW THIS CODE', { includeHiddenElements: true })).toBeTruthy()
    expect(style('K7Q M2X')).toMatchObject({ fontFamily: FONT_FAMILY.mono[700], fontSize: TYPE.numericDisplay.fontSize, lineHeight: 48, color: COLOR.textPrimary })
    expect(screen.getByText('New code in 0:20', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.queryByText(/Changes every/, { includeHiddenElements: true })).toBeNull()
    // Centred, one column: the ring sits in the line under the code, not beside it.
    expect(flat('d')).toMatchObject({ alignItems: 'center' })
    expect(flat('d')).not.toMatchObject({ flexDirection: 'row' })
    await act(async () => jest.advanceTimersByTime(5_000))
    expect(screen.getByText('New code in 0:15', { includeHiddenElements: true })).toBeTruthy()
  })

  it('is read as six characters in two groups, and again when it changes; the ring is not read', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    jest.useFakeTimers({ now: NOW })
    await render(<DoorCode state="live" code="K7QM2X" rotatesAt={NOW + 20_000} testID="d" />)
    expect(screen.getByLabelText('Offer code K 7 Q, M 2 X')).toBeTruthy()
    // The card's title says "Offer code"; the row says what to do with it (the board), never OFFER CODE twice.
    expect(screen.queryByText('OFFER CODE', { includeHiddenElements: true })).toBeNull()
    expect(screen.getByTestId('d-ring', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true)
    await screen.rerender(<DoorCode state="live" code="P4WN8R" rotatesAt={NOW + 50_000} testID="d" />)
    expect(announce).toHaveBeenCalledTimes(1)
    expect(announce).toHaveBeenCalledWith('Offer code P 4 W, N 8 R')
  })

  it('covered by another screen (`active` false): it neither ticks nor announces', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    jest.useFakeTimers({ now: NOW })
    await render(<DoorCode state="live" code="K7QM2X" rotatesAt={NOW + 20_000} active={false} />)
    await act(async () => jest.advanceTimersByTime(5_000))
    expect(screen.getByText('New code in 0:20', { includeHiddenElements: true })).toBeTruthy()
    await screen.rerender(<DoorCode state="live" code="P4WN8R" rotatesAt={NOW + 50_000} active={false} />)
    expect(announce).not.toHaveBeenCalled()
  })

  describe('the ring drains on the UI thread', () => {
    beforeEach(() => {
      jest.mocked(Reanimated.withTiming).mockClear()
      jest.mocked(Reanimated.cancelAnimation).mockClear()
    })

    it('one linear run to the turn: 12 s left is a 12 000 ms timing to empty, kept under Reduce Motion', async () => {
      jest.useFakeTimers({ now: NOW })
      ;(Reanimated.useReducedMotion as jest.Mock).mockReturnValue(true)
      await render(<DoorCode state="live" code="K7QM2X" rotatesAt={NOW + 12_000} />)
      expect(Reanimated.withTiming).toHaveBeenCalledWith(0, expect.objectContaining({ duration: 12_000, reduceMotion: Reanimated.ReduceMotion.Never }))
      ;(Reanimated.useReducedMotion as jest.Mock).mockReturnValue(false)
    })

    it('a new code restarts it from its own turn', async () => {
      jest.useFakeTimers({ now: NOW })
      await render(<DoorCode state="live" code="K7QM2X" rotatesAt={NOW + 12_000} />)
      jest.mocked(Reanimated.withTiming).mockClear()
      await screen.rerender(<DoorCode state="live" code="P4WN8R" rotatesAt={NOW + 30_000} />)
      expect(Reanimated.withTiming).toHaveBeenCalledWith(0, expect.objectContaining({ duration: 30_000 }))
    })

    it('React is not woken for the ring: the only interval is the seconds beside it, once a second', async () => {
      jest.useFakeTimers({ now: NOW })
      const interval = jest.spyOn(global, 'setInterval')
      await render(<DoorCode state="live" code="K7QM2X" rotatesAt={NOW + 12_000} />)
      const delays = interval.mock.calls.map((c) => c[1])
      expect(delays.length).toBeGreaterThan(0)
      expect(delays.every((d) => d === 1000)).toBe(true)
      interval.mockRestore()
    })

    it('covered by another screen (`active` false): it stops draining', async () => {
      jest.useFakeTimers({ now: NOW })
      await render(<DoorCode state="live" code="K7QM2X" rotatesAt={NOW + 12_000} active={false} />)
      expect(Reanimated.cancelAnimation).toHaveBeenCalled()
      expect(Reanimated.withTiming).not.toHaveBeenCalled()
    })
  })

  it('offline: no code, the wifi-off well and the sentence that says why', async () => {
    await render(<DoorCode state="offline" testID="d" />)
    expect(style('··· ···').color).toBe(COLOR.textTertiary)
    expect(screen.getByTestId('d-offline', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByLabelText('Offer code unavailable. It needs a connection to show.')).toBeTruthy()
  })

  it('redeemed and used tonight are the board\'s still row: USED TONIGHT over dim dashes (the time is the disc\'s stamp)', async () => {
    await render(<DoorCode state="redeemed" redeemedAt="21:43" />)
    expect(screen.getByText('USED TONIGHT', { includeHiddenElements: true })).toBeTruthy()
    expect(style('— — —').color).toBe(COLOR.textTertiary)
    expect(screen.queryByText('Redeemed 21:43', { includeHiddenElements: true })).toBeNull()
    expect(screen.getByLabelText('Offer code redeemed 21:43')).toBeTruthy()
    await render(<DoorCode state="used" />)
    expect(screen.getByText('USED TONIGHT', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByLabelText('Offer code used tonight')).toBeTruthy()
  })

  it('ended says ENDED over the dashes, and nothing more: the day is the validity line’s, the sentence the screen’s (audit B-1)', async () => {
    await render(<DoorCode state="ended" />)
    expect(screen.getByText('ENDED', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByText('— — —', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.queryByText('This offer ended', { includeHiddenElements: true })).toBeNull()
    expect(screen.getByLabelText('Offer code ended')).toBeTruthy()
  })
})
