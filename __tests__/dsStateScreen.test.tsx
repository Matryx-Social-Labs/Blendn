/*
 * <StateScreen> and <GlyphWell> (guidelines/components/StateScreen.html): one
 * pattern for empty, failed, refused and system states, inline (56 well) and
 * full screen (80 well, actions docked), read title → body → actions, no
 * haptic of its own.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, Dimensions, StyleSheet } from 'react-native'

import { GlyphWell, StateScreen } from '../components/ds/StateScreen'
import { SELECTION } from '../components/ds/shared'
import { COLOR, MATERIAL, MAX_FONT_SCALE, TYPE } from '../lib/design/tokens'
import { H } from '../lib/haptics'
import { AX_XXXL, uncapped } from './helpers/ax'

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('expo-linear-gradient', () => {
  const { View } = jest.requireActual('react-native')
  return { LinearGradient: (props: object) => <View {...props} /> }
})

const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)
const text = (t: string) => StyleSheet.flatten(screen.getByText(t).props.style)

describe('<GlyphWell>', () => {
  it('is 56 with a secondary glyph inline, 80 with a white glyph on a whole screen', async () => {
    await render(<GlyphWell icon="users" testID="w" />)
    expect(flat('w')).toMatchObject({ width: 56, height: 56, backgroundColor: COLOR.surface })
    await render(<GlyphWell icon="users" size="screen" testID="w" />)
    expect(flat('w')).toMatchObject({ width: 80, height: 80 })
  })

  it('is decorative', async () => {
    await render(<GlyphWell icon="users" testID="w" />)
    expect(screen.queryByTestId('w')).toBeNull()
  })
})

describe('<StateScreen>', () => {
  const errorH = () => jest.spyOn(H, 'error').mockImplementation(() => {})

  it('reads title (a heading), body, then the actions, and plays no haptic', async () => {
    const error = errorH()
    const retry = jest.fn()
    await render(
      <StateScreen
        icon="cloud-off"
        title="Couldn’t load the Lobby"
        body="Check your connection and try again."
        actions={[{ label: 'Try again', kind: 'secondary', onPress: retry }]}
      />
    )
    expect(screen.getByRole('header', { name: 'Couldn’t load the Lobby' })).toBeTruthy()
    expect(text('Check your connection and try again.').color).toBe(COLOR.textSecondary)
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
    expect(retry).toHaveBeenCalledTimes(1)
    expect(error).not.toHaveBeenCalled()
  })

  it('inline, its title is quieter than the screen’s and the section’s headings; a whole screen keeps the title face (r7 M5)', async () => {
    // Room info's "Couldn’t load who’s in this room" sat at 24 pt bold under a 20 pt section heading, louder than the page.
    await render(<StateScreen icon="cloud-off" title="Couldn’t load who’s in this room" body="Check your connection and try again." />)
    const inline = text('Couldn’t load who’s in this room')
    expect(inline).toMatchObject({ fontFamily: TYPE.bodyStrong.fontFamily, fontSize: TYPE.bodyStrong.fontSize })
    expect(inline.fontSize).toBeLessThan(TYPE.heading.fontSize)
    await render(<StateScreen variant="screen" icon="cloud-off" title="Blend’n can’t reach the server" />)
    expect(text('Blend’n can’t reach the server')).toMatchObject({ fontFamily: TYPE.stateTitle.fontFamily, fontSize: TYPE.stateTitle.fontSize })
  })

  it('busy: the primary action shows its busy state', async () => {
    await render(
      <StateScreen icon="cloud-off" title="Couldn’t load the Lobby" busy actions={[{ label: 'Try again', onPress: jest.fn() }]} />
    )
    expect(screen.getByRole('button', { name: 'Try again' }).props.accessibilityState).toMatchObject({ busy: true })
  })

  it('inline: said too, queued behind what is being read (M4: a failed load replacing "Loading" said nothing)', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {})
    await render(<StateScreen icon="cloud-off" title="Couldn’t load your chats" body="Check your connection." testID="s" />)
    expect(announce).toHaveBeenCalledWith('Couldn’t load your chats. Check your connection.', { queue: true })
    announce.mockRestore()
  })

  it('a state whose title follows the typing says one fixed line, once, not a line per keystroke', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {})
    const r = await render(<StateScreen icon="search" title="No chats match “a”" announce="No chats match your search" />)
    await r.rerender(<StateScreen icon="search" title="No chats match “ab”" announce="No chats match your search" />)
    expect(announce).toHaveBeenCalledTimes(1)
    expect(announce).toHaveBeenCalledWith('No chats match your search', { queue: true })
    announce.mockRestore()
  })

  // D-070, mock-ups 13 and 17: the whole-screen state sits at the foot, left-aligned, under the thumb.
  it('full screen: bottom-anchored and 24 in, the bare 32 glyph, the state title, the lede at most 330 wide, the primary 32 under it', async () => {
    await render(
      <StateScreen variant="screen" icon="bell-off" title="No muted rooms" body="Mute a room from its info." actions={[{ label: 'Go to the Banter', onPress: jest.fn() }]} testID="s" />
    )
    expect(screen.queryByTestId('s-well')).toBeNull()
    expect(screen.getByTestId('s-glyph', { includeHiddenElements: true })).toBeTruthy()
    const column = StyleSheet.flatten(screen.getByTestId('s-scroll').props.contentContainerStyle)
    expect(column).toMatchObject({ flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 24 })
    expect(text('No muted rooms')).toMatchObject({ fontSize: 32, lineHeight: 38, textAlign: 'left', color: COLOR.textPrimary })
    expect(text('Mute a room from its info.')).toMatchObject({ fontSize: 17, lineHeight: 26, maxWidth: 330, textAlign: 'left', color: COLOR.textSecondary })
    expect(flat('s-dock').marginTop).toBe(32)
    // The state's one CTA is the primary at 52, not the lit 48 a list's state uses.
    expect(StyleSheet.flatten(screen.getByRole('button', { name: 'Go to the Banter' }).props.style).height).toBe(52)
  })

  it('full screen: the foot sits 56 from the screen’s bottom, and the glyph is always the secondary ink, lit or not (decided per advisor, mock 13 empty.css)', async () => {
    await render(<StateScreen variant="screen" icon="bell-off" litWell title="No muted rooms" testID="s" />)
    const column = StyleSheet.flatten(screen.getByTestId('s-scroll').props.contentContainerStyle)
    expect(column.paddingBottom).toBe(56)
    // Negative control: not the inset + 16 it was (50 on a 34 pt inset; 16 here, where the inset is 0).
    expect(column.paddingBottom).not.toBe(16)
    const strokes = (c: string) => screen.root!.queryAll((n) => n.props.stroke === c && n.props.width === 32).length
    expect(strokes(COLOR.textSecondary)).toBeGreaterThan(0)
    // Negative control: never the hue's glyph colour that `litWell` gave it.
    expect(strokes(SELECTION.rose.glyph)).toBe(0)
  })

  describe('in a list (01b item 27): the same page, and the list scrolls', () => {
    const page = <StateScreen icon="bell-off" title="No muted rooms" body="Mute a room." actions={[{ label: 'Go to the Banter', onPress: jest.fn() }]} variant="screen" testID="s" />
    const within = (inList: boolean) => render(React.cloneElement(page, { inList }))
    const drawn = () => ({
      title: text('No muted rooms'),
      body: text('Mute a room.'),
      dock: flat('s-dock'),
      cta: StyleSheet.flatten(screen.getByRole('button', { name: 'Go to the Banter' }).props.style),
    })

    it('fills the list from its foot, 56 from the bottom, with no scroller of its own and no sides of its own', async () => {
      await within(true)
      expect(screen.queryByTestId('s-scroll')).toBeNull()
      expect(flat('s')).toMatchObject({ flexGrow: 1, justifyContent: 'flex-end', paddingBottom: 56 })
      expect(flat('s').paddingHorizontal).toBeUndefined()
      // It may grow past the page at the largest text, so it is never held to the page's height.
      expect(flat('s').flex).toBeUndefined()
    })

    it('draws the same column and dock as the page does', async () => {
      await within(false)
      const alone = drawn()
      await screen.unmount()
      await within(true)
      expect(drawn()).toEqual(alone)
    })

    it('is said as a list’s state is, queued behind what is being read; the page alone still interrupts (control)', async () => {
      const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {})
      await within(true)
      expect(announce).toHaveBeenLastCalledWith('No muted rooms. Mute a room.', { queue: true })
      await screen.unmount()
      await within(false)
      expect(announce).toHaveBeenLastCalledWith('No muted rooms. Mute a room.', { queue: false })
    })

    it('without the prop the page keeps its own scroller, gutter and foot (control)', async () => {
      await within(false)
      expect(StyleSheet.flatten(screen.getByTestId('s-scroll').props.contentContainerStyle)).toEqual({
        flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 24, paddingBottom: 56,
      })
      expect(flat('s')).toEqual({ flex: 1 })
    })
  })

  it('inline keeps the centred well (control)', async () => {
    await render(<StateScreen icon="bell-off" title="No muted rooms" actions={[{ label: 'Go to the Banter', onPress: jest.fn() }]} testID="s" />)
    expect(flat('s-well').width).toBe(56)
    expect(text('No muted rooms').textAlign).toBe('center')
    expect(StyleSheet.flatten(screen.getByRole('button', { name: 'Go to the Banter' }).props.style).height).toBe(48)
  })

  it('full screen: the actions docked, and the screen announced on arrival', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {})
    await render(
      <StateScreen
        variant="screen"
        icon="circle-slash"
        title="Not open to you"
        body="This event is 21+."
        actions={[{ label: 'OK', kind: 'primary', onPress: jest.fn() }]}
        testID="s"
      />
    )
    expect(screen.getByTestId('s-dock')).toBeTruthy()
    expect(announce).toHaveBeenCalledWith('Not open to you. This event is 21+.', { queue: false })
  })

  it('Increase Contrast: the well’s hairline, a white glyph, white body text', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await render(<StateScreen icon="users" title="Nobody else is here yet" body="People show up as they check in." testID="s" />)
    await act(async () => {})
    expect(flat('s-well').borderColor).toBe(MATERIAL.hairlineIncreaseContrast)
    expect(text('People show up as they check in.').color).toBe(COLOR.textPrimary)
  })
})

describe('<StateScreen gutter> (Going’s empty state: the frame’s left 24 / right 24)', () => {
  it('stops the body and the action at the page margins when asked, and adds nothing by default', async () => {
    await render(<StateScreen icon="calendar" title="Nothing here yet" body="Tap the heart." actions={[{ label: 'Browse events', onPress: jest.fn() }]} gutter testID="s" />)
    expect(flat('s')).toMatchObject({ paddingHorizontal: 24 })
    await render(<StateScreen icon="calendar" title="Nothing here yet" testID="s" />)
    expect(flat('s').paddingHorizontal).toBeUndefined()
  })

  it('Going draws both its states with it, 96 pt under the title (the frame: title at 124, state at 260)', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', '(tabs)', 'going.tsx'), 'utf8') as string
    expect(src.match(/gutter\n\s*testID="going-(empty|failed)"/g)).toHaveLength(2)
    // The 96 pt is the scroll's top padding since the states scroll at the accessibility sizes (RC drive D2).
    expect(src).toMatch(/stateBlock: \{ paddingTop: SPACE\.xxxl \* 2,/)
  })
})

it('balances the title’s wrap on Android, so a two-line title never leaves one word alone', async () => {
  await render(<StateScreen icon="users" title="Meet other crews" body="x" />)
  expect(screen.getByRole('header', { name: 'Meet other crews' }).props.textBreakStrategy).toBe('balanced')
})

describe('at AX XXXL (A21, A25: the title and body pushed the actions off the screen)', () => {
  const window = Dimensions.get('window')
  beforeEach(() => act(async () => Dimensions.set({ window: { ...window, fontScale: AX_XXXL }, screen: { ...window, fontScale: AX_XXXL } })))
  afterEach(() => Dimensions.set({ window, screen: window }))
  const actions = [{ label: 'Try again', onPress: jest.fn() }]

  it('a whole screen: the title at the title cap, the body, its link and the note at their role caps; the actions render', async () => {
    await render(
      <StateScreen
        variant="screen"
        icon="wifi-off"
        title="You’re offline"
        body="Check your connection, or read the help page."
        bodyLink={{ text: 'help page', onPress: jest.fn() }}
        note="Last synced 9:41 PM"
        actions={actions}
        testID="s"
      />
    )
    expect(screen.getByText('You’re offline').props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.stateTitle)
    expect(screen.getByText(/Check your connection/).props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.lede)
    expect(screen.getByText('Last synced 9:41 PM').props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.meta)
    expect(uncapped(screen.toJSON())).toEqual([])
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
  })

  it('inline, and with a mono note: every line capped at its role', async () => {
    await render(<StateScreen icon="users" title="Nobody here yet" body="When friends check in, they show here." note="ref 8f2c-41aa" noteMono actions={actions} />)
    expect(screen.getByText('Nobody here yet').props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.bodyStrong)
    expect(screen.getByText('ref 8f2c-41aa').props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.caption)
    expect(uncapped(screen.toJSON())).toEqual([])
  })
})
