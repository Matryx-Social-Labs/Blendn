import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'

import { Logger } from './logger'
import { initializePushNotifications } from './notifications'
import { clearPushDeclined, hasDeclinedPush, markPushDeclined } from './pushDecline'
import { notePushPermission, readPushPermission } from './pushStatus'
import { PUSH_BLOCKED_SHEET } from './settingsSheets'
import { showSheet } from './sheet'

/** Flow 9's ask, the moment it earns its place: you just joined, and "We're here" is a push. */
export const CREW_PUSH_TITLE = 'Want to know when your crew’s here?'
export const CREW_PUSH_BODY = 'We’ll tell you when someone from your crew arrives. No names, and no place, in the push.'

/** Whether the phone can still be asked: it has not said yes or no yet. A phone that will not say is not asked. */
export async function mayAskForPush(): Promise<boolean> {
  const permission = await readPushPermission()
  if (permission === 'unavailable' || !permission.canAskAgain) return false
  // Android 13+ reads a never-asked app as denied (notifications are off until POST_NOTIFICATIONS is granted) while the OS can
  // still show its dialog: that is "not asked yet" there. On iOS denied is the person's answer (Android drive, SCRUM-1002).
  return permission.status === 'undetermined' || (Platform.OS === 'android' && permission.status === 'denied')
}

/** Whether this install has asked the phone itself (Android): kept with the app's data, as Expo's record of a refusal is. */
const OS_ASKED_KEY = 'blendn.push.osAsked'

/**
 * A yes to push ("Turn on notifications" at every ask, the Settings switch): any earlier no is cleared, and the phone is
 * asked. It never does nothing (SCRUM-1567, advisor pick B 2026-11-29).
 *
 * iOS: registration asks, as it always has. Android asks here, ahead of registration, which stops at a device with no
 * push. Android records "refused for good" only when it is asked, with the app's data; once that is gone, a phone that
 * refused for good reads as never asked, and answers the request with no dialog. That is "refused for good, and this
 * install never asked" (this flag goes with the same data): the "Notifications are off" sheet says so and opens Settings.
 * Refused for good after this install asked before is the person's own second "Don't allow", and it stands. (An install
 * from before this flag that had refused twice sees the sheet once, at its first yes after the update: accepted.)
 */
export async function turnOnPush(userId: string): Promise<void> {
  await clearPushDeclined(userId)
  if (Platform.OS !== 'android') {
    await initializePushNotifications()
    return
  }
  // An unreadable flag reads as asked: no sheet on a guess. Written before the request, so one cut off mid-dialog counts.
  const askedBefore = await AsyncStorage.getItem(OS_ASKED_KEY).then((v) => v === '1', () => true)
  await AsyncStorage.setItem(OS_ASKED_KEY, '1').catch(() => {})
  const answer = await Notifications.requestPermissionsAsync().catch((error: unknown) => {
    Logger.warn('notifications', 'push permission request failed; registering as before', { error: error as never })
    return null
  })
  if (!answer) return void (await initializePushNotifications())
  notePushPermission(answer)
  if (answer.granted) await initializePushNotifications()
  else if (!answer.canAskAgain && !askedBefore) showSheet(PUSH_BLOCKED_SHEET)
}

/**
 * After Join: the pre-permission ask, once the phone has not been asked. Turning it on is the
 * answer Settings gives (clear a "maybe later", register, which asks the OS). It follows `lib/pushAsk`'s rule (SCRUM-1200):
 * not after an earlier Not now, and its own Not now (the sheet's cancel) or a swipe away is one.
 */
export async function askCrewPush(userId: string): Promise<void> {
  if (await hasDeclinedPush(userId)) return
  if (!(await mayAskForPush())) return
  showSheet({
    kind: 'actions',
    hue: 'rose',
    icon: 'bell',
    title: CREW_PUSH_TITLE,
    message: CREW_PUSH_BODY,
    actions: [
      {
        label: 'Turn on notifications',
        variant: 'primary',
        then: () => void turnOnPush(userId).catch(() => {}),
      },
      { label: 'Not now', cancel: true },
    ],
    onDismiss: () => void markPushDeclined(userId),
  })
}
