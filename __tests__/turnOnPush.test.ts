/*
 * A yes to push never does nothing (SCRUM-1567, advisor pick B 2026-11-29). Every yes goes through `turnOnPush`: the
 * four asks' "Turn on notifications" (RSVP, like, check-in, crew) and the Settings switch.
 *
 * What Android 13+ reports (expo-notifications 57 `NotificationPermissionsModule`, expo-modules-core `PermissionsService`):
 * never asked → denied, canAskAgain true; after one "Don't allow" → denied, true; after two → denied, false. Expo learns
 * "for good" only when it asks, and keeps it with the app's data. Once that record is gone (app data cleared), a phone that
 * refused for good reads as never asked, the ask shows, and the phone answers the request with no dialog: the hold's state
 * (`pm revoke` + `user-set|user-fixed`). The app's own "this install asked the phone" flag goes with the same data, so
 * "refused for good, and never asked by this install" is that state: the "Notifications are off" sheet says so and opens
 * Settings. Refused for good after this install asked before is the person's own second "Don't allow": it stands.
 *
 * Negative controls: `turnOnPush` as today's yes (clear the no, then `initializePushNotifications()`, on Android too)
 * fails the hold's state, both "Don't allow" tests and the flag's order; showing the sheet without the flag (option C)
 * fails "the person's second Don't allow"; writing the flag after the request fails "a request cut off mid-dialog".
 */
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Platform } from 'react-native'

const mockPerm = jest.fn()
const mockRequest = jest.fn()
jest.mock('expo-notifications', () => ({ getPermissionsAsync: () => mockPerm(), requestPermissionsAsync: () => mockRequest() }))
jest.mock('../lib/notifications', () => ({ initializePushNotifications: jest.fn(async () => null) }))
jest.mock('../lib/pushDecline', () => ({
  clearPushDeclined: jest.fn(async () => {}),
  markPushDeclined: jest.fn(async () => {}),
  hasDeclinedPush: jest.fn(async () => false),
}))
jest.mock('../lib/sheet', () => ({ showSheet: jest.fn() }))
jest.mock('../lib/logger', () => ({ Logger: { warn: jest.fn(), info: jest.fn(), debug: jest.fn(), error: jest.fn() } }))

/* eslint-disable import/first */
import { mayAskForPush, turnOnPush } from '../lib/crewPushAsk'
import { Logger } from '../lib/logger'
import { initializePushNotifications } from '../lib/notifications'
import { clearPushDeclined, markPushDeclined } from '../lib/pushDecline'
import { forgetPushPermission } from '../lib/pushStatus'
import { PUSH_BLOCKED_SHEET } from '../lib/settingsSheets'
import { showSheet } from '../lib/sheet'
/* eslint-enable import/first */

const setOs = (os: 'ios' | 'android') => Object.defineProperty(Platform, 'OS', { get: () => os, configurable: true })
const NEVER_ASKED = { status: 'denied', canAskAgain: true, granted: false }
const REFUSED_FOR_GOOD = { status: 'denied', canAskAgain: false, granted: false }
const ALLOWED = { status: 'granted', canAskAgain: true, granted: true }
const OS_ASKED = 'blendn.push.osAsked'

beforeEach(async () => {
  jest.clearAllMocks()
  forgetPushPermission()
  await AsyncStorage.clear()
  setOs('android')
})
afterAll(() => setOs('ios'))

describe('Android', () => {
  it('the hold’s state: refused for good, and this install never asked → the "Notifications are off" sheet', async () => {
    mockPerm.mockResolvedValue(NEVER_ASKED)
    // The record of the refusal went with the app's data: before the request it reads as never asked.
    expect(await mayAskForPush()).toBe(true)
    mockRequest.mockResolvedValue(REFUSED_FOR_GOOD)

    await turnOnPush('me')

    expect(clearPushDeclined).toHaveBeenCalledWith('me')
    expect(mockRequest).toHaveBeenCalledTimes(1)
    expect(showSheet).toHaveBeenCalledWith(PUSH_BLOCKED_SHEET)
    expect(initializePushNotifications).not.toHaveBeenCalled()
    // Its Not now is not a no to the app: it records nothing.
    expect(markPushDeclined).not.toHaveBeenCalled()
    // And the phone's no is known now: no moment asks again.
    expect(await mayAskForPush()).toBe(false)
  })

  it('Allow registers the token; no sheet', async () => {
    mockRequest.mockResolvedValue(ALLOWED)
    await turnOnPush('me')
    expect(initializePushNotifications).toHaveBeenCalledTimes(1)
    expect(showSheet).not.toHaveBeenCalled()
  })

  it('a first "Don\'t allow" is the person’s answer: no sheet, and no second dialog', async () => {
    mockRequest.mockResolvedValue(NEVER_ASKED)
    await turnOnPush('me')
    expect(mockRequest).toHaveBeenCalledTimes(1)
    expect(initializePushNotifications).not.toHaveBeenCalled()
    expect(showSheet).not.toHaveBeenCalled()
  })

  it('the person’s second "Don\'t allow" (this install asked before) stands: no sheet', async () => {
    await AsyncStorage.setItem(OS_ASKED, '1')
    mockRequest.mockResolvedValue(REFUSED_FOR_GOOD)
    await turnOnPush('me')
    expect(showSheet).not.toHaveBeenCalled()
    expect(initializePushNotifications).not.toHaveBeenCalled()
  })

  it('a request cut off mid-dialog counts as asked: the flag is written before the request', async () => {
    mockRequest.mockImplementation(async () => {
      expect(await AsyncStorage.getItem(OS_ASKED)).toBe('1')
      return NEVER_ASKED
    })
    await turnOnPush('me')
    expect(mockRequest).toHaveBeenCalledTimes(1)
  })
})

describe('Android, when something fails', () => {
  it('a request that throws registers as before (it asks the phone itself), and says why in the log', async () => {
    mockRequest.mockRejectedValue(new Error('no activity'))
    await turnOnPush('me')
    expect(initializePushNotifications).toHaveBeenCalledTimes(1)
    expect(showSheet).not.toHaveBeenCalled()
    expect(Logger.warn).toHaveBeenCalledWith('notifications', expect.stringMatching(/request failed/), expect.anything())
  })

  it('an unreadable flag reads as asked: no sheet on a guess', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('storage'))
    mockRequest.mockResolvedValue(REFUSED_FOR_GOOD)
    await turnOnPush('me')
    expect(showSheet).not.toHaveBeenCalled()
  })
})

describe('iOS is unchanged', () => {
  it('a yes clears the no and registers, which asks the phone; nothing else', async () => {
    setOs('ios')
    mockRequest.mockResolvedValue(REFUSED_FOR_GOOD)
    await turnOnPush('me')
    expect(clearPushDeclined).toHaveBeenCalledWith('me')
    expect(initializePushNotifications).toHaveBeenCalledTimes(1)
    expect(initializePushNotifications).toHaveBeenCalledWith()
    expect(mockRequest).not.toHaveBeenCalled()
    expect(showSheet).not.toHaveBeenCalled()
    expect(await AsyncStorage.getItem(OS_ASKED)).toBeNull()
  })
})
