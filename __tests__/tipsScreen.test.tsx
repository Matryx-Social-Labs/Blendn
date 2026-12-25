/**
 * Settings › Help › Tips (R4-2): every coach-mark sentence, grouped by screen, reading only. The sentences live with their
 * marks; this fails when one drifts from the list.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Dimensions, Platform, StyleSheet } from 'react-native'
import { readFileSync } from 'fs'
import { join } from 'path'

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() }, useIsFocused: () => true }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 62, bottom: 34, left: 0, right: 0 }) }))
jest.mock('../lib/useAuth', () => ({ useAuth: () => ({ user: { id: 'u_me' } }), currentUserId: () => 'u_me' }))

import { router } from 'expo-router'
import TipsScreen from '../app/tips'
import { COACH_TIPS } from '../lib/coachMarks'
import { androidSpToDp } from '../lib/design/androidFontScale'
import { COLOR, FONT_FAMILY } from '../lib/design/tokens'

const source = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8')

describe('the Tips screen', () => {
  it('says what it is, and lists every tip with where and when as one quiet line', async () => {
    await render(<TipsScreen />)
    expect(screen.getByText(/Each tip shows once/)).toBeTruthy()
    for (const tip of COACH_TIPS) {
      expect(screen.getByText(tip.text)).toBeTruthy()
      expect(screen.getByText(`${tip.screen} · ${tip.when}`)).toBeTruthy()
    }
  })

  // Board remaining-screens 04 A: grouped by the night, in its order, the labels in sentence case.
  it('groups the tips by the night, in the night’s order, with sentence-case labels', async () => {
    await render(<TipsScreen />)
    const groups = screen.getAllByRole('header').filter((h) => h.props.children !== 'Tips')
    expect(groups.map((h) => h.props.children)).toEqual(['Before you go', 'At the door', 'Inside', 'After'])
    for (const h of groups) expect(StyleSheet.flatten(h.props.style).textTransform).not.toBe('uppercase')
    expect(screen.getByTestId('tips-at-the-door-card')).toBeTruthy()
    expect(screen.queryByTestId('tip-door_pass')).toBeNull()
  })

  it('puts each tip under its moment: saving before, the button and the code at the door, the Room and the Mix inside, muting after', () => {
    const night = Object.fromEntries(COACH_TIPS.map((t) => [t.id, t.night]))
    expect(night).toEqual({
      events_preview_hint: 'Before you go',
      centre_button_checkin: 'At the door',
      door_pass: 'At the door',
      room_reveal: 'Inside',
      blend_first_open: 'Inside',
      banter_swipe_mute: 'After',
    })
  })

  it('replays nothing: a tip is not a button', async () => {
    await render(<TipsScreen />)
    expect(screen.queryAllByRole('button', { name: /Hold an event/ })).toHaveLength(0)
    await fireEvent.press(screen.getByText('Hold an event to save, share or preview it.'))
    expect(router.push).not.toHaveBeenCalled()
  })

  it('goes back', async () => {
    await render(<TipsScreen />)
    await fireEvent.press(screen.getByLabelText('Back'))
    expect(router.back).toHaveBeenCalled()
  })
})

/** Mock-up 21 at 402 pt wide, by its measured boxes: a rail down the night, one stop per moment. */
describe('mock-up 21', () => {
  const window = Dimensions.get('window')
  const styleOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)
  const textStyle = (words: string | RegExp) => StyleSheet.flatten(screen.getByText(words).props.style)
  const draw = async (fontScale = 1) => {
    await act(async () => Dimensions.set({ window: { ...window, fontScale }, screen: { ...window, fontScale } }))
    await render(<TipsScreen />)
  }
  afterEach(() => act(async () => Dimensions.set({ window, screen: window })))

  it('starts at y 128 with the intro, 15/20 regular, and the first stop 32 under it', async () => {
    await draw()
    const content = StyleSheet.flatten(screen.getByTestId('tips-scroll').props.contentContainerStyle)
    expect(content).toMatchObject({ paddingTop: 128, paddingHorizontal: 24 })
    expect(content.gap).toBeUndefined()
    expect(textStyle(/^Each tip shows once/)).toMatchObject({ marginBottom: 32, fontSize: 15, lineHeight: 20, color: COLOR.textSecondary, fontFamily: FONT_FAMILY.brand[400] })
  })

  it('each stop: 28 in, 32 to the next (none after the last), no card', async () => {
    await draw()
    expect(styleOf('tips-before-you-go')).toMatchObject({ paddingLeft: 28, paddingBottom: 32 })
    expect(styleOf('tips-after')).toMatchObject({ paddingLeft: 28, paddingBottom: 0 })
    expect(styleOf('tips-before-you-go-card')?.borderWidth).toBeUndefined()
  })

  it('a white 8 pt dot level with the moment’s name, and a 16% line from under it to the next', async () => {
    await draw()
    expect(styleOf('tips-at-the-door-dot')).toMatchObject({ position: 'absolute', left: 0, top: 6, width: 8, height: 8, borderRadius: 4, backgroundColor: COLOR.textPrimary })
    expect(styleOf('tips-at-the-door-line')).toMatchObject({ position: 'absolute', left: 3.5, top: 20, bottom: 2, width: 1, backgroundColor: COLOR.hairlineStrong })
  })

  it('the moment in 20/500, its first tip 28 under the stop’s top; a tip in 16/22, its place 4 under it, 16 to the next', async () => {
    await draw()
    const name = textStyle('Inside')
    expect(name).toMatchObject({ fontSize: 20, lineHeight: 28, fontFamily: FONT_FAMILY.brand[500], color: COLOR.textPrimary })
    // A 28 line drawn where the mock-up has 20: 4 up, and the gap under it 4 less.
    expect(name.marginTop + name.lineHeight + name.marginBottom).toBe(28)
    expect(textStyle('Swipe a chat left to mute it.')).toMatchObject({ fontSize: 16, lineHeight: 22, fontFamily: FONT_FAMILY.brand[400], color: COLOR.textPrimary })
    const where = textStyle(/^The Banter · /)
    expect(where).toMatchObject({ fontSize: 13, lineHeight: 20, color: COLOR.textTertiary })
    expect(where.marginTop + where.lineHeight + where.marginBottom).toBe(4 + 16)
    expect(styleOf('tips-inside-card').gap).toBe(16)
  })

  it('at the largest text the dot stays level with the name it marks', async () => {
    await draw(3)
    const cap = screen.getByText('Inside').props.maxFontSizeMultiplier
    const name = textStyle('Inside')
    const middle = name.marginTop + (name.lineHeight * Math.min(3, cap)) / 2
    expect(styleOf('tips-inside-dot').top + 4).toBeCloseTo(middle)
    expect(styleOf('tips-inside-line').top).toBeCloseTo(middle + 10)
  })

  it('on Android 14, whose own curve draws the 20 pt name at 34 on a 47.6 line at 2.0, it stays level too', async () => {
    const was = { OS: Platform.OS, Version: Platform.Version }
    const os = (OS: string, Version: number | string) => {
      Object.defineProperty(Platform, 'OS', { value: OS, configurable: true })
      Object.defineProperty(Platform, 'Version', { value: Version, configurable: true })
    }
    os('android', 34)
    try {
      await draw(2)
      expect(styleOf('tips-inside-dot').top + 4).toBeCloseTo(-4 + (androidSpToDp(20, 2) * 28) / 20 / 2)
    } finally {
      os(was.OS, was.Version)
    }
  })

  it('the intro and each tip’s place grow to twice their size, as they did before', async () => {
    await draw()
    expect(screen.getByText(/^Each tip shows once/).props.maxFontSizeMultiplier).toBe(2)
    expect(screen.getByText(/^The Banter · /).props.maxFontSizeMultiplier).toBe(2)
  })
})

describe('the list and the marks say the same words', () => {
  const where: Record<string, string> = {
    events_preview_hint: 'app/(tabs)/events.tsx',
    room_reveal: 'components/blendn/BlendnScreen.tsx',
    door_pass: 'app/offer/[id].tsx',
    banter_swipe_mute: 'app/(tabs)/chat.tsx',
  }
  for (const [id, file] of Object.entries(where)) {
    it(`${id}: the sentence is the one in ${file}`, () => {
      const tip = COACH_TIPS.find((t) => t.id === id)!
      expect(source(file)).toContain(tip.text)
    })
  }

  it('the centre button names its place where the list says "the venue", and says the rest the same', () => {
    const tip = COACH_TIPS.find((t) => t.id === 'centre_button_checkin')!
    expect(source('app/(tabs)/_layout.tsx')).toContain(tip.text.replace('the venue', '${checkInVenue}'))
  })

  it('the Blend card’s welcome ends with the list’s sentence', () => {
    const tip = COACH_TIPS.find((t) => t.id === 'blend_first_open')!
    expect(source('lib/crewsScreens.ts')).toContain(tip.text)
  })

  it('every mark in the app is listed, and nothing is listed that is not built', () => {
    const ids = Array.from(source('lib/coachMarks.ts').matchAll(/^\s+\| '([a-z_]+)'/gm), (m) => m[1])
    expect(COACH_TIPS.map((t) => t.id).sort()).toEqual(ids.sort())
  })
})

// D-L13: when a tip shows, said as a person would, never as a developer's condition. Negative control: the old lines fail it.
it('says when each tip shows in plain outcomes', () => {
  for (const tip of COACH_TIPS) expect(tip.when).not.toMatch(/on screen|it changes because|one is live|The first time/)
})
