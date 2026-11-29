/** The in-context push ask (Flow 9 · 9.7): once per moment, only a phone that can still be asked, never after a no. */
const mockPerm = jest.fn()
const mockRequest = jest.fn()
jest.mock('expo-notifications', () => ({ getPermissionsAsync: () => mockPerm(), requestPermissionsAsync: () => mockRequest() }))
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
jest.mock('../lib/apiClient', () => ({ TokenStorage: { getUser: jest.fn(async () => ({ id: 'me' })) } }))
jest.mock('../lib/notifications', () => ({ initializePushNotifications: jest.fn(async () => 'token') }))
jest.mock('../lib/pushDecline', () => ({
  clearPushDeclined: jest.fn(async () => {}),
  markPushDeclined: jest.fn(async () => {}),
  hasDeclinedPush: jest.fn(async () => false),
}))
jest.mock('../lib/sheet', () => ({ showSheet: jest.fn(), isSheetOpen: jest.fn(() => false) }))
jest.mock('../lib/logger', () => ({ Logger: { warn: jest.fn() } }))

import AsyncStorage from '@react-native-async-storage/async-storage'
import { readFileSync } from 'fs'
import { join } from 'path'
import type { ReactElement } from 'react'
import { Platform } from 'react-native'

import { TokenStorage } from '../lib/apiClient'
import { initializePushNotifications } from '../lib/notifications'
import { ASK_COPY, askPushInContext, askSamples } from '../lib/pushAsk'
import { clearPushDeclined, hasDeclinedPush, markPushDeclined } from '../lib/pushDecline'
import { isSheetOpen, showSheet, type ActionSheet } from '../lib/sheet'
import { forgetPushPermission } from '../lib/pushStatus'
import { PUSH_BLOCKED_SHEET } from '../lib/settingsSheets'

beforeEach(async () => {
  // The permission is read once a session (RC drive D1): each test is a new one.
  forgetPushPermission()
  jest.clearAllMocks()
  await AsyncStorage.clear()
  ;(hasDeclinedPush as jest.Mock).mockReset().mockResolvedValue(false)
  ;(markPushDeclined as jest.Mock).mockReset().mockResolvedValue(undefined)
  ;(isSheetOpen as jest.Mock).mockReset().mockReturnValue(false)
  mockPerm.mockResolvedValue({ status: 'undetermined', canAskAgain: true })
})

const sheet = () => (showSheet as jest.Mock).mock.calls[0][0] as ActionSheet
type Sample = { title: string; body: string }
const samplesOf = (s: ActionSheet) => (s.art as ReactElement<{ samples: Sample[] }>).props.samples

describe('askPushInContext', () => {
  it('asks after a going RSVP in the frame’s words, and after a first wave in its own', async () => {
    expect(await askPushInContext('rsvp')).toBe(true)
    expect(sheet().title).toBe('Want a heads-up if the time or venue changes?')
    jest.clearAllMocks()
    expect(await askPushInContext('like')).toBe(true)
    expect(sheet().title).toBe('Want to know when you both wave?')
    expect(ASK_COPY.like.body).toMatch(/Nothing for a wave on its own/)
  })

  it('asks once per moment, whatever the answer', async () => {
    await askPushInContext('rsvp')
    expect(await askPushInContext('rsvp')).toBe(false)
    expect(showSheet).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['allowed', { status: 'granted', canAskAgain: true }],
    ['refused for good', { status: 'denied', canAskAgain: false }],
  ])('never asks a phone that is %s, and does not spend the moment on it', async (_n, perm) => {
    mockPerm.mockResolvedValue(perm)
    expect(await askPushInContext('rsvp')).toBe(false)
    expect(showSheet).not.toHaveBeenCalled()
    // The phone's answer changes (read again in a later session, or on the return from its Settings).
    forgetPushPermission()
    mockPerm.mockResolvedValue({ status: 'undetermined', canAskAgain: true })
    expect(await askPushInContext('rsvp')).toBe(true)
  })

  it('asks nobody who is signed out', async () => {
    ;(TokenStorage.getUser as jest.Mock).mockResolvedValueOnce(null)
    expect(await askPushInContext('rsvp')).toBe(false)
  })

  it('Continue clears a “maybe later” and registers (which asks the OS); Not now asks nothing', async () => {
    await askPushInContext('like')
    expect(initializePushNotifications).not.toHaveBeenCalled()
    ;(sheet().actions.find((a) => a.label === 'Turn on notifications') as { then: () => void }).then()
    await new Promise((r) => setImmediate(r))
    expect(clearPushDeclined).toHaveBeenCalledWith('me')
    expect(initializePushNotifications).toHaveBeenCalledTimes(1)
  })

  it('a no from onboarding (or anywhere) is a no: no RSVP ask, and the moment is not spent', async () => {
    ;(hasDeclinedPush as jest.Mock).mockResolvedValueOnce(true)
    expect(await askPushInContext('rsvp')).toBe(false)
    expect(showSheet).not.toHaveBeenCalled()
    expect(await askPushInContext('rsvp')).toBe(true)
  })

  it('Not now records the no, and a no at the RSVP means no like ask', async () => {
    const declined = new Set<string>()
    ;(markPushDeclined as jest.Mock).mockImplementation(async (id: string) => void declined.add(id))
    ;(hasDeclinedPush as jest.Mock).mockImplementation(async (id: string) => declined.has(id))
    await askPushInContext('rsvp')
    ;(sheet().actions.find((a) => a.label === 'Not now') as { then: () => void }).then()
    expect(markPushDeclined).toHaveBeenCalledWith('me')
    ;(showSheet as jest.Mock).mockClear()
    expect(await askPushInContext('like')).toBe(false)
    expect(showSheet).not.toHaveBeenCalled()
  })
})

/*
 * SCRUM-1006: the ask shows what it is for. A lock screen of three of our own sample notifications, personalised with the
 * event just RSVP'd to; the like moment leads with the match. A white "Turn on notifications", and "Not now" as text.
 */
describe('the lock-screen ask (SCRUM-1006)', () => {
  it('RSVP: the lock screen leads with the event just said yes to, then a wave back there, then the crew', async () => {
    expect(await askPushInContext('rsvp', 'Rooftop Sundowner')).toBe(true)
    expect(samplesOf(sheet())).toEqual([
      { title: 'Rooftop Sundowner', body: 'New time: 7 PM. Same place.' },
      { title: 'You both waved', body: 'Someone waved back at Rooftop Sundowner.' },
      { title: 'Your crew is heading out', body: '3 going tonight.' },
    ])
    // The picture replaces the bell well.
    expect(sheet().icon).toBeUndefined()
  })

  it('a wave leads with the mutual; without an event it names none', () => {
    expect(askSamples('like').map((s) => s.title)).toEqual(['You both waved', 'Your event', 'Your crew is heading out'])
    expect(askSamples('like')[0].body).toBe('Someone waved back.')
    expect(askSamples('rsvp', '   ')[0].title).toBe('Your event')
  })

  it('a lit "Turn on notifications" first (board C: strong is retired), "Not now" as text; the body is short enough to stay clear of them', async () => {
    await askPushInContext('rsvp', 'Rooftop Sundowner')
    expect(sheet().actions.map((a) => [a.label, a.variant])).toEqual([
      ['Turn on notifications', 'primary'],
      ['Not now', 'tertiary'],
    ])
    expect(sheet().title).toBe(ASK_COPY.rsvp.title)
    // Under a 300 pt picture, three lines of body at most on a 375 pt phone: it never reaches the buttons.
    Object.values(ASK_COPY).forEach(({ body }) => expect(body.length).toBeLessThanOrEqual(110))
  })

  // Pinned by source, as eventDetails-wired.test.ts pins this screen: it has no render harness.
  it('the event detail passes the event’s title to its RSVP ask', () => {
    const src = readFileSync(join(__dirname, '..', 'components/screens/EventDetailScreen.tsx'), 'utf8')
    expect(src).toContain("askPushInContext('rsvp', planned.title)")
  })
})

/*
 * SCRUM-1200 (pilot 2026-11-28: 2 of 5 checked-in guests had no push token, so the host's announcement missed them): the first
 * check-in asks too, once per account, even after an earlier soft Not now (memo step 3, advisor pick 2026-11-29). The phone's
 * own no stays final.
 */
describe('the ask at the first check-in (SCRUM-1200)', () => {
  it('asks a fresh account once, in the advisor’s words, the lock screen led by the host’s announcement', async () => {
    expect(await askPushInContext('checkin', 'Rooftop Sundowner')).toBe(true)
    expect(sheet().title).toBe('Want to hear from the host tonight?')
    expect(sheet().message).toBe('The host’s updates, a wave back, your crew walking in. Change it any time in Settings.')
    expect(sheet().hue).toBe('rose')
    expect(samplesOf(sheet())).toEqual([
      { title: '📢 Rooftop Sundowner', body: 'Last orders at 11. Cabs are at the gate.' },
      { title: 'You both waved', body: 'Someone waved back.' },
      { title: 'Your crew', body: 'Someone from your crew is here.' },
    ])
    // A second check-in does not ask again, whatever the first answer was.
    ;(showSheet as jest.Mock).mockClear()
    expect(await askPushInContext('checkin', 'Rooftop Sundowner')).toBe(false)
    expect(showSheet).not.toHaveBeenCalled()
  })

  it('asks even after an earlier soft Not now (at Going, a wave or a crew join), where the other moments do not', async () => {
    ;(hasDeclinedPush as jest.Mock).mockResolvedValue(true)
    expect(await askPushInContext('rsvp')).toBe(false)
    expect(await askPushInContext('like')).toBe(false)
    expect(showSheet).not.toHaveBeenCalled()
    expect(await askPushInContext('checkin')).toBe(true)
    // Its own Not now is a no again: Settings or the bell's row is the way back.
    ;(sheet().actions.find((a) => a.label === 'Not now') as { then: () => void }).then()
    expect(markPushDeclined).toHaveBeenCalledWith('me')
  })

  it('never once the phone has said no (or yes), and the moment is not spent on it', async () => {
    mockPerm.mockResolvedValue({ status: 'denied', canAskAgain: false })
    expect(await askPushInContext('checkin')).toBe(false)
    expect(showSheet).not.toHaveBeenCalled()
    expect(await AsyncStorage.getItem('blendn.pushAsk.checkin.me')).toBeNull()
  })

  it('never over another sheet: it waits for the next check-in instead', async () => {
    ;(isSheetOpen as jest.Mock).mockReturnValue(true)
    expect(await askPushInContext('checkin')).toBe(false)
    expect(showSheet).not.toHaveBeenCalled()
    expect(await AsyncStorage.getItem('blendn.pushAsk.checkin.me')).toBeNull()
    ;(isSheetOpen as jest.Mock).mockReturnValue(false)
    expect(await askPushInContext('checkin')).toBe(true)
  })

  /*
   * SCRUM-1567, the hold's Android state (app data cleared, then POST_NOTIFICATIONS refused for good): the phone reads as
   * never asked, so the ask shows; its yes is answered with no dialog, and now says so (`turnOnPush`). Negative control:
   * the yes as it was (register only) shows nothing after Turn on.
   */
  it('Android, the phone refused for good with no record of it: Turn on opens the "Notifications are off" sheet', async () => {
    Object.defineProperty(Platform, 'OS', { get: () => 'android', configurable: true })
    try {
      mockPerm.mockResolvedValue({ status: 'denied', canAskAgain: true, granted: false })
      mockRequest.mockResolvedValue({ status: 'denied', canAskAgain: false, granted: false })
      expect(await askPushInContext('checkin', 'Rooftop Sundowner')).toBe(true)
      ;(sheet().actions.find((a) => a.label === 'Turn on notifications') as { then: () => void }).then()
      await new Promise((r) => setImmediate(r))
      expect((showSheet as jest.Mock).mock.calls[1][0]).toBe(PUSH_BLOCKED_SHEET)
      expect(initializePushNotifications).not.toHaveBeenCalled()
    } finally {
      Object.defineProperty(Platform, 'OS', { get: () => 'ios', configurable: true })
    }
  })

  it('a swipe-away is a Not now, on every ask (advisor pick 2026-11-29)', async () => {
    await askPushInContext('rsvp')
    sheet().onDismiss?.()
    expect(markPushDeclined).toHaveBeenCalledWith('me')
  })
})
