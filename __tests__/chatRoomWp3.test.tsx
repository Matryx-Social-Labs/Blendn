import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react-native'

/**
 * The room's WP3 states, rendered: the pre-event countdown header and its composer (C1), and the warning above
 * the field before contact details (C2). The harness is chatNotLive's.
 */
const mockEnded: Array<(d: { eventId: string; reason: string }) => void> = []
const mockChanged = new Set<() => void>()
const mockBanned: Array<(d: { userId: string; banned: boolean }) => void> = []
const mockRejoin = jest.fn()
/** The room's message listeners: a test speaks as the socket. */
const mockMessage: ((d: { message: Record<string, unknown> }) => void)[] = []
let mockParams: Record<string, string> = { id: 'g1' }

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
  // The room reads a Blend's chrome on focus; a room that is not a Blend's reads nothing.
  useIsFocused: () => true,
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = require('react')
    useEffect(effect, [effect])
  },
}))
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('expo-video', () => ({ useVideoPlayer: () => ({ addListener: () => ({ remove: () => {} }), play: () => {} }), VideoView: () => null }))
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }))
jest.mock('../lib/perf', () => ({ ScreenProfiler: ({ children }: { children: React.ReactNode }) => children }))
jest.mock('../lib/logger', () => ({ Logger: { debug: jest.fn(), warn: jest.fn(), error: jest.fn(), info: jest.fn(), journey: jest.fn() } }))
// One user object: the room adjusts state in render when the user changes identity.
const mockAuth = { user: { id: 'u1', name: 'Sneha' }, loading: false }
jest.mock('../lib/useAuth', () => ({ useAuth: () => mockAuth }))
jest.mock('../lib/apiClient', () => ({
  apiClient: {
    getChatMessages: jest.fn(),
    getChatGroups: jest.fn(), getRoomPreview: jest.fn(async () => ({ success: false })),
    getBoardSummary: jest.fn(async () => ({ success: true, data: { hasContent: false } })),
    getEventChat: jest.fn(),
    sendChatMessage: jest.fn(),
    reactToChatMessage: jest.fn(),
    rejoinChatGroup: jest.fn(),
    // The Blend's sides (crewsApi) read through the queue; nothing here is a Blend that loads.
    queuedRequest: jest.fn().mockResolvedValue({ success: false, errorCode: 'NOT_FOUND', error: 'Not found' }),
  },
}))
/** The event's checkout listeners: the header's count follows the server's recount. */
const mockCheckOut: ((data: { hereCount?: number }) => void)[] = []
jest.mock('../lib/socketClient', () => {
  const noop = () => () => {}
  return {
    subscribeToEventCheckIn: noop,
    subscribeToEventCheckOut: (_event: string, cb: (data: { hereCount?: number }) => void) => {
      mockCheckOut.push(cb)
      return () => {}
    },
    subscribeToLiveEnded: (cb: never) => {
      mockEnded.push(cb)
      return () => {}
    },
    subscribeToChatMessage: (_room: string, cb: never) => {
      mockMessage.push(cb)
      return () => {}
    },
    subscribeToChatTyping: noop,
    subscribeToChatReaction: noop,
    subscribeToChatMessageDeleted: noop,
    subscribeToChatMemberBanned: (_room: string, cb: never) => {
      mockBanned.push(cb)
      return () => {}
    },
    subscribeToChatMemberLeft: noop,
    subscribeToChatMemberMuted: noop,
    rejoinChatSocket: (...a: unknown[]) => mockRejoin(...a),
    startTyping: jest.fn(),
    stopTyping: jest.fn(),
  }
})
jest.mock('../lib/checkIn', () => ({
  subscribeCheckInChanged: (f: () => void) => {
    mockChanged.add(f)
    return () => mockChanged.delete(f)
  },
}))
const mockLiveSync = jest.fn((_opts: { enabled?: boolean }) => ({ state: 'connected', connected: true }))
jest.mock('../lib/useLiveSync', () => ({ useLiveSync: (opts: { enabled?: boolean }) => mockLiveSync(opts) }))
jest.mock('../components/RealtimeStatusBanner', () => ({ __esModule: true, default: () => null }))
jest.mock('../components/chat/RoomGuidelinesBanner', () => ({ RoomGuidelinesBanner: () => null }))
jest.mock('../components/Toast', () => ({ useToast: () => ({ showToast: jest.fn() }) }))
jest.mock('../lib/notifications', () => ({ useActiveThread: jest.fn() }))
/* Every jump to the newest goes through here: a reader's offset moves only if this is called. */
const mockToEnd = jest.fn()
jest.mock('../lib/useFollowEnd', () => ({ ...jest.requireActual('../lib/useFollowEnd'), scrollListToEnd: (...a: unknown[]) => mockToEnd(...a) }))

/* eslint-disable import/first */
import { router } from 'expo-router'
import { noteBlocked } from '../lib/blockEpoch'
import GroupChat from '../app/chat/[id]'
import { apiClient } from '../lib/apiClient'
/* eslint-enable import/first */

const refuse = (errorCode: string, error = 'No.') => ({ success: false, errorCode, error })
const served = { success: true, data: { messages: [], pagination: { hasMore: false, nextCursor: null } } }
const HOUR = 60 * 60 * 1000
const eventRow = (over: Record<string, unknown> = {}, event: Record<string, unknown> = {}) => ({
  id: 'g1',
  memberCount: 18,
  event: { id: 'e1', kind: 'event', title: 'Neon Nights', startTime: new Date(Date.now() + 4 * HOUR + 50 * 60 * 1000).toISOString(), ...event },
  // Doors, and the room, at start − 90 min: 3 h 20 m from now.
  ...over,
})

const flush = async () => {
  await act(async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve()
  })
}

beforeEach(() => {
  mockEnded.length = 0
  mockMessage.length = 0
  mockBanned.length = 0
  mockChanged.clear()
  mockParams = { id: 'g1' }
  ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue(served)
  ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({ success: true, data: { groups: [eventRow()] } })
})

describe('the pre-event room (C1, Flow 15 #8)', () => {
  it('counts down in the header and locks the composer before any send is refused', async () => {
    await render(<GroupChat />)
    await flush()
    expect(screen.getByLabelText(/^Opens in 3 hours 20 minutes, 18 in the room/)).toBeTruthy()
    expect(screen.getByText('Not open yet')).toBeTruthy()
    expect(screen.queryByLabelText('Message')).toBeNull()
  })

  it('says no count under five', async () => {
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({ success: true, data: { groups: [eventRow({ memberCount: 3 })] } })
    await render(<GroupChat />)
    await flush()
    expect(screen.getByLabelText('Opens in 3 hours 20 minutes')).toBeTruthy()
  })

  it('is an ordinary room once it is open: the live count, the field', async () => {
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({
      success: true,
      data: { groups: [eventRow({}, { startTime: new Date(Date.now() + HOUR).toISOString() })] },
    })
    await render(<GroupChat />)
    await flush()
    expect(screen.queryByText(/Opens in/)).toBeNull()
    expect(screen.getByLabelText('Message')).toBeTruthy()
    expect(screen.getByText(/in the room/)).toBeTruthy()
  })

  it('says the Room’s number, not the room’s members, and follows each recount (RC drive 3)', async () => {
    mockCheckOut.length = 0
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({
      success: true,
      data: { groups: [eventRow({ hereCount: 483, memberCount: 515 }, { startTime: new Date(Date.now() - HOUR).toISOString() })] },
    })
    await render(<GroupChat />)
    await flush()
    expect(screen.getByText('483')).toBeTruthy()
    expect(screen.queryByText('515')).toBeNull()
    // Somebody checks out: the server's recount, as the Room hears it.
    await act(async () => mockCheckOut.forEach((cb) => cb({ hereCount: 482 })))
    expect(screen.getByText('482')).toBeTruthy()
  })

  it('a place has no pre-event window', async () => {
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({
      success: true,
      data: { groups: [{ id: 'g1', name: 'Toit', event: { id: 'd1', kind: 'venue_day', venueId: 'v1', startTime: new Date(Date.now() + 40 * HOUR).toISOString() } }] },
    })
    await render(<GroupChat />)
    await flush()
    expect(screen.queryByText(/Opens in/)).toBeNull()
    expect(screen.getByLabelText('Message')).toBeTruthy()
  })
})

describe('a warning before contact details (C2, 5.10)', () => {
  beforeEach(() => {
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({
      success: true,
      data: { groups: [eventRow({}, { startTime: new Date(Date.now() + HOUR).toISOString() })] },
    })
  })

  it('appears while the text looks like a phone number, keeps Send enabled, and goes when it does not', async () => {
    await render(<GroupChat />)
    await flush()
    const field = screen.getByLabelText('Message')
    expect(screen.queryByTestId('room-composer-warning')).toBeNull()
    await fireEvent.changeText(field, 'call me on 9876543210')
    expect(screen.getByText(/This looks like a phone number\. Everyone here goes by a nickname/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Send' }).props.accessibilityState).toMatchObject({ disabled: false })
    await fireEvent.changeText(field, 'see you there')
    expect(screen.queryByTestId('room-composer-warning')).toBeNull()
  })

  it('a crew room’s header is the crew’s own emblem, read from the crew (TG-17, RC audit C23)', async () => {
    mockParams = { id: 'g1', kind: 'crew', crewId: 'c1' }
    ;(apiClient.queuedRequest as jest.Mock).mockImplementation(async (url: string) =>
      url.endsWith('/api/mobile/crews/c1') ? { success: true, data: { crewId: 'c1', emblemSeed: 'seed-nebula' } } : { success: false, errorCode: 'NOT_FOUND', error: 'Not found' }
    )
    await render(<GroupChat />)
    await flush()
    expect(screen.getByTestId('room-crew-emblem', { includeHiddenElements: true })).toBeTruthy()
    ;(apiClient.queuedRequest as jest.Mock).mockResolvedValue({ success: false, errorCode: 'NOT_FOUND', error: 'Not found' })
  })

  it('a crew room says its own sentence', async () => {
    mockParams = { id: 'g1', kind: 'crew', crewId: 'c1' }
    await render(<GroupChat />)
    await flush()
    await fireEvent.changeText(screen.getByLabelText('Message'), 'add me on insta')
    expect(screen.getByText(/A message with contact details is removed before anyone else sees it\./)).toBeTruthy()
  })
})

describe('closed and removed rooms of a crew or a Mix (C3, C4)', () => {
  const crewRow = { rooms: [{ id: 'g1', name: 'Nebula', kind: 'crew', crewId: 'c1' }], groups: [] }
  beforeEach(() => {
    mockParams = { id: 'g1', kind: 'crew', crewId: 'c1' }
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({ success: true, data: crewRow })
  })

  it('a dissolved crew is the shared "isn’t here any more" card, not a read-only room', async () => {
    ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue(refuse('NOT_FOUND'))
    await render(<GroupChat />)
    await flush()
    expect(screen.getByTestId('room-gone-card')).toBeTruthy()
    expect(screen.getByText('This crew isn’t here any more')).toBeTruthy()
    expect(screen.queryByLabelText('Message')).toBeNull()
  })

  it('a closed Mix is the "This Mix closed" card', async () => {
    mockParams = { id: 'g1', kind: 'blend', blendId: 'b1' }
    ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue(refuse('CHAT_CLOSED'))
    await render(<GroupChat />)
    await flush()
    expect(screen.getByText('This Mix closed')).toBeTruthy()
  })

  it('being removed from a crew’s chat is its own line, not the card', async () => {
    ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue(refuse('USER_BANNED', 'The organizer removed you.'))
    await render(<GroupChat />)
    await flush()
    expect(screen.getByText('You’re no longer in this crew’s chat')).toBeTruthy()
    expect(screen.queryByTestId('room-gone-card')).toBeNull()
  })

  it('removed live from a crew says the crew’s sentence, not the organizer’s', async () => {
    await render(<GroupChat />)
    await flush()
    await act(async () => mockBanned.forEach((f) => f({ userId: 'u1', banned: true })))
    expect(screen.getByText('You’re no longer in this crew’s chat')).toBeTruthy()
    expect(screen.queryByText(/organizer/)).toBeNull()
  })

  it('removed live from an event room still says the organizer did', async () => {
    mockParams = { id: 'g1' }
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({ success: true, data: { groups: [eventRow({}, { startTime: new Date(Date.now() + HOUR).toISOString() })] } })
    await render(<GroupChat />)
    await flush()
    await act(async () => mockBanned.forEach((f) => f({ userId: 'u1', banned: true })))
    expect(screen.getByText('You were removed from this room')).toBeTruthy()
  })

  it('an unban brings the room back without reopening it (SCRUM-949)', async () => {
    mockParams = { id: 'g1' }
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({ success: true, data: { groups: [eventRow({}, { startTime: new Date(Date.now() + HOUR).toISOString() })] } })
    await render(<GroupChat />)
    await flush()
    await act(async () => mockBanned.forEach((f) => f({ userId: 'u1', banned: true })))
    expect(screen.getByText('You were removed from this room')).toBeTruthy()
    ;(apiClient.getChatMessages as jest.Mock).mockClear()

    await act(async () => mockBanned.forEach((f) => f({ userId: 'u1', banned: false })))
    await flush()

    expect(apiClient.getChatMessages).toHaveBeenCalled()
    expect(screen.queryByText('You were removed from this room')).toBeNull()
  })

  it('a crew room you are not in does not tell you to check in at an event', async () => {
    ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue(refuse('FORBIDDEN'))
    await render(<GroupChat />)
    await flush()
    expect(screen.getByText('You’re not in this crew’s chat')).toBeTruthy()
    expect(screen.queryByText(/check in at the event/i)).toBeNull()
    expect(screen.getByLabelText('Rejoin')).toBeTruthy()
  })

  it('an event room keeps its wording', async () => {
    mockParams = { id: 'g1' }
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({ success: true, data: { groups: [eventRow({}, { startTime: new Date(Date.now() + HOUR).toISOString() })] } })
    ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue(refuse('FORBIDDEN'))
    await render(<GroupChat />)
    await flush()
    expect(screen.getByText('You’re not in this room')).toBeTruthy()
  })
})

describe('every live:ended reason has its own calm state (C6, 11.5)', () => {
  const place = { id: 'g1', name: 'Toit', event: { id: 'day-1', kind: 'venue_day', venueId: 'v1', title: 'Venue day · Toit', endTime: new Date(Date.now() + 5 * HOUR).toISOString() } }
  const NOT_LIVE = { success: false, errorCode: 'NOT_LIVE', error: 'You’re not live here any more.' }
  beforeEach(() => {
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({ success: true, data: { groups: [place] } })
  })
  const ended = async (reason: string) => {
    await render(<GroupChat />)
    await flush()
    ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue(NOT_LIVE)
    await act(async () => mockEnded.forEach((f) => f({ eventId: 'day-1', reason })))
    await flush()
  }

  it('an event taking the place over hands off to the place', async () => {
    await ended('event_started')
    expect(screen.getByText('An event just started at Toit')).toBeTruthy()
    await act(async () => fireEvent.press(screen.getByLabelText('See what’s on here')))
    expect(router.push).toHaveBeenCalledWith('/venue/v1')
  })

  it('leaving the area, ending it yourself and switching are three different states', async () => {
    await ended('left_area')
    expect(screen.getByText('You left Toit')).toBeTruthy()
  })

  it('switching to another place goes back, with no way to "go live again" here', async () => {
    await ended('switched_event')
    expect(screen.getByText('You checked in somewhere else')).toBeTruthy()
    expect(screen.queryByLabelText('Go live again')).toBeNull()
    await act(async () => fireEvent.press(screen.getByLabelText('Back to Banter')))
    expect(router.back).toHaveBeenCalled()
  })

  it('a read refused with NOT_LIVE and no socket reason is the plain state', async () => {
    ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue(NOT_LIVE)
    await render(<GroupChat />)
    await flush()
    expect(screen.getByText('Not live here any more')).toBeTruthy()
  })
})

describe('a block made on another screen purges the feed (H2)', () => {
  const msg = (id: string, userId: string, name: string, content: string) => ({ id, userId, user: { name }, content, type: 'text', createdAt: '2026-10-22T20:00:00.000Z' })
  const feed = (...m: object[]) => ({ success: true, data: { messages: m, pagination: { hasMore: false, nextCursor: null } } })

  it('Room info blocks somebody, you come back, and their messages are gone — the loaded pages and all', async () => {
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({
      success: true,
      data: { groups: [eventRow({}, { startTime: new Date(Date.now() + HOUR).toISOString() })] },
    })
    ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue(feed(msg('m1', 'u-fox', 'Fox', 'hello from fox'), msg('m2', 'u-owl', 'Owl', 'hello from owl')))
    await render(<GroupChat />)
    await flush()
    expect(screen.getByText('hello from fox')).toBeTruthy()

    // The server now leaves Fox out; the block was made on Room info, so this screen never saw the tap.
    ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue(feed(msg('m2', 'u-owl', 'Owl', 'hello from owl')))
    await act(async () => noteBlocked())
    await flush()
    expect(screen.queryByText('hello from fox')).toBeNull()
    expect(screen.getByText('hello from owl')).toBeTruthy()
  })
})

describe('polls in the feed are read only once seen (M6)', () => {
  it('reads nothing until the row is viewable, then reads once', async () => {
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({
      success: true,
      data: { groups: [eventRow({}, { startTime: new Date(Date.now() + HOUR).toISOString() })] },
    })
    ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue({
      success: true,
      data: { messages: [{ id: 'poll-1', userId: 'u-org', user: { name: 'Organizer' }, content: 'Which set first?', type: 'poll', pollId: 'p1', createdAt: '2026-10-22T20:00:00.000Z' }], pagination: { hasMore: false, nextCursor: null } },
    })
    const queued = (apiClient as unknown as { queuedRequest: jest.Mock }).queuedRequest
    queued.mockClear()
    jest.spyOn(Math, 'random').mockReturnValue(0)
    await render(<GroupChat />)
    await flush()
    expect(screen.getByText('Poll: Which set first?')).toBeTruthy()
    expect(queued).not.toHaveBeenCalledWith('/api/mobile/events/e1/polls/p1')
    await act(async () =>
      fireEvent(screen.getByTestId('room-feed'), 'viewableItemsChanged', { viewableItems: [{ item: { kind: 'message', message_type: 'poll', message_id: 'poll-1' }, isViewable: true }], changed: [] })
    )
    await flush()
    expect(queued).toHaveBeenCalledWith('/api/mobile/events/e1/polls/p1')
    jest.restoreAllMocks()
  })
})

describe('a room opens already muted, locked or closed (ROOM-05)', () => {
  const open = { startTime: new Date(Date.now() - HOUR).toISOString() }
  const door = (data: Record<string, unknown>) => ({ success: true, data: { chatGroupId: 'g1', status: 'active', ...data } })
  beforeEach(() => {
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({ success: true, data: { groups: [eventRow({}, open)] } })
  })

  it('muted: read-only before anybody types, with the server\'s sentence', async () => {
    ;(apiClient.getEventChat as jest.Mock).mockResolvedValue(door({ write: { allowed: false, reason: 'muted', message: null } }))
    await render(<GroupChat />)
    await flush()
    expect(screen.getByText('Muted')).toBeTruthy()
    expect(screen.queryByLabelText('Message')).toBeNull()
  })

  it('a `locked` status (nothing writes it, SCRUM-893) opens as a closed room, never "locked by the organizer"', async () => {
    ;(apiClient.getEventChat as jest.Mock).mockResolvedValue(door({ status: 'locked', write: { allowed: false, reason: 'muted', message: null } }))
    await render(<GroupChat />)
    await flush()
    expect(screen.getByText('This chat has closed')).toBeTruthy()
    expect(screen.queryByText('Read only')).toBeNull()
  })

  it('window closed: the closed state in the server\'s words', async () => {
    ;(apiClient.getEventChat as jest.Mock).mockResolvedValue(door({ write: { allowed: false, reason: 'window_closed', message: 'This chat has closed. Event chats stay open for 24 hours after the event ends.' } }))
    await render(<GroupChat />)
    await flush()
    expect(screen.getByText('This chat has closed')).toBeTruthy()
  })

  it('allowed: a live composer', async () => {
    ;(apiClient.getEventChat as jest.Mock).mockResolvedValue(door({ write: { allowed: true, reason: null, message: null } }))
    await render(<GroupChat />)
    await flush()
    expect(screen.getByLabelText('Message')).toBeTruthy()
  })

  it('a door that cannot be read leaves the composer as it was', async () => {
    ;(apiClient.getEventChat as jest.Mock).mockRejectedValue(new Error('offline'))
    await render(<GroupChat />)
    await flush()
    expect(screen.getByLabelText('Message')).toBeTruthy()
  })
})

describe('a room that is not on the Banter’s first page opens read-only too (ROOM-05, H1)', () => {
  const MUTED = { allowed: false, reason: 'muted', message: null }
  const served = (extra: Record<string, unknown>) => ({ success: true, data: { messages: [], pagination: { hasMore: false, nextCursor: null }, ...extra } })
  beforeEach(() => {
    // Opened from a push or a link: the Banter's list does not hold it.
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({ success: true, data: { groups: [] } })
    ;(apiClient.getEventChat as jest.Mock).mockReset()
  })

  it('new server: the messages read carries write + status, so Muted shows before typing and no second read is made', async () => {
    mockParams = { id: 'g1', eventId: 'e1' }
    ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue(served({ status: 'active', write: MUTED }))
    await render(<GroupChat />)
    await flush()
    expect(screen.getByText('Muted')).toBeTruthy()
    expect(screen.queryByLabelText('Message')).toBeNull()
    expect(apiClient.getEventChat).not.toHaveBeenCalled()
  })

  it('new server: the room’s own status closes it, whatever the viewer’s reason', async () => {
    mockParams = { id: 'g1', eventId: 'e1' }
    ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue(served({ status: 'locked', write: { allowed: false, reason: 'muted', message: null } }))
    await render(<GroupChat />)
    await flush()
    expect(screen.getByText('This chat has closed')).toBeTruthy()
  })

  it('old server (no write in the messages): falls back to the event’s door, asked with limit 1 from the opener’s event id', async () => {
    mockParams = { id: 'g1', eventId: 'e1' }
    ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue(served({}))
    ;(apiClient.getEventChat as jest.Mock).mockResolvedValue({ success: true, data: { chatGroupId: 'g1', status: 'active', write: MUTED } })
    await render(<GroupChat />)
    await flush()
    expect(apiClient.getEventChat).toHaveBeenCalledWith('e1', { limit: 1 })
    expect(screen.getByText('Muted')).toBeTruthy()
    expect(screen.queryByLabelText('Message')).toBeNull()
  })

  it('old server, the door read fails: the room stays as it was, and the failure is logged', async () => {
    mockParams = { id: 'g1', eventId: 'e1' }
    ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue(served({}))
    ;(apiClient.getEventChat as jest.Mock).mockRejectedValue(new Error('offline'))
    const { Logger } = require('../lib/logger') as { Logger: { warn: jest.Mock } }
    await render(<GroupChat />)
    await flush()
    expect(screen.getByLabelText('Message')).toBeTruthy()
    expect(Logger.warn).toHaveBeenCalledWith('chat', expect.stringContaining('lock'), expect.anything())
  })

})

describe('From the Lobby in the room (SCRUM-1026, H-A)', () => {
  const PIN = { id: 'h1', body: 'Music starts at 6.', host: 'Nightshift', createdAt: '2026-11-06T06:00:00Z', updatedAt: '2026-11-06T06:00:00Z' }
  const openRoom = () =>
    (apiClient.getChatGroups as jest.Mock).mockResolvedValue({ success: true, data: { groups: [eventRow({}, { startTime: new Date(Date.now() + HOUR).toISOString() })] } })
  const withNote = () =>
    (apiClient.getBoardSummary as jest.Mock).mockResolvedValue({ success: true, data: { state: 'read_only', phase: 'live', readUntil: new Date().toISOString(), hasContent: true, pinned: PIN, joined: [] } })

  it('sits above the stream of an open event room, and folds when you drag the room', async () => {
    openRoom()
    withNote()
    await render(<GroupChat />)
    await flush()
    expect(apiClient.getBoardSummary).toHaveBeenCalledWith('e1')
    expect(screen.getByTestId('from-lobby-row-host')).toBeTruthy()
    // Folded: the line is what a screen reader reaches, the card is not.
    expect(screen.queryByLabelText('From the Lobby: From the host')).toBeNull()
    await fireEvent(screen.getByTestId('room-feed'), 'scrollBeginDrag')
    expect(screen.getByLabelText('From the Lobby: From the host')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('from-lobby-bar'))
    expect(screen.queryByLabelText('From the Lobby: From the host')).toBeNull()
  })

  it('reads the event from the room the server lists, never from a link’s eventId', async () => {
    withNote()
    // A room the server does not list as an event's, opened by a link naming some other event.
    mockParams = { id: 'g9', eventId: 'e-other' }
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({ success: true, data: { groups: [] } })
    await render(<GroupChat />)
    await flush()
    expect(screen.queryByTestId('from-lobby')).toBeNull()
    expect(apiClient.getBoardSummary).not.toHaveBeenCalledWith('e-other')
  })

  it('is not there while the room counts down to its doors, nor in a crew’s room', async () => {
    withNote()
    await render(<GroupChat />)
    await flush()
    expect(screen.getByText('Not open yet')).toBeTruthy()
    expect(screen.queryByTestId('from-lobby')).toBeNull()
    mockParams = { id: 'g1', kind: 'crew', crewId: 'c1' }
    openRoom()
    await render(<GroupChat />)
    await flush()
    expect(screen.queryByTestId('from-lobby')).toBeNull()
    expect(apiClient.getBoardSummary).not.toHaveBeenCalled()
  })
})

describe('arrivals while you read back (Flow 5 F-A, "48 new messages")', () => {
  const open = () => eventRow({}, { startTime: new Date(Date.now() - HOUR).toISOString() })
  const history = {
    success: true,
    data: {
      messages: [{ id: 'm0', content: 'Doors are open.', user_id: 'u2', user: { name: 'Night Owl' }, type: 'text', created_at: new Date().toISOString() }],
      pagination: { hasMore: false, nextCursor: null },
    },
  }
  const at = (y: number) => ({ nativeEvent: { contentSize: { height: 2000 }, contentOffset: { y }, layoutMeasurement: { height: 600 } } })
  /* A reader's drag from the end: its first events are still within reach of the end (driven 2026-11-10). */
  const scrollTo = async (y: number) => {
    const list = screen.getByTestId('room-feed')
    await fireEvent(list, 'scrollBeginDrag', at(1400))
    await fireEvent.scroll(list, at(1380))
    await fireEvent.scroll(list, at(y))
    await fireEvent(list, 'scrollEndDrag', at(y))
    await fireEvent(list, 'momentumScrollEnd', at(y))
  }
  const arrive = async (id: string) =>
    act(async () => {
      for (const cb of mockMessage) cb({ message: { id, userId: 'u3', userName: 'Lunar Fox', content: `hello ${id}`, type: 'text', createdAt: new Date().toISOString() } })
      // The list lays the new row out: its content grows.
      fireEvent(screen.getByTestId('room-feed'), 'contentSizeChange', 393, 2100)
      await new Promise((r) => setTimeout(r, 120))
    })

  beforeEach(() => {
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({ success: true, data: { groups: [open()] } })
    ;(apiClient.getChatMessages as jest.Mock).mockResolvedValue(history)
  })

  it('read back: the pill counts them, says "new messages", and the list never moves', async () => {
    await render(<GroupChat />)
    await flush()
    await scrollTo(0)
    mockToEnd.mockClear()
    await arrive('m1')
    await arrive('m2')
    expect(screen.getByRole('button', { name: '2 new messages, jump to the newest' })).toBeTruthy()
    expect(screen.getByText(/^2 new messages$/)).toBeTruthy()
    expect(mockToEnd).not.toHaveBeenCalled()
    // The pill is the one way down: a tap goes to the newest and clears the count.
    await fireEvent.press(screen.getByTestId('chat-newest'))
    expect(mockToEnd).toHaveBeenCalled()
  })

  it('one is "1 new message"', async () => {
    await render(<GroupChat />)
    await flush()
    await scrollTo(0)
    await arrive('m1')
    expect(screen.getByRole('button', { name: '1 new message, jump to the newest' })).toBeTruthy()
  })

  // Driven 2026-11-11, Android: after the pill's jump the reader was at the newest, yet the arrow stayed and the next
  // arrival raised "1 new message". The jump is an animated scroll with momentum events, and its last onScroll (the
  // one at the end) can be throttled away: where it came to rest is in its momentum end.
  it('after the pill, where the jump came to rest is the end: the arrow goes and an arrival follows', async () => {
    await render(<GroupChat />)
    await flush()
    await scrollTo(0)
    await arrive('m1')
    await fireEvent.press(screen.getByTestId('chat-newest'))
    const list = screen.getByTestId('room-feed')
    await fireEvent(list, 'momentumScrollBegin', at(0))
    await fireEvent.scroll(list, at(900))
    await fireEvent(list, 'momentumScrollEnd', at(1400))
    expect(screen.queryByTestId('chat-newest')).toBeNull()
    mockToEnd.mockClear()
    await arrive('m2')
    expect(mockToEnd).toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: /new message/ })).toBeNull()
  })

  // Control: a reader who drags up again during the jump is reading back again.
  it('a drag during the jump ends it: the next arrival raises the pill', async () => {
    await render(<GroupChat />)
    await flush()
    await scrollTo(0)
    await arrive('m1')
    await fireEvent.press(screen.getByTestId('chat-newest'))
    await scrollTo(300)
    mockToEnd.mockClear()
    await arrive('m2')
    expect(mockToEnd).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: '1 new message, jump to the newest' })).toBeTruthy()
  })

  // Control: at the bottom the same arrival follows the end and raises no count.
  it('at the bottom: the feed follows the arrival, and no count is raised', async () => {
    await render(<GroupChat />)
    await flush()
    await scrollTo(1400)
    mockToEnd.mockClear()
    await arrive('m1')
    expect(mockToEnd).toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: /new message/ })).toBeNull()
  })
})

/*
 * SCRUM-1321 (found in the DM, the same list here): the first page paints at offset 0, the list's top, before the jump to
 * the newest lands, and the top asks for older pages. Nobody scrolled: the room must read its newest page only.
 */
describe('a long room, opened: older pages wait for the reader (SCRUM-1321)', () => {
  const open = () => eventRow({}, { startTime: new Date(Date.now() - HOUR).toISOString() })
  const row = (n: number) => ({ id: `m${n}`, content: `line ${n}`, user_id: 'u2', user: { name: 'Night Owl' }, type: 'text', created_at: new Date(Date.now() - (600 - n) * 60_000).toISOString() })
  const page = (top: number) => ({
    success: true,
    data: { messages: Array.from({ length: 50 }, (_, i) => row(top - i)), pagination: { hasMore: true, nextCursor: String(top - 49) } },
  })
  const VIEW = 700
  const CONTENT = 3200
  const scrolled = (y: number) => ({ nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 393, height: CONTENT }, layoutMeasurement: { width: 393, height: VIEW }, zoomScale: 1 } })
  const older = () => (apiClient.getChatMessages as jest.Mock).mock.calls.filter(([, q]) => q?.before).map(([, q]) => q.before)
  const firstFrame = async () => {
    const list = screen.getByTestId('room-feed')
    await act(async () => fireEvent(list, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 393, height: VIEW } } }))
    await act(async () => fireEvent(list, 'contentSizeChange', 393, CONTENT))
    await flush()
  }

  beforeEach(() => {
    ;(apiClient.getChatMessages as jest.Mock).mockReset()
    ;(apiClient.getChatGroups as jest.Mock).mockResolvedValue({ success: true, data: { groups: [open()] } })
    ;(apiClient.getChatMessages as jest.Mock).mockImplementation(async (_room: string, q: { before?: string }) => page(q?.before ? Number(q.before) - 1 : 600))
  })

  it('reads the newest page only on open', async () => {
    await render(<GroupChat />)
    await flush()
    await firstFrame()
    expect(older()).toEqual([])
  })

  it('reads the next older page when the reader scrolls up to the top', async () => {
    await render(<GroupChat />)
    await flush()
    await firstFrame()
    const list = screen.getByTestId('room-feed')
    await act(async () => fireEvent.scroll(list, scrolled(CONTENT - VIEW)))
    await act(async () => fireEvent(list, 'scrollBeginDrag', scrolled(CONTENT - VIEW)))
    await act(async () => fireEvent.scroll(list, scrolled(0)))
    await flush()
    expect(older()).toEqual(['551'])
  })

  /* No `maintainVisibleContentPosition` here: an older page leaves the reader at the top, and the top asking again would read every page. */
  it('reads one older page per gesture of the reader, never a run of them', async () => {
    await render(<GroupChat />)
    await flush()
    await firstFrame()
    const list = screen.getByTestId('room-feed')
    await act(async () => fireEvent.scroll(list, scrolled(CONTENT - VIEW)))
    await act(async () => fireEvent(list, 'scrollBeginDrag', scrolled(CONTENT - VIEW)))
    await act(async () => fireEvent.scroll(list, scrolled(0)))
    await flush()
    // The page lands above the reader, still at the top.
    await act(async () => fireEvent(list, 'contentSizeChange', 393, CONTENT + 2000))
    await act(async () => fireEvent.scroll(list, { nativeEvent: { ...scrolled(0).nativeEvent, contentSize: { width: 393, height: CONTENT + 2000 } } }))
    await flush()
    expect(older()).toEqual(['551'])
    // Their next pull is a new ask: down a little, and back up to the top.
    const grown = (y: number) => ({ nativeEvent: { ...scrolled(y).nativeEvent, contentSize: { width: 393, height: CONTENT + 2000 } } })
    await act(async () => fireEvent(list, 'scrollBeginDrag', grown(0)))
    await act(async () => fireEvent.scroll(list, grown(1200)))
    await act(async () => fireEvent.scroll(list, grown(10)))
    await flush()
    expect(older()).toEqual(['551', '501'])
  })

  /* A fling that reaches the top: its drag and its momentum are one gesture of the reader, so one page (review). */
  it('a fling that reaches the top reads one older page', async () => {
    await render(<GroupChat />)
    await flush()
    await firstFrame()
    const list = screen.getByTestId('room-feed')
    const fling = (y: number) => ({ nativeEvent: { ...scrolled(y).nativeEvent, velocity: { x: 0, y: 2.4 } } })
    await act(async () => fireEvent.scroll(list, scrolled(CONTENT - VIEW)))
    await act(async () => fireEvent(list, 'scrollBeginDrag', scrolled(CONTENT - VIEW)))
    // The drag itself reaches the top and asks; then the finger lifts and momentum carries on at the top.
    await act(async () => fireEvent.scroll(list, scrolled(0)))
    await flush()
    await act(async () => fireEvent(list, 'scrollEndDrag', fling(0)))
    await act(async () => fireEvent(list, 'momentumScrollBegin', scrolled(0)))
    await act(async () => fireEvent(list, 'contentSizeChange', 393, CONTENT + 2000))
    await act(async () => fireEvent.scroll(list, { nativeEvent: { ...scrolled(0).nativeEvent, contentSize: { width: 393, height: CONTENT + 2000 } } }))
    await flush()
    expect(older()).toEqual(['551'])
  })

  /* The pill from far up: its jump lands short of rows not yet measured, and Android reports the jump's own momentum (review). */
  it.each([['at rest', false], ['tapped mid-fling', true]])('the pill, %s, follows the end until it gets there', async (_n, midFling) => {
    await render(<GroupChat />)
    await flush()
    await firstFrame()
    const list = screen.getByTestId('room-feed')
    const fling = (y: number) => ({ nativeEvent: { ...scrolled(y).nativeEvent, velocity: { x: 0, y: midFling ? 2.4 : 0 } } })
    await act(async () => fireEvent(list, 'scrollBeginDrag', scrolled(CONTENT - VIEW)))
    await act(async () => fireEvent.scroll(list, scrolled(600)))
    await act(async () => fireEvent(list, 'scrollEndDrag', fling(400)))
    if (!midFling) await act(async () => fireEvent(list, 'momentumScrollEnd', scrolled(200)))
    await act(async () => fireEvent.scroll(list, scrolled(200)))
    await act(async () => fireEvent.press(screen.getByTestId('chat-newest')))
    await act(async () => fireEvent(list, 'momentumScrollBegin', scrolled(900)))
    await act(async () => fireEvent(list, 'momentumScrollEnd', scrolled(CONTENT - VIEW - 300)))
    mockToEnd.mockClear()
    await act(async () => fireEvent(list, 'contentSizeChange', 393, CONTENT + 900))
    expect(mockToEnd).toHaveBeenCalled()
  })

  /* Android, driven: a fling's last scroll event came 144 px short of the top; the one at 0 was throttled away. */
  it('asks from near the top, not only at its very first pixel', async () => {
    await render(<GroupChat />)
    await flush()
    await firstFrame()
    const list = screen.getByTestId('room-feed')
    await act(async () => fireEvent.scroll(list, scrolled(CONTENT - VIEW)))
    await act(async () => fireEvent(list, 'scrollBeginDrag', scrolled(CONTENT - VIEW)))
    await act(async () => fireEvent.scroll(list, scrolled(144)))
    await flush()
    expect(older()).toEqual(['551'])
  })
})
