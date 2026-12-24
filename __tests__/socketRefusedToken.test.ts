/**
 * The server refuses the socket's token (SCRUM-1679). socket.io-client does not try again after a refusal, so chat stayed
 * down until the next return to the app. The client asks for one renewal and connects once more; after that it waits, as before.
 *
 * Drives the real socket client and the real API client: only `io` and the server's answers are scripted.
 */
import type { AuthPayload } from '../lib/socketAuth'

type Handler = (...args: unknown[]) => void
interface ScriptedSocket {
  auth: (cb: (payload: AuthPayload) => void) => void
  fire: (event: string, ...args: unknown[]) => void
}
/** Every socket the client built, oldest first. */
let mockSockets: ScriptedSocket[] = []
jest.mock('socket.io-client', () => ({
  io: (_url: string, options: Pick<ScriptedSocket, 'auth'>) => {
    let handlers: [string, Handler][] = []
    const socket = {
      connected: false,
      on: (event: string, fn: Handler) => void (handlers = [...handlers, [event, fn]]),
      removeAllListeners: () => void (handlers = []),
      disconnect: () => void (socket.connected = false),
      emit: jest.fn(),
      io: { on: jest.fn(), removeAllListeners: jest.fn() },
      auth: options.auth,
      fire: (event: string, ...args: unknown[]) => {
        socket.connected = event === 'connect'
        handlers.filter(([name]) => name === event).forEach(([, fn]) => fn(...args))
      },
    }
    mockSockets = [...mockSockets, socket]
    return socket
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
jest.mock('../lib/sentry', () => ({ Sentry: { captureMessage: jest.fn(), captureException: jest.fn() } }))

const base64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
/** A token that looks good for another 14 minutes, so nothing renews it before it is sent. */
const goodToken = (name: string) => `${base64url({ alg: 'HS256' })}.${base64url({ sub: name, exp: Date.now() / 1000 + 14 * 60 })}.signature`

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const tokenRefused = () => new Error('Invalid or expired token')
const networkError = () => Object.assign(new Error('websocket error'), { type: 'TransportError' })

let client: typeof import('../lib/apiClient')
let socketClient: typeof import('../lib/socketClient')
let answerRenewal: () => Response | Promise<Response>
let renewals: number
let renewedToken: string

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise(setImmediate)
}
const newest = () => mockSockets[mockSockets.length - 1]
/** What the newest socket hands the server when it opens. */
const tokenSent = () => new Promise<string | null>((resolve) => newest().auth(({ token }) => resolve(token)))
async function refuse(error: Error) {
  newest().fire('connect_error', error)
  await settle()
}
/** Holds the renewal's answer. Call what it returns to let it through. */
function holdRenewal() {
  const answer = answerRenewal
  let land!: () => void
  answerRenewal = () => new Promise((resolve) => { land = () => resolve(answer() as Response) })
  return async () => {
    land()
    await settle()
  }
}

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'Date'] })
  process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.test'
  mockSecure.clear()
  mockSockets = []
  renewals = 0
  renewedToken = goodToken('renewed')
  answerRenewal = () => json(200, { success: true, data: { accessToken: renewedToken, refreshToken: 'r2' } })
  global.fetch = jest.fn(async () => {
    renewals += 1
    return answerRenewal()
  }) as typeof fetch
  jest.isolateModules(() => {
    /* eslint-disable @typescript-eslint/no-require-imports */
    client = require('../lib/apiClient')
    socketClient = require('../lib/socketClient')
    /* eslint-enable @typescript-eslint/no-require-imports */
  })
  await client.TokenStorage.setTokens(goodToken('first'), 'r1')
  void socketClient.connect()
  await settle()
  expect(mockSockets).toHaveLength(1)
})
afterEach(() => {
  jest.clearAllTimers()
  jest.useRealTimers()
})

it.each([
  ['it has run out', 'Invalid or expired token'],
  ['it is from before the phones were signed out', 'Authentication required'],
])('a refused token is renewed once, and the app connects again with the new one: %s', async (_why, sentence) => {
  await refuse(new Error(sentence))

  expect(renewals).toBe(1)
  expect(mockSockets).toHaveLength(2)
  expect(await tokenSent()).toBe(renewedToken)
  newest().fire('connect')
  expect(socketClient.getConnectionStatus().connected).toBe(true)
})

it('refused again with the new token: no second renewal, no third connection', async () => {
  await refuse(tokenRefused())
  await refuse(tokenRefused())

  expect(renewals).toBe(1)
  expect(mockSockets).toHaveLength(2)
  expect(socketClient.getConnectionStatus().state).toBe('disconnected')
})

it('let in after the renewal, and refused another time later: that refusal has its own renewal', async () => {
  await refuse(tokenRefused())
  newest().fire('connect')
  await refuse(tokenRefused())

  expect(renewals).toBe(2)
  expect(mockSockets).toHaveLength(3)
})

it('the renewal gets no answer: the session stays, and nothing connects', async () => {
  answerRenewal = () => json(503, { success: false, error: 'Unavailable' })

  await refuse(tokenRefused())

  expect(renewals).toBe(1)
  expect(mockSockets).toHaveLength(1)
  expect(await client.TokenStorage.getRefreshToken()).toBe('r1')
})

it('the renewal is refused with a named reason: the session ends, and nothing connects', async () => {
  answerRenewal = () => json(401, { success: false, error: 'Invalid or expired refresh token', reasonCode: 'PASSWORD_RESET' })

  await refuse(tokenRefused())

  expect(renewals).toBe(1)
  expect(mockSockets).toHaveLength(1)
  expect(await client.TokenStorage.getRefreshToken()).toBeNull()
})

it('disconnected while the renewal is out: its answer does not connect again', async () => {
  const land = holdRenewal()
  await refuse(tokenRefused())
  expect(renewals).toBe(1)

  socketClient.disconnect()
  await land()

  expect(mockSockets).toHaveLength(1)
})

it('dialled again while the renewal is out: its answer does not replace that connection, which retries by itself', async () => {
  const land = holdRenewal()
  await refuse(tokenRefused())
  void socketClient.connect()
  await settle()
  await refuse(networkError())
  expect(mockSockets).toHaveLength(2)

  await land()

  expect(mockSockets).toHaveLength(2)
})

it.each([
  ['the server could not check', () => new Error('Authentication failed')],
  ['the network', networkError],
  ['the account is suspended', () => Object.assign(new Error('Authentication required'), { data: { code: 'ACCOUNT_SUSPENDED' } })],
])('negative control: a refusal that is not about the token asks for no renewal: %s', async (_why, error) => {
  await refuse(error())

  expect(renewals).toBe(0)
  expect(mockSockets).toHaveLength(1)
})
