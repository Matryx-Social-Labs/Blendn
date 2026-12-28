/**
 * Crews (Flow 10 · 10.1) and the invite (10.3) against a mocked API.
 *
 * Every state the list draws, what See invite opens, and the invite's one
 * rule: nothing is sent until Join is tapped, and the consent is on screen
 * when it is.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'

const mockParams: Record<string, string> = {}
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = require('react')
    useEffect(effect, [effect])
  },
}))
jest.mock('react-native-safe-area-context', () => {
  const React = require('react')
  const { View } = require('react-native')
  return {
    SafeAreaView: (p: object) => React.createElement(View, p),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  }
})
jest.mock('../lib/crewsApi', () => ({ crewsApi: { myCrews: jest.fn(), join: jest.fn(), decline: jest.fn() } }))
jest.mock('../lib/sheet', () => ({ showSheet: jest.fn() }))
// The Board's list motion, watched: what the empty state leaves with and what the first item arrives with (#47).
const mockMotion = { emptyOut: jest.fn(() => () => ({ initialValues: {}, animations: {} })), riseIn: jest.fn(() => () => ({ initialValues: {}, animations: {} })), fadeIn: jest.fn(() => () => ({ initialValues: {}, animations: {} })) }
jest.mock('../components/board/boardMotion', () => ({
  emptyOut: (...a: unknown[]) => (mockMotion.emptyOut as (...x: unknown[]) => unknown)(...a),
  riseIn: (...a: unknown[]) => (mockMotion.riseIn as (...x: unknown[]) => unknown)(...a),
  fadeIn: (...a: unknown[]) => (mockMotion.fadeIn as (...x: unknown[]) => unknown)(...a),
}))
jest.mock('../lib/useAuth', () => ({ useAuth: () => ({ user: { id: 'me' } }) }))
const mockAskPush = jest.fn()
jest.mock('../lib/crewPushAsk', () => ({ askCrewPush: (id: string) => mockAskPush(id) }))
const mockToast = jest.fn()
jest.mock('../components/Toast', () => ({ useToast: () => ({ showToast: mockToast }) }))

import { router } from 'expo-router'
import CrewsScreen from '../app/crews/index'
import { Dimensions, StyleSheet } from 'react-native'
import { SPACE } from '../lib/design/tokens'
import InviteScreen from '../app/crews/invite/[crewId]'
import { CONSENT_LINE, KEEP_ANONYMOUS_LABEL, type Crew, type CrewInvite } from '../lib/crews'
import { crewsApi } from '../lib/crewsApi'
import { resetCrewInvites } from '../lib/crewInvites'
import { showSheet, type ActionSheet } from '../lib/sheet'

const api = crewsApi as jest.Mocked<typeof crewsApi>
const DAY = 24 * 60 * 60 * 1000

const invite = (over: Partial<CrewInvite> = {}): CrewInvite => ({
  crewId: 'c-usual',
  name: 'The Usual Suspects',
  bio: 'Thursday quiz, Friday regret.',
  emblemSeed: 'seed-usual',
  tags: [{ slug: 'quiz-team', label: 'Quiz team' }],
  size: 6,
  invitedBy: 'Aisha',
  invitedAt: new Date(Date.now() - 3 * DAY).toISOString(),
  expiresAt: new Date(Date.now() + 11 * DAY - 60_000).toISOString(),
  ...over,
})
const crew = (over: Partial<Crew> = {}): Crew => ({
  crewId: 'c-nebula',
  name: 'Nebula',
  bio: null,
  intent: [],
  tags: [],
  emblemSeed: 'seed-nebula',
  openToSolo: false,
  createdAt: '2026-10-09T10:00:00Z',
  chatGroupId: 'g-nebula',
  size: 4,
  you: { role: 'owner', keepMeAnonymous: false },
  members: [],
  ...over,
})
const list = (crews: Crew[], invites: CrewInvite[]) => ({ success: true as const, data: { crews, invites } })

beforeEach(() => {
  jest.clearAllMocks()
  Object.values(api).forEach((fn) => (fn as jest.Mock).mockReset())
  for (const k of Object.keys(mockParams)) delete mockParams[k]
  // The invites are one list shared by every surface (requests placement A): each test starts it from nothing.
  resetCrewInvites()
})

describe('Crews', () => {
  it('no crews: says what a crew is for, and Make a crew opens the sheet', async () => {
    api.myCrews.mockResolvedValue(list([], []))
    await render(<CrewsScreen />)
    await waitFor(() => screen.getByText('Go out together. Meet other crews.'))
    expect(screen.getByText(/When two of you are at the same night/)).toBeTruthy()
    expect(screen.queryByTestId('crews-make')).toBeNull()
    // The page is this one state, so it stands in the middle, as "didn't load" does.
    expect(StyleSheet.flatten(screen.getByTestId('crews-scroll').props.contentContainerStyle).justifyContent).toBe('center')
    await fireEvent.press(screen.getByLabelText('Make a crew'))
    expect(router.push).toHaveBeenCalledWith('/crews/new')
  })

  it('a crew past the nights threshold shows “Out together often” on its row; the others show none (YOU-06)', async () => {
    api.myCrews.mockResolvedValue(
      list([crew({ badges: [{ kind: 'nights_together', label: 'Out together often' }] } as never), crew({ crewId: 'c2', name: 'Orbit', size: 6 })], [])
    )
    await render(<CrewsScreen />)
    await waitFor(() => screen.getByLabelText('Nebula, Crew of 4, Badge: Out together often'))
    expect(screen.getByLabelText('Orbit, Crew of 6')).toBeTruthy()
  })

  it('your crews are rows with the name and Crew of N, no presence, and the dock', async () => {
    api.myCrews.mockResolvedValue(list([crew(), crew({ crewId: 'c2', name: 'Orbit', size: 6 })], []))
    await render(<CrewsScreen />)
    await waitFor(() => screen.getByLabelText('Nebula, Crew of 4'))
    expect(screen.getByLabelText('Orbit, Crew of 6')).toBeTruthy()
    expect(screen.getByLabelText('Your crews, 2')).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId('crews-scroll').props.contentContainerStyle).justifyContent).toBeUndefined()
    // Retired (crews names 7): it promised a "where your crew is" surface that never existed.
    expect(screen.queryByTestId('crews-footnote')).toBeNull()
    expect(screen.getByTestId('crews-make')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Nebula, Crew of 4'))
    expect(router.push).toHaveBeenCalledWith({ pathname: '/crews/[crewId]', params: { crewId: 'c-nebula' } })
  })

  // D-M11: the list clears the dock it measured. Negative control: the fixed `SIZE.primary` padding fails it.
  it('the list never runs under the docked button, however tall it draws', async () => {
    api.myCrews.mockResolvedValue(list([crew()], []))
    await render(<CrewsScreen />)
    await waitFor(() => screen.getByLabelText('Nebula, Crew of 4'))
    await act(async () => {
      fireEvent(screen.getByTestId('crews-dock'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 342, height: 120 } } })
    })
    const pad = StyleSheet.flatten(screen.getByTestId('crews-scroll').props.contentContainerStyle).paddingBottom
    expect(pad).toBeGreaterThanOrEqual(120 + SPACE.xl * 2)
  })

  it('a crew of one is forming and says it starts when someone joins', async () => {
    api.myCrews.mockResolvedValue(list([crew({ size: 1 })], []))
    await render(<CrewsScreen />)
    await waitFor(() => screen.getByLabelText('Nebula, Just you · starts when someone joins'))
  })

  it('an invite names the friend and the crew, and See invite opens it without joining', async () => {
    api.myCrews.mockResolvedValue(list([], [invite()]))
    await render(<CrewsScreen />)
    await waitFor(() => screen.getByText('Aisha invited you to The Usual Suspects'))
    expect(screen.getByText('Crew of 6 · 3 days ago')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('See invite, The Usual Suspects'))
    expect(router.push).toHaveBeenCalledWith({ pathname: '/crews/invite/[crewId]', params: { crewId: 'c-usual' } })
    expect(api.join).not.toHaveBeenCalled()
  })

  it('a lapsed invite dims, says Expired and offers nothing', async () => {
    api.myCrews.mockResolvedValue(
      list([], [invite({ crewId: 'c-old', name: 'Quiz Night Irregulars', invitedBy: 'Rohan', invitedAt: new Date(Date.now() - 20 * DAY).toISOString() })])
    )
    await render(<CrewsScreen />)
    await waitFor(() => screen.getByLabelText('Rohan invited you to Quiz Night Irregulars, Expired'))
    expect(screen.queryByLabelText(/See invite/)).toBeNull()
  })

  it('a failed read is not "no crews": it offers the retry, and a refresh that fails keeps the list', async () => {
    api.myCrews.mockResolvedValueOnce({ success: false, error: 'No internet connection.' })
    await render(<CrewsScreen />)
    await waitFor(() => screen.getByText('Your crews didn’t load'))
    expect(screen.queryByText('Go out together. Meet other crews.')).toBeNull()
    api.myCrews.mockResolvedValueOnce(list([crew()], []))
    await fireEvent.press(screen.getByLabelText('Try again'))
    await waitFor(() => screen.getByLabelText('Nebula, Crew of 4'))
    api.myCrews.mockResolvedValueOnce({ success: false, error: 'No internet connection.' })
    await act(async () => {
      await screen.getByTestId('crews-scroll').props.refreshControl.props.onRefresh()
    })
    expect(screen.getByLabelText('Nebula, Crew of 4')).toBeTruthy()
  })

  it('the 18+ gate says so in the server’s words and offers the way through', async () => {
    api.myCrews.mockResolvedValue({
      success: false,
      error: 'Crews are for people 18 and over who have finished setting up.',
      errorCode: 'FORBIDDEN',
    })
    await render(<CrewsScreen />)
    await waitFor(() => screen.getByText('Not yet'))
    expect(screen.getByText('Crews are for people 18 and over who have finished setting up.')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Finish setting up'))
    expect(router.push).toHaveBeenCalledWith('/onboarding/basics')
  })
})

describe('an invite', () => {
  beforeEach(() => {
    mockParams.crewId = 'c-usual'
    api.myCrews.mockResolvedValue(list([], [invite()]))
  })

  it('shows what an invitee is given as board 03 A draws it, and the consent on screen with nothing sent', async () => {
    await render(<InviteScreen />)
    await waitFor(() => screen.getByText('The Usual Suspects'))
    // The friend who asked leads, by face: named, so no photo sent is their initial (personFace), never a creature or a blank.
    expect(screen.getByText('Aisha asked you in')).toBeTruthy()
    expect(screen.getByTestId('invite-inviter-initial', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByText('A', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByText('Crew of 6 · #Quizteam')).toBeTruthy()
    expect(screen.getByText('“Thursday quiz, Friday regret.”')).toBeTruthy()
    expect(screen.getByText('Open for 11 more days · Aisha isn’t told if you say not now')).toBeTruthy()
    expect(screen.getByText(CONSENT_LINE)).toBeTruthy()
    expect(screen.getByRole('switch', { name: KEEP_ANONYMOUS_LABEL })).toBeTruthy()
    // Members stay unlisted before you join; the old sentence about it and the old "invited you" line are gone.
    expect(screen.queryByText('You’ll see who’s in it once you join.')).toBeNull()
    expect(screen.queryByText('Aisha invited you · Crew of 6')).toBeNull()
    expect(api.join).not.toHaveBeenCalled()
  })

  // Text fits at large sizes (owner 2026-11-17, SCRUM-1061): the crew page draws its name whole at the AX sizes, and so does the invite.
  it('the crew name keeps its 2-line cap at the default size and lifts it at the AX sizes (≥1.5×)', async () => {
    const window = Dimensions.get('window')
    const at = (fontScale: number) => act(async () => Dimensions.set({ window: { ...window, fontScale }, screen: { ...window, fontScale } }))
    api.myCrews.mockResolvedValue(list([], [invite({ name: 'Saint-Jean-sur-Richelieu Runners' })]))
    try {
      await at(1)
      await render(<InviteScreen />)
      await waitFor(() => screen.getByText('Saint-Jean-sur-Richelieu Runners'))
      expect(screen.getByRole('header', { name: 'Saint-Jean-sur-Richelieu Runners' }).props.numberOfLines).toBe(2)
      await at(1.5)
      expect(screen.getByRole('header', { name: 'Saint-Jean-sur-Richelieu Runners' }).props.numberOfLines).toBeUndefined()
    } finally {
      await at(window.fontScale)
    }
  })

  it('"{name} asked you in" wraps to two lines rather than cutting the name', async () => {
    api.myCrews.mockResolvedValue(list([], [invite({ invitedBy: 'Venkatalakshmi Subramanian' })]))
    await render(<InviteScreen />)
    await waitFor(() => screen.getByText('Venkatalakshmi Subramanian asked you in'))
    expect(screen.getByText('Venkatalakshmi Subramanian asked you in').props.numberOfLines).toBe(2)
  })

  it('the inviter’s photo leads when it is sent, and a short crew name is on the Join button', async () => {
    api.myCrews.mockResolvedValue(list([], [invite({ name: 'Nebula', invitedBy: 'प्रियंका', invitedByPhoto: 'https://img.example/p.jpg', bio: null, tags: [] })]))
    await render(<InviteScreen />)
    await waitFor(() => screen.getByText('Nebula'))
    expect(screen.getByText('प्रियंका asked you in')).toBeTruthy()
    expect(screen.getByTestId('invite-inviter-photo', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByText('Crew of 6')).toBeTruthy()
    expect(screen.getByLabelText('Join Nebula')).toBeTruthy()
  })

  it('the consent sits under the crew, as board 03 A draws it, and Join, Not now and the days left are the foot', async () => {
    await render(<InviteScreen />)
    await waitFor(() => screen.getByText('The Usual Suspects'))
    const dock = screen.getByTestId('invite-dock')
    expect(within(dock).getByLabelText('Join the crew')).toBeTruthy()
    expect(within(dock).getByLabelText('Not now')).toBeTruthy()
    expect(within(dock).getByTestId('invite-note')).toBeTruthy()
    // Nothing is pinned: the consent is read on the way down to Join, in the same scroll, never under it.
    expect(within(dock).queryByText(CONSENT_LINE)).toBeNull()
    const scroll = screen.getByTestId('invite-scroll')
    expect(within(scroll).getByText(CONSENT_LINE)).toBeTruthy()
    expect(within(scroll).getByRole('switch', { name: KEEP_ANONYMOUS_LABEL })).toBeTruthy()
  })

  it('at the largest text the card scrolls as one, the dock with it, so the dock never covers the crew’s name (AX XXXL drive)', async () => {
    await render(<InviteScreen />)
    await waitFor(() => screen.getByText('The Usual Suspects'))
    const scroll = screen.getByTestId('invite-scroll')
    expect(within(scroll).getByTestId('invite-dock')).toBeTruthy()
    expect(within(scroll).getByText('The Usual Suspects')).toBeTruthy()
    // When it fits, the dock still sits at the foot: the content grows to the screen and pushes it down.
    expect(StyleSheet.flatten(scroll.props.contentContainerStyle)).toMatchObject({ flexGrow: 1, justifyContent: 'space-between' })
  })

  it('Join is the agreement: it sends revealConsent true and the anonymity choice, says Joined, then opens the crew chat and asks about pushes', async () => {
    api.join.mockResolvedValue({ success: true, data: { chatGroupId: 'g-usual' } })
    await render(<InviteScreen />)
    await waitFor(() => screen.getByText('The Usual Suspects'))
    await fireEvent.press(screen.getByRole('switch', { name: KEEP_ANONYMOUS_LABEL }))
    await fireEvent.press(screen.getByLabelText('Join the crew'))
    await waitFor(() => expect(api.join).toHaveBeenCalledWith('c-usual', { revealConsent: true, keepMeAnonymous: true }))
    await waitFor(() => screen.getByLabelText('Joined'))
    expect(router.replace).not.toHaveBeenCalled()
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith({
        pathname: '/chat/[id]',
        params: { id: 'g-usual', roomName: 'The Usual Suspects', kind: 'crew', crewId: 'c-usual' },
      })
    )
    expect(mockToast).toHaveBeenCalledWith('You’re in The Usual Suspects', 'success')
    expect(mockAskPush).toHaveBeenCalledWith('me')
  })

  it('two taps on Join in the same render send one join', async () => {
    let finish: (v: unknown) => void = () => {}
    api.join.mockReturnValue(new Promise((r) => (finish = r)) as never)
    await render(<InviteScreen />)
    await waitFor(() => screen.getByText('The Usual Suspects'))
    const join = screen.getByLabelText('Join the crew')
    await act(async () => {
      void fireEvent.press(join)
      void fireEvent.press(join)
    })
    expect(api.join).toHaveBeenCalledTimes(1)
    await act(async () => finish({ success: true, data: { chatGroupId: 'g' } }))
  })

  it('an invite that went away is one plain sentence, and stays Expired on the list', async () => {
    api.join.mockResolvedValue({ success: false, error: 'Crew not found', errorCode: 'NOT_FOUND' })
    await render(<InviteScreen />)
    await waitFor(() => screen.getByText('The Usual Suspects'))
    await fireEvent.press(screen.getByLabelText('Join the crew'))
    await waitFor(() => screen.getByText('This invite isn’t open any more'))
    expect(screen.getByText('Invites last 14 days. Ask your friend to invite you again.')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Back to Crews'))
    expect(router.back).toHaveBeenCalled()
  })

  it('an invite the list no longer has reads the same', async () => {
    api.myCrews.mockResolvedValue(list([], []))
    await render(<InviteScreen />)
    await waitFor(() => screen.getByText('This invite isn’t open any more'))
  })

  it('a full crew is the server’s sentence in a refusal sheet', async () => {
    api.join.mockResolvedValue({ success: false, error: 'A crew has at most 12 people.', errorCode: 'CONFLICT' })
    await render(<InviteScreen />)
    await waitFor(() => screen.getByText('The Usual Suspects'))
    await fireEvent.press(screen.getByLabelText('Join the crew'))
    await waitFor(() => screen.getByText('This crew is full'))
    expect(screen.getByText('A crew has at most 12 people.')).toBeTruthy()
    expect(router.replace).not.toHaveBeenCalled()
  })

  it('a failed read offers the retry', async () => {
    api.myCrews.mockResolvedValueOnce({ success: false, error: 'No internet connection.' })
    await render(<InviteScreen />)
    await waitFor(() => screen.getByText('This invite didn’t load'))
    await fireEvent.press(screen.getByLabelText('Try again'))
    await waitFor(() => screen.getByText('The Usual Suspects'))
  })

  it('Not now asks first (a decline holds for 30 days), then tells nobody and goes back', async () => {
    api.decline.mockResolvedValue({ success: true, data: { declined: true } })
    await render(<InviteScreen />)
    await waitFor(() => screen.getByText('The Usual Suspects'))
    await fireEvent.press(screen.getByLabelText('Not now'))
    expect(api.decline).not.toHaveBeenCalled()
    const sheet = (showSheet as jest.Mock).mock.calls.at(-1)[0] as ActionSheet
    expect(sheet.title).toBe('Decline The Usual Suspects?')
    expect(sheet.message).toBe('Aisha isn’t told. They can’t ask you into this crew again for 30 days.')
    await act(async () => (sheet.actions.find((a) => a.label === 'Decline') as { then: () => void }).then())
    await waitFor(() => expect(api.decline).toHaveBeenCalledWith('c-usual'))
    await waitFor(() => expect(router.back).toHaveBeenCalled())
  })

  it('a decline that fails says so and stays', async () => {
    api.decline.mockResolvedValue({ success: false, error: 'Failed', errorCode: 'SERVER_ERROR' })
    await render(<InviteScreen />)
    await waitFor(() => screen.getByText('The Usual Suspects'))
    await fireEvent.press(screen.getByLabelText('Not now'))
    const sheet = (showSheet as jest.Mock).mock.calls.at(-1)[0] as ActionSheet
    await act(async () => (sheet.actions.find((a) => a.label === 'Decline') as { then: () => void }).then())
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith('Couldn’t decline. Try again.', 'error', { haptic: 'error' }))
    expect(router.back).not.toHaveBeenCalled()
  })
})

describe('the bar and the first crew (motion #30, #47)', () => {
  it('#30: the bar is bare at rest and has glass once the list has scrolled', async () => {
    api.myCrews.mockResolvedValue(list([crew()], []))
    await render(<CrewsScreen />)
    await waitFor(() => screen.getByLabelText('Nebula, Crew of 4'))
    expect(screen.queryByTestId('crews-top-bar')).toBeNull()
    await fireEvent.scroll(screen.getByTestId('crews-scroll'), { nativeEvent: { contentOffset: { y: 40 } } })
    expect(screen.getByTestId('crews-top-bar')).toBeTruthy()
    await fireEvent.scroll(screen.getByTestId('crews-scroll'), { nativeEvent: { contentOffset: { y: 0 } } })
    expect(screen.queryByTestId('crews-top-bar')).toBeNull()
  })

  it('#47: the empty state leaves with its drop, and the first crew rises in; a first load does not', async () => {
    mockMotion.emptyOut.mockClear()
    mockMotion.riseIn.mockClear()
    api.myCrews.mockResolvedValueOnce(list([crew()], []))
    const first = await render(<CrewsScreen />)
    await waitFor(() => screen.getByLabelText('Nebula, Crew of 4'))
    // A list on its first load is not "the first item".
    expect(mockMotion.riseIn).not.toHaveBeenCalled()
    await first.unmount()

    api.myCrews.mockResolvedValueOnce(list([], []))
    await render(<CrewsScreen />)
    await waitFor(() => screen.getByText('Go out together. Meet other crews.'))
    expect(mockMotion.emptyOut).toHaveBeenCalledWith(false)
    expect(mockMotion.riseIn).not.toHaveBeenCalled()

    // The first crew arrives (a pull, or coming back from making one): that list is the one that rises, at once.
    api.myCrews.mockResolvedValueOnce(list([crew()], []))
    await act(async () => {
      await screen.getByTestId('crews-scroll').props.refreshControl.props.onRefresh()
    })
    await waitFor(() => screen.getByLabelText('Nebula, Crew of 4'))
    expect(mockMotion.riseIn).toHaveBeenCalledWith(0)
  })
})

describe('invites, a page at a time (admin invitesPagination)', () => {
  const many = (n: number, from = 0) => Array.from({ length: n }, (_, i) => invite({ crewId: `c-inv-${from + i}`, name: `Crew ${from + i}` }))
  const withPage = (invites: CrewInvite[], hasMore: boolean, totalCount: number) => ({
    success: true as const,
    data: { crews: [], invites, invitesPagination: { limit: 50, hasMore, nextCursor: hasMore ? 'n1' : null, totalCount } },
  })

  it('asks for the first 50, says how many there are in all, and Show more invites reads the next page by cursor', async () => {
    api.myCrews.mockResolvedValueOnce(withPage(many(50), true, 120))
    await render(<CrewsScreen />)
    await waitFor(() => screen.getByTestId('crews-more-invites'))
    // The first page: no cursor (through the one shared invite list, `readMyCrews`).
    expect(api.myCrews).toHaveBeenCalledWith(undefined)
    expect(screen.getByLabelText('Invites, 120')).toBeTruthy()
    api.myCrews.mockResolvedValueOnce(withPage(many(50, 50), false, 120))
    await fireEvent.press(screen.getByTestId('crews-more-invites'))
    await waitFor(() => expect(screen.queryByTestId('crews-more-invites')).toBeNull())
    expect(api.myCrews).toHaveBeenLastCalledWith('n1')
    expect(within(screen.getByTestId('crews-invites')).getAllByLabelText(/^See invite/)).toHaveLength(100)
  })

  it('a page that fails keeps the invites and offers Try again', async () => {
    api.myCrews.mockResolvedValueOnce(withPage(many(50), true, 60))
    await render(<CrewsScreen />)
    await waitFor(() => screen.getByTestId('crews-more-invites'))
    api.myCrews.mockResolvedValueOnce({ success: false, error: 'x' })
    await fireEvent.press(screen.getByTestId('crews-more-invites'))
    await waitFor(() => screen.getByText('Couldn’t load more · Try again'))
    expect(within(screen.getByTestId('crews-invites')).getAllByLabelText(/^See invite/)).toHaveLength(50)
  })

  it('a server before the paging sends none: every invite, no button', async () => {
    api.myCrews.mockResolvedValueOnce({ success: true, data: { crews: [], invites: many(3) } })
    await render(<CrewsScreen />)
    await waitFor(() => screen.getByLabelText('Invites, 3'))
    expect(screen.queryByTestId('crews-more-invites')).toBeNull()
  })
})
