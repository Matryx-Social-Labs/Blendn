/**
 * A refresh belongs to the session it was started for (SCRUM-1676). Once that session is over, a refusal that is still on
 * its way counts as no answer: the session in place keeps its tokens, and the reason in that refusal is not kept.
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
const refusedWithReason = () => json(403, { success: false, error: 'This account has been suspended.' })

/** Every access token is refused, so each request asks for a refresh. The refreshes are answered in order. */
function server(...answers: (() => Response | Promise<Response>)[]) {
  global.fetch = jest.fn(async (input: RequestInfo | URL) =>
    String(input).endsWith('/api/mobile/auth/refresh') ? answers.shift()!() : json(401, { success: false, error: 'Unauthorized' })
  ) as typeof fetch
}
/** An answer that waits to be let through. */
function held<T>(answer: () => T) {
  let land!: () => void
  const promise = new Promise<T>((resolve) => { land = () => resolve(answer()) })
  return { land, promise }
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
async function expectItStands() {
  await settle()
  expect(await TokenStorage.getAccessToken()).toBe('b1')
  expect(await TokenStorage.getRefreshToken()).toBe('r9')
  expect(signedOut).not.toHaveBeenCalled()
}

it('a refusal that lands late, with a request still waiting for it, leaves the session in place alone', async () => {
  const late = held(refused)
  server(() => late.promise)
  const waiting = apiClient.getSession()
  await settle()
  await anotherSession()

  late.land()

  expect((await waiting).success).toBe(false)
  await expectItStands()
})

it('a caller that joined the refresh of an ended session is told "no answer", not "refused"', async () => {
  const late = held(refused)
  server(() => late.promise)
  void apiClient.refreshSession()
  await settle()
  await anotherSession()
  const joined = apiClient.refreshSessionOutcome()

  late.land()

  expect(await joined).toBe('failed')
  await expectItStands()
})

it('a stored token read that comes back empty late does the same: the session in place stands', async () => {
  const late = held(() => null)
  jest.spyOn(TokenStorage, 'refreshTokenOrUnknown').mockReturnValueOnce(late.promise)
  server()
  const waiting = apiClient.getSession()
  await settle()
  await anotherSession()

  late.land()

  expect((await waiting).success).toBe(false)
  await expectItStands()
})

it('a stored token read that lands late is not used: nothing is refreshed with the token of the session in place', async () => {
  const late = held(() => 'r9')
  jest.spyOn(TokenStorage, 'refreshTokenOrUnknown').mockReturnValueOnce(late.promise)
  server(() => json(200, { success: true, data: { accessToken: 'b2', refreshToken: 'r10' } }))
  const waiting = apiClient.getSession()
  await settle()
  await anotherSession()

  late.land()

  expect((await waiting).success).toBe(false)
  expect((fetch as jest.Mock).mock.calls.filter(([url]) => String(url).endsWith('/api/mobile/auth/refresh'))).toEqual([])
  await expectItStands()
})

it('the reason in a late refusal is not given when the session in place ends', async () => {
  const late = held(refusedWithReason)
  server(() => late.promise, refused)
  const old = apiClient.refreshSession()
  await settle()
  await anotherSession()
  late.land()
  await old

  await apiClient.getSession()
  await settle()

  expect(await consumeSessionEnd()).toEqual({ reason: 'expired', sentence: undefined })
})

it('negative control: a refusal of the session’s own refresh still ends it, once, with its reason', async () => {
  server(refusedWithReason)

  await apiClient.getSession()
  await settle()

  expect(await TokenStorage.getRefreshToken()).toBeNull()
  expect(signedOut).toHaveBeenCalledTimes(1)
  expect((await consumeSessionEnd())?.sentence).toBe('This account has been suspended.')
})
