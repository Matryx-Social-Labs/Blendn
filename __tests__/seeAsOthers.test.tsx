/**
 * "See as others do" (Me + settings A 01, SCRUM-1099): your own card as a room reads it, from `GET /me/preview` and nothing
 * guessed on the phone. Read-only: no Wave, Message or Block / Report. The anonymous side never carries the named side's
 * fields (negative control: a card built from `named` on both sides fails "shows nothing of you").
 */
import { act, fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { StyleSheet } from 'react-native'
import * as Reanimated from 'react-native-reanimated'
import { withTiming } from 'react-native-reanimated'

import { SeeAsOthersSheet } from '../components/profile/SeeAsOthersSheet'
import { MeIdentity } from '../components/profile/MeSections'
import { mePreviewFrom } from '../lib/mePreview'
import { COLOR, FONT_FAMILY, MAX_FONT_SCALE } from '../lib/design/tokens'
import { withheldUnlessVisible } from '../lib/profileIdentity'
import { atScale, resetScale } from './helpers/ax'

const mockPreview = jest.fn()
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))
jest.mock('../lib/useAuth', () => ({ useAuth: () => ({ user: { id: 'u_me' } }) }))
let mockReduceMotion = false
jest.mock('../lib/motion', () => ({ ...jest.requireActual('../lib/motion'), useReducedMotion: () => mockReduceMotion }))
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated')
  return { ...actual, __esModule: true, withTiming: jest.fn(actual.withTiming) }
})
jest.mock('../lib/apiClient', () => ({ apiClient: { getMePreview: () => mockPreview() } }))
jest.mock('../lib/logger', () => ({ Logger: { debug: jest.fn(), warn: jest.fn(), error: jest.fn(), info: jest.fn() } }))
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('../components/OptimizedImage', () => ({ OptimizedImage: () => null }))
// The Sheet's own behaviour is its own suite's: here it is its title, its content, its actions, and a dismissal on demand.
let mockDismissed: () => void = () => {}
jest.mock('../components/ds/Sheet', () => {
  const { Pressable, Text, View } = jest.requireActual('react-native')
  return {
    Sheet: (p: { visible: boolean; title: string; titleVariant?: string; children: unknown; actions?: { label: string; onPress: () => void; kind?: string; testID?: string }[]; onDismissed?: () => void }) => {
      mockDismissed = p.onDismissed ?? (() => {})
      return p.visible ? (
        <View>
          <Text testID={`title-${p.titleVariant}`}>{p.title}</Text>
          {p.children as never}
          {p.actions?.map((a) => (
            <Pressable key={a.label} testID={a.testID} onPress={a.onPress}>
              <Text>{a.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null
    },
  }
})
afterEach(resetScale)

const payload = {
  pseudonym: 'Velvet Otter',
  anonymous: { id: 'me', name: 'Velvet Otter', pseudonym: 'Velvet Otter', age: 27, location: 'Toronto', isOwnProfile: false, identityVisible: false },
  named: {
    id: 'me', name: 'Marc-André', image: 'https://cdn/i.jpg', photos: ['https://cdn/a.jpg'], bio: 'Terrible karaoke singer.', occupation: 'Product designer',
    education: null, languages: [], homeState: null, sign: null, age: 27, location: 'Toronto', interests: [{ id: '1', name: 'Karaoke', slug: 'karaoke', icon: null }],
    isOwnProfile: false, identityVisible: true, badges: [],
  },
}
const sparse = { ...payload, named: { ...payload.named, image: null, photos: [], bio: null, occupation: null, interests: [] } }
/** A server that sent everything on both cards and said only, on the first, that a stranger may not see it. */
const leaky = { ...payload, anonymous: { ...payload.named, name: 'Velvet Otter', pseudonym: 'Velvet Otter', identityVisible: false } }
const ok = (data: unknown) => ({ success: true, data })
const onClose = jest.fn()
const onEdit = jest.fn()
const sheet = (visible = true) => <SeeAsOthersSheet visible={visible} onClose={onClose} onEdit={onEdit} />
const open = async (data: unknown = ok(payload)) => {
  mockPreview.mockResolvedValue(data)
  await render(sheet())
  await act(async () => {})
}
const show = async () => act(async () => fireEvent.press(screen.getByRole('tab', { name: 'Shown' })))
beforeEach(() => jest.clearAllMocks())

describe('mePreviewFrom', () => {
  const NAMED = { name: 'Marc-André', age: 27, photos: ['https://cdn/a.jpg'], bio: 'Terrible karaoke singer.', interests: ['Karaoke'], occupation: 'Product designer', identityVisible: true }

  it('reads both cards; nothing named reaches the anonymous one', () => {
    const read = mePreviewFrom(payload)
    expect(read?.named).toEqual(NAMED)
    expect(read?.anonymous).toMatchObject({ name: 'Velvet Otter', photos: [], interests: [], identityVisible: false })
  })

  it('withholds what the real page of somebody else withholds, by that page’s own rule, whatever the answer carried', () => {
    const read = mePreviewFrom(leaky)
    expect(read?.anonymous).toEqual(withheldUnlessVisible({ ...NAMED, name: 'Velvet Otter', identityVisible: false }))
    expect(JSON.stringify(read?.anonymous)).not.toMatch(/27|karaoke|Product designer|cdn/i)
    // Before you show who you are is hidden by definition, even where the flag itself is wrong.
    expect(mePreviewFrom({ ...leaky, anonymous: { ...leaky.anonymous, identityVisible: true } })?.anonymous).toEqual(read?.anonymous)
    // Nor does the Shown side take its own word for it: only the server's `identityVisible` shows a person.
    expect(JSON.stringify(mePreviewFrom({ ...payload, named: { ...payload.named, identityVisible: undefined } })?.named)).not.toMatch(/27|karaoke|Product designer|cdn/i)
  })

  it('has no anonymous card before a first room: the server’s "Attendee" is never drawn as a name', () => {
    expect(mePreviewFrom({ ...payload, pseudonym: null, anonymous: { ...payload.anonymous, name: 'Attendee', pseudonym: undefined } })?.anonymous).toBeNull()
  })

  it('falls back to the account image, and is null for anything that is not a preview', () => {
    expect(mePreviewFrom({ ...payload, named: { ...payload.named, photos: [] } })?.named.photos).toEqual(['https://cdn/i.jpg'])
    for (const bad of [null, undefined, {}, { pseudonym: 'x' }, { ...payload, named: { name: 7 } }]) expect(mePreviewFrom(bad)).toBeNull()
  })
})

describe('the sheet', () => {
  it('opens on Nickname: the pseudonym, "Nickname only" with no age (D-030), and shows nothing of you', async () => {
    await open()
    expect(screen.getByText('Velvet Otter')).toBeTruthy()
    expect(screen.getByTestId('see-as-card-meta', { includeHiddenElements: true }).props.children).toBe('Nickname only')
    expect(screen.getByRole('tab', { name: 'Nickname' })).toBeTruthy()
    expect(screen.queryByText(/Marc-André|karaoke|Karaoke|designer/)).toBeNull()
    // A room no longer sees your age or city before you show who you are (D-030), so the preview never says it does.
    expect(screen.queryByText(/27|your city|your age|Toronto/)).toBeNull()
  })

  it('Nickname shows nothing a stranger cannot see, even when the answer carried it all', async () => {
    await open(ok(leaky))
    expect(screen.getByText('Velvet Otter')).toBeTruthy()
    expect(screen.getByTestId('see-as-card-meta', { includeHiddenElements: true }).props.children).toBe('Nickname only')
    expect(screen.queryByText(/Marc-André|karaoke|Product designer|27|^(About|Interests|Work)$/i)).toBeNull()
    expect(screen.queryByTestId('see-as-card-face-photo', { includeHiddenElements: true })).toBeNull()
    // The same fields, on the side they belong to, are drawn (control).
    await show()
    expect(screen.getByText('Terrible karaoke singer.')).toBeTruthy()
    expect(screen.getByTestId('see-as-card-face-photo', { includeHiddenElements: true })).toBeTruthy()
  })

  it('Shown: first name, "Shown to you · 27", bio, interests and work', async () => {
    await open()
    await show()
    for (const t of ['Marc-André', 'Shown to you · 27', 'Terrible karaoke singer.', 'Karaoke', 'Product designer']) expect(screen.getByText(t)).toBeTruthy()
    expect(screen.queryByText('Velvet Otter')).toBeNull()
  })

  it('both sides hold the longest strings whole, each over its own line (D-088)', async () => {
    const nickname = 'The Extraordinarily Contemplative Hippopotamus'
    const name = 'Venkatanarasimharajuvaripeta'
    const city = 'Thiruvananthapuram Cantonment, Kerala'
    await open(ok({ ...payload, pseudonym: nickname, anonymous: { ...payload.anonymous, pseudonym: nickname }, named: { ...payload.named, name, location: city } }))
    const whole = (words: string) => expect(screen.getByText(words, { includeHiddenElements: true }).props.numberOfLines).toBeUndefined()
    whole(nickname)
    whole('People in a room see this name until you show who you are, with what you answer there and what you have in common. In bigger rooms they may also see your field of work and a badge. This name is from your last room; each room gives you its own.')
    await show()
    whole(name)
    whole('People you show yourself to see this and the rest of your profile. In a room they also see what you answer there and the events you’ve both been to.')
  })

  it('is drawn as mock-ups 35 and 36 draw it', async () => {
    await atScale(1)
    const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)
    const text = (words: string) => StyleSheet.flatten(screen.getByText(words, { includeHiddenElements: true }).props.style)
    await open()
    // The 20/28 title (dsSheet.test.tsx has what `heading` draws).
    expect(screen.getByTestId('title-heading')).toHaveTextContent('See as others do')
    // 16 between the switch, the person and the note; the 72 face with no ring, 16 from the name.
    expect(flat('see-as-body').gap).toBe(16)
    expect(flat('see-as-card-head')).toMatchObject({ flexDirection: 'row', gap: 16 })
    expect(flat('see-as-card-face')).toMatchObject({ width: 72, height: 72 })
    expect(screen.queryByTestId('see-as-card-face-ring', { includeHiddenElements: true })).toBeNull()
    expect(text('Velvet Otter')).toMatchObject({ fontFamily: FONT_FAMILY.brand[500], fontSize: 20, lineHeight: 28 })
    expect(text('Nickname only')).toMatchObject({ fontFamily: FONT_FAMILY.brand[400], fontSize: 14, lineHeight: 20, color: COLOR.textSecondary })
    // The note: a 20 glyph in the quiet grey, 12 to the words.
    expect(flat('see-as-note').gap).toBe(12)
    const [glyph] = screen.getByTestId('see-as-note', { includeHiddenElements: true }).queryAll((n) => n.type === 'RNSVGSvgView')
    expect(glyph.props.bbWidth).toBe(20)

    await show()
    // As large as the reader asks, up to twice, as these labels were.
    expect(screen.getByText('About', { includeHiddenElements: true }).props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.meta)
    expect(text('About')).toMatchObject({ fontFamily: FONT_FAMILY.brand[400], fontSize: 12, lineHeight: 16, color: COLOR.textTertiary })
    expect(text('Terrible karaoke singer.')).toMatchObject({ fontFamily: FONT_FAMILY.brand[400], fontSize: 15, lineHeight: 22 })
    expect(text('Karaoke')).toMatchObject({ fontFamily: FONT_FAMILY.brand[400], fontSize: 13 })
    expect(flat('see-as-tag-0')).toMatchObject({ minHeight: 32, borderRadius: 12, borderWidth: 1, borderColor: COLOR.hairline, paddingHorizontal: 12 })
    for (const said of ['About, Terrible karaoke singer.', 'Work, Product designer']) expect(screen.getByLabelText(said)).toBeTruthy()
  })

  describe('its height between the two sides (mock-ups 35 and 36 move the sheet over 320 ms)', () => {
    const measured = (height: number) => act(async () => fireEvent(screen.getByTestId('see-as-measure'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 354, height } } }))
    const drawn = () => (Reanimated as unknown as { getAnimatedStyle: (n: unknown) => { height?: number | 'auto' } }).getAnimatedStyle(screen.getByTestId('see-as-eased')).height
    const eases = () => (withTiming as jest.Mock).mock.calls.filter(([to]) => to === 420)
    beforeEach(() => (withTiming as jest.Mock).mockClear())
    afterEach(() => {
      mockReduceMotion = false
    })

    it('takes its first height at once, then eases to the other side’s over 320 ms', async () => {
      await open()
      await measured(160)
      expect(withTiming).not.toHaveBeenCalledWith(160, expect.anything())
      expect(drawn()).toBe(160)
      await show()
      await measured(420)
      expect(eases()).toEqual([[420, expect.objectContaining({ duration: 320 })]])
      expect(StyleSheet.flatten(screen.getByTestId('see-as-eased').props.style).overflow).toBe('hidden')
    })

    it('is a cut under Reduce Motion: no height is held, so the sheet is the new side’s in the same frame', async () => {
      mockReduceMotion = true
      await open()
      await measured(160)
      await show()
      await measured(420)
      expect(eases()).toEqual([])
      expect(drawn()).toBe('auto')
    })

    it('lets go of its height when Reduce Motion comes on with the sheet open, so the taller side is not cut', async () => {
      await open()
      await measured(160)
      expect(drawn()).toBe(160)
      mockReduceMotion = true
      await show()
      await waitFor(() => expect(drawn()).toBe('auto'))
    })
  })

  it('at the largest text the face sits above the name', async () => {
    await atScale(3)
    await open()
    expect(StyleSheet.flatten(screen.getByTestId('see-as-card-head').props.style).flexDirection).toBe('column')
  })

  it('is read-only on both sides: no Wave, Message, or Block / Report', async () => {
    await open()
    expect(screen.queryByLabelText(/Wave|Message|Block or report/)).toBeNull()
    await show()
    expect(screen.queryByLabelText(/Wave|Message|Block or report/)).toBeNull()
  })

  it('has one way to a page of yourself, the row on the Shown side, opened once the sheet has left the screen (D-088)', async () => {
    await open()
    expect(screen.queryByText('See your full profile')).toBeNull()
    await show()
    await userEvent.press(screen.getByRole('button', { name: 'See your full profile' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    // iOS refuses to present over a Modal that is still leaving.
    expect(router.push).not.toHaveBeenCalled()
    await act(async () => mockDismissed())
    expect(router.push).toHaveBeenCalledWith({ pathname: '/user/[id]', params: { id: 'u_me' } })
    expect(onEdit).not.toHaveBeenCalled()
    // A later plain close opens nothing.
    await act(async () => mockDismissed())
    expect(router.push).toHaveBeenCalledTimes(1)
  })

  it('keeps the row beside Edit profile when there is almost nothing to show', async () => {
    await open(ok(sparse))
    await show()
    expect(screen.getByRole('button', { name: 'See your full profile' })).toBeTruthy()
    expect(screen.getByTestId('see-as-edit')).toBeTruthy()
  })

  it('has no actions with something to show', async () => {
    await open()
    await show()
    expect(screen.queryByText('Edit profile')).toBeNull()
  })

  it('a plain close opens nothing', async () => {
    await open()
    await act(async () => mockDismissed())
    expect(onEdit).not.toHaveBeenCalled()
  })

  it('with only a name, says what would show and offers Edit profile instead', async () => {
    await open(ok(sparse))
    await show()
    expect(screen.getByText('Your photo, bio, interests and work show here once you add them.')).toBeTruthy()
    await userEvent.press(screen.getByText('Edit profile'))
    // Only once the sheet has left.
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onEdit).not.toHaveBeenCalled()
    await act(async () => mockDismissed())
    expect(onEdit).toHaveBeenCalledTimes(1)
  })

  it('before a first room: says so, and invents no name', async () => {
    await open(ok({ ...payload, pseudonym: null, anonymous: { ...payload.anonymous, name: 'Attendee' } }))
    expect(screen.getByText('You get a room name when you check in')).toBeTruthy()
    expect(screen.queryByText(/Attendee|Velvet Otter/)).toBeNull()
  })

  it('a failed read says so, and Try again reads again', async () => {
    await open({ success: false })
    expect(screen.getByText('Your preview didn’t load')).toBeTruthy()
    mockPreview.mockResolvedValue(ok(payload))
    await act(async () => fireEvent.press(screen.getByText('Try again')))
    expect(screen.getByText('Velvet Otter')).toBeTruthy()
  })

  it('reads only when opened, and reads afresh each time (an edit in between shows)', async () => {
    mockPreview.mockResolvedValue(ok(payload))
    const { rerender } = await render(sheet(false))
    await act(async () => {})
    expect(mockPreview).not.toHaveBeenCalled()
    await rerender(sheet(true))
    await act(async () => {})
    await rerender(sheet(false))
    await rerender(sheet(true))
    await act(async () => {})
    expect(mockPreview).toHaveBeenCalledTimes(2)
  })

  it('is a skeleton until it lands', async () => {
    mockPreview.mockReturnValue(new Promise(() => {}))
    await render(sheet())
    expect(screen.getByLabelText('Loading your preview')).toBeTruthy()
  })
})

describe('Me', () => {
  const me = (onPreview = jest.fn(), onEdit = jest.fn()) => <MeIdentity name="Marc-André Lefebvre-Desrosiers" age={27} onEdit={onEdit} onPhoto={jest.fn()} onPreview={onPreview} />

  it('has See as others do beside Edit profile', async () => {
    const [onPreview, onEdit] = [jest.fn(), jest.fn()]
    await render(me(onPreview, onEdit))
    await userEvent.press(screen.getByTestId('me-preview'))
    expect(onPreview).toHaveBeenCalledTimes(1)
    expect(onEdit).not.toHaveBeenCalled()
    await userEvent.press(screen.getByTestId('me-edit'))
    expect(onEdit).toHaveBeenCalledTimes(1)
    expect(screen.getByText('See as others do')).toBeTruthy()
  })

  it('stacks the two at the largest text, each the full width', async () => {
    await atScale(3)
    await render(me())
    expect(screen.getByTestId('me-actions').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ flexDirection: 'column' })]))
  })
})
