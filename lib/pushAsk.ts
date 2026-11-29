import AsyncStorage from '@react-native-async-storage/async-storage'
import { createElement } from 'react'

import { TokenStorage } from './apiClient'
import { mayAskForPush } from './crewPushAsk'
import { Logger } from './logger'
import { initializePushNotifications } from './notifications'
import { clearPushDeclined, hasDeclinedPush, markPushDeclined } from './pushDecline'
import { isSheetOpen, showSheet } from './sheet'
import { LockScreenPreview, type SampleNotification } from '../components/ds/LockScreenPreview'
import type { Hue } from '../components/ds/shared'

/**
 * Asking for push in context (Flow 9 · 9.7): at the moments a push pays off, the first time only.
 * A going RSVP ("Want a heads-up if the time or venue changes?"), a like that is not yet mutual ("Want to
 * know when it's mutual?") and the first fresh check-in ("Want to hear from the host tonight?", SCRUM-1200: at the pilot
 * the guests who never tapped Going had no push, so the host's announcement missed them). Joining a crew has its own
 * (`lib/crewPushAsk`).
 *
 * It asks as little as the frames allow:
 * - only a phone that can still be asked (never answered, `mayAskForPush`): once the phone has said no, or yes,
 *   nothing here ever asks again; the bell's "Push is off" row and Settings are the way back;
 * - once per account and per moment, whatever the answer: Not now is not asked again either;
 * - a no anywhere (Not now or a swipe away at any moment, or "Maybe later" on an older build's onboarding step) is
 *   remembered per account (`lib/pushDecline`) and ends the asking; "Turn on notifications" clears it. The check-in is
 *   the one exception (memo step 3, advisor pick 2026-11-29): it asks once even after a soft no, never after the phone's.
 *
 * "Turn on notifications" is the one that asks the phone (the OS dialog follows); it is silent until then.
 *
 * What it looks like (SCRUM-1006, FLOW-WALK § 2.x): a lock screen of three of our own sample notifications, personalised
 * with the event just RSVP'd to (`askSamples`), above the question. The like moment leads with the match.
 */
export type AskMoment = 'rsvp' | 'like' | 'checkin'

/** The ask is lit in the world it is asked from: a like and a check-in are among people (a profile, the Room), an RSVP on an event. */
const ASK_HUE: Record<AskMoment, Hue> = { like: 'rose', rsvp: 'ember', checkin: 'rose' }

export const ASK_COPY: Record<AskMoment, { title: string; body: string }> = {
  rsvp: {
    title: 'Want a heads-up if the time or venue changes?',
    body: 'Only what you’d want: a new time or venue, a wave back, your crew heading out. Change it any time in Settings.',
  },
  like: {
    title: 'Want to know when you both wave?',
    body: 'One notification when someone waves back. Nothing for a wave on its own. Change it in Settings.',
  },
  // Board push-ask-checkin option A (advisor pick 2026-11-29).
  checkin: {
    title: 'Want to hear from the host tonight?',
    body: 'The host’s updates, a wave back, your crew walking in. Change it any time in Settings.',
  },
}

/** When a like is asked from outside an event, its samples name none. */
const NO_EVENT = 'Your event'

/** The lock screen's samples: our own notifications, never a real person's name or photo ("Someone"). */
export function askSamples(moment: AskMoment, eventTitle?: string): SampleNotification[] {
  const title = eventTitle?.trim()
  const update = { title: title || NO_EVENT, body: 'New time: 7 PM. Same place.' }
  // The words first, the title last: a body is two lines, and a long title cut there must not take "waved back" with it.
  const match = { title: 'You both waved', body: title ? `Someone waved back at ${title}.` : 'Someone waved back.' }
  const crew = { title: 'Your crew is heading out', body: '3 going tonight.' }
  if (moment === 'checkin') {
    // The announcement push's own title (server `notifyAnnouncement`: "📢 {event}"); the event named once, so the rest name none.
    return [
      { title: `📢 ${title || NO_EVENT}`, body: 'Last orders at 11. Cabs are at the gate.' },
      { title: match.title, body: 'Someone waved back.' },
      { title: 'Your crew', body: 'Someone from your crew is here.' },
    ]
  }
  return moment === 'like' ? [match, update, crew] : [update, match, crew]
}

const keyFor = (userId: string, moment: AskMoment) => `blendn.pushAsk.${moment}.${userId}`

async function alreadyAsked(userId: string, moment: AskMoment): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(keyFor(userId, moment))) === '1'
  } catch {
    // Unknown reads as asked: better not to ask than to ask twice.
    return true
  }
}

/** `eventTitle`: the event the RSVP or check-in is at, for the samples. A like's callers pass none today, so its samples name no event. */
export async function askPushInContext(moment: AskMoment, eventTitle?: string): Promise<boolean> {
  try {
    const user = await TokenStorage.getUser()
    if (!user) return false
    if (await alreadyAsked(user.id, moment)) return false
    // An earlier no, in onboarding or at another moment, is a no (`lib/pushDecline`): only Settings or the bell's row can undo it.
    // The check-in alone asks past it, once; the phone's own no (`mayAskForPush`) stays final for every moment.
    if (moment !== 'checkin' && (await hasDeclinedPush(user.id))) return false
    if (!(await mayAskForPush())) return false
    // Unprompted, over the Room: it never replaces a sheet that is up, and is asked at the next check-in instead. Checked
    // and shown in one step, nothing awaited between: a sheet opening in the gap would be replaced.
    if (moment === 'checkin' && isSheetOpen()) return false
    const { title, body } = ASK_COPY[moment]
    showSheet({
      kind: 'actions',
      hue: ASK_HUE[moment],
      art: createElement(LockScreenPreview, { samples: askSamples(moment, eventTitle), testID: 'push-ask-lock' }),
      title,
      message: body,
      actions: [
        {
          label: 'Turn on notifications',
          variant: 'primary',
          then: () => void clearPushDeclined(user.id).then(() => initializePushNotifications()).catch(() => {}),
        },
        // Not now is a no too: the next moment does not ask again.
        { label: 'Not now', variant: 'tertiary', then: () => void markPushDeclined(user.id) },
      ],
      // A swipe away is a Not now (advisor pick 2026-11-29).
      onDismiss: () => void markPushDeclined(user.id),
    })
    await AsyncStorage.setItem(keyFor(user.id, moment), '1')
    return true
  } catch (error) {
    Logger.warn('notifications', 'push ask failed', { error: error as never })
    return false
  }
}
