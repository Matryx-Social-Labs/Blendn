/**
 * The socket judges the access token by the server's clock, as an API request does (SCRUM-1678). By the phone's own clock, a
 * phone running fast reads the token it was just given as out of date, and renews the session on every connection attempt.
 *
 * Drives the real socket client and the real API client: only `io` and the server's answers are scripted.
 */
import type { AuthPayload } from '../lib/socketAuth'

/** What the socket client gave `io`: run once per connection attempt, as socket.io does. */
let mockAuth: (cb: (payload: AuthPayload) => void) => void
jest.mock('socket.io-client', () => ({
  io: (_url: string, options: { auth: typeof mockAuth }) => {
    mockAuth = options.auth
    return {
      on: jest.fn(),
      disconnect: jest.fn(),
      removeAllListeners: jest.fn(),
      io: { on: jest.fn(), removeAllListeners: jest.fn() },
    }
  },
}))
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
jest.mock('../lib/sentry', () => ({ Sentry: { captureMessage: jest.fn() } }))

const MINUTE = 60_000
/** The server's time. The phone's is set per test. */
const SERVER = Date.UTC(2026, 11, 22, 12, 0, 0)

const base64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
/** A token that runs out this long after the server's now. */
const tokenFor = (ms: number) => `${base64url({ alg: 'HS256' })}.${base64url({ exp: (SERVER + ms) / 1000 })}.signature`
const RENEWED = tokenFor(15 * MINUTE)

let apiClient: typeof import('../lib/apiClient').apiClient
let noteServerDate: typeof import('../lib/serverClock').noteServerDate
let renewals: number

/** The app just opened on a phone whose clock is off by this much, with a stored token, and its socket built. */
async function open(phoneAhead: number, tokenLeft: number) {
  jest.useFakeTimers({ now: SERVER + phoneAhead, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] })
  mockSecure.clear()
  renewals = 0
  global.fetch = jest.fn(async () => {
    renewals += 1
    return new Response(JSON.stringify({ success: true, data: { accessToken: RENEWED, refreshToken: 'r2' } }), {
      status: 200,
      headers: { 'content-type': 'application/json', date: new Date(SERVER).toUTCString() },
    })
  }) as typeof fetch

  let client!: typeof import('../lib/apiClient')
  let socket!: typeof import('../lib/socketClient')
  jest.isolateModules(() => {
    /* eslint-disable @typescript-eslint/no-require-imports */
    client = require('../lib/apiClient')
    socket = require('../lib/socketClient')
    noteServerDate = require('../lib/serverClock').noteServerDate
    /* eslint-enable @typescript-eslint/no-require-imports */
  })
  apiClient = client.apiClient
  await client.TokenStorage.setTokens(tokenFor(tokenLeft), 'r1')
  void socket.connect()
  await new Promise(setImmediate)
}

/** One connection attempt: what the server is handed. */
const attempt = () => new Promise<AuthPayload>((resolve) => mockAuth(resolve))

beforeAll(() => {
  process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.test'
})
afterEach(() => {
  jest.clearAllTimers()
  jest.useRealTimers()
})

it('a phone running fast: a fresh token is sent as it is, once the server has told the time', async () => {
  await open(20 * MINUTE, 14 * MINUTE)
  noteServerDate(new Date(SERVER).toUTCString())

  expect(await attempt()).toEqual({ token: tokenFor(14 * MINUTE) })
  expect(renewals).toBe(0)
})

it('a phone running slow: a token the server reads as run out is renewed first', async () => {
  await open(-20 * MINUTE, -MINUTE)
  noteServerDate(new Date(SERVER).toUTCString())

  expect(await attempt()).toEqual({ token: RENEWED })
  expect(renewals).toBe(1)
})

it('the launch on a phone running fast: the socket does not renew the token the launch has just been given', async () => {
  await open(20 * MINUTE, -MINUTE)
  await apiClient.refreshSession()
  expect(renewals).toBe(1)

  expect(await attempt()).toEqual({ token: RENEWED })
  expect(renewals).toBe(1)
})

it('reconnects on a phone running fast: at most one renewal, however many attempts', async () => {
  // Before any answer the phone's own clock is all there is, so the first attempt may renew. Its answer tells the time.
  await open(20 * MINUTE, 14 * MINUTE)

  await attempt()
  await attempt()
  await attempt()

  expect(renewals).toBe(1)
})
