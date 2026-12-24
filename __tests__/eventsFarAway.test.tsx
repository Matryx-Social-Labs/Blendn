import { act, fireEvent, render, screen } from '@testing-library/react-native'
import React from 'react'

/**
 * "Nothing near you yet" (pulse-map sheet 07 f3–4; the advisor's rules on SCRUM-1087), on the screen: a phone in
 * Saarbrücken, nothing within 25 km, the server naming Bengaluru. The screen renders for real; what it stands on is
 * stubbed, as in `eventsDeviceCity`.
 */
const mockUser: { id: string } | null = { id: 'u-far' }
const mockFocused = true
const mockVisible = true
const mockFull = false
let mockNear: object | undefined
const SOON = new Date(Date.now() + 2 * 86_400_000).toISOString()
let mockCheckedIn = false
/** Three full pages of plain events a month away (no section draws them), `p2-7` being the eighth of the third page; `p0-3` is checked in to. */
let mockPaged = false
const mockPage = (page: number) =>
  Array.from({ length: 50 }, (_, i) => ({ id: `p${page}-${i}`, title: `Event p${page}-${i}`, start_time: new Date(Date.now() + 30 * 86_400_000).toISOString(), end_time: null, city: 'Bengaluru', venue_name: 'Olive Beach', ...(page === 0 && i === 3 ? { user_checkin: { status: 'checked_in' } } : {}) }))
const mockFeatured = ['e1', 'e2'].map((id, i) => ({ id, title: `Event ${id}`, start_time: SOON, end_time: null, cover_image_url: `https://img/${i}.jpg`, city: 'Bengaluru', venue_name: 'Olive Beach', latitude: 12.97, longitude: 77.6, is_featured: true, featured: { kind: 'editorial' as const, rank: i + 1 } }))
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useScrollToTop: () => {},
  useIsFocused: () => mockFocused,
  useLocalSearchParams: () => ({}),
}))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  // Saarbrücken: outside every served city.
  getLastKnownPositionAsync: jest.fn(async () => ({ coords: { latitude: 49.2402, longitude: 6.9969, accuracy: 10 }, timestamp: Date.now() })),
  getCurrentPositionAsync: jest.fn(async () => ({ coords: { latitude: 49.2402, longitude: 6.9969, accuracy: 10 }, timestamp: Date.now() })),
  reverseGeocodeAsync: jest.fn(async () => [{ city: 'Saarbrücken', isoCountryCode: 'DE' }]),
}))
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }))
jest.mock('../lib/perf', () => ({ ScreenProfiler: ({ children }: { children: React.ReactNode }) => children }))
let mockBrowse: { onLocate?: () => void; city?: string | null } | null = null
jest.mock('../components/home/HomeShell', () => ({
  HomeShell: ({ renderEvents }: { renderEvents: (b: (browse: object) => void, visible: boolean, full: boolean) => React.ReactNode }) => (
    <>
      {renderEvents((browse) => {
        mockBrowse = browse
      }, mockVisible, mockFull)}
    </>
  ),
}))
jest.mock('../app/(tabs)/_layout', () => ({ TAB_BAR_CLEARANCE: 92, tabBarTop: () => 800 }))
let mockLapVisible: boolean | undefined
let mockSwipe: ((page: number) => void) | undefined
jest.mock('../components/pulse/LeadPager', () => ({
  LeadPager: (p: { visible?: boolean; onPage: (page: number) => void }) => {
    mockLapVisible = p.visible
    mockSwipe = p.onPage
    return null
  },
}))
jest.mock('../components/pulse/FriendsCard', () => ({ FriendsCard: () => null }))
jest.mock('../components/ds/EventCard', () => {
  const { Pressable, Text } = require('react-native')
  return {
    EventCard: (p: { title: string; onPress: () => void; onPressIn?: () => void; onLongPress?: (frame: object) => void }) => (
      <Pressable testID={`row-${p.title}`} onPress={p.onPress} onPressIn={p.onPressIn} onLongPress={() => p.onLongPress?.({ x: 0, y: 0, width: 300, height: 64 })}>
        <Text>{p.title}</Text>
      </Pressable>
    ),
  }
})
// The two sheets the header opens, each with a way to close it (the city's is opened from the shell, above).
// The filter sheet opens from the Filters chip now (Option C: the chips are the header).
jest.mock('../components/pulse/QuickChips', () => {
  const { Pressable } = require('react-native')
  return { QuickChips: (p: { onOpenFilters: () => void }) => <Pressable testID="open-filters" onPress={p.onOpenFilters} /> }
})
jest.mock('../components/pulse/FilterControl', () => {
  const { Pressable } = require('react-native')
  return {
    FilterSheet: (p: { visible: boolean; onClose: () => void }) =>
      p.visible ? <Pressable testID="close-sheet" onPress={p.onClose} /> : null,
  }
})
jest.mock('../components/ds/DayHeading', () => ({ DayHeading: () => null }))
jest.mock('../components/cityArt/CityArtCard', () => ({ CityArtBanner: () => null, CityArtCard: () => null }))
jest.mock('../components/cityArt/drawable', () => ({ drawableCityArt: () => null }))
jest.mock('../components/OptimizedImage', () => ({ preloadImages: jest.fn(async () => {}) }))
jest.mock('../components/RealtimeStatusBanner', () => () => null)
jest.mock('../components/Skeleton', () => ({ Skeleton: () => null, SkeletonBlock: () => null, SkeletonLine: () => null }))
const mockShowToast = jest.fn()
type FarProps = { far?: { city: string; side: string; through: boolean } | null; away?: unknown; onFarSide?: (s: 'near' | 'city') => void; onBackToYou?: () => void; only?: string }
let mockPlace: FarProps | null = null
jest.mock('../components/pulse/PulseBanners', () => ({
  PulseBanners: (p: FarProps) => {
    if (p.only === 'place') mockPlace = p
    return null
  },
}))
jest.mock('../components/motion/FadeInUp', () => ({ children }: { children: React.ReactNode }) => children)
jest.mock('../components/pulse/CityPicker', () => ({ CityPicker: () => null }))
/** The peek's way to the check-out sheet, and that sheet's yes. */
let mockCheckOut: { ask: (action: 'checkOut', event: object) => void; yes: () => void }
jest.mock('../components/pulse/PulsePeek', () => ({
  PulsePeek: (p: { onAction: typeof mockCheckOut.ask }) => {
    mockCheckOut = { ...mockCheckOut, ask: p.onAction }
    return null
  },
}))
jest.mock('../components/chat/RoomSheets', () => ({
  CheckOutSheet: (p: { onCheckedOut: () => void }) => {
    mockCheckOut = { ...mockCheckOut, yes: p.onCheckedOut }
    return null
  },
}))
// The list as the page handed it over: a row far down is drawn from here, a test's window never reaches it.
type Rows = { data: { key: string }[]; renderItem: (row: { item: object; index: number }) => React.ReactElement; onEndReached: () => Promise<void> }
let mockRows: Rows
jest.mock('../components/VirtualizedList', () => {
  const { VirtualizedList } = jest.requireActual('../components/VirtualizedList')
  return {
    VirtualizedList: (p: Rows) => {
      mockRows = p
      return <VirtualizedList {...p} />
    },
  }
})
jest.mock('../lib/api', () => ({
  getEvents: jest.fn(async (q: { featured?: boolean; include?: string; limit?: number; page?: number }) => ({
    data: mockPaged ? (q.limit === 50 ? mockPage(q.page ?? 0) : []) : q?.featured || mockCheckedIn ? mockFeatured.map((e) => (mockCheckedIn && e.id === 'e1' ? { ...e, user_checkin: { status: 'checked_in' } } : e)) : [],
    error: null,
  })),
}))
const mockCities = [
  { city: 'Bengaluru', slug: 'bengaluru', country: 'IN', eventCount: 9, centre: { latitude: 12.9716, longitude: 77.5946 }, isDefault: true },
  { city: 'Mysuru', slug: 'mysuru', country: 'IN', eventCount: 3, centre: { latitude: 12.2958, longitude: 76.6394 } },
]
jest.mock('../lib/apiClient', () => ({
  apiClient: {
    getEvents: jest.fn(async (q: { include?: string }) => ({ success: true, data: { events: [], pagination: { totalCount: 0 }, ...(q?.include === 'near' && mockNear ? { near: mockNear } : {}) } })),
    getEvent: jest.fn(async () => ({ success: false })),
    getActiveCheckins: jest.fn(async () => ({ success: true, data: { checkIns: [] } })),
    getEventCities: jest.fn(async () => ({ success: true, data: { cities: mockCities, defaultCitySlug: 'bengaluru' } })),
    getCategories: jest.fn(async () => ({ success: false })),
    recordCityDemand: jest.fn(async () => ({ success: true })),
    toggleInterest: jest.fn(async () => ({ success: false })),
    sendPresencePing: jest.fn(async () => ({ success: true, data: { status: 'inside', nextPingInSeconds: 300 } })),
  },
}))
jest.mock('../lib/cityStorage', () => ({ readStoredCity: jest.fn(async () => null), storeCity: jest.fn(async () => {}) }))
jest.mock('../lib/roomSignal', () => ({ publishRoomSignal: jest.fn() }))
let mockOnCheckInChanged: (() => void) | null = null
jest.mock('../lib/checkIn', () => ({
  checkOutOf: jest.fn(),
  subscribeCheckInChanged: (fn: () => void) => {
    mockOnCheckInChanged = fn
    return () => {}
  },
}))
jest.mock('../lib/blendnOverlay', () => ({ openBlendn: jest.fn() }))
jest.mock('../lib/useLiveSync', () => ({ useLiveSync: () => 'connected' }))
jest.mock('../lib/photoUtils', () => ({ getOptimizedImageUrl: (url: string) => url }))
jest.mock('../lib/logger', () => ({
  Logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn(), journey: jest.fn() },
}))
jest.mock('../lib/useAuth', () => ({
  useAuth: () => ({ user: mockUser, loading: false }),
  currentUserId: () => mockUser?.id ?? null,
}))

/* eslint-disable import/first */
import Events from '../app/(tabs)/events'
import { apiClient } from '../lib/apiClient'
import { setLocationSharing } from '../lib/shareLocation'
/* eslint-enable import/first */

async function settle() {
  for (let i = 0; i < 8; i += 1) await act(async () => {})
}
const FAR = { reachKm: 25, empty: true, nearestCity: { slug: 'bengaluru', name: 'Bengaluru', country: 'IN', distanceKm: 7518.4, centre: { latitude: 12.9716, longitude: 77.5946 } } }

beforeEach(() => {
  jest.clearAllMocks()
  setLocationSharing(true)
  mockPlace = null
  mockNear = FAR
  mockCheckedIn = false
  mockPaged = false
})

it('nothing within 25 km: the far line (In Bengaluru), no away notice, the lap waits, the distance said once', async () => {
  await render(<Events />)
  await settle()
  // The distance rides on the far line itself (advisor, 2026-11-21): nothing under the chips says it again.
  expect(mockPlace?.far).toEqual({ city: 'Bengaluru', km: 7518.4, side: 'city', through: false })
  expect(mockPlace?.away).toBeNull()
  expect(mockLapVisible).toBe(false)
  expect(mockBrowse?.city).toBe('Bengaluru')
  expect(screen.queryByTestId('pulse-far-distance')).toBeNull()
  expect(screen.queryByText(/km away/)).toBeNull()
})

it('"Near you": the honest empty, where Blend’n is on (nearest first), nothing borrowed', async () => {
  await render(<Events />)
  await settle()
  await act(async () => mockPlace?.onFarSide?.('near'))
  await settle()
  expect(screen.getByText('Nothing within 25 km yet')).toBeTruthy()
  // The city chip says the side (board op-near, advisor 2026-11-21): a label only, nothing chosen is written.
  expect(mockBrowse?.city).toBe('Near you')
  expect(screen.getByText('Blend’n is on in Mysuru and Bengaluru. We’ll tell you the day it opens near you.')).toBeTruthy()
})

it('tapping through (a swipe of the lead) is browsing the city: the lap runs; back on you ends it', async () => {
  await render(<Events />)
  await settle()
  await act(async () => mockSwipe?.(1))
  await settle()
  expect(mockPlace?.far).toEqual({ city: 'Bengaluru', km: 7518.4, side: 'city', through: true })
  expect(mockLapVisible).toBe(true)
  await act(async () => mockBrowse?.onLocate?.())
  await settle()
  expect(mockPlace?.far?.through).toBe(false)
  expect(mockLapVisible).toBe(false)
  await act(async () => mockSwipe?.(1))
  await settle()
  expect(mockPlace?.far?.through).toBe(true)
})

it('something near (the control): no far line, the lap runs', async () => {
  mockNear = { reachKm: 25, empty: false, nearestCity: null }
  await render(<Events />)
  await settle()
  expect(mockPlace?.far ?? null).toBeNull()
  expect(mockLapVisible).toBe(true)
})

/*
 * One presence loop in the app, at the root (`PresenceMonitor`, SCRUM-1327): the Pulse used to run a second one for the
 * checked-in event in its feed, so an event in the feed was pinged twice an interval and one outside it never.
 */
it('the Pulse pings nobody, even with the checked-in event in its feed', async () => {
  mockCheckedIn = true
  mockNear = { reachKm: 25, empty: false, nearestCity: null }
  await render(<Events />)
  await settle()
  expect(apiClient.sendPresencePing).not.toHaveBeenCalled()
})

describe('the chips say where you are checked in (SCRUM-1327, SCRUM-1767)', () => {
  const reads = apiClient.getActiveCheckins as jest.Mock
  /** A check-in or check-out made anywhere else, and what the server says of it. */
  const changed = async (answer: () => Promise<object>) => {
    reads.mockClear()
    reads.mockImplementationOnce(answer)
    await act(async () => mockOnCheckInChanged?.())
    await settle()
  }
  const inRooms = (...ids: string[]) => async () => ({ success: true, data: { checkIns: ids.map((id) => ({ id: `c-${id}`, eventId: id, checkInTime: SOON })) } })
  /** Whether an event's card says "Checked in", the row drawn as the list would draw it now. */
  const saysCheckedIn = async (id: string) => {
    const index = mockRows.data.findIndex((r) => r.key === id)
    const row = await render(mockRows.renderItem({ item: mockRows.data[index], index }))
    expect(row.getByText(`Event ${id}`)).toBeTruthy()
    const says = row.queryByText('Checked in') !== null
    await row.unmount()
    return says
  }

  beforeEach(async () => {
    mockPaged = true
    mockNear = { reachKm: 25, empty: false, nearestCity: null }
    await render(<Events />)
    await settle()
  })

  it('a check-in or check-out made anywhere else (the monitor’s check-out for leaving) re-reads them, with one read', async () => {
    expect(await saysCheckedIn('p0-3')).toBe(true)

    await changed(inRooms())

    expect(await saysCheckedIn('p0-3')).toBe(false)
    expect(reads).toHaveBeenCalledTimes(1)
  })

  it('a check-in at an event on the third page reads as checked in on its card', async () => {
    for (let page = 1; page < 3; page += 1) {
      await act(async () => mockRows.onEndReached())
      await settle()
    }
    expect(await saysCheckedIn('p2-7')).toBe(false)

    await changed(inRooms('p2-7'))

    expect(await saysCheckedIn('p2-7')).toBe(true)
    expect(await saysCheckedIn('p2-8')).toBe(false)
    expect(reads).toHaveBeenCalledTimes(1)
  })

  it('a check-out from the Pulse’s own sheet shows at once, and adds no read to the signal’s', async () => {
    reads.mockClear()
    await act(async () => mockCheckOut.ask('checkOut', { id: 'p0-3' }))
    await act(async () => mockCheckOut.yes())
    await settle()

    expect(await saysCheckedIn('p0-3')).toBe(false)
    expect(reads).not.toHaveBeenCalled()
  })

  it.each<[string, () => Promise<object>]>([
    ['is refused', async () => ({ success: false, error: 'Something went wrong' })],
    ['throws', async () => { throw new Error('Request queue cleared') }],
  ])('a read that %s changes nothing', async (_, answer) => {
    await changed(answer)

    expect(await saysCheckedIn('p0-3')).toBe(true)
    expect(await saysCheckedIn('p0-4')).toBe(false)
    expect(reads).toHaveBeenCalledTimes(1)
  })

  it('a room that is no card here (a Go Live at a place) is not drawn', async () => {
    const before = mockRows.data.map((r) => r.key)

    await changed(inRooms('a-venue-day', 'p0-4'))

    expect(mockRows.data.map((r) => r.key)).toEqual(before)
    expect(await saysCheckedIn('p0-4')).toBe(true)
  })
})

// Leaves the permission mock and AppState as it found them only in part: keep it last.
/*
 * Location turned off in Settings while away: the fix goes (`fixAfterPermission`, the 7.3 km bug), and so must the
 * last-known position that orders the lap (SCRUM-1077). It stayed, so a denied phone kept sending a position with the
 * Featured read and the server measured every card from it.
 */
it('denied on the way back: no position goes with the Featured read, the lap seed’s included', async () => {
  const { AppState } = require('react-native') as typeof import('react-native')
  const Location = require('expo-location') as { getForegroundPermissionsAsync: jest.Mock }
  const { getEvents } = require('../lib/api') as { getEvents: jest.Mock }
  const onChange: ((s: string) => void)[] = []
  const sub = jest.spyOn(AppState, 'addEventListener').mockImplementation(((kind: string, fn: (s: string) => void) => {
    if (kind === 'change') onChange.push(fn)
    return { remove: () => {} }
  }) as never)
  await render(<Events />)
  await settle()
  const featuredAt = () => getEvents.mock.calls.filter(([q]) => q?.featured).map(([q]) => [q.lat ?? null, q.lon ?? null])
  expect(featuredAt().at(-1)).not.toEqual([null, null])
  Location.getForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' })
  await act(async () => onChange.forEach((fn) => fn('active')))
  await settle()
  expect(featuredAt().at(-1)).toEqual([null, null])
  Location.getForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' })
  sub.mockRestore()
})
