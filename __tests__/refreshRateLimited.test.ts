/**
 * A 429 on the token refresh means "later", not "no" (SCRUM-1672). The app read it as a refused token: both tokens were
 * dropped and the person was sent to the entry screen in the middle of an event. The session is kept, nothing asks again
 * before the server's wait is over, and then the app asks by itself.
 *
 * The same for every answer that is not the server's own refusal (SCRUM-1767, the last block).
 *
 * Drives the real client and the real auth state, with a scripted server, token storage in memory and a clock the test moves.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
}))
const mockSecure = new Map<string, string>()
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockSecure.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockSecure.set(k, v),
  deleteItemAsync: async (k: string) => void mockSecure.delete(k),
}))
jest.mock('react-native', () => ({ Platform: { OS: 'ios' }, AppState: { addEventListener: () => ({ remove: () => {} }) } }))
jest.mock('../lib/appVersion', () => ({ appVersionNumber: () => '1.0.0', appBuildNumber: () => null }))
jest.mock('../lib/logger', () => ({ Logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } }))
jest.mock('@sentry/react-native', () => ({ setUser: jest.fn() }))
jest.mock('../lib/notifications', () => ({}))
jest.mock('../lib/socketClient', () => ({ socketClient: { disconnect: jest.fn() } }))
jest.mock('../lib/goLive', () => ({ clearLiveSession: jest.fn() }))
jest.mock('../lib/purchases', () => ({ syncPurchasesUser: jest.fn(async () => {}) }))

process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.test'
/* eslint-disable @typescript-eslint/no-require-imports */
const { apiClient, nextSession, TokenStorage } = require('../lib/apiClient') as typeof import('../lib/apiClient')
const { getCurrentUser, signInWithEmail } = require('../lib/useAuth') as typeof import('../lib/useAuth')
const { consumeSessionEnd, subscribeSessionExpired } = require('../lib/sessionEvents') as typeof import('../lib/sessionEvents')
const { Logger } = require('../lib/logger') as typeof import('../lib/logger')
/* eslint-enable @typescript-eslint/no-require-imports */

const user = { id: 'u1', email: 'a@b.c', name: 'Sam', image: null, emailVerified: null, createdAt: '2026-01-01', signInMethod: 'password', profile: null }
const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })

/** The server's own 429: the wait is in the body, the header, both or neither. */
const limited = (wait: Record<string, unknown>, headers: Record<string, string> = {}) => () =>
  json(429, { success: false, error: 'Too many requests', errorCode: 'RATE_LIMITED', ...wait }, headers)
const renewed = () => json(200, { success: true, data: { accessToken: 'a2', refreshToken: 'r2' } })
const unwell = () => json(503, { success: false, error: 'Service unavailable' })
const refused = () => json(401, { success: false, error: 'Invalid or expired refresh token', errorCode: 'UNAUTHORIZED' })
/** An answer that is not the server's JSON. */
const page = (status: number) => () => new Response('<html></html>', { status, headers: { 'content-type': 'text/html' } })

/** The refresh token each refresh was asked with, in order. */
let asked: string[]
/** Accepts only the renewed access token. The refreshes are answered in order, the last answer for good. */
function server(...answers: (() => Response | Promise<Response>)[]) {
  asked = []
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).endsWith('/api/mobile/auth/refresh')) {
      asked.push((JSON.parse(String(init?.body)) as { refreshToken: string }).refreshToken)
      return answers[Math.min(asked.length, answers.length) - 1]()
    }
    const auth = (init?.headers as Record<string, string> | undefined)?.Authorization
    return auth === 'Bearer a2'
      ? json(200, { success: true, data: user })
      : json(401, { success: false, error: 'Unauthorized', errorCode: 'UNAUTHORIZED' })
  }) as typeof fetch
}

const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms)
/** The same in small steps: each retry is set only once the answer before it has been read. */
const passInSteps = async (seconds: number) => {
  for (let i = 0; i < seconds * 10; i += 1) await pass(100)
}
/** Nothing is asked just before the wait is over; just after it, the app has asked by itself. */
async function expectAskedAgainAfter(seconds: number) {
  await pass(seconds * 1000 - 100)
  expect(asked).toHaveLength(1)
  await pass(2_100)
  expect(asked).toHaveLength(2)
}

const signedOut = jest.fn()
let unsubscribe: () => void

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] })
  mockSecure.clear()
  nextSession()
  jest.spyOn(apiClient, 'signInWithEmail').mockResolvedValue({ success: true, data: { user, accessToken: 'a1', refreshToken: 'r1' } } as never)
  await signInWithEmail('a@b.c', 'pw')
  await TokenStorage.setTokens('a1', 'r1')
  signedOut.mockClear()
  unsubscribe = subscribeSessionExpired(signedOut)
})
afterEach(() => {
  unsubscribe()
  jest.clearAllTimers()
  jest.useRealTimers()
})

// First in the file: before SCRUM-1672 the count of retries went from one test into the next, and these start from none.
describe('the retries a failed refresh leaves', () => {
  it('a request that fails while the last retry is pending does not cancel it', async () => {
    server(unwell)
    await apiClient.getSession()
    await passInSteps(8)
    expect(asked).toHaveLength(3)

    await apiClient.refreshSession()
    expect(asked).toHaveLength(4)
    await passInSteps(10)

    expect(asked).toHaveLength(5)
  })

  it('a new session starts with its retries unspent', async () => {
    server(unwell)
    await apiClient.getSession()
    await passInSteps(8)
    expect(asked).toEqual(['r1', 'r1', 'r1'])
    nextSession()
    await TokenStorage.setTokens('b1', 'r9')

    await apiClient.refreshSession()
    await passInSteps(3)

    expect(asked.slice(3)).toEqual(['r9', 'r9'])
  })
})

describe('a refresh the server limits is "later", not "no" (SCRUM-1672)', () => {
  it('a 429 keeps both tokens, and nobody is told they were signed out', async () => {
    server(limited({ retryAfter: 30 }))

    const result = await apiClient.getSession()
    await pass(20)

    expect(result.success).toBe(false)
    expect(await TokenStorage.getAccessToken()).toBe('a1')
    expect(await TokenStorage.getRefreshToken()).toBe('r1')
    expect(signedOut).not.toHaveBeenCalled()
    expect(await getCurrentUser()).not.toBeNull()
    expect(await consumeSessionEnd()).toBeNull()
  })

  it('the next try after the wait sends the same refresh token, and the session goes on', async () => {
    server(limited({ retryAfter: 30 }), renewed)
    await apiClient.getSession()
    await pass(30_000)

    const result = await apiClient.getSession()

    expect(result.success).toBe(true)
    expect(asked).toEqual(['r1', 'r1'])
    expect(await TokenStorage.getRefreshToken()).toBe('r2')
    // The background retry is not needed any more: it would rotate the new token for nothing.
    await pass(60_000)
    expect(asked).toHaveLength(2)
  })

  it('asks again by itself when the wait in the body is over, and not before', async () => {
    server(limited({ retryAfter: 30 }), renewed)
    await apiClient.getSession()

    await expectAskedAgainAfter(30)

    expect((await apiClient.getSession()).success).toBe(true)
    expect(await TokenStorage.getRefreshToken()).toBe('r2')
  })

  it('reads the wait from Retry-After when the body names none', async () => {
    server(limited({}, { 'Retry-After': '45' }), renewed)
    await apiClient.getSession()

    await expectAskedAgainAfter(45)
  })

  it('the wait in the body wins over the header when both are sent', async () => {
    server(limited({ retryAfter: 90 }, { 'Retry-After': '45' }), renewed)
    await apiClient.getSession()

    await expectAskedAgainAfter(90)
  })

  it('during the wait a request, the launch and the socket are all answered without asking the server', async () => {
    server(limited({ retryAfter: 120 }))
    await apiClient.getSession()
    // Past the client's own retries and past the launch path's own cooldown: only the server's wait is left to hold them.
    await pass(100_000)

    expect((await apiClient.getSession()).success).toBe(false)
    expect(await apiClient.refreshSessionOutcome()).toBe('failed')
    expect(await apiClient.refreshSession()).toBe(false)

    expect(asked).toHaveLength(1)
    expect(await TokenStorage.getRefreshToken()).toBe('r1')
  })

  it.each<[string, Record<string, unknown>, number]>([
    ['missing: a minute', {}, 60],
    ['not a number: a minute', { retryAfter: 'soon' }, 60],
    ['below zero: a minute', { retryAfter: -5 }, 60],
    ['absurdly long: a quarter of an hour', { retryAfter: 1e12 }, 900],
  ])('a wait that is %s', async (_, wait, seconds) => {
    server(limited(wait), renewed)
    await apiClient.getSession()

    await expectAskedAgainAfter(seconds)
  })
})

describe('what a limited refresh does not change', () => {
  it('negative control: a 401 still ends the session, both tokens gone, the app told once', async () => {
    server(refused)

    await apiClient.getSession()
    await pass(20)

    expect(await TokenStorage.getAccessToken()).toBeNull()
    expect(await TokenStorage.getRefreshToken()).toBeNull()
    expect(signedOut).toHaveBeenCalledTimes(1)
    expect(await getCurrentUser()).toBeNull()
    expect((await consumeSessionEnd())?.reason).toBe('expired')
  })

  it('a new sign-in is not held by the last session’s wait', async () => {
    server(limited({ retryAfter: 600 }), renewed)
    await apiClient.getSession()
    await pass(20)
    nextSession()
    await TokenStorage.setTokens('b1', 'r9')

    const result = await apiClient.getSession()

    expect(result.success).toBe(true)
    expect(asked).toEqual(['r1', 'r9'])
  })

  it('nor by a 429 that was still on its way when the last session ended', async () => {
    let land!: () => void
    const late = () => new Promise<Response>((resolve) => { land = () => resolve(limited({ retryAfter: 600 })()) })
    server(late, renewed)
    const old = apiClient.refreshSessionOutcome()
    await pass(20)
    nextSession()
    await TokenStorage.setTokens('b1', 'r9')
    land()
    expect(await old).toBe('failed')

    // No retry of the old session's asks with the new one's token.
    await passInSteps(3)
    expect(asked).toEqual(['r1'])
    // And the new one may ask at once: no wait, no cooldown.
    expect(await apiClient.refreshSessionOutcome()).toBe('ok')
    expect(asked).toEqual(['r1', 'r9'])
  })

  it('the last session’s retry does not ask with the new session’s token', async () => {
    server(limited({ retryAfter: 30 }), renewed)
    await apiClient.getSession()
    await pass(20)
    nextSession()
    await TokenStorage.setTokens('b1', 'r9')

    await pass(60_000)

    expect(asked).toEqual(['r1'])
  })
})

describe('only the server’s own refusal ends a session (SCRUM-1767)', () => {
  it.each<[string, number, () => Response]>([
    ['a 302', 302, page(302)],
    ['a 400', 400, () => json(400, { success: false, error: 'Validation failed', errorCode: 'VALIDATION_FAILED' })],
    ['a 404', 404, page(404)],
    ['a 426', 426, () => json(426, { success: false, error: 'Update Blend’n', errorCode: 'UPDATE_REQUIRED' })],
    ['a 401 that is not the server’s JSON', 401, page(401)],
    ['a 401 in JSON without the server’s envelope', 401, () => json(401, { error: 'Unauthorized' })],
    ['a 403 that is not the server’s JSON', 403, page(403)],
    ['a 200 that is not the server’s JSON', 200, page(200)],
    ['a 200 without a token pair', 200, () => json(200, { success: true })],
    ['a 200 with half a token pair', 200, () => json(200, { success: true, data: { accessToken: 'a2' } })],
  ])('%s keeps both tokens and is asked again', async (_, status, answer) => {
    server(answer, renewed)

    const result = await apiClient.getSession()
    await pass(20)

    expect(result.success).toBe(false)
    expect(await TokenStorage.getAccessToken()).toBe('a1')
    expect(await TokenStorage.getRefreshToken()).toBe('r1')
    expect(signedOut).not.toHaveBeenCalled()
    expect(await getCurrentUser()).not.toBeNull()
    expect(await consumeSessionEnd()).toBeNull()
    expect(Logger.error).toHaveBeenCalledWith('api', 'refresh:kept', { status })

    await passInSteps(3)
    expect(asked).toEqual(['r1', 'r1'])
    expect(await TokenStorage.getRefreshToken()).toBe('r2')
  })

  it.each<[string, () => Response, { reason: string; sentence?: string }]>([
    [
      'a 401 (a password reset)',
      () => json(401, { success: false, error: 'Invalid or expired refresh token', errorCode: 'PASSWORD_RESET', reasonCode: 'PASSWORD_RESET' }),
      { reason: 'reset' },
    ],
    [
      'a 403 (suspended)',
      () => json(403, { success: false, error: 'This account has been suspended.', errorCode: 'FORBIDDEN', reasonCode: 'ACCOUNT_SUSPENDED' }),
      { reason: 'suspended', sentence: 'This account has been suspended.' },
    ],
    [
      'a 403 whose reason has no screen of its own (the age limit)',
      () => json(403, { success: false, error: 'You need to be 18 or older.', errorCode: 'FORBIDDEN', reasonCode: 'AGE_RESTRICTED' }),
      { reason: 'expired', sentence: 'You need to be 18 or older.' },
    ],
  ])('negative control: %s in the server’s envelope signs out, with its reason', async (_, answer, end) => {
    server(answer)

    await apiClient.getSession()
    await pass(20)

    expect(await TokenStorage.getAccessToken()).toBeNull()
    expect(await TokenStorage.getRefreshToken()).toBeNull()
    expect(signedOut).toHaveBeenCalled()
    expect(await consumeSessionEnd()).toEqual(end)
  })
})
