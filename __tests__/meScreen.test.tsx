/**
 * The Me tab on the design system (Flow 6 `me`): its states render, its circles go where the frame puts them, and the entrance
 * is the DS list-enter (28 ms apart, capped), not the old 70 ms × 9.
 */
import { readFileSync } from 'fs'
import { join } from 'path'

import { SHOWN_TO_NOBODY } from '../components/profile/MeBadges'
import { act, fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo, Dimensions, Platform, StyleSheet } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'

const mockPush = jest.fn()
const mockNavigate = jest.fn()
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockPush(...a), navigate: (...a: unknown[]) => mockNavigate(...a) },
  useFocusEffect: (cb: () => void) => require('react').useEffect(cb, [cb]),
  useIsFocused: () => true,
  useScrollToTop: () => {},
}))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 59, bottom: 34, left: 0, right: 0 }) }))
jest.mock('../components/OptimizedImage', () => ({ OptimizedImage: () => null }))
jest.mock('../components/ds/Orbs', () => ({ Orbs: () => null }))
jest.mock('../app/(tabs)/_layout', () => ({ TAB_BAR_CLEARANCE: 98 }))
jest.mock('../lib/useAuth', () => {
  const auth = { user: { id: 'me' }, loading: false }
  return { useAuth: () => auth }
})
jest.mock('../lib/apiClient', () => ({
  apiClient: {
    getPublicProfile: jest.fn(),
    getProfile: jest.fn(),
    getMyAttendance: jest.fn(),
    getFriends: jest.fn(async () => ({ success: true, data: { count: 9, friends: [] } })),
    getFriendRequests: jest.fn(async () => ({ success: true, data: { incoming: [{ id: 'r1' }, { id: 'r2' }] } })),
    updateProfile: jest.fn(),
  },
}))
jest.mock('../lib/crewsApi', () => ({
  crewsApi: { myCrews: jest.fn(async () => ({ success: true, data: { crews: [{ crewId: 'c1', emblemSeed: 'a' }, { crewId: 'c2', emblemSeed: 'b' }], invites: [{ crewId: 'c3' }] } })) },
}))

/* eslint-disable import/first */
import Profile from '../app/(tabs)/profile'
import { apiClient } from '../lib/apiClient'
import { COLOR, FONT_FAMILY, SIZE, SPACE } from '../lib/design/tokens'
import { H } from '../lib/haptics'
import { queryCache } from '../lib/queryCache'
import * as FadeInUpModule from '../components/motion/FadeInUp'
import { noteReturn } from '../lib/backFromBackground'
import { resetFriendRequests } from '../lib/friendRequests'
import { resetCrewInvites } from '../lib/crewInvites'
/* eslint-enable import/first */

const api = apiClient as jest.Mocked<typeof apiClient>
const PROFILE = {
  success: true,
  data: {
    id: 'me', name: 'Sam', age: 28, education: 'NID Ahmedabad', location: 'Bengaluru', occupation: 'Product designer', bio: 'Records and late trains.',
    interests: ['Vinyl'], photos: ['https://cdn/a.jpg'], memberSince: '2025-03-04T00:00:00Z',
    stats: { eventsAttended: 14, eventsFavorited: 6, eventsOrganized: 0 },
  },
}

// Let the screen's own background requests land inside this test, so they cannot overlap the next one's act scope.
afterEach(async () => {
  jest.useRealTimers()
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50))
  })
})

beforeEach(() => {
  jest.clearAllMocks()
  queryCache.invalidate('')
  // Me reads the one shared list of each ask (requests placement A): each test starts them from nothing.
  resetFriendRequests()
  resetCrewInvites()
})

it('draws the frame: name, circles, requests, crews with its count and dot, stats, nights', async () => {
  api.getPublicProfile.mockResolvedValue(PROFILE as never)
  api.getMyAttendance.mockResolvedValue({ success: true, data: { events: [{ id: 'e1', title: 'Vinyl Night', start_time: '2020-01-01T20:00:00Z', end_time: '2020-01-01T23:00:00Z', cover_image_url: null }] } } as never)
  await render(<Profile />)
  await screen.findByLabelText('Sam, 28')
  expect(screen.getByLabelText('Settings')).toBeTruthy()
  expect(screen.getByLabelText('Add friends')).toBeTruthy()
  // Flow 7 6-A: Friends is a row in the group, the whole count and the requests in its name; no Friends stat.
  await waitFor(() => expect(screen.getByLabelText('Friends, 9, 2 friend requests')).toBeTruthy())
  expect(screen.getByText('2 friend requests')).toBeTruthy()
  await waitFor(() => expect(screen.getByLabelText('Crews, 2, 1 invite waiting')).toBeTruthy())
  expect(screen.getByTestId('crews-invite-dot', { includeHiddenElements: true })).toBeTruthy()
  // A 01: no stats card; the count is Nights out's heading.
  expect(screen.queryByTestId('stats-card')).toBeNull()
  expect(screen.queryByLabelText('9 Friends')).toBeNull()
  await screen.findByTestId('nights-grid')
  // What you entered stays visible on your own page: your job and education under About.
  expect(screen.getByLabelText('Work, Product designer')).toBeTruthy()
  expect(screen.getByLabelText('Education, NID Ahmedabad')).toBeTruthy()
  // Hosted is left out at zero.
  expect(screen.queryByLabelText(/Hosted/)).toBeNull()
})

const ONE_NIGHT = { success: true, data: { events: [{ id: 'e1', title: 'Vinyl Night', start_time: '2020-01-01T20:00:00Z', end_time: '2020-01-01T23:00:00Z', cover_image_url: null }] } }

it('Saved is a line under Nights out: the server savedCount (upcoming, not deleted), not the lifetime favourites', async () => {
  api.getPublicProfile.mockResolvedValue({ ...PROFILE, data: { ...PROFILE.data, stats: { eventsAttended: 14, eventsFavorited: 6, savedCount: 2, eventsOrganized: 0 } } } as never)
  api.getMyAttendance.mockResolvedValue(ONE_NIGHT as never)
  await render(<Profile />)
  expect(await screen.findByText('2 saved · in Going')).toBeTruthy()
  expect(screen.queryByText('6 saved · in Going')).toBeNull()
})

it('Saved falls back to eventsFavorited from a server that sends no savedCount', async () => {
  api.getPublicProfile.mockResolvedValue(PROFILE as never)
  api.getMyAttendance.mockResolvedValue(ONE_NIGHT as never)
  await render(<Profile />)
  expect(await screen.findByText('6 saved · in Going')).toBeTruthy()
})

it('no "0 SAVED" (device bug, A 01): nothing saved and nothing hosted say nothing', async () => {
  api.getPublicProfile.mockResolvedValue({ ...PROFILE, data: { ...PROFILE.data, stats: { eventsAttended: 14, eventsFavorited: 0, savedCount: 0, eventsOrganized: 0 } } } as never)
  api.getMyAttendance.mockResolvedValue(ONE_NIGHT as never)
  await render(<Profile />)
  await screen.findByTestId('nights-grid')
  // Negative control: the old StatsCard drew "0" over "Saved" here.
  expect(screen.queryByText(/^0\b/)).toBeNull()
  expect(screen.queryByText(/saved/i)).toBeNull()
  expect(screen.queryByText(/hosted/i)).toBeNull()
})

it('says the first night is not written yet when there is none, never an empty grid', async () => {
  api.getPublicProfile.mockResolvedValue(PROFILE as never)
  api.getMyAttendance.mockResolvedValue({ success: true, data: { events: [] } } as never)
  await render(<Profile />)
  await screen.findByTestId('nights-first')
  expect(screen.queryByTestId('nights-grid')).toBeNull()
  await fireEvent.press(screen.getByText('See what’s on tonight'))
  expect(mockNavigate).toHaveBeenCalled()
})

it('keeps the page and puts a notice on Nights out when attendance fails', async () => {
  jest.useFakeTimers()
  api.getPublicProfile.mockResolvedValue(PROFILE as never)
  api.getMyAttendance.mockResolvedValue({ success: false, error: 'x' } as never)
  await render(<Profile />)
  await screen.findByLabelText('Sam, 28')
  await jest.advanceTimersByTimeAsync(2000)
  await screen.findByText('Your nights didn’t load.')
  jest.useRealTimers()
})

it('a profile that did not load is a state with Try again, not a blank', async () => {
  api.getPublicProfile.mockResolvedValue({ success: false, error: 'x' } as never)
  api.getMyAttendance.mockResolvedValue({ success: true, data: { events: [] } } as never)
  await render(<Profile />)
  await screen.findByText('Your profile didn’t load')
  api.getPublicProfile.mockResolvedValue(PROFILE as never)
  await fireEvent.press(screen.getByText('Try again'))
  await screen.findByLabelText('Sam, 28')
})

it('offers Add a photo as the one primary when there is no photo', async () => {
  api.getPublicProfile.mockResolvedValue({ ...PROFILE, data: { ...PROFILE.data, photos: [], bio: '' } } as never)
  api.getMyAttendance.mockResolvedValue({ success: true, data: { events: [] } } as never)
  await render(<Profile />)
  await screen.findByText('Finish your profile')
  await fireEvent.press(screen.getByText('Add a photo'))
  expect(mockPush).toHaveBeenCalledWith('/edit-profile')
})

// Last on purpose: a press leaves the router mock and a spring behind that a later render in this file would trip over.
it('Settings and Add friends are the bar circles, and go where they say', async () => {
  api.getPublicProfile.mockResolvedValue(PROFILE as never)
  api.getMyAttendance.mockResolvedValue({ success: true, data: { events: [] } } as never)
  await render(<Profile />)
  await screen.findByLabelText('Sam, 28')
  await userEvent.press(screen.getByLabelText('Settings'))
  expect(mockPush).toHaveBeenCalledWith('/settings')
  await userEvent.press(screen.getByLabelText('Add friends'))
  expect(mockPush).toHaveBeenCalledWith('/friends/add')
})

it('clears the tab bar by the inset, the bar and one gutter, so the last card is never flush against it', async () => {
  api.getPublicProfile.mockResolvedValue(PROFILE as never)
  api.getMyAttendance.mockResolvedValue({ success: true, data: { events: [] } } as never)
  await render(<Profile />)
  await screen.findByLabelText('Sam, 28')
  const content = StyleSheet.flatten(screen.getByTestId('me-scroll').props.contentContainerStyle)
  expect(content.paddingBottom).toBe(34 + 98 + SPACE.xl)
})

it.each([0, 24, 34])('Android, bottom inset %i: the foot of the page is above the bar’s top edge by a gutter', async (inset) => {
  // The docked bar is `62 + max(inset, 8)` from the screen's foot (`tabBarHeight`); the page reserves `inset + clearance + gutter`.
  const barHeightFromFoot = SIZE.tabBar + Math.max(inset, SPACE.sm)
  expect(inset + 98 + SPACE.xl - barHeightFromFoot).toBeGreaterThanOrEqual(SPACE.xl)
})

// D-070, SCRUM-1602: Me as mock-up 05 draws it, on the kit's 402 pt frame at the default text size.
describe('mock-up 05', () => {
  const window = Dimensions.get('window')
  const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)
  const styleOf = (label: string) => StyleSheet.flatten(screen.getByLabelText(label).props.style)
  const NO_NIGHTS = { success: true, data: { events: [] } }
  const mount = async (data: object = {}) => {
    api.getPublicProfile.mockResolvedValue({ ...PROFILE, data: { ...PROFILE.data, ...data } } as never)
    api.getMyAttendance.mockResolvedValue(NO_NIGHTS as never)
    await render(<Profile />)
    await screen.findByLabelText('Sam, 28')
  }
  const os = Platform.OS
  beforeEach(() => Dimensions.set({ window: { ...window, width: 402, fontScale: 1 }, screen: { ...window, width: 402, fontScale: 1 } }))
  afterEach(() => {
    Dimensions.set({ window, screen: window })
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true })
  })

  it.each([['ios', 44], ['android', 48]] as const)('%s: two bare glyphs in 40 boxes, the last one on the gutter, touch still %i, and the photo 8 under them', async (platform, target) => {
    Object.defineProperty(Platform, 'OS', { value: platform, configurable: true })
    await mount()
    for (const name of ['Add friends', 'Settings']) {
      expect(styleOf(name)).toMatchObject({ width: 40, height: 40 })
      expect(screen.queryByTestId(`me-bar-${name}-ring`, { includeHiddenElements: true })).toBeNull()
      const slop = screen.getByLabelText(name).props.hitSlop
      expect(40 + slop.left + slop.right).toBe(target)
    }
    // The 24 glyph is 8 inside its box: 16 of padding puts it on the 24 gutter.
    expect(flat('me-bar').paddingHorizontal + 8).toBe(SPACE.gutter)
    expect(StyleSheet.flatten(screen.getByTestId('me-scroll').props.contentContainerStyle).paddingTop).toBe(59 + 2 + 40 + 8)
  })

  it('the name, the age and the joined date are one Satoshi, the date tabular; nothing in the block is mono', async () => {
    await mount()
    const fonts = screen.getByTestId('me-identity').queryAll((n) => n.type === 'Text').map((n) => StyleSheet.flatten(n.props.style).fontFamily)
    expect(fonts.length).toBeGreaterThan(3)
    expect(fonts.filter((f) => !f?.startsWith('Satoshi'))).toEqual([])
    expect(screen.getByText('Sam, 28')).toBeTruthy()
    expect(screen.getByText('Bengaluru · Joined Mar 2025')).toBeTruthy()
    expect(flat('me-where')).toMatchObject({ fontFamily: FONT_FAMILY.brand[400], fontSize: 14, lineHeight: 20, color: COLOR.textSecondary, fontVariant: ['tabular-nums'] })
  })

  it('the photo is 88 with no ring; its badge is 32 with a 16 glyph, 4 outside the corner', async () => {
    await mount()
    expect(screen.getByTestId('me-face', { includeHiddenElements: true })).toBeTruthy()
    for (const ring of ['ring', 'halo']) expect(screen.queryByTestId(`me-face-${ring}`, { includeHiddenElements: true })).toBeNull()
    expect(flat('me-photo-badge')).toMatchObject({ width: 32, height: 32, right: -4, bottom: -4, borderWidth: 2, borderColor: COLOR.ink, backgroundColor: COLOR.surfaceRaised })
    expect(screen.getByTestId('me-photo-badge', { includeHiddenElements: true }).queryAll((n) => n.type === 'RNSVGSvgView').map((n) => n.props.bbWidth)).toEqual([16])
  })

  it('Edit profile is the gradient and See as others do the neutral, each half the width, 8 apart, both silent', async () => {
    const primary = jest.spyOn(H, 'primary').mockImplementation(() => {})
    await mount()
    expect(screen.getByTestId('me-edit-fill', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.queryByTestId('me-preview-fill', { includeHiddenElements: true })).toBeNull()
    expect(flat('me-actions')).toMatchObject({ flexDirection: 'row', gap: 8, marginTop: 16 })
    for (const id of ['me-edit', 'me-preview']) expect(StyleSheet.flatten(screen.getByTestId(id).parent!.props.style)).toMatchObject({ flex: 1 })
    await fireEvent(screen.getByTestId('me-edit'), 'pressIn')
    expect(primary).not.toHaveBeenCalled()
  })

  it('the pair stacks when its longer label does not fit half the width, and not before', async () => {
    await mount()
    const label = (width: number) => fireEvent(screen.getByTestId('me-preview-measure', { includeHiddenElements: true }), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height: 20 } } })
    // 354 of column: half is 173, less 32 of padding, the 16 glyph and its 8 gap: 117 for the words.
    await label(117)
    expect(flat('me-actions').flexDirection).toBe('row')
    // The label it measures lies over Edit profile and must take no tap there; Android gives one to a clear Text (a `pointerEvents` on the Text itself is ignored).
    expect(screen.getByTestId('me-preview-measure-box', { includeHiddenElements: true }).props.pointerEvents).toBe('none')
    // It grows as the button's own label does.
    const cap = (n: { props: { maxFontSizeMultiplier?: number } }) => n.props.maxFontSizeMultiplier
    const [words, copy] = screen.getAllByText('See as others do', { includeHiddenElements: true })
    expect(cap(words)).toBe(cap(copy))
    await label(117.5)
    expect(flat('me-actions').flexDirection).toBe('column')
    // A stacked button spans the column at its own height: `flex: 1` in a column would flatten it.
    expect(StyleSheet.flatten(screen.getByTestId('me-edit').parent!.props.style).flex).toBeUndefined()
  })

  it('with no photo, Add a photo is the one gradient and Edit profile steps back to the neutral', async () => {
    await mount({ photos: [] })
    await screen.findByText('Finish your profile')
    expect(screen.queryByTestId('me-edit-fill', { includeHiddenElements: true })).toBeNull()
  })

  it('16 between sections, 8 between the buttons and the rows; the page is flat ink', async () => {
    await mount()
    expect(StyleSheet.flatten(screen.getByTestId('me-scroll').props.contentContainerStyle).gap).toBe(16)
    // 8 less than the page's 16, on the group's own wrapper.
    const above: unknown[] = []
    for (let n = screen.getByTestId('friends-row').parent; n && n.props.testID !== 'me-scroll'; n = n.parent) above.push(StyleSheet.flatten(n.props.style)?.marginTop)
    expect(above.filter((m) => m !== undefined)).toEqual([-8])
    const source = readFileSync(join(__dirname, '../app/(tabs)/profile.tsx'), 'utf8')
    expect(source).not.toMatch(/\bGrain\b/)
    // Friends is two people, Crews the round pair (lucide `users` and `users-round` in the mock-up).
    expect(source).toMatch(/testID="crews-row"\s+icon=\{crewStack\.length \? undefined : 'users-round'\}/)
  })

  it('the counts on Friends and Crews are Satoshi with tabular figures', async () => {
    await mount()
    for (const count of ['9', '2']) {
      const texts = (await screen.findAllByText(count, { includeHiddenElements: true })).map((t) => StyleSheet.flatten(t.props.style))
      expect(texts).toContainEqual(expect.objectContaining({ fontFamily: FONT_FAMILY.brand[400], fontSize: 14, fontVariant: ['tabular-nums'], color: COLOR.textSecondary }))
    }
  })

  it('your job and education are labelled in sentence case, 12 in the quiet grey, not in mono capitals', async () => {
    await mount()
    for (const label of ['Work', 'Education']) {
      expect(StyleSheet.flatten(screen.getByText(label, { includeHiddenElements: true }).props.style)).toMatchObject({ fontFamily: FONT_FAMILY.brand[400], fontSize: 12, color: COLOR.textTertiary })
    }
    expect(screen.getByLabelText('Work, Product designer')).toBeTruthy()
  })
})

describe('back from the background (motion #49): what arrives in the catch-up is simply there', () => {
  const entrances = (spy: jest.SpyInstance) => spy.mock.calls.map(([props]) => ({ delay: props.delay, duration: props.duration }))

  it('in the quiet window every section is drawn at rest; after it, they stagger in as before', async () => {
    api.getPublicProfile.mockResolvedValue(PROFILE as never)
    api.getMyAttendance.mockResolvedValue({ success: true, data: { events: [] } } as never)
    const spy = jest.spyOn(FadeInUpModule, 'default')
    noteReturn(120_000)
    await render(<Profile />)
    await screen.findByLabelText('Sam, 28')
    expect(spy).toHaveBeenCalled()
    for (const e of entrances(spy)) expect(e).toEqual({ delay: 0, duration: 0 })
    await screen.unmount()

    // The window over (a return long ago): the entrance plays, staggered.
    noteReturn(120_000, 0)
    spy.mockClear()
    await render(<Profile />)
    await screen.findByLabelText('Sam, 28')
    const played = entrances(spy)
    expect(played.every((e) => e.duration === undefined)).toBe(true)
    expect(played.some((e) => (e.delay ?? 0) > 0)).toBe(true)
    spy.mockRestore()
  })
})

describe('what GET /profiles/:you adds (blendn-admin #716): badges and photos taken down', () => {
  const mount = async (own: unknown) => {
    api.getPublicProfile.mockResolvedValue(PROFILE as never)
    api.getMyAttendance.mockResolvedValue({ success: true, data: { events: [] } } as never)
    api.getProfile.mockResolvedValue(own as never)
    await render(<Profile />)
    await screen.findByLabelText('Sam, 28')
  }
  // profile-badges.itest.ts and profile-friends-push-gaps.itest.ts: `{ kind, label }`, and `photo_states` with the pulled one's URL null.
  const badges = [{ kind: 'shows_up', label: 'Shows up' }, { kind: 'nights_out', label: '5+ nights this month' }]
  const states = (wasMain: boolean) => [
    { url: 'https://cdn.test/profile/p1/live.jpg', pulled: false, pulled_at: null, was_main: false },
    { url: null, pulled: true, pulled_at: '2026-10-21T09:15:00.000Z', was_main: wasMain },
  ]

  it('draws the earned badges as DS pills in a Badges card under who you are, and a tap says what one means', async () => {
    // Shows up is off, so the switch row's line is "Off · earned, not shown" and the meaning below is said once.
    await mount({ success: true, data: { profile: { badges, shows_up_badge: false } } })
    expect(await screen.findByTestId('me-badges')).toBeTruthy()
    expect(screen.getByLabelText('Badge: Shows up')).toBeTruthy()
    expect(screen.getByLabelText('Badge: 5+ nights this month')).toBeTruthy()
    expect(screen.getByText('From your check-ins. They can’t be bought, and they come and go on their own.')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Badge: Shows up'))
    expect(screen.getByText('When 80%+ of your RSVPs turn into nights, 3 or more')).toBeTruthy()
  })

  it('Me has no Blend’n+ row (launch gate 5): About is the last thing on it', async () => {
    await mount({ success: true, data: { profile: { badges } } })
    await screen.findByTestId('me-badges')
    await screen.findByTestId('nights-first')
    expect(screen.queryByTestId('me-plus-row')).toBeNull()
    expect(screen.queryByText(/Blend’n\+|Free during launch/)).toBeNull()
    expect(screen.getAllByTestId(/^(me-badges|nights-first|about)$/).map((n) => n.props.testID)).toEqual(['nights-first', 'me-badges', 'about'])
  })

  it('none earned yet is a sentence and no pills, and nothing to unlock', async () => {
    await mount({ success: true, data: { profile: { badges: [] } } })
    expect(await screen.findByText(/Badges come from your check-ins/)).toBeTruthy()
    expect(screen.queryByLabelText(/^Badge:/)).toBeNull()
  })

  describe('the badge switches live in Edit about you only (A 04): Me draws chips and says where to change them', () => {
    it('badges off: the earned chips, "shown to nobody" and where to change it, and no switch on Me', async () => {
      await mount({ success: true, data: { profile: { show_badges: false, earned_badges: badges } } })
      expect(await screen.findByTestId('me-badges')).toBeTruthy()
      expect(screen.getByLabelText('Badge: Shows up')).toBeTruthy()
      expect(screen.getByText(SHOWN_TO_NOBODY)).toBeTruthy()
      expect(screen.queryByTestId('me-show-badges')).toBeNull()
      expect(screen.queryByTestId('me-shows-up')).toBeNull()
    })

    it('an older server with badges off sends neither badges nor earned_badges: the card still says so', async () => {
      await mount({ success: true, data: { profile: { show_badges: false } } })
      expect(await screen.findByText(SHOWN_TO_NOBODY)).toBeTruthy()
    })
  })

  it('draws no Badges card when the server sent none (badges off, or an older server)', async () => {
    await mount({ success: true, data: { profile: { name: 'Sam' } } })
    await waitFor(() => expect(api.getProfile).toHaveBeenCalled())
    expect(screen.queryByTestId('me-badges')).toBeNull()
  })

  it('says a photo was taken down, once, with the way to add a different one', async () => {
    await mount({ success: true, data: { profile: { photo_states: states(false) } } })
    expect(await screen.findByText('A photo of yours was removed. It didn’t meet the photo rules.')).toBeTruthy()
    await fireEvent.press(screen.getByText('Add a different photo'))
    expect(mockPush).toHaveBeenCalledWith('/edit-profile')
  })

  it('says what the main photo is now when the main one was taken down', async () => {
    await mount({ success: true, data: { profile: { photo_states: states(true) } } })
    expect(await screen.findByText('Your main photo was removed. The next one is your main photo now.')).toBeTruthy()
  })

  it('says nothing about photos when none was pulled: a live photo is not a notice', async () => {
    await mount({ success: true, data: { profile: { photo_states: [states(false)[0]] } } })
    await waitFor(() => expect(api.getProfile).toHaveBeenCalled())
    expect(screen.queryByTestId('me-photo-pulled')).toBeNull()
  })


  it('says it out loud on iOS when a badge\'s meaning appears (a live region is not read there)', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true })
    await mount({ success: true, data: { profile: { badges } } })
    await fireEvent.press(await screen.findByLabelText('Badge: Shows up'))
    expect(announce).toHaveBeenCalledWith('When 80%+ of your RSVPs turn into nights, 3 or more')
    announce.mockRestore()
  })

  it('with no photo left, says to add a different one: "the next one is your main photo" would be false', async () => {
    api.getPublicProfile.mockResolvedValue({ ...PROFILE, data: { ...PROFILE.data, photos: [], bio: '' } } as never)
    api.getMyAttendance.mockResolvedValue({ success: true, data: { events: [] } } as never)
    api.getProfile.mockResolvedValue({ success: true, data: { profile: { photo_states: states(true) } } } as never)
    await render(<Profile />)
    expect(await screen.findByText('Your main photo was removed. Add a different one.')).toBeTruthy()
    expect(screen.queryByText(/The next one is your main photo now/)).toBeNull()
  })

  it('a notice dismissed or replaced in Edit profile is not said again here', async () => {
    await AsyncStorage.setItem('pulled:me', JSON.stringify(['2026-10-21T09:15:00.000Z']))
    await mount({ success: true, data: { profile: { photo_states: states(false) } } })
    await waitFor(() => expect(api.getProfile).toHaveBeenCalled())
    await act(async () => {})
    expect(screen.queryByTestId('me-photo-pulled')).toBeNull()
    await AsyncStorage.clear()
  })

  it('a failed read of the profile leaves both out and the page standing', async () => {
    await mount({ success: false, error: 'x' })
    await waitFor(() => expect(api.getProfile).toHaveBeenCalled())
    expect(screen.queryByTestId('me-badges')).toBeNull()
    expect(screen.queryByTestId('me-photo-pulled')).toBeNull()
    expect(screen.getByLabelText('Sam, 28')).toBeTruthy()
  })
})

/*
 * Flow 7 6-A: the Friends row draws three faces and a compact count ("12k"), heard whole ("12,480"); with none it says no number
 * at all, never "0 FRIENDS". Negative control: the old stat card's "0 Friends" fails the second.
 */
describe('the Friends row', () => {
  const people = ['Aarav Menon', 'प्रियंका शर्मा', 'Marc-André Lefebvre-Desrosiers', 'Diya Thomas'].map((name, i) => ({ userId: `f${i}`, name, photo: null, since: '2026-11-01T00:00:00Z' }))

  it('12,480 friends: three faces, 12k to the eye and 12,480 to a screen reader', async () => {
    api.getPublicProfile.mockResolvedValue(PROFILE as never)
    api.getFriends.mockResolvedValue({ success: true, data: { count: 100, friends: people, pagination: { limit: 100, hasMore: true, nextCursor: 'c', totalCount: 12480 } } } as never)
    await render(<Profile />)
    await waitFor(() => expect(screen.getByLabelText(/^Friends, 12,480/)).toBeTruthy())
    expect(screen.getByText('12k', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.queryByText('12,480', { includeHiddenElements: true })).toBeNull()
  })

  it('no friends: the row says Friends and no number', async () => {
    api.getPublicProfile.mockResolvedValue(PROFILE as never)
    api.getFriends.mockResolvedValue({ success: true, data: { count: 0, friends: [] } } as never)
    await render(<Profile />)
    await waitFor(() => expect(screen.getByTestId('friends-row')).toBeTruthy())
    await act(async () => {})
    expect(screen.queryByText('0', { includeHiddenElements: true })).toBeNull()
    expect(screen.queryByLabelText(/0 Friends|Friends, 0/)).toBeNull()
  })
})
