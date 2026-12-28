/**
 * Blocked users at scale: a page at a time, the next on reaching the end, a failed page keeps what is on screen, and a
 * long list is virtualised. 0, 1, a handful, hundreds.
 */
import { act, fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 59, bottom: 34, left: 0, right: 0 }) }))
jest.mock('../lib/logger', () => ({ Logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() } }))
const mockFetch = jest.fn()
jest.mock('../lib/blockedUsersPage', () => ({ ...jest.requireActual('../lib/blockedUsersPage'), fetchBlockedPage: (...a: unknown[]) => mockFetch(...a) }))
jest.mock('../lib/safetyUtils', () => ({ unblockUser: jest.fn() }))
jest.mock('../lib/apiClient', () => ({ apiClient: {} }))
const mockHiddenCrews = jest.fn()
jest.mock('../lib/crewsApi', () => ({ crewsApi: { hiddenCrews: (...a: unknown[]) => mockHiddenCrews(...a), unhideCrew: jest.fn() } }))
const mockShowSheet = jest.fn()
jest.mock('../lib/sheet', () => ({ ...jest.requireActual('../lib/sheet'), showSheet: (...a: unknown[]) => mockShowSheet(...a) }))

import { AccessibilityInfo } from 'react-native'
import BlockedUsers from '../app/blocked-users'
import { unblockUser } from '../lib/safetyUtils'

const mockAnnounce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})

const user = (i: number) => ({ blocked_id: `u${i}`, blocked_user_name: `Person ${i}`, blocked_user_photo: null, reason: null, blocked_at: '2026-09-12T10:00:00Z' })
const users = (from: number, n: number) => Array.from({ length: n }, (_, i) => user(from + i))
const ok = (list: unknown[], nextCursor: string | null = null, total: number = list.length) => ({ ok: true, page: { users: list, nextCursor, total } })

const crewsAnswer = (n: number) => ({
  success: true,
  data: {
    crews: Array.from({ length: n }, (_, i) => ({ crewId: `c${i}`, name: `Crew ${i}`, emblemSeed: `c${i}`, hiddenAt: '2026-11-02T10:00:00Z' })),
    pagination: { page: 1, limit: 3, totalCount: n, totalPages: 1, hasMore: false },
  },
})

beforeEach(() => {
  mockFetch.mockReset()
  mockShowSheet.mockReset()
  mockHiddenCrews.mockReset()
  mockHiddenCrews.mockResolvedValue(crewsAnswer(0))
})

it('B-A: blocked crews go first; with people too, People gets its own heading', async () => {
  mockHiddenCrews.mockResolvedValue(crewsAnswer(2))
  mockFetch.mockResolvedValue(ok([user(1)]))
  await render(<BlockedUsers />)
  expect(await screen.findByText('Crew 0')).toBeTruthy()
  expect(screen.getByText('Person 1')).toBeTruthy()
  expect(screen.getByText('People')).toBeTruthy()
})

it('each group owns its line: with both, the people’s is under People, after the crews (advisor 2026-11-25)', async () => {
  mockHiddenCrews.mockResolvedValue(crewsAnswer(1))
  mockFetch.mockResolvedValue(ok([user(1)]))
  await render(<BlockedUsers />)
  await screen.findByText('Crew 0')
  // In drawing order; exactly one of each.
  const lines = screen.getAllByText(/^(They can’t see you|You won’t see these crews|People$)/).map((t) => String(t.props.children))
  expect(lines).toEqual([
    'You won’t see these crews in any room. They aren’t told.',
    'People',
    'They can’t see you or message you. They aren’t told.',
  ])
})

it('people only: their line is on top, with no heading, as before', async () => {
  mockFetch.mockResolvedValue(ok([user(1)]))
  await render(<BlockedUsers />)
  expect(await screen.findByText('They can’t see you or message you. They aren’t told.')).toBeTruthy()
  expect(screen.queryByText('People')).toBeNull()
})

it('B-A: crews blocked and nobody else: no "Nobody blocked", no People heading', async () => {
  mockHiddenCrews.mockResolvedValue(crewsAnswer(1))
  mockFetch.mockResolvedValue(ok([]))
  await render(<BlockedUsers />)
  expect(await screen.findByText('Crew 0')).toBeTruthy()
  expect(screen.queryByText('Nobody blocked')).toBeNull()
  expect(screen.queryByText('People')).toBeNull()
})

it('nobody blocked says so, at the foot of the page as Muted rooms does (mock-up 18), and a pull still reads again', async () => {
  mockFetch.mockResolvedValue(ok([]))
  await render(<BlockedUsers />)
  // Me + settings A 06: says where blocking happens, not a generic line.
  expect(await screen.findByText('Nobody blocked')).toBeTruthy()
  expect(screen.getByText('Block someone from their profile or a chat. They aren’t told, and you can unblock here any time.')).toBeTruthy()
  const list = screen.getByTestId('blocked-users-list')
  expect(StyleSheet.flatten(list.props.contentContainerStyle)).toMatchObject({ flexGrow: 1, paddingBottom: 0, paddingHorizontal: 24 })
  expect(StyleSheet.flatten(screen.getByTestId('blocked-empty').props.style)).toMatchObject({ flexGrow: 1, justifyContent: 'flex-end', paddingBottom: 56 })
  mockFetch.mockResolvedValue(ok([user(1)]))
  await act(async () => list.props.refreshControl.props.onRefresh())
  expect(await screen.findByText('Person 1')).toBeTruthy()
  expect(StyleSheet.flatten(screen.getByTestId('blocked-users-list').props.contentContainerStyle).paddingBottom).toBe(58)
})

it('never says "Nobody blocked" before the crews have answered, nor when their read failed', async () => {
  let answer: (value: unknown) => void = () => {}
  mockHiddenCrews.mockReturnValue(new Promise((resolve) => { answer = resolve }))
  mockFetch.mockResolvedValue(ok([]))
  await render(<BlockedUsers />)
  await screen.findByTestId('blocked-users-list')
  expect(screen.queryByText('Nobody blocked')).toBeNull()
  await act(async () => answer({ success: false }))
  expect(screen.getByText('Blocked crews didn’t load. Tap to try again.')).toBeTruthy()
  expect(screen.queryByText('Nobody blocked')).toBeNull()
  // Tried again, and there are none: now it is true.
  mockHiddenCrews.mockResolvedValue(crewsAnswer(0))
  await userEvent.press(screen.getByTestId('blocked-crews-retry'))
  expect(await screen.findByText('Nobody blocked')).toBeTruthy()
})

it('with a next page behind an empty list, the list keeps its foot: "The rest didn’t load" is never under the home indicator', async () => {
  mockFetch.mockResolvedValueOnce(ok([], 'c2', 1)).mockResolvedValue({ ok: false, error: 'offline' })
  await render(<BlockedUsers />)
  const list = await screen.findByTestId('blocked-users-list')
  await act(async () => list.props.onEndReached())
  expect(await screen.findByText('The rest didn’t load.')).toBeTruthy()
  expect(StyleSheet.flatten(screen.getByTestId('blocked-users-list').props.contentContainerStyle).paddingBottom).toBe(58)
})

describe('D-107: a failed read stands at the foot, where the empty page does', () => {
  const atFoot = () => {
    expect(StyleSheet.flatten(screen.getByTestId('blocked-users-list').props.contentContainerStyle)).toMatchObject({ flexGrow: 1, paddingBottom: 0, paddingHorizontal: 24 })
    expect(StyleSheet.flatten(screen.getByTestId('blocked-failed').props.style)).toMatchObject({ flexGrow: 1, justifyContent: 'flex-end', paddingBottom: 56 })
  }

  it('with the page’s one primary, Try again, which reads again', async () => {
    mockFetch.mockResolvedValue({ ok: false, error: 'offline' })
    await render(<BlockedUsers />)
    await screen.findByText('Blocked didn’t load')
    atFoot()
    // "offline" is a developer's word: the screen says its own.
    expect(screen.getByText('Check your connection and try again.')).toBeTruthy()
    const again = screen.getByRole('button', { name: 'Try again' })
    expect(StyleSheet.flatten(again.props.style).height).toBe(52)
    mockFetch.mockResolvedValue(ok([user(1)]))
    await userEvent.press(again)
    expect(await screen.findByText('Person 1')).toBeTruthy()
  })

  it('offline, where the crews did not come either', async () => {
    mockHiddenCrews.mockResolvedValue({ success: false })
    mockFetch.mockResolvedValue({ ok: false, error: 'offline' })
    await render(<BlockedUsers />)
    await screen.findByText('Blocked didn’t load')
    expect(screen.getByText('Blocked crews didn’t load. Tap to try again.')).toBeTruthy()
    atFoot()
  })

  it('with blocked crews above it', async () => {
    mockHiddenCrews.mockResolvedValue(crewsAnswer(1))
    mockFetch.mockResolvedValue({ ok: false, error: 'offline' })
    await render(<BlockedUsers />)
    expect(await screen.findByText('Crew 0')).toBeTruthy()
    atFoot()
  })

  it('shows the server’s own sentence when it wrote one', async () => {
    mockFetch.mockResolvedValue({ ok: false, error: 'Too many requests', errorCode: 'RATE_LIMITED' })
    await render(<BlockedUsers />)
    expect(await screen.findByText('Too many requests')).toBeTruthy()
    expect(screen.queryByText('Check your connection and try again.')).toBeNull()
  })

  it('is said on arrival, and said again when Try again fails the same way', async () => {
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {})
    const line = 'Blocked didn’t load. Check your connection and try again.'
    const times = () => say.mock.calls.filter(([text]) => text === line).length
    mockFetch.mockResolvedValue({ ok: false, error: 'offline' })
    await render(<BlockedUsers />)
    await screen.findByText('Blocked didn’t load')
    expect(times()).toBe(1)
    await userEvent.press(screen.getByRole('button', { name: 'Try again' }))
    expect(times()).toBe(2)
    say.mockRestore()
  })

  it('says nothing once the page is left with Try again on its way', async () => {
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {})
    mockFetch.mockResolvedValueOnce({ ok: false, error: 'offline' })
    await render(<BlockedUsers />)
    const again = await screen.findByRole('button', { name: 'Try again' })
    let answer: (value: unknown) => void = () => {}
    mockFetch.mockReturnValueOnce(new Promise((resolve) => { answer = resolve }))
    await userEvent.press(again)
    say.mockClear()
    await screen.unmount()
    await act(async () => answer({ ok: false, error: 'offline' }))
    expect(say).not.toHaveBeenCalled()
    say.mockRestore()
  })

  it('over people on screen, leaves nothing behind: not said, and not the page after the last unblock', async () => {
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {})
    mockFetch.mockResolvedValueOnce(ok([user(1)])).mockResolvedValue({ ok: false, error: 'offline' })
    await render(<BlockedUsers />)
    await screen.findByText('Person 1')
    const pull = () => act(async () => screen.getByTestId('blocked-users-list').props.refreshControl.props.onRefresh())
    await pull()
    await pull()
    expect(say).not.toHaveBeenCalled()
    jest.mocked(unblockUser).mockResolvedValueOnce({ success: true, message: 'User unblocked' })
    await userEvent.press(screen.getByRole('button', { name: /^Unblock/ }))
    await act(async () => mockShowSheet.mock.calls[0][0].actions[0].run())
    expect(await screen.findByText('Nobody blocked')).toBeTruthy()
    expect(screen.queryByText('Blocked didn’t load')).toBeNull()
    say.mockRestore()
  })
})

describe('Try again and a pull read the crews too, not only the people (drive of #668, 2026-12-22)', () => {
  const CREWS_FAILED = 'Blocked crews didn’t load. Tap to try again.'
  const refresh = () => screen.getByTestId('blocked-users-list').props.refreshControl.props
  const pull = () => act(async () => refresh().onRefresh())
  const manyCrews = (n: number, total: number) => {
    const { data } = crewsAnswer(n)
    return { success: true, data: { ...data, pagination: { ...data.pagination, totalCount: total, hasMore: n < total } } }
  }

  it('offline at first, then nobody blocked: one press on Try again says so', async () => {
    mockHiddenCrews.mockResolvedValue({ success: false })
    mockFetch.mockResolvedValue({ ok: false, error: 'offline' })
    await render(<BlockedUsers />)
    await screen.findByText(CREWS_FAILED)
    mockHiddenCrews.mockResolvedValue(crewsAnswer(0))
    mockFetch.mockResolvedValue(ok([]))
    await userEvent.press(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Nobody blocked')).toBeTruthy()
    expect(screen.queryByText('Blocked didn’t load')).toBeNull()
    expect(screen.queryByText(CREWS_FAILED)).toBeNull()
  })

  it('only the crews did not come: a pull says "Nobody blocked"', async () => {
    mockHiddenCrews.mockResolvedValue({ success: false })
    mockFetch.mockResolvedValue(ok([]))
    await render(<BlockedUsers />)
    await screen.findByText(CREWS_FAILED)
    expect(mockHiddenCrews).toHaveBeenCalledTimes(1)
    mockHiddenCrews.mockResolvedValue(crewsAnswer(0))
    await pull()
    expect(screen.getByText('Nobody blocked')).toBeTruthy()
    expect(screen.queryByText(CREWS_FAILED)).toBeNull()
  })

  it('a pull whose crews do not come keeps the ones on screen', async () => {
    mockHiddenCrews.mockResolvedValueOnce(crewsAnswer(1)).mockResolvedValue({ success: false })
    mockFetch.mockResolvedValue(ok([]))
    await render(<BlockedUsers />)
    await screen.findByText('Crew 0')
    await pull()
    expect(mockHiddenCrews).toHaveBeenCalledTimes(2)
    expect(screen.getByText('Crew 0')).toBeTruthy()
    expect(screen.queryByText(CREWS_FAILED)).toBeNull()
    expect(screen.queryByText('Nobody blocked')).toBeNull()
  })

  it('after "Show all", a pull does not fold the crews back to the first few', async () => {
    mockHiddenCrews.mockResolvedValueOnce(manyCrews(3, 5)).mockResolvedValue(manyCrews(5, 5))
    mockFetch.mockResolvedValue(ok([]))
    await render(<BlockedUsers />)
    await userEvent.press(await screen.findByRole('button', { name: 'Show all 5' }))
    await pull()
    expect(mockHiddenCrews.mock.calls).toEqual([[1, 3], [1, 50], [1, 50]])
    expect(screen.getByText('Crew 4')).toBeTruthy()
  })

  it('the people came, the crews did not again: that is said, but not once the page is left', async () => {
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {})
    mockHiddenCrews.mockResolvedValue({ success: false })
    mockFetch.mockResolvedValue({ ok: false, error: 'offline' })
    await render(<BlockedUsers />)
    await screen.findByText(CREWS_FAILED)
    expect(say).not.toHaveBeenCalledWith(CREWS_FAILED, { queue: true })
    mockFetch.mockResolvedValue(ok([]))
    await userEvent.press(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.queryByText('Blocked didn’t load')).toBeNull()
    expect(say).toHaveBeenCalledWith(CREWS_FAILED, { queue: true })
    let answer: (value: unknown) => void = () => {}
    mockHiddenCrews.mockReturnValueOnce(new Promise((resolve) => { answer = resolve }))
    await act(async () => void refresh().onRefresh())
    say.mockClear()
    await screen.unmount()
    await act(async () => answer({ success: false }))
    expect(say).not.toHaveBeenCalled()
    say.mockRestore()
  })

  it('the spinner waits for the crews, and a read that throws still ends it', async () => {
    mockFetch.mockResolvedValue(ok([]))
    await render(<BlockedUsers />)
    await screen.findByText('Nobody blocked')
    let fail: (reason: Error) => void = () => {}
    mockHiddenCrews.mockReturnValueOnce(new Promise((_, reject) => { fail = reject }))
    await act(async () => void refresh().onRefresh())
    expect(refresh().refreshing).toBe(true)
    await act(async () => fail(new Error('Request queue cleared')))
    expect(refresh().refreshing).toBe(false)
    expect(screen.getByText('Nobody blocked')).toBeTruthy()
  })
})

it('a failed read says it did not load, never "no blocked users"', async () => {
  mockFetch.mockResolvedValue({ ok: false, error: 'offline' })
  await render(<BlockedUsers />)
  expect(await screen.findByText("Blocked didn’t load")).toBeTruthy()
  expect(screen.queryByText('Nobody blocked')).toBeNull()
})

it('draws a creature, never a face, even if a photo slips through (YOU-10, E10)', async () => {
  mockFetch.mockResolvedValue(ok([{ ...user(1), blocked_user_photo: 'https://cdn/face.jpg' }]))
  await render(<BlockedUsers />)
  await screen.findByText('Person 1')
  expect(screen.getByTestId('person-creature', { includeHiddenElements: true })).toBeTruthy()
})

it('one person is one row with Unblock', async () => {
  mockFetch.mockResolvedValue(ok([user(1)]))
  await render(<BlockedUsers />)
  expect(await screen.findByText('Person 1')).toBeTruthy()
  expect(screen.getByLabelText('Unblock Person 1')).toBeTruthy()
})

it('the Unblock sheet promises only what unblocking does (SCRUM-909)', async () => {
  // A block that closed a conversation leaves it closed for good (the server answers a new request with 404),
  // and the list does not say which blocks did: so the line must be true for both.
  mockFetch.mockResolvedValue(ok([user(1)]))
  await render(<BlockedUsers />)
  await screen.findByText('Person 1')
  await act(async () => fireEvent.press(screen.getByLabelText('Unblock Person 1')))
  const sheet = mockShowSheet.mock.calls[0][0]
  expect(sheet.title).toBe('Unblock Person 1?')
  expect(sheet.message).toBe('They can see your profile again. A conversation you ended stays closed. They are not told.')
  expect(sheet.message).not.toMatch(/message you again/)
})

it('Unblock is the neutral, not red: it gives access back, it does not take anything (Me + settings A, NOTES: red is Delete only)', async () => {
  mockFetch.mockResolvedValue(ok([user(1)]))
  await render(<BlockedUsers />)
  await screen.findByText('Person 1')
  await act(async () => fireEvent.press(screen.getByLabelText('Unblock Person 1')))
  const [unblock] = mockShowSheet.mock.calls[0][0].actions
  expect(unblock.label).toBe('Unblock')
  expect(unblock.variant).toBe('secondary')
})

it('asks for the next page when the end comes into view, once, and adds it without repeats', async () => {
  mockFetch.mockResolvedValueOnce(ok(users(0, 3), 'c2')).mockResolvedValueOnce(ok([user(2), ...users(3, 2)]))
  await render(<BlockedUsers />)
  await screen.findByText('Person 0')
  const list = screen.getByTestId('blocked-users-list')
  await act(async () => fireEvent(list, 'endReached'))
  expect(await screen.findByText('Person 4')).toBeTruthy()
  expect(mockFetch).toHaveBeenLastCalledWith('c2', '')
  expect(screen.getAllByText('Person 2')).toHaveLength(1)
  // No cursor now: reaching the end again asks nothing.
  await act(async () => fireEvent(list, 'endReached'))
  expect(mockFetch).toHaveBeenCalledTimes(2)
})

it('a page that does not come keeps the list and offers Try again at the foot', async () => {
  mockFetch.mockResolvedValueOnce(ok(users(0, 2), 'c2')).mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce(ok(users(2, 1)))
  await render(<BlockedUsers />)
  await screen.findByText('Person 0')
  await act(async () => fireEvent(screen.getByTestId('blocked-users-list'), 'endReached'))
  expect(await screen.findByText('The rest didn’t load.')).toBeTruthy()
  expect(screen.getByText('Person 1')).toBeTruthy()
  await act(async () => fireEvent.press(screen.getByText('Try again')))
  expect(await screen.findByText('Person 2')).toBeTruthy()
})

it('hundreds of people are virtualised, not all mounted', async () => {
  mockFetch.mockResolvedValue(ok(users(0, 500)))
  await render(<BlockedUsers />)
  await screen.findByText('Person 0')
  expect(screen.queryByText('Person 499')).toBeNull()
  expect(screen.queryAllByText(/^Person \d+$/).length).toBeLessThan(60)
})

it('a refresh during a next-page load does not leave the foot spinning, and the late page is dropped', async () => {
  let release: (v: unknown) => void = () => {}
  mockFetch
    .mockResolvedValueOnce(ok(users(0, 3), 'c2'))
    .mockImplementationOnce(() => new Promise((r) => (release = r)))
    .mockResolvedValueOnce(ok(users(10, 2)))
  await render(<BlockedUsers />)
  await screen.findByText('Person 0')
  const list = screen.getByTestId('blocked-users-list')
  await act(async () => fireEvent(list, 'endReached'))
  expect(screen.getByLabelText('Loading more')).toBeTruthy()
  // Pull to refresh while the next page is out.
  const { refreshControl } = list.props
  await act(async () => refreshControl.props.onRefresh())
  expect(await screen.findByText('Person 10')).toBeTruthy()
  expect(screen.queryByLabelText('Loading more')).toBeNull()
  await act(async () => release(ok(users(50, 2))))
  expect(screen.queryByText('Person 50')).toBeNull()
  expect(screen.queryByLabelText('Loading more')).toBeNull()
})

it('an empty page with a cursor after it is followed on at once', async () => {
  mockFetch.mockResolvedValueOnce(ok(users(0, 2), 'c2')).mockResolvedValueOnce(ok([], 'c3')).mockResolvedValueOnce(ok([], 'c4')).mockResolvedValueOnce(ok(users(7, 1)))
  await render(<BlockedUsers />)
  await screen.findByText('Person 0')
  await act(async () => fireEvent(screen.getByTestId('blocked-users-list'), 'endReached'))
  expect(await screen.findByText('Person 7')).toBeTruthy()
  expect(mockFetch.mock.calls.map((c) => c[0])).toEqual([null, 'c2', 'c3', 'c4'])
})

it('an unblock during a search takes one off what the search found', async () => {
  jest.useRealTimers()
  jest.mocked(unblockUser).mockResolvedValue({ success: true } as never)
  mockFetch.mockResolvedValueOnce(ok(users(0, 50), 'c2', 1200))
  await render(<BlockedUsers />)
  await screen.findByText('Person 0', {}, { timeout: 3000 })
  mockFetch.mockResolvedValueOnce(ok(users(900, 3), null, 3))
  await act(async () => fireEvent.changeText(screen.getByTestId('blocked-search-input'), 'person 9'))
  await screen.findByText('Person 900', {}, { timeout: 3000 })
  expect(mockAnnounce).toHaveBeenCalledWith('3 found')
  await fireEvent.press(screen.getByLabelText('Unblock Person 900'))
  const sheet = mockShowSheet.mock.calls.at(-1)![0]
  await act(async () => {
    await sheet.actions[0].run()
  })
  await waitFor(() => expect(mockAnnounce).toHaveBeenLastCalledWith('2 found'))
})

describe('at scale (Me + settings A 06): the server\'s count, and a search past 20 that asks the server', () => {
  // A test above leaves fake timers on.
  beforeEach(() => jest.useRealTimers())
  it('20 people: no search', async () => {
    mockFetch.mockResolvedValue(ok(users(0, 20)))
    await render(<BlockedUsers />)
    await screen.findByText('Person 0')
    // Negative control: BLOCKED_SEARCH_FROM at 19 draws a search here.
    expect(screen.queryByTestId('blocked-search')).toBeNull()
  })

  it('a long list says the server\'s total, not the page\'s', async () => {
    mockFetch.mockResolvedValue(ok(users(0, 50), 'c2', 12480))
    await render(<BlockedUsers />)
    await screen.findByText('Person 0')
    expect(screen.getByPlaceholderText('Search 12,480 people')).toBeTruthy()
    expect(screen.getByText('They can’t see you or message you. They aren’t told.')).toBeTruthy()
  })

  it('a search asks the server, pages its own results, and comes back to the whole list when cleared', async () => {
    mockFetch.mockResolvedValueOnce(ok(users(0, 50), 'c2', 1200))
    await render(<BlockedUsers />)
    await screen.findByText('Person 0', {}, { timeout: 3000 })
    mockFetch.mockResolvedValueOnce(ok([{ ...user(900), blocked_user_name: null, seen_as: 'Cosmic Panda' }], 's2', 3))
    await act(async () => fireEvent.changeText(screen.getByTestId('blocked-search-input'), 'cosmic'))
    expect(await screen.findByText('Cosmic Panda', {}, { timeout: 3000 })).toBeTruthy()
    expect(mockFetch).toHaveBeenLastCalledWith(null, 'cosmic')
    expect(screen.queryByText('Person 0')).toBeNull()
    // The count stays the whole list's; what the search found is announced (SearchField's resultsLabel).
    expect(screen.getByPlaceholderText('Search 1,200 people')).toBeTruthy()
    expect(mockAnnounce).toHaveBeenCalledWith('3 found')

    mockFetch.mockResolvedValueOnce(ok([user(901)], null, 3))
    await act(async () => fireEvent(screen.getByTestId('blocked-users-list'), 'endReached'))
    expect(await screen.findByText('Person 901')).toBeTruthy()
    expect(mockFetch).toHaveBeenLastCalledWith('s2', 'cosmic')

    mockFetch.mockResolvedValueOnce(ok([], null, 0))
    await act(async () => fireEvent.changeText(screen.getByTestId('blocked-search-input'), 'zzz'))
    expect(await screen.findByText('Nobody called “zzz”', {}, { timeout: 3000 })).toBeTruthy()

    // A search that fails stays under the field, where the keyboard does not cover it.
    mockFetch.mockResolvedValueOnce({ ok: false, error: 'offline' })
    await act(async () => fireEvent.changeText(screen.getByTestId('blocked-search-input'), 'zzzz'))
    expect(await screen.findByText('Blocked didn’t load', {}, { timeout: 3000 })).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId('blocked-failed').props.style).paddingBottom).toBeUndefined()

    mockFetch.mockResolvedValueOnce(ok(users(0, 50), 'c2', 1200))
    await act(async () => fireEvent.changeText(screen.getByTestId('blocked-search-input'), ''))
    expect(await screen.findByText('Person 0', {}, { timeout: 3000 })).toBeTruthy()
  })
})

describe('telling one "Someone" from another (SCRUM-1082)', () => {
  it('a person never named shows the pseudonym you saw, its creature, and where you blocked them', async () => {
    mockFetch.mockResolvedValue(
      ok([
        { ...user(1), blocked_user_name: null, seen_as: 'Velvet Otter', seen_in: 'Saint-Jean-sur-Richelieu Social Club' },
        { ...user(2), blocked_user_name: null, seen_as: 'Amber Heron', seen_in: 'Tech Week' },
      ])
    )
    await render(<BlockedUsers />)
    expect(await screen.findByText('Velvet Otter')).toBeTruthy()
    expect(screen.getByText('Amber Heron')).toBeTruthy()
    expect(screen.getByText(/Saint-Jean-sur-Richelieu Social Club/)).toBeTruthy()
    expect(screen.getAllByTestId('person-creature', { includeHiddenElements: true })).toHaveLength(2)
    expect(screen.queryByText('Someone')).toBeNull()
    expect(screen.getByLabelText('Unblock Velvet Otter')).toBeTruthy()
  })

  it('a name you were allowed to see still wins over the pseudonym', async () => {
    mockFetch.mockResolvedValue(ok([{ ...user(1), blocked_user_name: 'Marc-André Lefebvre-Desrosiers', seen_as: 'Velvet Otter' }]))
    await render(<BlockedUsers />)
    expect(await screen.findByText('Marc-André Lefebvre-Desrosiers')).toBeTruthy()
    expect(screen.queryByText('Velvet Otter')).toBeNull()
  })

  it('nothing known is "Someone"; a deleted account says so', async () => {
    mockFetch.mockResolvedValue(ok([{ ...user(1), blocked_user_name: null }, { ...user(2), blocked_user_name: null, account_deleted: true }]))
    await render(<BlockedUsers />)
    expect(await screen.findAllByText('Someone')).toHaveLength(2)
    expect(screen.getByText('Deleted account')).toBeTruthy()
  })
})

it('blockedCountLine: a person, people, in thousands', () => {
  const { blockedCountLine } = jest.requireActual('../lib/blockedUsersPage')
  expect(blockedCountLine(0)).toBeNull()
  expect(blockedCountLine(1)).toBe('1 person')
  expect(blockedCountLine(3)).toBe('3 people')
  expect(blockedCountLine(12480)).toBe('12,480 people')
})
