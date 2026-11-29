/*
 * SCRUM-1458, through the real client against a scripted server: the word `mutedBy` (blendn-admin #1175) reaches the
 * composer's lock from both room reads and from a refused send or reaction (403 USER_MUTED). Absent or unknown: nobody named.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
}))
const mockSecure = new Map<string, string>()
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockSecure.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => {
    mockSecure.set(k, v)
  },
  deleteItemAsync: async (k: string) => {
    mockSecure.delete(k)
  },
}))
// See session-end-reason.test.ts: apiClient's AppState timer outlives the test.
jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  AppState: { addEventListener: () => ({ remove: () => {} }) },
}))
jest.mock('../lib/logger', () => ({
  Logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}))

process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.test'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { apiClient, TokenStorage } = require('../lib/apiClient') as typeof import('../lib/apiClient')
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { lockFor, lockFromDoor } = require('../lib/useComposerLock') as typeof import('../lib/useComposerLock')

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const answer = (res: () => Response) => {
  global.fetch = jest.fn(async () => res()) as typeof fetch
}

beforeEach(async () => {
  mockSecure.clear()
  await TokenStorage.setAccessToken('tok')
  await TokenStorage.setRefreshToken('ref')
})

/** The word as sent, the composer state it locks to. */
const WORDS = [
  ['host', 'hostmuted'],
  ['auto', 'automuted'],
  ['staff', 'muted'],
  [undefined, 'muted'],
  ['moderator', 'muted'],
] as const

/** The server's 403 sentence for each word (`mutedRefusal`); an older server sent the host's for a staff mute. */
const SENTENCE: Record<string, string> = {
  host: 'The host has muted you in this room.',
  auto: 'You are muted in this room. Your messages have been flagged for policy violations.',
}

describe.each(WORDS)('mutedBy %p', (mutedBy, state) => {
  const write = { allowed: false, reason: 'muted', reasonCode: 'muted', message: null, ...(mutedBy && { mutedBy }) }

  it('GET /events/:eventId/chat', async () => {
    answer(() => json(200, { success: true, data: { chatGroupId: 'g1', status: 'active', write } }))
    const read = await apiClient.getEventChat('e1', { limit: 1 })
    expect(lockFromDoor(read.data)?.state).toBe(state)
  })

  it('GET /chat/groups/:id/messages', async () => {
    answer(() => json(200, { success: true, data: { status: 'active', write, messages: [] } }))
    const read = await apiClient.getChatMessages('g1', { limit: 1 })
    expect(lockFromDoor(read.data)?.state).toBe(state)
  })

  it.each([
    ['a send', () => apiClient.sendChatMessage('g1', 'hi')],
    ['a reaction', () => apiClient.reactToChatMessage('g1', 'm1', '❤️' as never)],
  ])('403 USER_MUTED on %s', async (_n, run) => {
    answer(() =>
      json(403, {
        success: false,
        error: SENTENCE[mutedBy ?? ''] ?? 'The host has muted you in this room.',
        errorCode: 'USER_MUTED',
        reasonCode: 'muted',
        ...(mutedBy && { mutedBy }),
      })
    )
    const result = await run()
    expect(result.success).toBe(false)
    expect(lockFor(result.errorCode, result.error, result.reasonCode, result.mutedBy)?.state).toBe(state)
  })
})

it('a mutedBy that is not a string is not carried', async () => {
  answer(() => json(403, { success: false, error: 'x', errorCode: 'USER_MUTED', mutedBy: { id: 'u9' } }))
  const result = await apiClient.sendChatMessage('g1', 'hi')
  expect(result.mutedBy).toBeUndefined()
  expect(lockFor(result.errorCode, result.error, result.reasonCode, result.mutedBy)?.state).toBe('muted')
})
