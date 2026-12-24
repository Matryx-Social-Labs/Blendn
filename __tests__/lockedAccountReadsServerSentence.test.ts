/**
 * An account the server has locked is told why, in the server's own words (SCRUM-1462). The client has no reason of its own
 * for it (`lib/sessionEnd.ts`), so the refusal must reach the landing as "expired" WITH its sentence, which the landing then
 * shows ("a session end the server worded itself shows its own sentence", landingScreen.test.tsx), and never as the general
 * "You were signed out".
 *
 * Drives the real client with a scripted server. Needs no copy of the server's repository, so it always runs.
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
const { apiClient, TokenStorage } = require('../lib/apiClient') as typeof import('../lib/apiClient')
const { consumeSessionEnd } = require('../lib/sessionEvents') as typeof import('../lib/sessionEvents')
const { accountRefusalOf } = require('../lib/sessionEnd') as typeof import('../lib/sessionEnd')
/* eslint-enable @typescript-eslint/no-require-imports */

/** The server's answer, word for word: sent by `accountRefusal` in admin `lib/account-refusal.ts`; the sentence is `UNDER_18_ACCOUNT` in admin `lib/age.ts`. */
const LOCKED = {
  success: false,
  error: 'Blend’n is for people 18 and over. If your date of birth is wrong, write to grievance@blendn.app.',
  errorCode: 'FORBIDDEN',
  reasonCode: 'AGE_RESTRICTED',
}

it('a locked account reads the server’s sentence, not "You were signed out"', async () => {
  global.fetch = jest.fn(async () => new Response(JSON.stringify(LOCKED), { status: 403, headers: { 'content-type': 'application/json' } })) as typeof fetch
  await TokenStorage.setTokens('a1', 'r1')
  await new Promise((resolve) => setTimeout(resolve, 20))

  await apiClient.refreshSession()
  await new Promise((resolve) => setTimeout(resolve, 20))

  expect(await consumeSessionEnd()).toEqual({ reason: 'expired', sentence: LOCKED.error })
  // At sign-in it is no full-screen state either: the form shows the same sentence and stays.
  expect(accountRefusalOf(LOCKED)).toBeNull()
})
