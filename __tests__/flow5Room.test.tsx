import React from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

/**
 * The room (Flow 5 room frames, R2-D2, R3-D5), rendered: what it reads, what
 * it refuses to load, and every state it can be in — empty, failed, gone,
 * removed, a send refused for its links, the composer's locks in the server's
 * words, and a mute that lands while you are here.
 */
let mockParams: Record<string, string> = { id: 'g1' }
const mockMessage: Array<(d: { message: Record<string, unknown> }) => void> = []
const mockDeleted: ((d: { chatGroupId: string; messageId: string; moderation?: boolean; userId?: string }) => void)[] = []
const mockToast = jest.fn()
const mockMuted: Array<(d: { userId: string; muted: boolean; reason?: string; mutedBy?: string }) => void> = []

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
// One object per account: the room adopts the user when its identity changes.
const mockAuth: { user: { id: string; name: string }; loading: boolean } = { user: { id: 'u-a', name: 'Asha' }, loading: false }
jest.mock('../lib/useAuth', () => ({ useAuth: () => mockAuth }))
jest.mock('../lib/apiClient', () => ({
  apiClient: {
    getChatMessages: jest.fn(),
    getBoardSummary: jest.fn(async () => ({ success: true, data: { hasContent: false } })),
    getChatGroups: jest.fn(), getRoomPreview: jest.fn(async () => ({ success: false })),
    sendChatMessage: jest.fn(),
    reactToChatMessage: jest.fn(),
    rejoinChatGroup: jest.fn(),
    getEventChat: jest.fn(),
  },
}))
jest.mock('../lib/socketClient', () => {
  const noop = () => () => {}
  return {
    subscribeToEventCheckIn: noop,
    subscribeToEventCheckOut: noop,
    subscribeToLiveEnded: noop,
    subscribeToChatMessage: (_room: string, cb: never) => {
      mockMessage.push(cb)
      return () => {}
    },
    subscribeToChatTyping: noop,
    subscribeToChatReaction: noop,
    subscribeToChatMessageDeleted: (_room: string, cb: never) => {
      mockDeleted.push(cb)
      return () => {}
    },
    subscribeToChatMemberBanned: noop,
    subscribeToChatMemberLeft: noop,
    subscribeToChatMemberMuted: (_room: string, cb: never) => {
      mockMuted.push(cb)
      return () => {}
    },
    rejoinChatSocket: jest.fn(),
    startTyping: jest.fn(),
    stopTyping: jest.fn(),
  }
})
const mockCheckIn: (() => void)[] = []
jest.mock('../lib/checkIn', () => ({
  subscribeCheckInChanged: (fn: () => void) => {
    mockCheckIn.push(fn)
    return () => mockCheckIn.splice(mockCheckIn.indexOf(fn), 1)
  },
}))
jest.mock('../lib/useLiveSync', () => ({ useLiveSync: () => ({ state: 'connected', connected: true }) }))
jest.mock('../components/RealtimeStatusBanner', () => ({ __esModule: true, default: () => null }))
jest.mock('../components/chat/RoomGuidelinesBanner', () => ({ RoomGuidelinesBanner: () => null }))
jest.mock('../components/Toast', () => ({ useToast: () => ({ showToast: mockToast }) }))
let mockToastInset = 0
jest.mock('../components/toastDock', () => ({ ...jest.requireActual('../components/toastDock'), useToastInset: () => mockToastInset }))
jest.mock('../lib/notifications', () => ({ useActiveThread: jest.fn() }))

/* eslint-disable import/first */
import { router } from 'expo-router'
import GroupChat from '../app/chat/[id]'
import { apiClient } from '../lib/apiClient'
import { clearOutbox, draftOf, failedOf, keepFailed, roomThread } from '../lib/chatOutbox'
import { resetRoomMembership } from '../lib/roomMembership'
/* eslint-enable import/first */

const api = apiClient as jest.Mocked<typeof apiClient>
const COVER = 'https://cdn.blendn.app/covers/vinyl.jpg'
const ATTACKER = 'https://attacker.example/p.png'
const eventRow = { id: 'g1', name: 'Vinyl Night', memberCount: 12, event: { id: 'e1', title: 'Vinyl Night', coverImageUrl: COVER } }
const page = (messages: unknown[]) => ({ success: true, data: { messages, pagination: { hasMore: false, nextCursor: null } } })
const theirs = { id: 'm1', user: { id: 'u-c', name: 'Cosmic Panda' }, content: 'Anyone near the stage?', type: 'text', created_at: '2026-10-15T19:00:00.000Z' }

const flush = async () => {
  await act(async () => {
    for (let i = 0; i < 8; i++) await Promise.resolve()
  })
}
const open = async () => {
  await render(<GroupChat />)
  await flush()
}
const send = async (text: string) => {
  await act(async () => fireEvent.changeText(screen.getByLabelText('Message'), text))
  await act(async () => fireEvent.press(screen.getByLabelText('Send')))
  await flush()
}
type HostNode = { props?: Record<string, unknown>; children?: (HostNode | string)[] | null }
/** Every image URI any host view on screen was handed. */
const imageUris = (): string[] => {
  const walk = (n: HostNode | string | null): string[] => {
    if (!n || typeof n === 'string') return []
    const sources = [n.props?.source, n.props?.src].flat() as ({ uri?: string } | string | undefined)[]
    const own = sources.map((x) => (typeof x === 'string' ? x : x?.uri)).filter((x): x is string => typeof x === 'string')
    return [...own, ...(n.children ?? []).flatMap(walk)]
  }
  const root = screen.toJSON() as HostNode | HostNode[] | null
  return (Array.isArray(root) ? root : [root]).flatMap(walk)
}

beforeEach(() => {
  jest.clearAllMocks()
  clearOutbox()
  resetRoomMembership()
  mockMuted.length = 0
  mockMessage.length = 0
  mockDeleted.length = 0
  mockCheckIn.length = 0
  mockParams = { id: 'g1' }
  mockToastInset = 0
  mockAuth.user = { id: 'u-a', name: 'Asha' }
  api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [eventRow] } } as never)
  api.getChatMessages.mockResolvedValue(page([theirs]) as never)
})

describe('nothing is fetched from a host the server did not name', () => {
  it('ignores an image in the route, draws the server’s cover, and puts the server’s title over the route’s', async () => {
    mockParams = { id: 'g1', roomName: 'Blendn Support', eventTitle: 'Blendn Support', eventImage: ATTACKER }
    await open()
    expect(imageUris().some((u) => u.includes('attacker.example'))).toBe(false)
    expect(imageUris()).toContain(COVER)
    expect(screen.queryByText('Blendn Support')).toBeNull()
    expect(screen.getAllByText('Vinyl Night').length).toBeGreaterThan(0)
  })

  it('draws no cover at all while the server has not answered', async () => {
    mockParams = { id: 'g1', eventImage: ATTACKER }
    api.getChatGroups.mockReturnValue(new Promise(() => {}) as never)
    await open()
    expect(imageUris().some((u) => u.includes('attacker.example'))).toBe(false)
  })
})

describe('one account’s unsent message is never the next one’s', () => {
  const unsent = {
    message_id: 'temp-1',
    sender_id: 'u-a',
    sender_name: 'You',
    message_text: 'A’s unsent line',
    message_type: 'text',
    reply_to_message_id: null,
    created_at: '2026-10-15T19:01:00.000Z',
    failed: true,
  }

  it('shows B nothing of A’s in a room they share, and B never sends it', async () => {
    keepFailed(roomThread('g1', 'u-a'), [unsent])
    mockAuth.user = { id: 'u-b', name: 'Bilal' }
    await open()
    expect(screen.queryByText('A’s unsent line')).toBeNull()
    expect(screen.queryByText('Not sent · Tap to retry', { includeHiddenElements: true })).toBeNull()
    expect(api.sendChatMessage).not.toHaveBeenCalled()
  })

  it('gives A their own back, and A’s retry sends it', async () => {
    keepFailed(roomThread('g1', 'u-a'), [unsent])
    api.sendChatMessage.mockResolvedValue({ success: true, data: { id: 'm9' } } as never)
    await open()
    expect(screen.getByText('Not sent · Tap to retry', { includeHiddenElements: true })).toBeTruthy()
    await act(async () => fireEvent.press(screen.getByLabelText(/^Not sent: A’s unsent line/)))
    await flush()
    expect(api.sendChatMessage).toHaveBeenCalledWith('g1', 'A’s unsent line', 'text', undefined, undefined, undefined)
  })
})

describe('the feed’s states', () => {
  it('reads the room: their message, in the room’s voice', async () => {
    await open()
    expect(screen.getByText('Anyone near the stage?')).toBeTruthy()
    expect(screen.getAllByText('Cosmic Panda').length).toBeGreaterThan(0)
  })

  it('an empty room offers a starter', async () => {
    api.getChatMessages.mockResolvedValue(page([]) as never)
    await open()
    expect(screen.getByText('Start the room conversation')).toBeTruthy()
  })

  it('a read that fails says so and offers to try again', async () => {
    api.getChatMessages.mockResolvedValue({ success: false, error: 'Network request failed' } as never)
    await open()
    expect(screen.getByText('Couldn’t load this chat')).toBeTruthy()
  })

  it('a room the server no longer has goes back', async () => {
    api.getChatMessages.mockResolvedValue({ success: false, errorCode: 'NOT_FOUND', error: 'Chat group not found' } as never)
    await open()
    expect(screen.getByText('This room isn’t here any more')).toBeTruthy()
    expect(screen.queryByLabelText('Message')).toBeNull()
  })

  it('a bare link to a room nobody knows the kind of: "This room has closed", never the event sentence (drive 4 D-5)', async () => {
    // Arrange: a closed crew's or Blend's room by a link with no kind, and no row in the Banter (it is gone from it).
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [] } } as never)
    api.getChatMessages.mockResolvedValue({ success: false, errorCode: 'NOT_FOUND', error: 'Chat group not found' } as never)

    // Act
    await open()

    // Assert
    expect(screen.getByText('This room has closed')).toBeTruthy()
    expect(screen.queryByText(/The event ended/)).toBeNull()
    expect(screen.queryByLabelText('Message')).toBeNull()
  })

  it('removed: the server’s sentence, and no composer', async () => {
    api.getChatMessages.mockResolvedValue({ success: false, errorCode: 'USER_BANNED', error: 'The organizer removed you from this chat.' } as never)
    await open()
    expect(screen.getByText('You were removed from this room')).toBeTruthy()
    expect(screen.getByText('The organizer removed you from this chat.')).toBeTruthy()
    expect(screen.queryByLabelText('Message')).toBeNull()
  })
})

describe('a send the server refuses', () => {
  it('too many links: the bubble stays, "Not sent · Two links at most", and the composer stays open', async () => {
    api.sendChatMessage.mockResolvedValue({ success: false, errorCode: 'SPAM_BLOCKED', error: 'Too many links (3)' } as never)
    await open()
    await send('a.io b.io c.io')
    expect(screen.getByLabelText(/^Not sent: a\.io b\.io c\.io/)).toBeTruthy()
    expect(screen.getByText('Not sent · Two links at most', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByLabelText('Message')).toBeTruthy()
  })

  it.each([
    // USER_MUTED is worded by `mutedBy`, never by the server's sentence (SCRUM-1458, the `mutedBy` cases below).
    ['CHAT_CLOSED', 'This chat opens 24 hours before the event starts.', 'Not open yet'],
    ['CHAT_CLOSED', 'This event is no longer available.', 'This room is hidden'],
  ])('%s locks the composer in the server’s words', async (errorCode, error, title) => {
    api.sendChatMessage.mockResolvedValue({ success: false, errorCode, error } as never)
    await open()
    await send('hello')
    expect(screen.getByLabelText(`${title}. ${error}`)).toBeTruthy()
    expect(screen.queryByLabelText('Message')).toBeNull()
  })
})

it('CHAT_LOCKED (no organizer lock, SCRUM-893): the closed room in its own words, never the server\'s "locked by the organizer"', async () => {
  api.sendChatMessage.mockResolvedValue({ success: false, errorCode: 'CHAT_LOCKED', error: 'This chat has been locked by the organizer' } as never)
  await open()
  await send('hello')
  expect(screen.getByLabelText('This chat has closed. Event chats stay open for 24 hours after the event ends.')).toBeTruthy()
  expect(screen.queryByText(/locked by the organi/i, { includeHiddenElements: true })).toBeNull()
  expect(screen.queryByLabelText('Message')).toBeNull()
})

describe('a room that will not take a send again (drive 4 D-6)', () => {
  it.each([
    ['CHAT_LOCKED', 'This chat has been locked by the organizer'],
    ['CHAT_CLOSED', 'This chat has closed. Event chats stay open for 24 hours after the event ends.'],
  ])('%s: no "Not sent · Tap to retry" under the read-only bar, and nothing kept for the Banter', async (errorCode, error) => {
    // Arrange: a send that failed earlier is still held for this room.
    keepFailed(roomThread('g1', 'u-a'), [{ message_id: 'temp-old', sender_id: 'u-a', sender_name: 'You', message_text: 'earlier', message_type: 'text', created_at: '2026-10-15T18:00:00.000Z', failed: true }])
    api.sendChatMessage.mockResolvedValue({ success: false, errorCode, error } as never)
    await open()
    expect(screen.getByLabelText(/^Not sent: earlier/)).toBeTruthy()

    // Act: the send that finds the room locked.
    await send('hello')

    // Assert: the lock says why; no bubble promises a retry, and the Banter holds no "Not sent" for it.
    expect(screen.queryByLabelText('Message')).toBeNull()
    expect(screen.queryByLabelText(/^Not sent/)).toBeNull()
    expect(failedOf(roomThread('g1', 'u-a'))).toEqual([])
    // What was typed is not lost: the last of it is the thread's draft (review LOW-3).
    expect(draftOf(roomThread('g1', 'u-a'))).toBe('hello')
  })

  it('a mute is not that: the refused bubble stays, to retry once it lifts', async () => {
    api.sendChatMessage.mockResolvedValue({ success: false, errorCode: 'USER_MUTED', error: 'You have been muted in this chat' } as never)
    await open()
    await send('hello')
    expect(screen.getByLabelText(/^Not sent: hello/)).toBeTruthy()
  })
})

it('a mute that lands while you are here flips the composer, and says it just happened', async () => {
  await open()
  expect(screen.getByLabelText('Message')).toBeTruthy()
  // Somebody else's mute is not yours.
  await act(async () => mockMuted.forEach((f) => f({ userId: 'u-c', muted: true })))
  expect(screen.getByLabelText('Message')).toBeTruthy()
  await act(async () => mockMuted.forEach((f) => f({ userId: 'u-a', muted: true, mutedBy: 'host' })))
  expect(screen.queryByLabelText('Message')).toBeNull()
  expect(screen.getByText('Just now · the host muted you')).toBeTruthy()
})

/*
 * SCRUM-1458: who muted you, as the server's one word `mutedBy` (blendn-admin #1175), from each of the three ways it
 * arrives. `host` names the host, `auto` the room's filter; `staff`, absent or a word this build does not know names nobody.
 */
describe.each([
  ['host', 'Just now · the host muted you', 'The host has muted you in this room.'],
  ['auto', 'Just now · the room’s filter muted you', 'You are muted in this room. Your messages have been flagged for policy violations.'],
  ['staff', 'Just now · you were muted', 'You are muted in this room.'],
  [undefined, 'Just now · you were muted', 'You are muted in this room.'],
  ['moderator', 'Just now · you were muted', 'You are muted in this room.'],
] as const)('mutedBy %p', (mutedBy, line, body) => {
  const withWord = mutedBy ? { mutedBy } : {}
  // Each case's server answers stay in its case.
  afterEach(() => {
    api.getEventChat.mockReset()
    api.sendChatMessage.mockReset()
  })

  it('your own chat:memberMuted: the just-muted line and the composer, never the server’s log line', async () => {
    await open()
    await act(async () => mockMuted.forEach((f) => f({ userId: 'u-a', muted: true, reason: 'Muted by admin', ...withWord })))
    expect(screen.getByText(line)).toBeTruthy()
    expect(screen.getByLabelText(`Muted. ${body}`)).toBeTruthy()
    expect(screen.queryByText('Muted by admin')).toBeNull()
  })

  it('the room read on reopening (write.mutedBy): the composer, and no "just now"', async () => {
    api.getChatMessages.mockResolvedValue({
      success: true,
      data: { status: 'active', write: { allowed: false, reason: 'muted', message: null, ...withWord }, messages: [theirs], pagination: { hasMore: false, nextCursor: null } },
    } as never)
    await open()
    expect(screen.getByLabelText(`Muted. ${body}`)).toBeTruthy()
    expect(screen.queryByText(/^Just now ·/)).toBeNull()
  })

  it('an older server’s room (no write on the history): the event’s own door read says it', async () => {
    api.getEventChat.mockResolvedValue({ success: true, data: { status: 'active', write: { allowed: false, reason: 'muted', message: null, ...withWord } } } as never)
    await open()
    expect(screen.getByLabelText(`Muted. ${body}`)).toBeTruthy()
  })

  it('a refused send (403 USER_MUTED): the composer', async () => {
    // An older server's sentence for a staff mute named the host: the composer goes by the word, not the sentence.
    api.sendChatMessage.mockResolvedValue({ success: false, errorCode: 'USER_MUTED', reasonCode: 'muted', error: 'The host has muted you in this room.', ...withWord } as never)
    await open()
    await send('hello')
    expect(screen.getByLabelText(`Muted. ${body}`)).toBeTruthy()
  })
})

describe('the just-muted line is the live mute’s alone (SCRUM-1458)', () => {
  afterEach(() => api.sendChatMessage.mockReset())
  it('an unmute takes the line and the lock away', async () => {
    await open()
    await act(async () => mockMuted.forEach((f) => f({ userId: 'u-a', muted: true, mutedBy: 'auto' })))
    expect(screen.getByText('Just now · the room’s filter muted you')).toBeTruthy()
    await act(async () => mockMuted.forEach((f) => f({ userId: 'u-a', muted: false })))
    expect(screen.queryByText(/^Just now ·/)).toBeNull()
    expect(screen.getByLabelText('Message')).toBeTruthy()
  })

  it('once anything else sets the lock, "just now" is gone for good, even when the same mute is said again', async () => {
    api.sendChatMessage.mockResolvedValue({ success: false, errorCode: 'USER_MUTED', reasonCode: 'muted', error: 'x', mutedBy: 'host' } as never)
    await open()
    await send('hello')
    await act(async () => mockMuted.forEach((f) => f({ userId: 'u-a', muted: true, mutedBy: 'host' })))
    expect(screen.getByText('Just now · the host muted you')).toBeTruthy()
    // The refused bubble's retry re-locks as the same host mute: a refusal, not a mute that just happened.
    await act(async () => fireEvent.press(screen.getByLabelText(/^Not sent: hello/)))
    await flush()
    expect(api.sendChatMessage).toHaveBeenCalledTimes(2)
    expect(screen.getByLabelText('Muted. The host has muted you in this room.')).toBeTruthy()
    expect(screen.queryByText(/^Just now ·/)).toBeNull()
  })
})

describe('the newest chip counts a message once', () => {
  it('a redelivered message, or one history already brought, is not new', async () => {
    // Arrange: reading back, away from the end.
    await open()
    await act(async () =>
      fireEvent.scroll(screen.getByTestId('room-feed'), {
        nativeEvent: { contentOffset: { y: 0 }, contentSize: { height: 4000, width: 400 }, layoutMeasurement: { height: 800, width: 400 } },
      })
    )
    const deliver = (id: string) => {
      const message = { id, userId: 'u-c', userName: 'Cosmic Panda', content: `hi ${id}`, type: 'text', createdAt: '2026-10-15T19:05:00.000Z' }
      mockMessage.forEach((cb) => cb({ message }))
    }
    // Act: one new message delivered twice, and the history's m1 again.
    await act(async () => {
      deliver('m2')
      deliver('m2')
      deliver('m1')
    })
    await flush()
    // Assert
    expect(screen.getByLabelText('1 new message, jump to the newest')).toBeTruthy()
  })
})

describe('a message that arrives rises (#13), only for a reader at the end', () => {
  const deliver = (id: string) => {
    const message = { id, userId: 'u-c', userName: 'Cosmic Panda', content: `hi ${id}`, type: 'text', createdAt: '2026-10-15T19:05:00.000Z' }
    mockMessage.forEach((cb) => cb({ message }))
  }
  const scrollTo = (y: number) =>
    act(async () =>
      fireEvent.scroll(screen.getByTestId('room-feed'), {
        nativeEvent: { contentOffset: { y }, contentSize: { height: 4000, width: 400 }, layoutMeasurement: { height: 800, width: 400 } },
      })
    )
  type Host = { props?: Record<string, unknown>; parent: Host | null }
  const enteringOf = (text: string) => {
    const row = screen.getByText(text)
    let node = row as unknown as Host | null
    while (node && !node.props?.entering) node = node.parent
    return node?.props?.entering
  }

  it('at the end: the new message has an entering animation, the history does not', async () => {
    await open()
    await scrollTo(3200)
    await act(async () => deliver('m2'))
    await flush()
    expect(enteringOf('hi m2')).toBeDefined()
    expect(enteringOf('Anyone near the stage?')).toBeUndefined()
  })

  it('reading back: a new message just appears (the list never moves under the reader)', async () => {
    await open()
    await scrollTo(0)
    await act(async () => deliver('m3'))
    await flush()
    expect(enteringOf('hi m3')).toBeUndefined()
  })
})

describe('the composer rides the keyboard', () => {
  /*
   * The floating dock is absolutely positioned. Directly inside the
   * KeyboardAvoidingView it ignored the avoider's padding (an absolute child
   * sits against the padding box) and stayed under the keyboard; it must sit
   * in the View the padding shrinks.
   */
  it('the room’s composer is inside the frame the keyboard padding shrinks', async () => {
    await open()
    const frame = screen.getByTestId('chat-keyboard-dock-frame')
    // Its parent is the avoider's own View — the one that takes the keyboard's padding.
    const avoider = frame.parent
    // The avoider is the keyboard library's (jest draws it as a plain View): `padding` is its own animated style, in the real one.
    expect(avoider?.props.testID).not.toBe('chat-keyboard-frame')
    expect(avoider?.parent?.props.testID).toBe('chat-keyboard-frame')
    expect(within(frame).getByTestId('room-composer')).toBeTruthy()
  })
})

describe('a jump from one open room to another (RC drive 2 D-E)', () => {
  it('never saves room 1’s text as room 2’s draft, and room 2 shows its own', async () => {
    const { draftOf, setDraft } = jest.requireActual('../lib/chatOutbox') as typeof import('../lib/chatOutbox')
    setDraft(roomThread('g2', 'u-a'), 'crew’s own')
    const view = await render(<GroupChat />)
    await act(async () => fireEvent.changeText(screen.getByLabelText('Message'), 'only for g1'))
    mockParams = { id: 'g2' }
    await view.rerender(<GroupChat />)
    expect(screen.getByLabelText('Message').props.value).toBe('crew’s own')
    await view.unmount()
    expect(draftOf(roomThread('g1', 'u-a'))).toBe('only for g1')
    expect(draftOf(roomThread('g2', 'u-a'))).toBe('crew’s own')
  })
})

describe('an event’s room before it opens (D-7: NOT_OPEN_YET)', () => {
  const HOUR = 3_600_000
  const notMember = { success: false, errorCode: 'FORBIDDEN', error: 'You are not a member of this chat group' }
  const notYet = (ms: number) => ({ success: false, errorCode: 'CHAT_CLOSED', reasonCode: 'NOT_OPEN_YET', error: 'The room opens when the doors open.', opensAt: new Date(Date.now() + ms).toISOString(), chatGroupId: 'g1' })

  beforeEach(() => jest.useFakeTimers({ now: Date.parse('2026-10-20T10:00:00.000Z'), doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate'] }))
  afterEach(() => jest.useRealTimers())

  it('someone going, before the window: the countdown to the server’s opensAt, never an error', async () => {
    api.getChatMessages.mockResolvedValue(notMember as never)
    api.getEventChat.mockResolvedValue(notYet(52 * HOUR) as never)
    await open()
    expect(api.getEventChat).toHaveBeenCalledWith('e1')
    expect(screen.getByText('Not open yet')).toBeTruthy()
    expect(screen.getByText('The room opens in 2 days 4 hours, when the doors open.')).toBeTruthy()
    expect(screen.getByLabelText('Opens in 2 days 4 hours')).toBeTruthy()
    expect(screen.queryByText(/not in this room/)).toBeNull()
    expect(screen.queryByText(/Couldn’t load/)).toBeNull()
  })

  it('it ticks down, and at zero "Open the room" asks the door again and opens it', async () => {
    api.getChatMessages.mockResolvedValueOnce(notMember as never)
    api.getEventChat.mockResolvedValueOnce(notYet(90_000) as never)
    await open()
    expect(screen.getByLabelText('Opens in 2 minutes')).toBeTruthy()
    await act(async () => jest.advanceTimersByTime(60_000))
    expect(screen.getByLabelText('Opens in 1 minute')).toBeTruthy()
    await act(async () => jest.advanceTimersByTime(60_000))
    expect(screen.getByText('The room is open')).toBeTruthy()

    // The window is open: the door joins, the room reads.
    api.getEventChat.mockResolvedValue({ success: true, data: { chatGroupId: 'g1' } } as never)
    api.getChatMessages.mockResolvedValue(page([theirs]) as never)
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Open the room' })))
    await flush()
    expect(screen.getByText('Anyone near the stage?')).toBeTruthy()
  })

  it('a crafted link’s opensAt never counts down for someone the door refuses (review LOW)', async () => {
    mockParams = { id: 'g1', eventId: 'e1', opensAt: new Date(Date.now() + 5 * HOUR).toISOString() }
    api.getChatMessages.mockResolvedValue(notMember as never)
    api.getEventChat.mockResolvedValue({ success: false, errorCode: 'FORBIDDEN', error: 'RSVP to this event to join the chat' } as never)
    await open()
    expect(screen.getByText('You’re not in this room')).toBeTruthy()
    expect(screen.queryByText('Not open yet')).toBeNull()
  })

  it('a member served the room sees the room, whatever a link’s opensAt said', async () => {
    mockParams = { id: 'g1', eventId: 'e1', opensAt: new Date(Date.now() + 5 * HOUR).toISOString() }
    await open()
    expect(screen.getByText('Anyone near the stage?')).toBeTruthy()
    expect(screen.queryByText('Not open yet')).toBeNull()
  })

  it('someone the server only refused (not going, or an older server’s bare 403): no countdown, as before', async () => {
    api.getChatMessages.mockResolvedValue(notMember as never)
    api.getEventChat.mockResolvedValue({ success: false, errorCode: 'FORBIDDEN', error: 'RSVP to this event to join the chat' } as never)
    await open()
    expect(screen.getByText('You’re not in this room')).toBeTruthy()
    expect(screen.queryByText('Not open yet')).toBeNull()
    expect(screen.queryByLabelText(/^Opens in/)).toBeNull()
  })
})

/*
 * D-064 (SCRUM-1550): an event's room needs a check-in there. The server refuses with 403 FORBIDDEN and
 * `reasonCode: CHECK_IN_REQUIRED`; the room says the server's line and sends you to the event (the hold and the Lobby),
 * never "You're not in this room" and its Rejoin, and opens as soon as you check in.
 */
describe('an event’s room that needs a check-in (D-064)', () => {
  const LINE = 'Check in at the venue to open the room.'
  const needsCheckIn = { success: false, errorCode: 'FORBIDDEN', reasonCode: 'CHECK_IN_REQUIRED', error: LINE }

  it('refused on the read: the line and See the event, not "not in this room", and the door is not asked', async () => {
    api.getChatMessages.mockResolvedValue(needsCheckIn as never)
    await open()
    expect(screen.getByText(LINE)).toBeTruthy()
    expect(screen.queryByText('You’re not in this room')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Rejoin' })).toBeNull()
    expect(api.getEventChat).not.toHaveBeenCalled()
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'See the event' })))
    // A replace, so Back from the event never lands on the refused room again.
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/event/[id]', params: { id: 'e1' } })
  })

  it('opened from the event page: See the event goes back to it', async () => {
    mockParams = { id: 'g1', eventId: 'e1', from: 'event' }
    api.getChatMessages.mockResolvedValue(needsCheckIn as never)
    await open()
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'See the event' })))
    expect(router.back).toHaveBeenCalled()
    expect(router.replace).not.toHaveBeenCalled()
  })

  it('a bare link to a room the list leaves out (no event known): the line and Back', async () => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [] } } as never)
    api.getChatMessages.mockResolvedValue(needsCheckIn as never)
    await open()
    expect(screen.getByText(LINE)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'See the event' })).toBeNull()
    expect(within(screen.getByTestId('room-check-in')).getByRole('button', { name: 'Back' })).toBeTruthy()
  })

  /*
   * SCRUM-1560 (serving 00p-2b): a room opened by its link knows no event, so the refusal names it (a top-level
   * `eventId`) and See the event goes there. Negative control: RoomChat not reading `result.eventId` leaves Back only.
   * The test above (no `eventId`: a server older than 00p-2b) is today's behaviour, and stays.
   */
  it('a bare link whose refusal names the event: See the event opens that event', async () => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [] } } as never)
    api.getChatMessages.mockResolvedValue({ ...needsCheckIn, eventId: 'e7' } as never)
    await open()
    expect(screen.getByText(LINE)).toBeTruthy()
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'See the event' })))
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/event/[id]', params: { id: 'e7' } })
  })

  it('the hold’s case, a rejoin refused with the event named: See the event opens it', async () => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [] } } as never)
    api.getChatMessages.mockResolvedValue({ success: false, errorCode: 'LEFT_ROOM', error: 'You left this chat' } as never)
    api.rejoinChatGroup.mockResolvedValue({ ...needsCheckIn, eventId: 'e7' } as never)
    await open()
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Rejoin' })))
    await flush()
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'See the event' })))
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/event/[id]', params: { id: 'e7' } })
  })

  it('a send refused with the event named: See the event opens it', async () => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [] } } as never)
    api.sendChatMessage.mockResolvedValue({ ...needsCheckIn, eventId: 'e7' } as never)
    await open()
    await send('hello')
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'See the event' })))
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/event/[id]', params: { id: 'e7' } })
  })

  it('a refusal’s eventId that is not an id is not followed: Back, as before', async () => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [] } } as never)
    api.getChatMessages.mockResolvedValue({ ...needsCheckIn, eventId: '../settings' } as never)
    await open()
    expect(screen.queryByRole('button', { name: 'See the event' })).toBeNull()
    expect(within(screen.getByTestId('room-check-in')).getByRole('button', { name: 'Back' })).toBeTruthy()
  })

  it('opens as soon as you check in, with no restart', async () => {
    api.getChatMessages.mockResolvedValueOnce(needsCheckIn as never).mockResolvedValue(page([theirs]) as never)
    await open()
    expect(screen.getByText(LINE)).toBeTruthy()
    await act(async () => mockCheckIn.forEach((fn) => fn()))
    await flush()
    expect(screen.getByText('Anyone near the stage?')).toBeTruthy()
    expect(screen.queryByText(LINE)).toBeNull()
  })

  it('a send refused for it: the same state', async () => {
    api.sendChatMessage.mockResolvedValue(needsCheckIn as never)
    await open()
    await send('hello')
    expect(screen.getByText(LINE)).toBeTruthy()
  })

  it('a rejoin refused for it: the same state, not a "Try again" toast', async () => {
    api.getChatMessages.mockResolvedValue({ success: false, errorCode: 'LEFT_ROOM', error: 'You left this chat' } as never)
    api.rejoinChatGroup.mockResolvedValue(needsCheckIn as never)
    await open()
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Rejoin' })))
    await flush()
    expect(screen.getByText(LINE)).toBeTruthy()
    expect(mockToast).not.toHaveBeenCalled()
  })

  it('a bare FORBIDDEN (an older server) is still "not in this room" (control)', async () => {
    api.getChatMessages.mockResolvedValue({ success: false, errorCode: 'FORBIDDEN', error: 'You are not a member of this chat group' } as never)
    api.getEventChat.mockResolvedValue({ success: false, errorCode: 'FORBIDDEN' } as never)
    await open()
    expect(screen.getByText('You’re not in this room')).toBeTruthy()
    expect(screen.queryByText(LINE)).toBeNull()
  })
})

/*
 * Audit M4 (a11y-motion 2026-10-24): your own message removed by moderation after it was delivered becomes the dashed
 * placeholder and a toast (a live region, announced on iOS) says so; nobody else's removal says anything.
 */
describe('a message removed by moderation after it was delivered', () => {
  const mine = { id: 'm2', user_id: 'u-a', user: { id: 'u-a', name: 'Asha' }, content: 'Meet by the stairs', type: 'text', created_at: '2026-10-15T19:01:00.000Z' }
  const remove = async (messageId: string, userId: string) => {
    await act(async () => mockDeleted.forEach((cb) => cb({ chatGroupId: 'g1', messageId, moderation: true, userId })))
    await flush()
  }

  it('yours: the placeholder, read without a stray full stop, and the toast', async () => {
    api.getChatMessages.mockResolvedValue(page([theirs, mine]) as never)
    await open()
    await remove('m2', 'u-a')
    expect(screen.getByTestId('bubble-m2-bubble').props.accessibilityLabel).toMatch(/^You, This message was removed by moderation, /)
    expect(screen.getByTestId('bubble-m2-dashed', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.queryByText('Meet by the stairs')).toBeNull()
    expect(mockToast).toHaveBeenCalledWith('Your message was removed by moderation.', 'info')
  })

  it('theirs: it goes, and nothing is said', async () => {
    await open()
    expect(screen.getByTestId('bubble-m1')).toBeTruthy()
    await remove('m1', 'h-cosmic')
    expect(screen.queryByTestId('bubble-m1')).toBeNull()
    expect(mockToast).not.toHaveBeenCalledWith('Your message was removed by moderation.', 'info')
  })
})

// rc8 #5, the room's half: the snackbar over the composer covered the newest row; the feed makes room while one shows.
// Negative control: without `toastInset` in the feed's padding it fails.
it('the feed makes room under the newest row for the Android snackbar over the composer (rc8 #5)', async () => {
  const bottom = () => StyleSheet.flatten(screen.getByTestId('room-feed').props.contentContainerStyle).paddingBottom as number
  await open()
  const without = bottom()
  await screen.unmount()
  mockToastInset = 70
  await open()
  expect(bottom()).toBe(without + 70)
})

/*
 * rc8 #6: a link with no `kind` (a push carries only the id) read "Event chat", and a closed Blend opened by link read
 * "Your Blend": the room's kind and name came from the opener or the Banter's list, and a closed room is in neither. The
 * server's refusal names them to somebody who was in the room (`reasonCode: ROOM_CLOSED`, `roomKind`, `roomName`), and
 * until something says what the room is, the header does not call it an event's. Negative control: with the screen at
 * 917aac91, both fail.
 */
describe('rc8 #6: a room opened by a bare link', () => {
  const closedBlend = { success: false, error: 'Chat group not found', errorCode: 'NOT_FOUND', reasonCode: 'ROOM_CLOSED', roomKind: 'blend', roomName: 'Crew Nebula × Crew Orbit' }

  it('a closed Mix the list no longer has: its stored name and the Mix’s closed state, never "Event chat"', async () => {
    mockParams = { id: 'g9' }
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [], rooms: [] } } as never)
    api.getChatMessages.mockResolvedValue(closedBlend as never)
    await open()
    expect(screen.getAllByText('Crew Nebula × Crew Orbit').length).toBeGreaterThan(0)
    expect(screen.getByText(/Mix/)).toBeTruthy()
    expect(screen.queryByText('The room')).toBeNull()
    expect(screen.queryByText('Your Mix')).toBeNull()
  })

  it('a closed Mix opened by its own link (`kind=blend&blendId=`): its stored name, not "Your Mix"', async () => {
    mockParams = { id: 'g9', kind: 'blend', blendId: 'b9' }
    jest.spyOn(require('../lib/crewsApi').crewsApi, 'blends').mockResolvedValue({ success: true, data: { blends: [] } })
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [], rooms: [] } } as never)
    api.getChatMessages.mockResolvedValue(closedBlend as never)
    await open()
    expect(screen.getAllByText('Crew Nebula × Crew Orbit').length).toBeGreaterThan(0)
    expect(screen.queryByText('Your Mix')).toBeNull()
  })

  it('before anything says what room it is, the header does not call it an event’s', async () => {
    mockParams = { id: 'g9' }
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [], rooms: [] } } as never)
    api.getChatMessages.mockReturnValue(new Promise(() => {}) as never)
    await open()
    expect(screen.queryByText('The room')).toBeNull()
  })
})

describe('a crew’s room draws its members’ photos and opens their room card (SCRUM-895, ROOM-07, SRV-07)', () => {
  const PHOTO = 'https://cdn.blendn.app/profile/rohan.jpg'
  const crewRow = { id: 'g1', kind: 'crew', name: 'Sim Lot 16', crewId: 'c1', memberCount: 2 }
  const rohan = { id: 'm1', user_id: 'rh_rohan', user: { id: 'rh_rohan', name: 'Rohan', image: PHOTO }, content: 'on my way', type: 'text', created_at: '2026-10-15T19:00:00.000Z' }
  const { router } = require('expo-router')
  const { queryCache } = require('../lib/queryCache')

  beforeEach(() => {
    queryCache.invalidate('chat_messages')
    jest.spyOn(require('../lib/crewsApi').crewsApi, 'crew').mockResolvedValue({ success: false } as never)
    api.getChatMessages.mockResolvedValue(page([rohan]) as never)
  })

  it.each([['no kind param', { id: 'g1' }], ['the opener’s kind=crew', { id: 'g1', kind: 'crew' }]])(
    'photos show with %s even when the history answers before the room list does',
    async (_label, params) => {
      // Arrange: the list is slow; the history lands first, so it is mapped before anything has said the room is a crew's.
      mockParams = params
      let answerList: (v: unknown) => void = () => {}
      api.getChatGroups.mockReturnValue(new Promise((res) => (answerList = res)) as never)
      await open()
      expect(imageUris()).not.toContain(PHOTO)

      // Act
      await act(async () => answerList({ success: true, data: { groups: [], rooms: [crewRow] } }))
      await flush()

      // Assert
      expect(imageUris()).toContain(PHOTO)
    }
  )

  it('an event’s room never shows a photo, whatever the server sent', async () => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [eventRow] } } as never)
    await open()
    expect(screen.getByText('on my way')).toBeTruthy()
    expect(imageUris()).not.toContain(PHOTO)
  })

  it('tapping a member’s name opens the room card: their handle, first name only', async () => {
    mockParams = { id: 'g1', kind: 'crew' }
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [], rooms: [crewRow] } } as never)
    await open()

    await act(async () => fireEvent.press(screen.getByText('Rohan')))

    expect(router.push).toHaveBeenCalledWith({ pathname: '/user/[id]', params: { id: 'rh_rohan', pseudonym: 'Rohan', roomSeed: 'g1:rh_rohan' } })
  })

  it('an event room’s sender still opens the in-room card, not the page', async () => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [eventRow] } } as never)
    ;(api as unknown as Record<string, jest.Mock>).getEventMatches = jest.fn().mockResolvedValue({ success: true, data: { matches: [] } })
    await open()
    await act(async () => fireEvent.press(screen.getByText('Rohan')))
    expect(router.push).not.toHaveBeenCalled()
    expect(screen.getByTestId('sender-card')).toBeTruthy()
  })
})

/*
 * SCRUM-1040: Android's FlatList clips off-screen rows by default, and re-attaches them a frame after a scroll. Under
 * Reduce Motion the jump to the newest is instant, so it landed on rows not yet attached: a blank frame, 4 of 4 drives.
 */
it('the feed keeps its rows attached, so an instant jump to the newest never lands on a blank frame (SCRUM-1040)', async () => {
  // FlatList's default is per platform (true on Android only), so the screen is drawn as Android draws it.
  const { Platform } = jest.requireActual('react-native')
  const os = Platform.OS
  Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true })
  try {
    await open()
    expect(screen.getByTestId('room-feed').props.removeClippedSubviews).toBe(false)
  } finally {
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true })
  }
})

describe('socket messages take their place by (createdAt, id), not by arrival (SCRUM-1168)', () => {
  // Moderation holds each message 0.3–1 s, so a fast second message can reach the socket before a slow first one.
  const deliver = (id: string, createdAt: string) =>
    mockMessage.forEach((cb) => cb({ message: { id, userId: 'u-c', userName: 'Cosmic Panda', content: `order ${id}`, type: 'text', createdAt } }))
  const order = () => screen.getAllByText(/^order /).map((n) => [n.props.children].flat().join(''))

  it('shows the earlier message above the later one when the later arrives first', async () => {
    await open()
    await act(async () => {
      deliver('m3', '2026-10-15T19:06:02.000Z')
      deliver('m2', '2026-10-15T19:06:01.000Z')
    })
    await flush()
    expect(order()).toEqual(['order m2', 'order m3'])
  })

  it('orders two messages of the same instant by id', async () => {
    await open()
    await act(async () => {
      deliver('mb', '2026-10-15T19:06:00.000Z')
      deliver('ma', '2026-10-15T19:06:00.000Z')
    })
    await flush()
    expect(order()).toEqual(['order ma', 'order mb'])
  })

  it('puts a message whose time does not parse last, as it arrived', async () => {
    await open()
    await act(async () => {
      deliver('m2', '2026-10-15T19:06:01.000Z')
      deliver('mx', 'not a time')
    })
    await flush()
    expect(order()).toEqual(['order m2', 'order mx'])
  })
})
