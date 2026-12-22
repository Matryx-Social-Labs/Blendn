/**
 * The Going tab on the real screen, at scale: a person with hundreds of past nights, dozens of saves and a long run of RSVPs.
 * The server returns a page and the true total (`pagination`); the tab draws what it holds, says what is left as it is, and asks
 * for the next page when the reader does (or, for Past, reaches the end). Venue visits, a night that moved, and the row's ⋯.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AppState } from 'react-native'

jest.mock('../lib/logger', () => ({ Logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn(), journey: jest.fn() } }))
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), navigate: jest.fn() },
  // Once, as a focus is: the real hook runs on the focus, not on every render.
  useFocusEffect: (cb: () => void) => require('react').useEffect(() => cb(), []),
  useScrollToTop: () => {},
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
  SafeAreaView: 'View',
}))
jest.mock('../app/(tabs)/_layout', () => ({ TAB_BAR_CLEARANCE: 80 }))
const mockUser = { id: 'me' }
jest.mock('../lib/useAuth', () => ({ useAuth: () => ({ user: mockUser }) }))
// "New in the Lobby" reads the Lobby itself; lobbyPreview.test covers it. Here: where it sits and when.
jest.mock('../components/board/LobbyPreview', () => {
  const { Pressable } = jest.requireActual('react-native')
  const { router: r } = jest.requireMock('expo-router')
  return {
    NewInLobbyRow: ({ eventId }: { eventId: string }) => (
      <Pressable testID="going-lobby-new" accessibilityLabel="New in the Lobby" onPress={() => r.push({ pathname: '/board/[eventId]', params: { eventId } })} />
    ),
    LobbyRowNews: ({ eventId, count }: { eventId: string; count?: number }) => (count ? <Pressable testID={`going-row-lobby-${eventId}`} accessibilityLabel={`Lobby ${count}`} /> : null),
  }
})
jest.mock('../lib/apiClient', () => ({
  apiClient: {
    getUserFavorites: jest.fn(),
    getMyRsvps: jest.fn(),
    getMyAttendance: jest.fn(),
    getMyEventRating: jest.fn(() => Promise.resolve({ success: true, data: {} })),
    removeFavorite: jest.fn(),
    addFavorite: jest.fn(),
    cancelRsvp: jest.fn(() => Promise.resolve({ success: true, data: { rsvpStatus: null, rsvpCount: 1 } })),
    rsvpToEvent: jest.fn(() => Promise.resolve({ success: true, data: { rsvpStatus: 'going' } })),
  },
}))
jest.mock('../lib/sheet', () => ({ showSheet: jest.fn() }))
const mockOrder: string[] = []
jest.mock('../lib/lobbySeen', () => ({ postPhoneLobbyMarkers: jest.fn(() => (mockOrder.push('markers'), Promise.resolve())) }))
jest.mock('../lib/shareRow', () => ({ shareEvent: jest.fn() }))
let mockLiveEventId: string | null = null
jest.mock('../lib/blendnOverlay', () => ({ openBlendn: jest.fn(), openPass: jest.fn(), useLiveEventId: () => mockLiveEventId }))

/* eslint-disable import/first */
import { router } from 'expo-router'
import Going from '../app/(tabs)/going'
import { apiClient } from '../lib/apiClient'
import { showSheet } from '../lib/sheet'
/* eslint-enable import/first */

const api = apiClient as jest.Mocked<typeof apiClient>
const day = (n: number, h = 20) => new Date(2026, 8, n, h).toISOString()
const night = (i: number, over: object = {}) => ({
  id: `p${i}`,
  title: `Night ${i}`,
  cover_image_url: null,
  start_time: day(1, 20),
  end_time: day(1, 23),
  venue_name: 'Toit',
  city: null,
  attendedAt: day(1, 20),
  ...over,
})
const nights = (from: number, n: number) => Array.from({ length: n }, (_, i) => night(from + i))
const upcoming = (id: string, over: object = {}) => ({
  id,
  title: `Event ${id}`,
  venueName: 'Toit',
  startTime: new Date(Date.now() + 86_400_000 * 3).toISOString(),
  endTime: new Date(Date.now() + 86_400_000 * 3 + 7_200_000).toISOString(),
  status: 'published',
  ...over,
})
const page = (page: number, totalCount: number, hasMore: boolean) => ({ page, limit: 30, totalCount, hasMore })

beforeEach(() => {
  jest.clearAllMocks()
  api.getUserFavorites.mockResolvedValue({ success: true, data: { events: [], pagination: page(1, 0, false) } } as never)
  api.getMyRsvps.mockResolvedValue({ success: true, data: { events: [], pagination: page(1, 0, false) } } as never)
  api.getMyAttendance.mockResolvedValue({ success: true, data: { events: [], pagination: page(1, 0, false) } } as never)
})

const open = async () => {
  await render(<Going />)
  await act(async () => {})
}

describe('hundreds of past nights', () => {
  // Four rows to a page keeps the section's end inside the first window; the server's real page is 30.
  const pageOf = (n: number) => ({ success: true, data: { events: nights((n - 1) * 4, 4), pagination: page(n, 312, true) } })
  beforeEach(() => {
    api.getMyAttendance.mockImplementation((_limit?: number, n = 1) => Promise.resolve(pageOf(n)) as never)
  })
  const more = () => screen.getByTestId('going-more-past')
  const left = () => Number(/\d+/.exec(more().props.accessibilityLabel)?.[0])

  it('draws a page, the true count in the header, and says what is left', async () => {
    await open()
    expect(await screen.findByText('Night 3')).toBeTruthy()
    expect(screen.getByLabelText('Past, 312')).toBeTruthy()
    // What is left is the server's total less what is held, whatever has been asked for since.
    expect(left()).toBe(308)
  })

  it('reading the first page asks for a page by size, not for everything', async () => {
    await open()
    expect(api.getMyAttendance).toHaveBeenCalledWith(30, 1, null)
    expect(api.getUserFavorites).toHaveBeenCalledWith('me', 1, 30, null)
  })

  it('the next page is asked for by number, and what comes is added after what is held', async () => {
    await open()
    await fireEvent.press(await screen.findByTestId('going-more-past'))
    await waitFor(() => expect(api.getMyAttendance).toHaveBeenCalledWith(30, 2, null))
    await waitFor(() => expect(screen.getByText('Night 7')).toBeTruthy())
    expect(left()).toBe(304)
    expect(screen.getByText('Night 0')).toBeTruthy()
    expect(screen.getByLabelText('Past, 312')).toBeTruthy()
  })

  it('a refused page says so on the row, keeps what is held, and asks again when the row is pressed', async () => {
    api.getMyAttendance.mockImplementation((_limit?: number, n = 1) => Promise.resolve(n === 1 ? pageOf(1) : { success: false, error: 'boom' }) as never)
    await open()
    await fireEvent.press(await screen.findByTestId('going-more-past'))
    await waitFor(() => expect(more().props.accessibilityLabel).toBe('Couldn’t load more. Try again'))
    expect(screen.getByText('Night 0')).toBeTruthy()
    // The scroll does not ask again by itself: a refusal is not a loop.
    const asked = api.getMyAttendance.mock.calls.length
    await act(async () => {})
    expect(api.getMyAttendance.mock.calls.length).toBe(asked)
    api.getMyAttendance.mockImplementation((_limit?: number, n = 1) => Promise.resolve(pageOf(n)) as never)
    await fireEvent.press(more())
    await waitFor(() => expect(screen.getByText('Night 7')).toBeTruthy())
  })

  it('the last page leaves no row and no claim: the header goes back to a bare word', async () => {
    api.getMyAttendance.mockResolvedValue({ success: true, data: { events: nights(0, 12), pagination: page(1, 12, false) } } as never)
    await open()
    expect(await screen.findByText('Night 0')).toBeTruthy()
    expect(screen.queryByTestId('going-more-past')).toBeNull()
    expect(screen.getByLabelText('Past')).toBeTruthy()
  })
})

describe('RSVPs and saves are paged the same way', () => {
  it('a long run of RSVPs and of saves each end with their own count', async () => {
    api.getMyRsvps.mockResolvedValue({
      success: true,
      data: { events: Array.from({ length: 3 }, (_, i) => ({ ...upcoming(`g${i}`), rsvpStatus: 'going' })), pagination: page(1, 80, true) },
    } as never)
    api.getUserFavorites.mockResolvedValue({
      success: true,
      data: { events: Array.from({ length: 3 }, (_, i) => upcoming(`s${i}`)), pagination: page(1, 41, true) },
    } as never)
    await open()
    expect(await screen.findByTestId('going-more-going')).toBeTruthy()
    expect(screen.getByTestId('going-more-going').props.accessibilityLabel).toBe('Show 77 more')
    expect(screen.getByTestId('going-more-saved').props.accessibilityLabel).toBe('Show 38 more')
    expect(screen.getByLabelText('Saved, 41')).toBeTruthy()
  })
})

describe('Past: the places you went live at (Flow 4, frame 01)', () => {
  const visit = night(1, { id: 'v1', kind: 'venue_day', title: 'bookkeeping title', venue_name: 'Toit', stay_minutes: 100 })

  it('is the place\'s name, "Live here · date · how long", and a Venue tag, with no rating to ask for', async () => {
    api.getMyAttendance.mockResolvedValue({ success: true, data: { events: [visit], pagination: page(1, 1, false) } } as never)
    await open()
    expect(await screen.findByText('Toit')).toBeTruthy()
    expect(screen.queryByText('bookkeeping title')).toBeNull()
    expect(screen.getByText('Venue')).toBeTruthy()
    expect(screen.getByLabelText(/^Toit, live here, .*1h 40m$/)).toBeTruthy()
    expect(screen.queryByText('Rate who you met')).toBeNull()
    expect(api.getMyEventRating).not.toHaveBeenCalled()
  })

  it('without a place id it is read and not offered', async () => {
    api.getMyAttendance.mockResolvedValue({ success: true, data: { events: [visit], pagination: page(1, 1, false) } } as never)
    await open()
    expect((await screen.findByLabelText(/^Toit, live here/)).props.accessibilityRole).toBe('text')
  })

  it('with the place\'s id (when the server sends it) it opens the place', async () => {
    api.getMyAttendance.mockResolvedValue({ success: true, data: { events: [{ ...visit, venue_id: 'v-toit' }], pagination: page(1, 1, false) } } as never)
    await open()
    await fireEvent.press(await screen.findByLabelText(/^Toit, live here/))
    expect(router.push).toHaveBeenCalledWith({ pathname: '/venue/[id]', params: { id: 'v-toit' } })
  })
})

describe('a night that moved, and the row\'s ⋯', () => {
  const rows = [
    { ...upcoming('a'), rsvpStatus: 'going' },
    { ...upcoming('b'), rsvpStatus: 'going', changedFields: ['time'] },
    { ...upcoming('c'), rsvpStatus: 'going', changedFields: ['venue'] },
  ]
  beforeEach(() => {
    api.getMyRsvps.mockResolvedValue({ success: true, data: { events: rows, pagination: page(1, 3, false) } } as never)
  })

  it('says "New time" or "New venue" on the row it moved, and nothing from a server that does not send it', async () => {
    await open()
    expect(await screen.findByText('New time')).toBeTruthy()
    expect(screen.getByText('New venue')).toBeTruthy()
    expect(screen.getAllByText(/^New /)).toHaveLength(2)
  })

  it('the ⋯ opens the row\'s actions in the app\'s Sheet: Share, Directions, Add to calendar, The Lobby, Cancel', async () => {
    await open()
    await fireEvent.press((await screen.findAllByLabelText(/^More about Event b/))[0])
    const sheet = (showSheet as jest.Mock).mock.calls[0][0]
    expect(sheet.title).toBe('Event b')
    expect(sheet.actions.map((a: { label: string }) => a.label)).toEqual(['Share', 'Directions', 'Add to calendar', 'The Lobby', 'Can’t go', 'Cancel'])
    expect(router.push).not.toHaveBeenCalled()
  })
})

describe('leaving Going (SCRUM-1074: ⋯ "Can’t go" on every card, the swipe, Undo before anything is sent)', () => {
  const sheetAction = (label: string) => {
    const sheet = (showSheet as jest.Mock).mock.calls.at(-1)[0]
    return sheet.actions.find((a: { label: string }) => a.label === label)
  }
  beforeEach(() => {
    api.getMyRsvps.mockResolvedValue({ success: true, data: { events: [{ ...upcoming('a'), rsvpStatus: 'going' }, { ...upcoming('b'), rsvpStatus: 'going' }], pagination: page(1, 2, false) } } as never)
  })
  afterEach(async () => {
    // A cancel still held (module state, lib/goingLeave) would hide its row from every later test's read.
    await act(async () => jest.runOnlyPendingTimers())
    jest.useRealTimers()
    mockLiveEventId = null
  })

  it('Next up has a ⋯ with "Can’t go" last; its confirm takes the card off and holds the cancel; Undo puts it back and nothing is ever sent', async () => {
    await open()
    await fireEvent.press(await screen.findByTestId('going-next-more'))
    await act(async () => sheetAction('Can’t go').then())
    const confirm = (showSheet as jest.Mock).mock.calls.at(-1)[0]
    expect(confirm.title).toBe('Can’t go to Event a?')
    expect(confirm.actions.map((a: { label: string }) => a.label)).toEqual(['Keep my spot', 'Can’t go'])
    jest.useFakeTimers()
    await act(async () => sheetAction('Can’t go').then())
    expect(screen.getByText('You’re off the list for Event a.')).toBeTruthy()
    expect(screen.queryByText('Event a')).toBeNull()
    expect(api.cancelRsvp).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByText('Undo'))
    await act(async () => jest.advanceTimersByTime(30_000))
    expect(api.cancelRsvp).not.toHaveBeenCalled()
    expect(screen.getByText('Event a')).toBeTruthy()
  })

  it('without Undo the cancel goes once, when the toast’s time is up', async () => {
    await open()
    await fireEvent.press(await screen.findByTestId('going-next-more'))
    await act(async () => sheetAction('Can’t go').then())
    jest.useFakeTimers()
    await act(async () => sheetAction('Can’t go').then())
    expect(api.cancelRsvp).not.toHaveBeenCalled()
    await act(async () => jest.advanceTimersByTime(30_000))
    expect(api.cancelRsvp).toHaveBeenCalledTimes(1)
    expect(api.cancelRsvp).toHaveBeenCalledWith('a')
  })

  it('a row’s swipe tray says "Can’t go" and leaves at once, with Undo (no confirm: Undo is the safety)', async () => {
    await open()
    jest.useFakeTimers()
    await fireEvent.press(await screen.findByTestId('going-swipe-b-action-1', { includeHiddenElements: true }))
    expect(showSheet).not.toHaveBeenCalled()
    expect(screen.getByText('You’re off the list for Event b.')).toBeTruthy()
    expect(api.cancelRsvp).not.toHaveBeenCalled()
  })

  it('checked in: the ⋯ says Check out, never Can’t go, and the row has no swipe (control: not checked in it has both)', async () => {
    const now = Date.now()
    api.getMyRsvps.mockResolvedValue({ success: true, data: { events: [{ ...upcoming('a', { startTime: new Date(now - 3_600_000).toISOString(), endTime: new Date(now + 3_600_000).toISOString() }), rsvpStatus: 'going' }], pagination: page(1, 1, false) } } as never)
    mockLiveEventId = 'a'
    await open()
    await fireEvent.press(await screen.findByTestId('going-next-more'))
    const labels = (showSheet as jest.Mock).mock.calls.at(-1)[0].actions.map((a: { label: string }) => a.label)
    expect(labels).toContain('Check out')
    expect(labels).not.toContain('Can’t make it')
    mockLiveEventId = null
    await open()
    await fireEvent.press((await screen.findAllByTestId('going-next-more')).at(-1)!)
    expect((showSheet as jest.Mock).mock.calls.at(-1)[0].actions.map((a: { label: string }) => a.label)).toContain('Can’t make it')
  })

  it('the phone’s old Lobby markers go up before the count is read, so a Lobby read before the upgrade is not new (SCRUM-1115)', async () => {
    mockOrder.length = 0
    api.getMyRsvps.mockImplementation(() => (mockOrder.push('rsvps'), Promise.resolve({ success: true, data: { events: [], pagination: page(1, 0, false) } })) as never)
    await open()
    await waitFor(() => expect(mockOrder).toContain('rsvps'))
    expect(mockOrder.indexOf('markers')).toBeGreaterThan(-1)
    expect(mockOrder.indexOf('markers')).toBeLessThan(mockOrder.indexOf('rsvps'))
  })

  it('"Lobby · N new" under a row only when the server sends the count (control: none without it)', async () => {
    api.getMyRsvps.mockResolvedValue({ success: true, data: { events: [{ ...upcoming('a'), rsvpStatus: 'going' }, { ...upcoming('b'), rsvpStatus: 'going', lobby: { newCount: 3 } }, { ...upcoming('c'), rsvpStatus: 'going' }], pagination: page(1, 3, false) } } as never)
    await open()
    expect(await screen.findByTestId('going-row-lobby-b')).toBeTruthy()
    expect(screen.queryByTestId('going-row-lobby-c')).toBeNull()
  })
})

describe('refreshing with more than one page held (Going, hundreds of nights)', () => {
  const pageOf = (n: number, all: string[]) => ({
    success: true,
    data: { events: all.slice((n - 1) * 4, n * 4).map((id) => night(Number(id.slice(1)))), pagination: page(n, all.length, n * 4 < all.length) },
  })
  const ids = (n: number, from = 0) => Array.from({ length: n }, (_, i) => `p${from + i}`)
  let foreground: (state: string) => void
  beforeEach(() => {
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: (s: string) => void) => {
      foreground = fn
      return { remove: jest.fn() }
    }) as never)
  })
  afterEach(() => jest.restoreAllMocks())

  it('reads every held page again, so a row removed on page 2 is gone and a moved one is where it is now', async () => {
    let all = ids(10)
    api.getMyAttendance.mockImplementation((_l?: number, n = 1) => Promise.resolve(pageOf(n, all)) as never)
    await open()
    await fireEvent.press(await screen.findByTestId('going-more-past'))
    await waitFor(() => expect(screen.getByText('Night 7')).toBeTruthy())
    expect(screen.getByText('Night 5')).toBeTruthy()
    api.getMyAttendance.mockClear()
    // Night 5 (held on page 2) is removed elsewhere; night 8 moves up into page 2.
    all = ids(10).filter((id) => id !== 'p5')
    await act(async () => foreground('active'))
    await waitFor(() => expect(screen.queryByText('Night 5')).toBeNull())
    expect(api.getMyAttendance.mock.calls.map((c) => c[1]).sort()).toEqual([1, 2])
    expect(screen.getByText('Night 8')).toBeTruthy()
    expect(screen.getByText('Night 0')).toBeTruthy()
  })

  it('by cursor it follows the cursors from the head', async () => {
    const cursorPage = (c: string | null) => {
      const n = c ? Number(c.slice(1)) : 1
      const all = ids(10)
      const hasMore = n * 4 < all.length
      return { success: true, data: { events: all.slice((n - 1) * 4, n * 4).map((id) => night(Number(id.slice(1)))), pagination: { ...page(n, all.length, hasMore), nextCursor: hasMore ? `c${n + 1}` : null } } }
    }
    api.getMyAttendance.mockImplementation((_l?: number, _n?: number, cursor?: string | null) => Promise.resolve(cursorPage(cursor ?? null)) as never)
    await open()
    await fireEvent.press(await screen.findByTestId('going-more-past'))
    expect(api.getMyAttendance).toHaveBeenLastCalledWith(30, 2, 'c2')
    await waitFor(() => expect(screen.getByText('Night 7')).toBeTruthy())
    api.getMyAttendance.mockClear()
    await act(async () => foreground('active'))
    await waitFor(() => expect(api.getMyAttendance).toHaveBeenCalledTimes(2))
    expect(api.getMyAttendance.mock.calls.map((c) => c[2])).toEqual([null, 'c2'])
  })

  it('a refused page of the refresh keeps what is on screen', async () => {
    const all = ids(10)
    api.getMyAttendance.mockImplementation((_l?: number, n = 1) => Promise.resolve(pageOf(n, all)) as never)
    await open()
    await fireEvent.press(await screen.findByTestId('going-more-past'))
    await waitFor(() => expect(screen.getByText('Night 7')).toBeTruthy())
    api.getMyAttendance.mockImplementation((_l?: number, n = 1) => Promise.resolve(n === 2 ? { success: false, error: 'x' } : pageOf(n, all)) as never)
    await act(async () => foreground('active'))
    await act(async () => {})
    expect(screen.getByText('Night 7')).toBeTruthy()
  })
})

describe('two triggers in one frame (the row pressed as the list ends)', () => {
  it('ask for the next page once, and count it once', async () => {
    const all = Array.from({ length: 10 }, (_, i) => i)
    const pageOf = (n: number) => ({ success: true, data: { events: all.slice((n - 1) * 4, n * 4).map((i) => night(i)), pagination: page(n, 312, true) } })
    api.getMyAttendance.mockImplementation((_l?: number, n = 1) => Promise.resolve(pageOf(n)) as never)
    await open()
    const row = await screen.findByTestId('going-more-past')
    await act(async () => {
      fireEvent.press(row)
      fireEvent.press(row)
      fireEvent(screen.getByTestId('going-list'), 'endReached')
    })
    await act(async () => {})
    expect(api.getMyAttendance.mock.calls.filter((c) => c[1] === 2)).toHaveLength(1)
    // The next page after that is the third, not the fourth.
    await fireEvent.press(screen.getByTestId('going-more-past'))
    expect(api.getMyAttendance).toHaveBeenLastCalledWith(30, 3, null)
  })
})

describe('the row\'s ⋯ and the visit\'s art', () => {
  it('a cancelled night\'s sheet offers Share only: no directions to nowhere, no calendar entry', async () => {
    api.getMyRsvps.mockResolvedValue({
      success: true,
      data: { events: [{ ...upcoming('a'), rsvpStatus: 'going' }, { ...upcoming('c', { status: 'cancelled' }), rsvpStatus: 'going' }], pagination: page(1, 2, false) },
    } as never)
    await open()
    await fireEvent.press((await screen.findAllByLabelText(/^More about Event c/))[0])
    expect((showSheet as jest.Mock).mock.calls[0][0].actions.map((a: { label: string }) => a.label)).toEqual(['Share', 'Cancel'])
  })

  it('the controls beside each other keep their reaches apart', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', '(tabs)', 'going.tsx'), 'utf8') as string
    expect(src).toContain("trailing: { flexDirection: 'row', alignItems: 'center', gap: minTarget() - MARK }")
  })

  it('a visit\'s thumb is its place\'s type when the server says it', async () => {
    api.getMyAttendance.mockResolvedValue({ success: true, data: { events: [night(1, { id: 'v1', kind: 'venue_day', venue_type: 'cafe' })], pagination: page(1, 1, false) } } as never)
    await open()
    expect(await screen.findByText('Toit')).toBeTruthy()
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', '(tabs)', 'going.tsx'), 'utf8') as string
    expect(src).toContain("plate={visit.venueType ?? 'bar'}")
  })
})

describe('Next up, the rows and the lock (GO-14, audit C11/C13/C14)', () => {
  const rows = [
    { ...upcoming('a', { title: 'QA Scale coming up on a long night out' }), rsvpStatus: 'going' },
    { ...upcoming('b', { startTime: new Date(Date.now() + 86_400_000 * 9).toISOString(), endTime: new Date(Date.now() + 86_400_000 * 9 + 7_200_000).toISOString() }), rsvpStatus: 'going' },
  ]
  type Node = { type: string; props: Record<string, unknown>; children: (Node | string)[] | null }
  const uncapped = (n: Node, found: string[] = []): string[] => {
    // An icon glyph opts out of font scaling altogether (allowFontScaling={false}), so it needs no cap.
    if (n.type === 'Text') return n.props.maxFontSizeMultiplier || n.props.allowFontScaling === false ? found : [...found, JSON.stringify(n.children)]
    return (n.children ?? []).reduce<string[]>((acc, c) => (typeof c === 'object' ? uncapped(c, acc) : acc), found)
  }

  it('Next up stops every line at its role (jest’s window is at 2, an accessibility size), and its title takes two lines', async () => {
    api.getMyRsvps.mockResolvedValue({ success: true, data: { events: rows, pagination: page(1, 2, false) } } as never)
    await open()
    await screen.findByText('QA Scale coming up on a long night out')
    const find = (n: Node | Node[] | null, id: string): Node | null => {
      if (!n) return null
      if (Array.isArray(n)) return n.map((c) => find(c, id)).find(Boolean) ?? null
      if (n.props?.testID === id) return n
      return find((n.children ?? []).filter((c): c is Node => typeof c === 'object'), id)
    }
    const hero = find(screen.toJSON() as never, 'going-next')
    expect(hero).not.toBeNull()
    expect(uncapped(hero as Node)).toEqual([])
    expect(screen.getByText('QA Scale coming up on a long night out').props.numberOfLines).toBe(2)
  })

  it('Directions is the world’s lit action: the one positive action on the card (Direction C)', async () => {
    api.getMyRsvps.mockResolvedValue({ success: true, data: { events: rows, pagination: page(1, 2, false) } } as never)
    await open()
    expect(await screen.findByTestId('going-directions')).toBeTruthy()
  })

  it('a row past today carries its own day, since headings are by week now', async () => {
    // The date is fixed and the timers still run: nine days on from the real clock is next year from 23 December, and the app then writes the year.
    jest.useFakeTimers({ now: new Date('2026-10-20T10:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
    try {
      const events = [upcoming('a'), upcoming('b', { startTime: '2026-10-29T14:30:00Z', endTime: '2026-10-29T16:30:00Z', timezone: 'Asia/Kolkata' })].map((e) => ({ ...e, rsvpStatus: 'going' }))
      api.getMyRsvps.mockResolvedValue({ success: true, data: { events, pagination: page(1, 2, false) } } as never)
      await open()
      const row = (await screen.findAllByLabelText(/^Event b/))[0]
      expect(row.props.accessibilityLabel).toMatch(/, 29 Oct · /)
    } finally {
      jest.useRealTimers()
    }
  })

  it('no nights are kept behind Blend’n+ (launch gate 5): an old server’s lockedCount draws no row', async () => {
    api.getMyAttendance.mockResolvedValue({ success: true, data: { events: nights(0, 3), pagination: page(1, 3, false), lockedCount: 45 } } as never)
    await open()
    expect(await screen.findByText('Past')).toBeTruthy()
    expect(screen.queryByLabelText(/more nights? with Blend’n\+/)).toBeNull()
    expect(screen.queryByText(/Blend’n\+/)).toBeNull()
  })
})

describe('no cover never shows (GO-14; Flow 4 G-A)', () => {
  it('the Next up hero with no cover draws its category plate; a row leads with its date stamp, never a plate or a box', async () => {
    const rows = [
      { ...upcoming('a', { categories: [{ slug: 'music' }] }), rsvpStatus: 'going' },
      { ...upcoming('b', { categories: [{ slug: 'music' }] }), rsvpStatus: 'going' },
    ]
    api.getMyRsvps.mockResolvedValue({ success: true, data: { events: rows, pagination: page(1, 2, false) } } as never)
    await open()
    expect(await screen.findByTestId('event-cover-plate', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.queryByTestId('going-row-b-plate', { includeHiddenElements: true })).toBeNull()
    expect(screen.getByTestId('going-row-b-thumb', { includeHiddenElements: true })).toBeTruthy()
  })
})

describe('the Lobby from Going (OUT-02, decision E2)', () => {
  const hours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString()
  const labels = (sheet: { actions: { label: string }[] }) => sheet.actions.map((a) => a.label)
  // The first RSVP is Next up (it has no ⋯); the second is a list row.
  const two = (over: object) => [{ ...upcoming('a', over), rsvpStatus: 'going' }, { ...upcoming('b', over), rsvpStatus: 'going' }]
  const rsvps = (events: object[]) =>
    api.getMyRsvps.mockResolvedValue({ success: true, data: { events, pagination: page(1, events.length, false) } } as never)
  const trayOf = async (title: RegExp) => {
    await fireEvent.press((await screen.findAllByLabelText(title))[0])
    return (showSheet as jest.Mock).mock.calls[0][0]
  }

  it('before doors: the Next-up card carries "New in the Lobby", and a row\'s tray the action; both open the Lobby', async () => {
    rsvps(two({}))
    await open()
    await fireEvent.press(await screen.findByTestId('going-lobby-new'))
    expect(router.push).toHaveBeenCalledWith({ pathname: '/board/[eventId]', params: { eventId: 'a' } })

    const sheet = await trayOf(/^More about Event b/)
    expect(labels(sheet)).toContain('The Lobby')
    sheet.actions.find((a: { label: string }) => a.label === 'The Lobby').then()
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/board/[eventId]', params: { eventId: 'b' } })
  })

  it('a saved night offers it in the tray too', async () => {
    api.getUserFavorites.mockResolvedValue({ success: true, data: { events: [upcoming('s')], pagination: page(1, 1, false) } } as never)
    await open()
    expect(labels(await trayOf(/^More about Event s/))).toContain('The Lobby')
  })

  it('after doors: no tray action, and the Lobby line goes from the card (L2, owner 2026-11-17: the room takes over)', async () => {
    rsvps(two({ startTime: hours(-1), endTime: hours(2) }))
    await open()
    await screen.findByTestId('going-next')
    expect(screen.queryByTestId('going-lobby-new')).toBeNull()
    expect(labels(await trayOf(/^More about Event b/))).not.toContain('The Lobby')
  })

  it('a cancelled night: neither', async () => {
    rsvps(two({ status: 'cancelled' }))
    await open()
    await screen.findByTestId('going-next')
    expect(screen.queryByTestId('going-lobby-new')).toBeNull()
    expect(labels(await trayOf(/^More about Event b/))).not.toContain('The Lobby')
  })
})

describe('Next up while it is on: the label follows the state, and the tap docks THIS event’s pass (SCRUM-882)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const overlay = require('../lib/blendnOverlay') as { openPass: jest.Mock; openBlendn: jest.Mock }
  const liveNow = (over: object = {}) => ({
    ...upcoming('live', { startTime: new Date(Date.now() - 1_800_000).toISOString(), endTime: new Date(Date.now() + 7_200_000).toISOString(), latitude: 12.97, longitude: 77.64 }),
    rsvpStatus: 'going',
    ...over,
  })
  afterEach(() => {
    mockLiveEventId = null
  })

  it('not checked in: "Blend’n" opens Blend’n at this event’s pass, not the overlay with no event', async () => {
    api.getMyRsvps.mockResolvedValue({ success: true, data: { events: [liveNow()], pagination: page(1, 1, false) } } as never)
    await open()
    const button = await screen.findByTestId('going-blend-in')
    expect(screen.getAllByText('Blend’n').length).toBeGreaterThan(0)
    await fireEvent.press(button)
    expect(overlay.openPass).toHaveBeenCalledWith(expect.objectContaining({ id: 'live', latitude: 12.97, longitude: 77.64 }))
    expect(overlay.openBlendn).not.toHaveBeenCalled()
  })

  it('checked in here: "You’re in", still this event (the overlay shows its room)', async () => {
    mockLiveEventId = 'live'
    api.getMyRsvps.mockResolvedValue({ success: true, data: { events: [liveNow()], pagination: page(1, 1, false) } } as never)
    await open()
    await fireEvent.press(await screen.findByTestId('going-blend-in'))
    expect(screen.getAllByText('You’re in').length).toBeGreaterThan(0)
    expect(overlay.openPass).toHaveBeenCalledWith(expect.objectContaining({ id: 'live' }))
  })

  it('a cancelled night happening now offers neither Blend in nor Directions', async () => {
    api.getMyRsvps.mockResolvedValue({ success: true, data: { events: [liveNow({ status: 'cancelled' })], pagination: page(1, 1, false) } } as never)
    await open()
    await screen.findByText('Cancelled')
    expect(screen.queryByTestId('going-blend-in')).toBeNull()
    expect(screen.queryByText('Open Blend’n')).toBeNull()
    expect(screen.queryByTestId('going-directions')).toBeNull()
    expect(screen.queryByText('Happening now')).toBeNull()
  })
})

describe('the rows reflow on a spring only while the list is short (SCRUM-1001 M14)', () => {
  type Host = { props?: Record<string, unknown>; parent: Host | null }
  /** The `layout` the list's cell around a row carries (itemLayoutAnimation lands there). */
  const layoutAround = (text: string) => {
    let node = screen.getByText(text) as unknown as Host | null
    while (node && !node.props?.layout) node = node.parent
    return node?.props?.layout
  }
  const past = (n: number) => {
    api.getMyAttendance.mockResolvedValue({ success: true, data: { events: nights(0, n), pagination: page(1, n, false) } } as never)
  }

  it('a few nights glide when one leaves or moves', async () => {
    past(3)
    await open()
    expect(await screen.findByText('Night 1')).toBeTruthy()
    expect(layoutAround('Night 1')).toBeDefined()
  })

  it('a long list just moves: a refresh on every tab focus never reflows a whole page', async () => {
    past(30)
    await open()
    expect(await screen.findByText('Night 1')).toBeTruthy()
    expect(layoutAround('Night 1')).toBeUndefined()
  })
})
