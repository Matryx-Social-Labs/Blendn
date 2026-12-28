import { useFocusEffect } from 'expo-router'

import { ScreenProfiler } from '../../lib/perf'
import { useCallback, useRef, useState } from 'react'
import { BackHandler, Keyboard, StyleSheet, Text, View } from 'react-native'

import { Button } from '../../components/ds/Button'
import { DateField, type DateParts } from '../../components/ds/DateField'
import { font, useBoldText } from '../../components/ds/shared'
import { Sheet } from '../../components/ds/Sheet'
import { TextField } from '../../components/ds/TextField'
import { OnboardingScreen } from '../../components/onboarding/OnboardingScreen'
import { useRefusedPulse } from '../../components/onboarding/useRefusedPulse'
import { Icon, type IconName } from '../../components/ui/Icon'
import {
  ADULTS_ONLY,
  canContinue,
  DOB_TOO_OLD,
  isCompleteDateOfBirth,
  isOverAccountAge,
  isUnderAccountAge,
  joinDateOfBirth,
  NAME_LENGTH_SENTENCE,
  nameTooShort,
  splitDateOfBirth,
} from '../../lib/onboarding'
import { COLOR, ICON, MAX_FONT_SCALE, SIZE, SPACE } from '../../lib/design/tokens'
import { useFocusWhen } from '../../lib/focusReturn'
import { useOnboarding } from '../../lib/useOnboarding'
import { signOut, useAuth } from '../../lib/useAuth'
import { counterLimit, overCapMessage, PROFILE_LIMITS, serverLength } from '../../lib/profileLimits'
import { useUnderAgeLock } from '../../lib/underAgeLock'
import { Swap } from '../../components/motion/Swap'

/**
 * Step one: a name and a birth date, as two screens inside the one step (mock-up 22, one question per screen): the name,
 * then the birthday. Stored as one step, so resume and the five segments are unchanged. No gender: it was read only for
 * dating, which is not an intent in 1.0 (register D-002, SCRUM-1192).
 *
 * The only step that cannot be skipped. The birth date is why: every age rule
 * on the server derives from it, and an account without one is refused every
 * event with a minimum age, permanently and silently.
 */

const BIRTHDAY = 'When’s your birthday?'
/** Under the birthday question. Profiles show the age (`/profiles/:id`), never the date. */
const DOB_SUBTITLE = 'People see your age, never your birthday.'
/** Under the name question: who sees which name (SCRUM-493), a line each. */
const NAME_SEEN: readonly { icon: IconName; line: string }[] = [
  { icon: 'venetian-mask', line: 'In rooms you’re a made-up name.' },
  { icon: 'eye', line: 'If you show yours, people there see your first name.' },
  { icon: 'message-circle', line: 'Your full name is for people you match or talk with.' },
]
const NOT_A_DATE = 'That is not a date we recognise.'
const NO_DATE = { day: '', month: '', year: '' }
/** Word for word what sign-up says to a blank name. */
const NAME_MISSING = 'Enter your name.'

function NameSeen() {
  const bold = useBoldText()
  return (
    <View testID="onboarding-name-seen" style={styles.seen}>
      {NAME_SEEN.map(({ icon, line }) => (
        <View key={icon} style={styles.seenRow}>
          <Icon name={icon} size={ICON.control} color={COLOR.textPrimary} />
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE.body} style={[font('body', bold), styles.seenLine]}>
            {line}
          </Text>
        </View>
      ))}
    </View>
  )
}

function BasicsScreenInner() {
  const { draft, loaded, saving, commit, update } = useOnboarding('basics')

  const [name, setName] = useState('')
  // The length sentence waits for the person to leave the field: one letter typed is not yet a mistake.
  const [nameLeft, setNameLeft] = useState(false)
  const { refused, refuse } = useRefusedPulse()
  const [dob, setDob] = useState(NO_DATE)
  const { locked: ageLocked, lock: lockAge } = useUnderAgeLock()
  const [page, setPage] = useState<'name' | 'birthday'>('name')
  // The page changes in place under the same button: a screen reader is taken to the new question, but not to the first.
  const [turned, setTurned] = useState(false)
  const heading = useRef<Text>(null)
  useFocusWhen(heading, turned && page)
  // Android's back on the birthday screen goes to the name, as the header's back does, not out of the flow. Only while this
  // screen is focused: under the next step it stays mounted, and a listener there took that step's back (Android drive).
  useFocusEffect(
    useCallback(() => {
      if (page !== 'birthday') return
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setPage('name')
        return true
      })
      return () => sub.remove()
    }, [page])
  )

  // Prefilled once storage has answered, not on every render — otherwise a
  // rehydrate landing mid-edit would overwrite what is being typed. Done during
  // the render that first sees `loaded`, so the fields never paint empty first.
  /*
   * The draft first, then the account.
   *
   * Sign-up creates the account WITH a name — `User.name` and `profiles.name`
   * both hold it — and this screen rendered the field empty, showing the
   * placeholder "e.g. Julian Ember". So somebody typed their name, tapped
   * Create account, and was asked for it again, blank, seconds later.
   *
   * The order matters and is not the obvious one: the draft wins, because a
   * draft value is something this person typed HERE and may be a correction of
   * the account name. The account is the seed for the first visit only, when
   * there is no draft to prefer.
   */
  const { user } = useAuth()

  const [prefilled, setPrefilled] = useState(false)
  if (loaded && !prefilled) {
    setPrefilled(true)
    setName(draft.name ?? user?.name ?? '')
    // A name already there (a resume, the account's) has been left: its sentence, if it needs one, shows at once.
    setNameLeft(!!(draft.name ?? user?.name)?.trim())
    setDob(splitDateOfBirth(draft.dateOfBirth))
  }

  /*
   * The way out, on the one step with no back.
   *
   * Somebody who signed in with the wrong Google account, or who is under 18
   * and cannot continue, had no exit: no back button here, swipe-back off at
   * the root, and Settings is behind the flow. Confirmed first because it
   * ends the session; what they have typed stays on this phone (the draft is
   * keyed by account, and `leave` writes it first: the fields alone are screen
   * state, SCRUM-658), so signing back in resumes here.
   */
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const leave = async () => {
    setSigningOut(true)
    // Held, the boxes are empty, and the date already in the draft is not theirs to clear.
    update(ageLocked ? { name: patch.name } : underAge ? { ...patch, dateOfBirth: undefined } : patch)
    // The root layout routes to the entry screen when the user clears.
    await signOut()
    setSigningOut(false)
    setConfirmSignOut(false)
  }

  // Held after a refusal: the boxes are empty and off until the day is over (D-027b).
  const boxes = ageLocked ? NO_DATE : dob
  const dateOfBirth = joinDateOfBirth(boxes.day, boxes.month, boxes.year)
  const patch = { name: name.trim(), dateOfBirth }
  // Never cut for the person: a paste past the server's cap stays on screen, says by how much, and Continue waits.
  const nameOverCap = serverLength(name) > PROFILE_LIMITS.name
  const nameProblem = !patch.name ? NAME_MISSING : nameTooShort(name) ? NAME_LENGTH_SENTENCE : undefined
  const nameReady = !nameProblem && !nameOverCap
  const nameError = nameOverCap ? overCapMessage(PROFILE_LIMITS.name) : nameLeft ? nameProblem : undefined
  const ready = canContinue('basics', patch) && !nameOverCap
  const underAge = isUnderAccountAge(dateOfBirth)
  // Continue commits only when it could, and `commit` refuses a second save while one is running.
  const submit = () => {
    if (underAge) {
      refuse()
      Keyboard.dismiss()
      lockAge()
      setDob(NO_DATE)
      // The time of the refusal is all the phone keeps, so the date leaves the draft too.
      update({ dateOfBirth: undefined })
    } else if (ready && !saving) void commit(patch)
  }
  // The name screen saves nothing to the server: the name goes in the draft, so a sign-out or a kill keeps it.
  const toBirthday = () => {
    if (!nameReady) return
    update({ name: patch.name })
    setPage('birthday')
    setTurned(true)
  }
  const onName = page === 'name'

  /*
   * Why Continue is off, shown only once all three boxes are full
   * (`joinDateOfBirth` is undefined until then) — complaining while
   * someone is halfway through typing 1998 is nagging, not helping.
   *
   * Under 18 is not one of the reasons: Blend'n is 18+ (SCRUM-330) and every
   * Google and Apple account passes this screen, but it says so only once
   * Continue is pressed, and then holds the boxes for a day (D-027b).
   * Anything else that is not a usable birth date — 30 February, the
   * future — is "not a date". That branch used to test `!dateOfBirth`,
   * which is never true once the boxes are full, so it never showed.
   */
  const tooOld = isOverAccountAge(dateOfBirth)
  const notADate = !underAge && !tooOld && !!dateOfBirth && !isCompleteDateOfBirth(dateOfBirth)
  const dateError = ageLocked ? ADULTS_ONLY : tooOld ? DOB_TOO_OLD : notADate ? NOT_A_DATE : undefined

  return (
    <OnboardingScreen
      step="basics"
      // Joined so that "you?" is never alone on the second line.
      title={onName ? 'What should we\u00A0call\u00A0you?' : BIRTHDAY}
      titleRef={heading}
      subtitle={onName ? undefined : DOB_SUBTITLE}
      ctaLabel="Continue"
      ctaDisabled={onName ? !nameReady : !ready && !underAge}
      // Tapping the dead button says why, when why is the name: the sentence under it, and the primary's refusal.
      onCtaDisabledPress={() => {
        setNameLeft(true)
        refuse()
      }}
      ctaRefused={refused}
      refusal={onName ? nameError : dateError}
      ctaBusy={saving}
      onContinue={onName ? toBirthday : submit}
      onBack={onName ? undefined : () => setPage('name')}
      // Top-right, not under Continue: a way out beside the primary invited a mis-tap (Flow 2 walk).
      headerAction={{ label: 'Not you?', accessibilityLabel: 'Not you? Sign out', onPress: () => setConfirmSignOut(true) }}
    >
      <>
        {/*
      Full name; a made-up name in rooms until the person shows theirs, and
      then the first word of it (`roomIdentity` + `firstName`, admin, SCRUM-493).

      `User.name` is one field and holds whatever signup wrote, so collecting
      the whole thing costs nothing and the room is protected by the pseudonym
      regardless — a full name is only ever seen by someone who has matched,
      opened a conversation, or been revealed to.
    */}
        {onName ? <NameSeen /> : null}
        {onName ? (
          <TextField
            size="large"
            label="Your name"
            placeholder="First and last name"
            value={name}
            onChangeText={setName}
            error={nameError}
            onBlur={() => setNameLeft(true)}
            limit={counterLimit(name, PROFILE_LIMITS.name)}
            measure={serverLength}
            autoCapitalize="words"
            // A name is not a word to correct.
            autoCorrect={false}
            autoComplete="name"
            textContentType="name"
            // The birth date is three boxes of its own, which the keyboard cannot walk to: done puts it away.
            returnKeyType="done"
            testID="onboarding-name"
          />
        ) : (
          <View style={styles.date}>
            <DateField
              label="Date of birth"
              value={[boxes.day, boxes.month, boxes.year] as DateParts}
              disabled={ageLocked}
              onChange={([day, month, year]) => setDob({ day, month, year })}
              error={dateError}
              testID="onboarding-dob"
            />
            {/* Under 18 is a dead end on this account, so the exit sits beside the sentence. */}
            <Swap>
              {ageLocked ? (
                <Button label="Sign out" kind="tertiary" size="sm" onPress={() => setConfirmSignOut(true)} testID="onboarding-under-age-sign-out" />
              ) : null}
            </Swap>
          </View>
        )}

        <Sheet
          visible={confirmSignOut}
          onClose={() => setConfirmSignOut(false)}
          icon="log-out"
          title="Sign out?"
          body="What you’ve filled in stays on this phone, so you can pick up here when you sign back in."
          actions={[
            {
              label: 'Cancel',
              kind: 'secondary',
              onPress: () => setConfirmSignOut(false),
              disabled: signingOut,
            },
            {
              label: 'Sign out',
              kind: 'primary',
              onPress: () => void leave(),
              loading: signingOut,
            },
          ]}
          testID="sign-out-sheet"
        />
      </>
    </OnboardingScreen>
  )
}

const styles = StyleSheet.create({
  // 40 over the field's label: the body's own gap, and the rest here.
  seen: { borderTopWidth: 1, borderTopColor: COLOR.hairline, marginBottom: SPACE.lg },
  seenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.lg,
    minHeight: SIZE.rowTwoLine,
    paddingVertical: SPACE.md,
    borderBottomWidth: 1,
    borderBottomColor: COLOR.hairline,
  },
  seenLine: { flex: 1, color: COLOR.textSecondary },
  date: { gap: SPACE.sm },
})

/*
 * Wrapped so `lib/perf.tsx` can report what this screen costs to render.
 * `ScreenProfiler` is the children untouched in production — see its header.
 */
export default function BasicsScreen() {
  return (
    <ScreenProfiler id="onboard-basics">
      <BasicsScreenInner />
    </ScreenProfiler>
  )
}
