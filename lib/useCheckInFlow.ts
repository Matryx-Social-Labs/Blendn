import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { apiClient } from './apiClient'
import { afterSheetDismissed } from './sheetDismissed'
import { myMainPhoto } from './myPhoto'
import { useToast } from '../components/Toast'
import { askIntentRoute, markArrival, revealOffer, submitCheckIn, untilIntentAnswered, type CheckInOutcome, type IntentOutcome } from './checkIn'
import { CHECK_IN_CODES, isDoorCodeRefusal, isExpectedRefusal, type CheckInRefusal } from './checkInRefusal'
import { markCheckIn } from './checkInTiming'
import { H } from './haptics'
import { getCurrentLocation as getLocationFix, warmLocationFix, type CheckInLocation, type ShowTray, type TrayButton } from './locationFix'
import { Logger } from './logger'
import { askPushInContext } from './pushAsk'
import { useAuth } from './useAuth'
import { useLatest } from './useLatest'

/**
 * The check-in, as a hook, so every door runs it unchanged: the event
 * screen's "Blend in" and the Blend'n room's hold.
 *
 * `lib/checkIn.ts` holds what is the same wherever the button is: the request
 * and how its answer is read. This is the layer above it — the position, the
 * trays for each answer, the pour, the reveal offer and "Why do you go out?" —
 * so both doors say exactly the same thing. The trays and the pour are still
 * the caller's to draw (`showTray` / `closeTray`, `<MomentPour>`); only what
 * they say, and when, lives here.
 *
 * No rules tray before it and no "Checked in" tray after (the owner's ask,
 * docs/redesign/SCREENS.md Flow 4): the press or the hold is the consent. A
 * fresh check-in goes in Flow 4's order (Tonight #12–#14, motion #9): the
 * pour, then the reveal offer and "Why do you go out?" if the server asks,
 * then the room. Nothing navigates while any of it is still on screen.
 */

export type CheckInFlowResult = 'checkedIn' | 'refused' | 'failed'

/** A code is six characters (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`): fewer is answered here, never sent. */
export const DOOR_CODE_LENGTH = 6
const SHORT_CODE = 'Enter all six characters'
const REVEAL_FAILED = 'Couldn’t show your name. Try again from the room.'

/** The reveal offer's "yes" (SCRUM-1199): whether it landed. `apiClient` answers a 429 or a refusal with `success: false`; a throw (offline) is a no too. */
async function reveal(eventId: string): Promise<boolean> {
  try {
    const res = await apiClient.setMatchPreferences(eventId, { revealed: true })
    if (!res.success) Logger.warn('match', 'reveal from prompt refused', { error: res.error })
    return res.success
  } catch (error) {
    Logger.error('match', 'reveal from prompt failed', { error })
    return false
  }
}

/** How long the push ask waits for the event's name (cached for the page, so normally at once) before it names none. */
export const ASK_TITLE_WAIT_MS = 1500

/**
 * The push ask after a fresh check-in (SCRUM-1200), its samples named for the event. Never later than the wait: on a slow
 * network it would otherwise rise over whatever screen they had moved on to.
 */
async function askPushAtCheckIn(eventId: string): Promise<void> {
  const title = await Promise.race([
    apiClient.getEvent(eventId).then(
      (r) => (r.success ? r.data?.title : undefined),
      () => undefined
    ),
    new Promise<undefined>((resolve) => setTimeout(resolve, ASK_TITLE_WAIT_MS)),
  ])
  await askPushInContext('checkin', title)
}

/** The door-code sheet while it is open (gate 13, design/02a guest A): its last answer, whether entry is locked, and what its field and buttons do. */
export type DoorCodeSheetModel = {
  error?: string
  locked: boolean
  /** Counts the answers, so the same sentence twice is said twice. */
  tries: number
  /** The code to show on (re)opening: what was sent, when the sheet comes back with its answer after the timeout tray. */
  code?: string
  busy: boolean
  submit: (code: string) => void
  clearError: () => void
  tryGps: () => void
  close: () => void
}

/** A check-in that left the user inside: a fresh one, or one they already had. */
export type CheckedInOutcome =
  | Extract<CheckInOutcome, { kind: 'checkedIn' }>
  | Extract<CheckInOutcome, { kind: 'refused' }>

export type UseCheckInFlowOptions = {
  eventId: string
  showTray: ShowTray
  closeTray: () => void
  /**
   * The user is checked in — the outcome is the fresh check-in, or the refusal
   * that says they already were. The caller's optimistic state goes here.
   */
  onCheckedIn?: (outcome: CheckedInOutcome) => void
  /** "Open Maps" on a refusal a map can fix. Without it the button only closes. */
  onOpenMaps?: () => void
  /**
   * Into the room, last, once the pour and the questions are done: the event
   * screen pushes its chat; the Blend'n overlay settles once its Room is there.
   */
  onEnterRoom?: () => void | Promise<void>
  /** The fix the check-in was sent from, before it is sent. */
  onLocated?: (location: CheckInLocation) => void
  /** "With {crew}" on at the hold (crews 4-A2): the crew the server tells you're in. Read as the hold lands, not as it starts. */
  withCrewId?: string | null
}

export function useCheckInFlow({
  eventId,
  showTray,
  closeTray,
  onCheckedIn,
  onOpenMaps,
  onEnterRoom,
  onLocated,
  withCrewId,
}: UseCheckInFlowOptions) {
  const { user } = useAuth()
  const { showToast } = useToast()
  const withCrew = useLatest(withCrewId)
  // The pass is up for this door: start the fix now, so the hold finds one waiting.
  useEffect(() => {
    if (eventId) void warmLocationFix()
  }, [eventId])
  /** The flow is running: from the press until the room is entered or the door said no. */
  const [checkingIn, setCheckingIn] = useState(false)
  /**
   * The server said yes and the room isn't on screen yet: the pass reads
   * "You're in" (Flow 4 delta R2-D1 "success"), never a re-armed hold.
   * `asks`: a question (the reveal offer, the intent) comes before the room.
   */
  const [arrival, setArrival] = useState<{ asks: boolean } | null>(null)
  /**
   * Counts fresh check-ins, for `<MomentPour key={pours} onDone={pourDone} />`
   * once it is above 0. It bumps when the server says yes, and the pour plays
   * the success haptic itself, so the check-in plays none (§10). "You were
   * already in" doesn't count: that isn't news. Returned as 0 once a pour has no
   * room to step aside onto (SCRUM-977), so its scrim never stays over the page.
   */
  const [pours, setPours] = useState(0)
  const [pouring, setPouring] = useState(false)
  /** Settles the running check-in's wait for its pour to hand off. */
  const pourHandedOff = useRef<(() => void) | null>(null)
  const pourDone = () => {
    pourHandedOff.current?.()
    pourHandedOff.current = null
  }
  /** The reveal offer's answer, while it is open. */
  const revealAnswer = useRef<((yes: boolean) => void) | null>(null)
  /**
   * A location tray or the server's timeout is up, and the hold stays full
   * under it (Flow 4 Tonight #15, #23–#26: "Your hold still counts") until it
   * closes; then the pass drains. A refusal drains at once (#16–#22).
   */
  const trayHolds = useRef(false)
  const releaseHold = () => {
    if (!trayHolds.current) return
    trayHolds.current = false
    setCheckingIn(false)
  }
  const closeTrayAndRelease = () => {
    closeTray()
    releaseHold()
  }
  /** The tray's own close (its backdrop): the caller's sheet `onClose`, so an open offer counts as "no". */
  const dismissTray = () => {
    revealAnswer.current?.(false)
    revealAnswer.current = null
    closeTrayAndRelease()
  }

  // "Try again" on a weak or timed-out fix runs the check-in again; a fix alone went nowhere (step 5 review, H4).
  const getCurrentLocation = () =>
    getLocationFix({ showTray, closeTray: closeTrayAndRelease, onRetry: () => void start(), doorCode: { available: doorCodeAvailable, enter: openDoorCode } })

  /**
   * A refusal sheet's actions (Flow 4 Tonight #16–#22): Open Maps (lit) and
   * Close where a map can fix it; Try again (primary) and Close for a failure
   * on our side; otherwise one Close.
   */
  const refusalButtons = (refusal: CheckInRefusal, errorCode: string | undefined): TrayButton[] => {
    const close = { label: 'Close', onPress: closeTray }
    if (refusal.offerDoorCode) {
      // gA-tray: the code (lit) above "Try GPS again" (text). The code goes with the fix the server just judged.
      const fix = lastFix.current
      return [
        { label: 'Try GPS again', kind: 'tertiary', onPress: () => (closeTray(), void start()) },
        { label: 'Enter door code', variant: 'primary', kind: 'lit', onPress: () => (closeTray(), fix && openDoorCode(fix)) },
      ]
    }
    if (refusal.fix) {
      // Finish profile, Add your age (Flow 15 15.22): the fix is the primary, "Not now" the text beside it. Both are Edit profile.
      return [
        { label: 'Not now', onPress: closeTray, kind: 'tertiary' },
        {
          label: refusal.fix.label,
          variant: 'primary',
          kind: 'primary',
          onPress: () => {
            closeTray()
            router.push('/edit-profile' as never)
          },
        },
      ]
    }
    if (refusal.offerDirections) {
      return [
        { ...close, kind: 'tertiary' },
        {
          label: 'Open Maps',
          variant: 'primary',
          kind: 'lit',
          onPress: () => {
            closeTray()
            onOpenMaps?.()
          },
        },
      ]
    }
    if (!isExpectedRefusal(errorCode)) {
      return [
        { ...close, kind: 'tertiary' },
        { label: 'Try again', variant: 'primary', kind: 'primary', onPress: () => (closeTray(), void start()) },
      ]
    }
    return [{ ...close, kind: 'secondary' }]
  }

  /**
   * The door code's sheet (gate 13): open with the fix the code goes with, from the tray that offered it. The last fix
   * sent is kept for the server's offer (`DOOR_CODE_OFFERED`), which comes after the request.
   */
  const [door, setDoor] = useState<{ fix: CheckInLocation; error?: string; locked: boolean; tries: number; code?: string } | null>(null)
  const lastFix = useRef<CheckInLocation | null>(null)
  const openDoorCode = (fix: CheckInLocation) => setDoor({ fix, locked: false, tries: 0 })
  /** `doorCode.available` from the event (the detail route; cached for the page): never computed here. */
  const doorCodeAvailable = () => apiClient.getEvent(eventId).then((r) => r.success && r.data?.doorCode?.available === true)
  const submitDoorCode = (typed: string) => {
    if (!door || door.locked) return
    const code = typed.replace(/[^0-9a-z]/gi, '').toUpperCase()
    if (code.length < DOOR_CODE_LENGTH) return setDoor({ ...door, error: SHORT_CODE, tries: door.tries + 1 })
    void start({ fix: door.fix, code })
  }

  /** One check-in at a time: a second hold (or activation) while one runs is ignored, not sent. */
  const inFlight = useRef(false)

  /** Run the check-in: straight to the position and the request, no tray first. */
  const start = async (withCode?: { fix: CheckInLocation; code: string }): Promise<CheckInFlowResult> => {
    if (inFlight.current) return 'failed'
    inFlight.current = true
    try {
      return await run(withCode)
    } finally {
      inFlight.current = false
    }
  }

  /** `withCode`: the door-code sheet's Check in, with the fix it was opened with; otherwise a GPS check-in from a new fix. */
  const run = async (withCode?: { fix: CheckInLocation; code: string }): Promise<CheckInFlowResult> => {
    trayHolds.current = false
    let enteringRoom = false
    setCheckingIn(true)

    try {
      markCheckIn('commit')
      Logger.journey('checkin', 'detail:start', { eventId })
      if (!user) {
        Logger.journey('auth', 'detail:blocked:notSignedIn')
        showTray('Sign in required', 'Please sign in to check in to events.')
        setCheckingIn(false)
        return 'failed'
      }

      const location = withCode?.fix ?? (await getCurrentLocation())
      if (!location) {
        Logger.warn('events', 'checkin:location:unavailable')
        // Its tray is up: the hold stays full until it closes.
        trayHolds.current = true
        return 'failed'
      }

      onLocated?.(location)

      lastFix.current = location
      markCheckIn('request')
      const outcome = withCode
        ? await submitCheckIn(eventId, location, withCrew.current ?? undefined, withCode.code)
        : await submitCheckIn(eventId, location, withCrew.current ?? undefined)
      markCheckIn('response', { ok: outcome.kind === 'checkedIn' ? 1 : 0 })
      if (withCode && outcome.kind === 'refused' && isDoorCodeRefusal(outcome.errorCode)) {
        // The code's own answer stays in its sheet, in the server's words, with what was typed (gA-wrong, gA-locked, gA-far).
        Logger.info('events', 'checkin:doorCode:refused', { code: outcome.errorCode })
        H.error()
        // Reopened when a Retry from the timeout tray sent it: the sheet had gone for that tray.
        setDoor((d) => ({
          fix: withCode.fix,
          code: withCode.code,
          error: outcome.refusal.message,
          locked: outcome.errorCode === CHECK_IN_CODES.DOOR_CODE_LOCKED,
          tries: (d?.tries ?? 0) + 1,
        }))
        return 'refused'
      }
      // Anything else (in, a timeout, the event's own no) is the usual door's: the sheet goes first.
      if (withCode) setDoor(null)
      if (outcome.kind === 'checkedIn') markArrival(eventId, !!withCode)

      if (outcome.kind === 'timeout') {
        Logger.warn('events', 'checkin:timeout')
        // Flow 4 Tonight #15: Retry resumes the same check-in; Cancel drains the pass.
        showTray(
          'Still checking you in',
          'The server hasn’t answered yet. Your hold still counts.',
          [
            { label: 'Cancel', kind: 'tertiary', onPress: closeTrayAndRelease },
            {
              label: 'Retry',
              variant: 'primary',
              kind: 'primary',
              onPress: () => {
                closeTray()
                start(withCode)
              },
            },
          ],
          { icon: 'hourglass' }
        )
        trayHolds.current = true
        return 'failed'
      } else if (outcome.kind === 'refused') {
        // The door saying no (too far, not open yet) is the flow working, not
        // a failure: info, so Sentry only hears about requests that broke.
        if (isExpectedRefusal(outcome.errorCode)) {
          Logger.info('events', 'checkin:refused', { code: outcome.errorCode })
        } else {
          Logger.error('events', 'checkin:api:error', { title: outcome.refusal.title })
        }
        const { refusal } = outcome
        if (outcome.alreadyCheckedIn) {
          // ROUND3 C12: no "Already checked in" sheet; the Room simply opens.
          Logger.journey('checkin', 'detail:alreadyCheckedIn')
          onCheckedIn?.(outcome)
          await onEnterRoom?.()
          return 'checkedIn'
        }
        // A refusal with a fix carries no haptic of its own (Flow 15 15.22: "a refusal never carries a haptic; the fix does").
        if (!refusal.fix) H.error({ blocking: true })
        showTray(refusal.title, refusal.message, refusalButtons(refusal, outcome.errorCode), { icon: refusal.icon })
        return 'refused'
      } else {
        Logger.journey('checkin', 'detail:success', { eventId })
        const { askIntent, revealSuggestion } = outcome
        setArrival({ asks: askIntent || revealSuggestion })
        // Update check-in status directly - no need for another API call. Now,
        // not after the pour, so the button turns as it starts.
        onCheckedIn?.(outcome)
        // The pour is the one ceremony (motion #9); it hands off at 700 ms, or
        // later if the caller holds it for its room. With a question to ask it
        // plays out to ASK_AT and hands off once its fade is done, so the
        // sheet never rises over a pour still on screen.
        await new Promise<void>((handOff) => {
          pourHandedOff.current = handOff
          setPours((n) => n + 1)
          setPouring(true)
        })

        // What follows a check-in is decided in `lib/checkIn.ts`, the same for
        // every door; only the trays are this screen's.
        let trayShown = false
        let yes = false
        let revealFailed = false
        if (revealSuggestion) {
          const offer = await revealOffer({
            id: user.id,
            firstName: user.name?.trim().split(/\s+/)[0] ?? null,
            photo: myMainPhoto(user),
          })
          trayShown = true
          yes = await new Promise<boolean>((answer) => {
            revealAnswer.current = answer
            const reply = (value: boolean) => () => {
              revealAnswer.current = null
              closeTray()
              answer(value)
            }
            showTray(
              offer.title,
              offer.message,
              [
                { label: offer.cancel, onPress: reply(false) },
                { label: offer.confirm, variant: 'primary', onPress: reply(true) },
              ],
              { icon: 'eye' }
            )
          })
          // Awaited: `apiClient` answers a 429 or a refusal with `success: false`, not a throw, and the room's first read must not race it.
          if (yes) revealFailed = !(await reveal(eventId))
        }
        let intent: IntentOutcome | undefined
        if (askIntent) {
          // iOS drops a push made while a tray is still leaving.
          if (trayShown) await afterSheetDismissed()
          const answered = untilIntentAnswered()
          // On the truth: its reveal block says Named only if the yes landed, and its save sends that block's choice.
          router.push(askIntentRoute(eventId, yes && !revealFailed))
          intent = await answered
        }
        // Only once the question is gone (a root toast draws under its full-screen modal on iOS), and not if it saved Named.
        const toasted = revealFailed && intent !== 'revealed'
        if (toasted) showToast(REVEAL_FAILED, 'error', { haptic: 'error' })
        // Closed for a link (or asked again): they went elsewhere, so the room is not pushed over it. Still checked in.
        if (intent === 'abandoned') return 'checkedIn'
        await onEnterRoom?.()
        enteringRoom = true
        // Last, over the Room: never over the toast (its sheet would hide it), which leaves the ask to the next check-in.
        if (!toasted) void askPushAtCheckIn(eventId).catch((error) => Logger.warn('notifications', 'check-in push ask failed', { error }))
        return 'checkedIn'
      }
    } catch (error) {
      Logger.error('events', 'checkin:exception', { error: error as any })
      H.error({ blocking: true })
      setDoor(null)
      showTray(
        'Check-in failed',
        'Something went wrong on our side.',
        [
          { label: 'Close', kind: 'tertiary', onPress: closeTray },
          { label: 'Try again', variant: 'primary', kind: 'primary', onPress: () => (closeTray(), void start(withCode)) },
        ],
        { icon: 'cloud-off' }
      )
      return 'failed'
    } finally {
      // The Room takes over from the pour; anything else (a link, a failure) leaves the page under it, so it goes.
      if (!enteringRoom) setPouring(false)
      setArrival(null)
      if (!trayHolds.current) setCheckingIn(false)
    }
  }

  const doorSheet: DoorCodeSheetModel | null = door && {
    error: door.error,
    locked: door.locked,
    tries: door.tries,
    code: door.code,
    busy: checkingIn,
    submit: submitDoorCode,
    clearError: () => setDoor((d) => d && (d.locked ? d : { ...d, error: undefined })),
    // Not while the code is on its way: its answer is still to come back to this sheet.
    tryGps: () => {
      if (inFlight.current) return
      setDoor(null)
      void start()
    },
    close: () => {
      if (!inFlight.current) setDoor(null)
    },
  }

  return {
    checkingIn,
    youreIn: arrival !== null,
    asks: arrival?.asks ?? false,
    pours: pouring ? pours : 0,
    pourDone,
    dismissTray,
    start: () => start(),
    door: doorSheet,
    getCurrentLocation,
  }
}
