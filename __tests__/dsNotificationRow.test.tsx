/*
 * <NotificationRow> and <NotificationVisual> (mock-up 06; the states it does not draw, Flow 9): one flat row per
 * notification. The leading visual is chosen by who the actor is to you; a title, with the orange dot while new, and one line
 * of context; a request adds 36 pt pills; stale rows dim and say so.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native'

import * as Reanimated from 'react-native-reanimated'

import { NotificationRow, NotificationVisual } from '../components/ds/NotificationRow'
import { HueProvider, SELECTION, TWO_LINE_NAMES_FROM, type Hue } from '../components/ds/shared'
import { COLOR, FONT_FAMILY, MATERIAL } from '../lib/design/tokens'
import { H } from '../lib/haptics'
import { isLitControl } from './helpers/lit'

jest.mock('react-native-reanimated', () => ({ ...jest.requireActual('react-native-reanimated'), __esModule: true, useReducedMotion: jest.fn(() => false) }))
const reduceMotion = Reanimated.useReducedMotion as jest.Mock

/** The phone's text size: the suite's default window is at 2. */
const fontScale = (scale: number) => jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 402, height: 874, scale: 3, fontScale: scale })

const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)

let success: jest.SpyInstance
let primary: jest.SpyInstance
beforeEach(() => {
  reduceMotion.mockReturnValue(false)
  // The setting is kept between renders: the test that turns it on must not leave it on for the next.
  jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(false)
  success = jest.spyOn(H, 'success').mockImplementation(() => {})
  primary = jest.spyOn(H, 'primary').mockImplementation(() => {})
})

describe('<NotificationVisual>', () => {
  it.each([
    ['photo', { type: 'photo', uri: 'https://example.com/p.jpg' }],
    ['creature', { type: 'creature', pseudonym: 'Cosmic Panda' }],
    ['glyph', { type: 'glyph', icon: 'sparkles' }],
    ['emblem', { type: 'emblem', seed: 'nebula' }],
    ['event', { type: 'event', cover: 'https://example.com/c.jpg', badge: 'clock' }],
    ['stack', { type: 'stack', people: [{ pseudonym: 'Cosmic Panda' }, { pseudonym: 'Quiet Heron' }], extra: 1 }],
  ] as const)('%s draws at 48, decorative', async (_, visual) => {
    await render(<NotificationVisual visual={visual} size={48} testID="v" />)
    expect(flat('v')).toMatchObject({ width: 48, height: 48 })
    expect(screen.getByTestId('v', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true)
  })

  it('a merged stack shows +N', async () => {
    await render(<NotificationVisual visual={{ type: 'stack', people: [{ pseudonym: 'A' }, { pseudonym: 'B' }], extra: 1 }} size={48} testID="v" />)
    expect(screen.getByText('+1', { includeHiddenElements: true })).toBeTruthy()
  })
})

describe('mock-up 06: the row', () => {
  const event = { type: 'event', cover: 'https://example.com/c.jpg', badge: 'clock' } as const
  const row = (over: Partial<React.ComponentProps<typeof NotificationRow>> = {}) => (
    <NotificationRow visual={event} title="Starting in ~60 minutes at Atta Galatta" context="Author Evening · 24 Nov" fresh onPress={jest.fn()} testID="n" {...over} />
  )
  const styleOf = (text: string) => StyleSheet.flatten(screen.getByText(text, { includeHiddenElements: true }).props.style)
  afterEach(() => jest.restoreAllMocks())

  it('is 80 with its line, 8 above and below, 16 between its parts, and no side padding: the screen’s gutter is its inset', async () => {
    fontScale(1)
    await render(row())
    expect(flat('n')).toMatchObject({ minHeight: 80, borderBottomWidth: 1, borderBottomColor: COLOR.divider })
    const pressable = StyleSheet.flatten(screen.getByRole('button').props.style)
    expect(pressable).toMatchObject({ flexGrow: 1, alignItems: 'center', gap: 16, paddingVertical: 8 })
    expect(pressable.paddingHorizontal ?? 0).toBe(0)
  })

  it('its picture is 48 at radius 12, with a 20 pt ink badge 4 past the corner and a quiet 12 pt glyph', async () => {
    await render(row())
    expect(flat('n-art')).toMatchObject({ width: 48, height: 48 })
    expect(flat('n-art-cover').borderRadius).toBe(12)
    expect(flat('n-art-badge')).toMatchObject({ width: 20, height: 20, right: -4, bottom: -4, backgroundColor: COLOR.ink })
    expect(screen.root!.queryAll((node) => node.props.stroke === COLOR.textSecondary && node.props.width === 12).length).toBeGreaterThan(0)
  })

  it('the title is 15/20 and the context 13/20 in the quiet ink, with nothing between them', async () => {
    await render(row())
    expect(styleOf('Starting in ~60 minutes at Atta Galatta')).toMatchObject({ fontSize: 15, lineHeight: 20, fontFamily: FONT_FAMILY.brand[500], color: COLOR.textPrimary })
    expect(styleOf('Author Evening · 24 Nov')).toMatchObject({ fontSize: 13, lineHeight: 20, color: COLOR.textSecondary })
  })

  it('both still grow to twice their size', async () => {
    await render(row())
    for (const text of ['Starting in ~60 minutes at Atta Galatta', 'Author Evening · 24 Nov']) {
      expect(screen.getByText(text, { includeHiddenElements: true }).props.maxFontSizeMultiplier).toBe(2)
    }
  })

  it('the unread dot is 8 and the brand orange in every world, at the row’s middle', async () => {
    await render(<HueProvider value="rose">{row()}</HueProvider>)
    expect(flat('n-dot')).toMatchObject({ width: 8, height: 8, backgroundColor: COLOR.brandOrange })
    // Its own, so it stays at the middle where the row hangs from the first line.
    expect(StyleSheet.flatten(screen.getByTestId('n-dot', { includeHiddenElements: true }).parent!.props.style).alignSelf).toBe('center')
  })

  it('Increase Contrast strengthens its line', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await render(row())
    await act(async () => {})
    expect(flat('n').borderBottomColor).toBe(MATERIAL.hairlineIncreaseContrast)
  })

  it('a request hangs from its title’s first line, its pills under the text', async () => {
    fontScale(1)
    await render(row({ actions: [{ label: 'Accept', kind: 'lit', onPress: jest.fn() }] }))
    expect(StyleSheet.flatten(screen.getByRole('button', { name: /^Starting/ }).props.style)).toMatchObject({ flexGrow: 0, alignItems: 'flex-start', paddingTop: 16 })
    // The picture's 48 and the 16 beside it.
    expect(flat('n-slot').marginLeft).toBe(64)
  })

  it('at the accessibility sizes the picture hangs from the first line too', async () => {
    fontScale(2)
    await render(row())
    expect(StyleSheet.flatten(screen.getByRole('button').props.style).alignItems).toBe('flex-start')
  })
})

describe('<NotificationRow>', () => {
  it('reads title, context, new, with the dot', async () => {
    await render(
      <NotificationRow visual={{ type: 'creature', pseudonym: 'Cosmic Panda' }} title="Cosmic Panda liked you" context="Vinyl Night" fresh onPress={jest.fn()} testID="n" />
    )
    expect(screen.getByRole('button', { name: 'Cosmic Panda liked you, Vinyl Night, new' })).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByText('Cosmic Panda liked you', { includeHiddenElements: true }).props.style).fontFamily).toBe(FONT_FAMILY.brand[500])
    expect(screen.getByTestId('n-dot', { includeHiddenElements: true })).toBeTruthy()
  })

  it('read: 500, no dot', async () => {
    await render(<NotificationRow visual={{ type: 'glyph', icon: 'sparkles' }} title="You’re in" context="Toit" testID="n" />)
    expect(StyleSheet.flatten(screen.getByText('You’re in', { includeHiddenElements: true }).props.style).fontFamily).toBe(FONT_FAMILY.brand[500])
    expect(screen.queryByTestId('n-dot', { includeHiddenElements: true })).toBeNull()
  })

  it('a request: the pills are buttons after the row; the first is busy while pending', async () => {
    const accept = jest.fn()
    await render(
      <NotificationRow
        visual={{ type: 'photo', uri: 'https://example.com/p.jpg' }}
        title="Priya wants to be friends"
        context="From Vinyl Night"
        fresh
        actions={[
          { label: 'Accept', kind: 'lit', onPress: accept },
          { label: 'Not now', kind: 'secondary', onPress: jest.fn() },
        ]}
        testID="n"
      />
    )
    expect(screen.queryByTestId('n-dot', { includeHiddenElements: true })).toBeNull()
    await fireEvent(screen.getByRole('button', { name: 'Accept' }), 'pressIn')
    await fireEvent.press(screen.getByRole('button', { name: 'Accept' }))
    expect(accept).toHaveBeenCalledTimes(1)
    // The Flow 9 prototype: Accept (strong) plays H.primary as it's pressed; Not now plays nothing.
    expect(primary).toHaveBeenCalledTimes(1)
    await fireEvent(screen.getByRole('button', { name: 'Not now' }), 'pressIn')
    expect(primary).toHaveBeenCalledTimes(1)
    await render(
      <NotificationRow
        visual={{ type: 'photo', uri: 'p' }}
        title="Priya wants to be friends"
        context="From Vinyl Night"
        state="pending"
        actions={[{ label: 'Accept', kind: 'lit', onPress: accept }]}
      />
    )
    expect(screen.getByRole('button', { name: 'Accept' }).props.accessibilityState).toMatchObject({ busy: true })
  })

  it('the tapped pill carries the spinner; the others wait', async () => {
    const row = (state?: 'pending') => (
      <NotificationRow
        visual={{ type: 'photo', uri: 'p' }}
        title="Quiet Heron asked to join your car"
        context="The Board"
        state={state}
        actions={[
          { label: 'Join', kind: 'lit', onPress: jest.fn() },
          { label: 'View', kind: 'secondary', onPress: jest.fn() },
        ]}
      />
    )
    const { rerender } = await render(row())
    await fireEvent.press(screen.getByRole('button', { name: 'View' }))
    await rerender(row('pending'))
    expect(screen.getByRole('button', { name: 'View' }).props.accessibilityState).toMatchObject({ busy: true })
    expect(screen.getByRole('button', { name: 'Join' }).props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('Accept recorded: H.success once, the outcome replaces the pills, joins the row’s label and is said', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true })
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    const row = (state: 'pending' | 'done') => (
      <NotificationRow
        visual={{ type: 'photo', uri: 'p' }}
        title="Priya wants to be friends"
        context="From Vinyl Night"
        state={state}
        doneText="You’re friends"
        actions={[{ label: 'Accept', kind: 'lit', onPress: jest.fn() }]}
      />
    )
    const { rerender } = await render(row('pending'))
    expect(success).not.toHaveBeenCalled()
    await rerender(row('done'))
    expect(success).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Priya wants to be friends, From Vinyl Night, You’re friends')).toBeTruthy()
    expect(announce).toHaveBeenCalledWith('You’re friends')
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
  })

  it('a row that mounts done plays nothing', async () => {
    await render(<NotificationRow visual={{ type: 'photo', uri: 'p' }} title="t" context="c" state="done" doneText="You’re friends" />)
    expect(success).not.toHaveBeenCalled()
  })

  it('stale: the visual at 50%, the title quiet, “This request is no longer open”, no pills', async () => {
    await render(
      <NotificationRow
        visual={{ type: 'event', cover: 'c', badge: 'x', cancelled: true }}
        title="Open mic · late set was cancelled"
        context="Open mic"
        state="stale"
        actions={[{ label: 'View', kind: 'secondary', onPress: jest.fn() }]}
        testID="n"
      />
    )
    expect(flat('n-visual').opacity).toBe(0.5)
    expect(StyleSheet.flatten(screen.getByText('Open mic · late set was cancelled', { includeHiddenElements: true }).props.style).color).toBe(COLOR.textSecondary)
    expect(screen.getByText('This request is no longer open', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'View' })).toBeNull()
  })

  it('a tap goes where the push would, silently', async () => {
    const onPress = jest.fn()
    const spies = Object.keys(H).map((k) => jest.spyOn(H, k as keyof typeof H).mockImplementation(() => {}))
    await render(<NotificationRow visual={{ type: 'glyph', icon: 'sparkles' }} title="It’s a Blend" context="Nebula" onPress={onPress} />)
    await fireEvent.press(screen.getByRole('button', { name: 'It’s a Blend, Nebula' }))
    expect(onPress).toHaveBeenCalledTimes(1)
    for (const s of spies) expect(s).not.toHaveBeenCalled()
  })
})

describe('unread → read (motion #29)', () => {
  it('the dot goes when the row is no longer fresh', async () => {
    const visual = { type: 'glyph', icon: 'sparkles' } as const
    const view = await render(<NotificationRow visual={visual} title="It’s a Blend" context="Now" fresh testID="r" />)
    expect(screen.getByTestId('r-dot', { includeHiddenElements: true })).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByText('It’s a Blend').props.style)).toMatchObject({ fontFamily: FONT_FAMILY.brand[500] })
    await view.rerender(<NotificationRow visual={visual} title="It’s a Blend" context="Now" testID="r" />)
    expect(StyleSheet.flatten(screen.getByText('It’s a Blend').props.style)).toMatchObject({ fontFamily: FONT_FAMILY.brand[500] })
  })

  it('the dot leaves over quick on the exit curve, and is not animated at all under Reduce Motion', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'components', 'ds', 'NotificationRow.tsx'), 'utf8')
    expect(src).toMatch(/FadeOut\.duration\(DURATION\.quick\)\.easing\(Easing\.bezier\(\.\.\.EASING\.exit\)\)/)
    expect(src).toMatch(/exiting=\{reduceMotion \? undefined : DOT_EXIT\}/)
  })
})

describe('foundations C, part 2: the row in its world', () => {
  const inWorld = (hue: Hue, row: React.ReactElement) => <HueProvider value={hue}>{row}</HueProvider>
  const request = (over: Partial<React.ComponentProps<typeof NotificationRow>> = {}) => (
    <NotificationRow
      visual={{ type: 'glyph', icon: 'user-plus' }}
      title="New friend request"
      context="21 h ago"
      actions={[
        { label: 'Accept', kind: 'lit', icon: 'user-check', onPress: jest.fn() },
        { label: 'Decline', kind: 'secondary', onPress: jest.fn() },
      ]}
      testID="n"
      {...over}
    />
  )

  // Mock-up 06 has one colour in its rows, the orange dot: the tile is grey in every world (D-070).
  it.each(['ember', 'rose', 'violet'] as const)('under %s the glyph tile is grey with a white glyph', async (hue) => {
    await render(inWorld(hue, request()))
    expect(flat('n-art-tile').backgroundColor).toBe(COLOR.surfaceRaised)
    expect(JSON.stringify(screen.toJSON())).not.toContain(SELECTION[hue].glyph)
  })

  it('the banner’s visual keeps the grey tile and the white glyph under any hue', async () => {
    await render(inWorld('rose', <NotificationVisual visual={{ type: 'glyph', icon: 'bell' }} size={32} testID="v" />))
    expect(flat('v-tile').backgroundColor).toBe(COLOR.surfaceRaised)
    expect(JSON.stringify(screen.toJSON())).not.toContain(COLOR.selectionRoseGlyph)
  })

  it('Accept and Join are lit buttons with their glyph; Decline is secondary', async () => {
    await render(inWorld('rose', request()))
    expect(isLitControl(screen.getByTestId('n-pill-0'))).toBe(true)
    expect(flat('n-pill-1').backgroundColor).toBe(COLOR.surfaceRaised)
    expect(isLitControl(screen.getByTestId('n-pill-1'))).toBe(false)
  })

  it.each([
    ['a photo', { type: 'photo', uri: 'https://example.com/p.jpg' }],
    ['a creature', { type: 'creature', pseudonym: 'Velvet Heron' }],
  ] as const)('%s asking for something draws no coloured ring: its pills say it is a request', async (_, visual) => {
    await render(inWorld('rose', request({ visual })))
    expect(screen.queryByTestId('n-art-face-halo', { includeHiddenElements: true })).toBeNull()
    expect(screen.queryByTestId('n-art-face-ring', { includeHiddenElements: true })).toBeNull()
  })

  describe('You’re friends now: the moment a request is answered', () => {
    const row = (state: 'pending' | 'done', icon: 'user-plus' | 'user-check') =>
      inWorld('rose', request({ state, doneText: 'You’re friends now', visual: { type: 'glyph', icon } }))

    it('pending → done: the pills leave, the outcome line comes in with a drawn ✓, H.success plays once', async () => {
      const view = await render(row('pending', 'user-plus'))
      expect(screen.getByRole('button', { name: 'Accept' })).toBeTruthy()
      expect(screen.queryByTestId('n-done-check', { includeHiddenElements: true })).toBeNull()
      await view.rerender(row('done', 'user-check'))
      expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
      expect(screen.getByText('You’re friends now')).toBeTruthy()
      // `DrawnGlyph`: the check, stroked in the hue's light tone.
      expect(screen.getByTestId('n-done-check', { includeHiddenElements: true }).props.stroke).toBe(COLOR.selectionRoseGlyph)
      expect(success).toHaveBeenCalledTimes(1)
    })

    it('the outcome line enters on the frame it is answered, and not on a row that arrives done', async () => {
      const view = await render(row('pending', 'user-plus'))
      await view.rerender(row('done', 'user-check'))
      expect(screen.getByTestId('n-done', { includeHiddenElements: true }).props.entering).toBeDefined()
      await render(row('done', 'user-check'))
      expect(screen.getByTestId('n-done', { includeHiddenElements: true }).props.entering).toBeUndefined()
    })

    it('the outcome takes the pills’ slot at their height, so the row never changes height and needs no layout spring', async () => {
      const view = await render(row('pending', 'user-plus'))
      expect(screen.getByTestId('n').props.layout).toBeUndefined()
      const pending = flat('n-slot')
      await view.rerender(row('done', 'user-check'))
      expect(flat('n-slot')).toEqual(pending)
      expect(flat('n-slot').minHeight).toBe(36)
      // Over the slot, not under it: the line never adds its own height.
      expect(flat('n-done').position).toBe('absolute')
    })

    it('a request gone stale keeps the slot, empty, so the row does not jump', async () => {
      const view = await render(row('pending', 'user-plus'))
      const pending = flat('n-slot')
      await view.rerender(inWorld('rose', request({ state: 'stale', visual: { type: 'glyph', icon: 'user-plus' } })))
      expect(flat('n-slot')).toEqual(pending)
      expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
      expect(screen.queryByTestId('n-done', { includeHiddenElements: true })).toBeNull()
    })

    it('Reduce Motion keeps the crossfade: the pills fade out and the outcome fades in whatever the setting', async () => {
      reduceMotion.mockReturnValue(true)
      const view = await render(row('pending', 'user-plus'))
      const exiting = screen.getByTestId('n-pill-0').parent?.parent?.props.exiting
      await view.rerender(row('done', 'user-check'))
      const entering = screen.getByTestId('n-done', { includeHiddenElements: true }).props.entering
      for (const animation of [exiting, entering]) {
        expect(animation).toBeDefined()
        expect(animation.reduceMotionV).toBe(Reanimated.ReduceMotion.Never)
      }
    })
  })

  it('Accept plays H.primary on press-in and Decline nothing', async () => {
    await render(inWorld('rose', request()))
    await fireEvent(screen.getByRole('button', { name: 'Decline' }), 'pressIn')
    expect(primary).not.toHaveBeenCalled()
    await fireEvent(screen.getByRole('button', { name: 'Accept' }), 'pressIn')
    expect(primary).toHaveBeenCalledTimes(1)
  })
})

describe('an event with no cover (rc7 ruling 5)', () => {
  it('draws the event plate in the screen’s hue, never a blank square', async () => {
    await render(
      <HueProvider value="rose">
        <NotificationRow visual={{ type: 'event', cover: null, badge: 'clock' }} title="Open mic starts soon" context="Open mic" />
      </HueProvider>
    )
    const plate = screen.getByTestId('notification-event-plate', { includeHiddenElements: true })
    expect(StyleSheet.flatten(plate.props.style).backgroundColor).toBe(COLOR.selectionRoseFill)
  })
})

describe('Flow 9 A: the title keeps its verb at the largest sizes; the context keeps its time', () => {
  const dims = fontScale
  const title = 'Marc-André Lefebvre-Desrosiers wants to be friends'
  afterEach(() => jest.restoreAllMocks())

  it('two lines at the default size, eight at the accessibility sizes (a cap, never unclamped)', async () => {
    dims(1)
    const view = await render(<NotificationRow visual={{ type: 'glyph', icon: 'user-plus' }} title={title} context="23 h ago" />)
    expect(screen.getByText(title).props.numberOfLines).toBe(2)
    dims(2)
    await view.rerender(<NotificationRow visual={{ type: 'glyph', icon: 'user-plus' }} title={title} context="23 h ago" />)
    // Unclamped, iOS lays the text out with NSLineBreakByClipping: a word wider than the column ("Thiruvananthapuram" at AX)
    // broke mid-word and the next line ran out of the row ("…Night Owls are her"), seen on the sim. A cap wraps it inside.
    expect(screen.getByText(title).props.numberOfLines).toBe(8)
  })

  it('the context is one line, two from 1.2x and three at the accessibility sizes, where one cut off when it happened', async () => {
    const row = <NotificationRow visual={{ type: 'glyph', icon: 'clock' }} title="Time changed" context="Kerala Design Festival 2026 · 45 min ago" />
    dims(1)
    const view = await render(row)
    expect(screen.getByText(/^Kerala Design Festival/).props.numberOfLines).toBe(1)
    dims(TWO_LINE_NAMES_FROM)
    await view.rerender(React.cloneElement(row))
    expect(screen.getByText(/^Kerala Design Festival/).props.numberOfLines).toBe(2)
    dims(2)
    await view.rerender(React.cloneElement(row))
    expect(screen.getByText(/^Kerala Design Festival/).props.numberOfLines).toBe(3)
  })

  it('a named person with no photo is their initial', async () => {
    await render(<NotificationVisual visual={{ type: 'initial', name: 'Marc-André' }} size={48} testID="v" />)
    expect(screen.getByText('M', { includeHiddenElements: true })).toBeTruthy()
  })
})
