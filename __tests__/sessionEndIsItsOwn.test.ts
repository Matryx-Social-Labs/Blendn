/**
 * The end of a session, and the reason kept for it, belong to that session only (SCRUM-1697).
 *
 * Drives the real client with a scripted server and token storage in memory.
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

process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.test'
/* eslint-disable @typescript-eslint/no-require-imports */
const { apiClient, nextSession, TokenStorage } = require('../lib/apiClient') as typeof import('../lib/apiClient')
const { consumeSessionEnd, subscribeSessionExpired } = require('../lib/sessionEvents') as typeof import('../lib/sessionEvents')
/* eslint-enable @typescript-eslint/no-require-imports */

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const refused = () => json(401, { success: false, error: 'Invalid or expired refresh token', errorCode: 'UNAUTHORIZED' })
/** Refused with a sentence and no code: kept for the request that ends the session. */
const refusedWithSentence = () => json(403, { success: false, error: 'This account has been suspended.' })

/** Every access token is refused, so each request asks for a refresh. The refreshes are answered in order. */
function server(...answers: (() => Response)[]) {
  global.fetch = jest.fn(async (input: RequestInfo | URL) =>
    String(input).endsWith('/api/mobile/auth/refresh') ? answers.shift()!() : json(401, { success: false, error: 'Unauthorized' })
  ) as typeof fetch
}
/** The next clear of the stored tokens waits until it is let through. */
function slowClear() {
  let land!: () => void
  const clear = jest
    .spyOn(TokenStorage, 'clearAll')
    .mockReturnValueOnce(new Promise((resolve) => { land = () => resolve(true) }))
  return { clear, land }
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

const signedOut = jest.fn()
let unsubscribe: () => void

beforeEach(async () => {
  mockSecure.clear()
  nextSession()
  await TokenStorage.setTokens('a1', 'r1')
  await settle()
  signedOut.mockClear()
  unsubscribe = subscribeSessionExpired(signedOut)
})
afterEach(() => {
  unsubscribe()
  jest.restoreAllMocks()
})

/** The session in place ends and another starts, with its own tokens. */
async function anotherSession() {
  nextSession()
  await TokenStorage.setTokens('b1', 'r9')
}

it('a reason kept from one session is not given when the next one ends', async () => {
  server(refusedWithSentence, refused)
  await apiClient.refreshSession()
  await anotherSession()

  await apiClient.getSession()
  await settle()

  expect(await consumeSessionEnd()).toEqual({ reason: 'expired', sentence: undefined })
})

it('the end of a session that lands late leaves the session in place alone', async () => {
  const { clear, land } = slowClear()
  server(refused)
  const waiting = apiClient.getSession()
  await settle()
  expect(clear).toHaveBeenCalledTimes(1)
  await anotherSession()

  land()
  await waiting
  await settle()

  expect(signedOut).not.toHaveBeenCalled()
  expect(await consumeSessionEnd()).toBeNull()
  expect(await TokenStorage.getRefreshToken()).toBe('r9')
})

it('negative control: a slow end of the session in place still ends it, once, with its reason', async () => {
  const { land } = slowClear()
  server(refusedWithSentence)
  const waiting = apiClient.getSession()
  await settle()
  expect(signedOut).not.toHaveBeenCalled()

  land()
  await waiting
  await settle()

  expect(signedOut).toHaveBeenCalledTimes(1)
  expect((await consumeSessionEnd())?.sentence).toBe('This account has been suspended.')
})
