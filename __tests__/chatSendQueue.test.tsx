/**
 * Sends that were lost or stuck, on the real DM and room screens: a second message while the first is still going, a
 * double tap, and a message sent offline in a chat that is left and opened again.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'

let mockParams: Record<string, string> = {}
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)
jest.mock('expo-router', () => {
  const React = require('react')
  return {
    router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), canGoBack: () => true },
    useLocalSearchParams: () => mockParams,
    useIsFocused: () => true,
    useFocusEffect: (cb: () => void | (() => void)) => React.useEffect(cb, [cb]),
    Stack: { Screen: () => null },
  }
})
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('expo-video', () => ({ useVideoPlayer: () => ({ addListener: () => ({ remove: () => {} }), play: () => {} }), VideoView: () => null }))
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }))
jest.mock('../lib/perf', () => ({ ScreenProfiler: ({ children }: { children: React.ReactNode }) => children }))
jest.mock('../lib/logger', () => ({ Logger: { debug: jest.fn(), warn: jest.fn(), error: jest.fn(), info: jest.fn(), journey: jest.fn() } }))
const mockAuth = { user: { id: 'u-a', name: 'Asha' }, loading: false }
jest.mock('../lib/useAuth', () => ({ useAuth: () => mockAuth }))
jest.mock('../lib/apiClient', () => ({
  apiClient: {
    getConversation: jest.fn(async () => ({ success: true, data: { id: 'c1', otherUser: { id: 'u-c', name: 'Mika', image: null }, pseudonymous: false } })),
    getConversationMessages: jest.fn(),
    sendPrivateMessage: jest.fn(),
    getChatMessages: jest.fn(),
    getBoardSummary: jest.fn(async () => ({ success: true, data: { hasContent: false } })),
    getChatGroups: jest.fn(async () => ({ success: true, data: { groups: [{ id: 'g1', name: 'Vinyl Night', event: { id: 'e1', title: 'Vinyl Night' } }] } })),
    getRoomPreview: jest.fn(async () => ({ success: false })),
    sendChatMessage: jest.fn(),
  },
}))
jest.mock('../lib/socketClient', () => {
  const noop = () => () => {}
  return {
    subscribeToConversation: noop,
    subscribeToDelivered: noop,
    startPrivateTyping: jest.fn(),
    stopPrivateTyping: jest.fn(),
    markPrivateMessagesRead: jest.fn(),
    subscribeToEventCheckIn: noop,
    subscribeToEventCheckOut: noop,
    subscribeToLiveEnded: noop,
    subscribeToChatMessage: noop,
    subscribeToChatTyping: noop,
    subscribeToChatReaction: noop,
    subscribeToChatMessageDeleted: noop,
    subscribeToChatMemberBanned: noop,
    subscribeToChatMemberLeft: noop,
    subscribeToChatMemberMuted: noop,
    rejoinChatSocket: jest.fn(),
    startTyping: jest.fn(),
    stopTyping: jest.fn(),
  }
})
jest.mock('../lib/checkIn', () => ({ subscribeCheckInChanged: () => () => {} }))
jest.mock('../lib/useLiveSync', () => ({ useLiveSync: () => ({ state: 'connected', connected: true }) }))
jest.mock('../lib/notifications', () => ({ useActiveThread: () => {} }))
jest.mock('../components/RealtimeStatusBanner', () => ({ __esModule: true, default: () => null }))
jest.mock('../components/chat/RoomGuidelinesBanner', () => ({ RoomGuidelinesBanner: () => null }))
jest.mock('../components/Toast', () => ({ useToast: () => ({ showToast: jest.fn() }) }))

/* eslint-disable import/first */
import GroupChat from '../app/chat/[id]'
import PrivateChat from '../app/private-chat/[conversationId]'
import { apiClient } from '../lib/apiClient'
import { clearOutbox } from '../lib/chatOutbox'
import { markOffline, markOnline } from '../lib/networkStatus'
import { queryCache } from '../lib/queryCache'
import { WAIT_FOR_CONNECTION_MS } from '../lib/useWaitingSends'
/* eslint-enable import/first */

const api = apiClient as jest.Mocked<typeof apiClient>
const AT = '2026-10-15T19:00:00.000Z'
const HIDDEN = { includeHiddenElements: true }

const flush = async () => {
  await act(async () => {
    for (let i = 0; i < 12; i++) await Promise.resolve()
  })
}
const type = async (text: string) => {
  await act(async () => fireEvent.changeText(screen.getByLabelText('Message'), text))
}
const send = async (text: string) => {
  await type(text)
  await act(async () => fireEvent.press(screen.getByLabelText('Send')))
  await flush()
}

const dm = {
  Screen: PrivateChat,
  params: { conversationId: 'c1' },
  request: () => api.sendPrivateMessage as unknown as jest.Mock,
  sent: () => api.sendPrivateMessage.mock.calls.map((c) => c[1].text),
  answer: (id: string, text: string) => ({ success: true, data: { id, conversationId: 'c1', senderId: 'u-a', sender: { id: 'u-a', name: null, image: null }, text, isRead: false, createdAt: AT } }),
}
const room = {
  Screen: GroupChat,
  params: { id: 'g1' },
  request: () => api.sendChatMessage as unknown as jest.Mock,
  sent: () => api.sendChatMessage.mock.calls.map((c) => c[1]),
  answer: (id: string, _text: string) => ({ success: true, data: { id } }),
}

describe.each([
  ['a DM', dm],
  ['a room', room],
])('%s', (_name, chat) => {
  const open = async () => {
    const view = await render(<chat.Screen />)
    await flush()
    return view
  }
  /** Each request waits for its own answer. */
  let answers: ((value: unknown) => void)[]

  beforeEach(() => {
    jest.clearAllMocks()
    clearOutbox()
    queryCache.invalidate('private_messages_')
    markOnline()
    mockParams = chat.params as unknown as Record<string, string>
    answers = []
    chat.request().mockImplementation(() => new Promise((resolve) => answers.push(resolve)))
    api.getConversationMessages.mockResolvedValue({ success: true, data: { messages: [], hasMore: false, nextCursor: null } } as never)
    api.getChatMessages.mockResolvedValue({ success: true, data: { messages: [], pagination: { hasMore: false, nextCursor: null } } } as never)
  })
  afterEach(() => jest.restoreAllMocks())

  it('a second message sent while the first is going is drawn at once, and goes after it', async () => {
    await open()
    await send('one')
    await send('two')
    expect(screen.getByText('two', HIDDEN)).toBeTruthy()
    expect(screen.getByLabelText('Message').props.value).toBe('')
    expect(chat.sent()).toEqual(['one'])

    await act(async () => answers[0](chat.answer('s1', 'one')))
    await flush()
    expect(chat.sent()).toEqual(['one', 'two'])
    await act(async () => answers[1](chat.answer('s2', 'two')))
    await flush()
    expect(screen.getAllByText('two', HIDDEN)).toHaveLength(1)
  })

  it('the first failing does not hold back the second', async () => {
    await open()
    await send('one')
    await send('two')
    await act(async () => answers[0]({ success: false, error: 'Request timed out' }))
    await flush()
    expect(chat.sent()).toEqual(['one', 'two'])
    expect(screen.getByText('Not sent · Tap to retry', HIDDEN)).toBeTruthy()
  })

  it('two taps before the emptied field renders send once', async () => {
    await open()
    await type('one')
    await act(async () => {
      // One handler, twice, as two taps in one frame find it.
      const { onClick } = screen.getByLabelText('Send').props as { onClick: (e: object) => void }
      const tap = { stopPropagation: () => {}, nativeEvent: {} }
      onClick(tap)
      onClick(tap)
    })
    await flush()
    await act(async () => answers[0](chat.answer('s1', 'one')))
    await flush()
    expect(chat.sent()).toEqual(['one'])
  })

  it('a message still queued at a sign-out is never sent', async () => {
    const view = await open()
    await send('one')
    await send('two')
    await view.unmount()
    clearOutbox()
    await act(async () => answers[0](chat.answer('s1', 'one')))
    await flush()
    expect(chat.sent()).toEqual(['one'])
  })

  it('sent offline, left, and opened again with a connection: they go, in order', async () => {
    const view = await open()
    markOffline()
    await send('one')
    await send('two')
    // One line under the run of two.
    expect(screen.getByText('Waiting for connection', HIDDEN)).toBeTruthy()
    await view.unmount()
    markOnline()
    expect(chat.sent()).toEqual([])

    await open()
    expect(chat.sent()).toEqual(['one'])
    expect(screen.queryByText('Waiting for connection', HIDDEN)).toBeNull()
    await act(async () => answers[0](chat.answer('s1', 'one')))
    await flush()
    expect(chat.sent()).toEqual(['one', 'two'])
  })

  it('opened again after its two minutes: "Not sent", and it does not go by itself', async () => {
    const view = await open()
    markOffline()
    await send('one')
    await view.unmount()
    markOnline()
    const now = Date.now()
    jest.spyOn(Date, 'now').mockReturnValue(now + WAIT_FOR_CONNECTION_MS + 1000)

    await open()
    expect(screen.getByText('Not sent · Tap to retry', HIDDEN)).toBeTruthy()
    expect(chat.sent()).toEqual([])
  })

  it('opened again still offline: it waits, and goes when the connection is back', async () => {
    const view = await open()
    markOffline()
    await send('one')
    await view.unmount()

    await open()
    expect(screen.getByText('Waiting for connection', HIDDEN)).toBeTruthy()
    expect(chat.sent()).toEqual([])
    await act(async () => markOnline())
    await flush()
    expect(chat.sent()).toEqual(['one'])
  })
})
