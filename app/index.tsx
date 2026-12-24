import { ScreenProfiler } from '../lib/perf'
import { googleSignInConfig } from '../lib/googleConfig'
import {
  GoogleSignin,
  statusCodes
} from '@react-native-google-signin/google-signin'
import * as AppleAuthentication from 'expo-apple-authentication'
import { Image } from 'expo-image'
import { router, usePathname } from 'expo-router'
import React, { useEffect, useRef, useState } from 'react'
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { currentDeviceInfo } from '../components/onboarding/authForm'
import { Dock } from '../components/ds/Dock'
import { GoogleMark } from '../components/onboarding/GoogleMark'
import { Lockup } from '../components/onboarding/Lockup'
import { emailSheet, handover, setLandingUnder } from '../lib/emailSheet'
import { mapCreditLine } from '../lib/mapStyleEmber'
import { MAP_STILL } from '../lib/onboardingAssets'
import { MapCredit } from '../components/home/MapCredit'
import { useSettleIn } from '../components/onboarding/useSettleIn'
import FadeInUp from '../components/motion/FadeInUp'
import { bannerFadeIn, bannerOut } from '../components/motion/presence'
import ScalePress from '../components/motion/ScalePress'
import { DiscMark } from '../components/ds/DiscMark'
import { Spinner } from '../components/ds/Loader'
import { font, PRESSED_WASH, useBoldText, useAnnounced } from '../components/ds/shared'
import { GradientFill, SolidBarFade } from '../components/ui/GradientFill'
import { Icon } from '../components/ui/Icon'
import { LegalLine } from '../components/LegalLine'
import { Logger } from '../lib/logger'
import { COLOR, DURATION, ICON, MAX_FONT_SCALE, PRESS, RADIUS, RISE, SIZE, SPACE, STAGGER } from '../lib/design/tokens'
import { H } from '../lib/haptics'
import { OPACITY } from '../lib/theme'
import { setAccountState, useAccountState } from '../lib/accountState'
import { pendingEventId, pendingEventLink } from '../lib/pendingRoute'
import { accountRefusalOf, SESSION_END_NOTICE } from '../lib/sessionEnd'
import { consumeSessionEnd } from '../lib/sessionEvents'
import { socialSignInMessage } from '../lib/signInRefusal'
import { retryAuth, signInWithApple, signInWithGoogle, useAuth } from '../lib/useAuth'
import { PendingInvite } from '../components/friends/PendingInvite'
import { AccountStateScreen } from '../components/system/AccountStateScreen'
import { SystemScreen } from '../components/system/SystemScreen'
import { backByLabel, outageNote } from '../lib/outage'
import { useAutoRetry } from '../lib/useAutoRetry'
import { HeldLink } from '../components/system/HeldLink'

/** The mark alone, used only on the brief holding state (Flow 1 landing 08). */
const MONOGRAM_HEIGHT = 96
/** The still is whole down to 60% of its box, then gone into the ink by its foot (mock-up 01). */
const MAP_FADE = '40%'
/** Its least height, where the words and the buttons take the phone: the pin stays clear of the clock. */
const MAP_MIN = 232
/** The pin's upper edge stands this far above the middle of the map: mock-up 01 has the pin's own middle 4 under the map's. */
const PIN_ABOVE_MIDDLE = SIZE.control / 2 - SPACE.xs
/**
 * Google's and email's labels. iOS draws Apple's button itself, label and all, at a size nobody can set and that never grows.
 * So on iOS ours take the role that reads alike beside it at the default text size (SCRUM-1758). They still grow, to 22 pt: a
 * person who sets larger text does not get smaller words for the sake of the match, so from there ours stand a little taller.
 * If Apple's label changes size, these follow it. Android has no such button.
 */
const PROVIDER_LABEL = { ios: { role: 'heading', grows: 1.1 }, android: { role: 'button', grows: 1.3 } } as const
/** Laid out: a sheet that opens now goes over the landing. */
const markDrawn = () => setLandingUnder(true)
/** The buttons rise 12 pt from 200 ms in, 40 ms apart (motion #1). */
const ENTRANCE_AT = 200

/*
 * Google's own button chrome — white fill, #1F1F1F ink — from its sign-in
 * branding guidelines. Brand colours, not ours, so they stay literal.
 */
// design-exception: Google sign-in button fill, per Google's branding guidelines
const GOOGLE_FILL = '#FFFFFF'
// design-exception: Google sign-in button text and mark, per Google's branding guidelines
const GOOGLE_INK = '#1F1F1F'

function IndexInner() {
  const { user, loading, unreachable, outage } = useAuth()
  // An account the server refused: a screen of its own, with no sign-in buttons on it (Flow 15 15.1 to 15.3).
  const accountState = useAccountState()
  const bold = useBoldText()
  const providerLabel = Platform.OS === 'ios' ? PROVIDER_LABEL.ios : PROVIDER_LABEL.android
  const insets = useSafeAreaInsets()
  const settle = useSettleIn()
  // The email sheet is drawn over this screen rather than in its place (Flow 1c, option C, 2026-11-04).
  const pathname = usePathname()
  const underSheet = pathname === '/sign-in' || pathname === '/forgot-password'
  // The handover to the sheet (lib/emailSheet): the words and the buttons leave as it rises over them.
  const sheet = emailSheet()
  useEffect(() => () => setLandingUnder(false), [])
  const wordsFade = useAnimatedStyle(() => ({ opacity: handover(sheet.progress.get()).tagline }))
  const dockFade = useAnimatedStyle(() => ({ opacity: handover(sheet.progress.get()).dock }))
  /*
   * Which provider is in flight, not just whether one is. With one boolean,
   * tapping Apple put Google's button into its spinner — the wrong button
   * said it was working. Every way in is still off while either runs.
   */
  const [signingIn, setSigningIn] = useState<'google' | 'apple' | null>(null)
  const [appleSignInAvailable, setAppleSignInAvailable] = useState(false)
  /*
   * Every failure here used to be `Logger.error` and nothing else: the spinner
   * stopped, the screen did not change, and the user was left to guess. This is
   * the single worst thing about the old screen, and it is why a broken Google
   * client id went unnoticed in production for as long as it did.
   */
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Configure Google Sign In once
    GoogleSignin.configure(googleSignInConfig())
  }, [])

  useEffect(() => {
    if (Platform.OS !== 'ios') return
    AppleAuthentication.isAvailableAsync().then(setAppleSignInAvailable).catch(() => {})
  }, [])

  /*
   * Why they are looking at this screen, when the server put them here.
   *
   * A refresh token the server refused clears the session from a background
   * call, and the phone is at this screen the next morning with no
   * explanation. Same slot as a sign-in failure — it is the same kind of news.
   */
  const [notice, setNotice] = useState<string | null>(null)
  useAnnounced(error || notice)
  useEffect(() => {
    if (user || loading || unreachable) return
    consumeSessionEnd().then((end) => {
      if (!end) return
      const { reason, sentence } = end
      // Suspended, a staff account, a deleted one: not a notice over the sign-in buttons but a screen (Flow 15 15.1 to 15.3).
      if (reason === 'suspended' || reason === 'staff' || reason === 'deleted') return setAccountState({ kind: reason, sentence })
      // Signed out elsewhere, a password reset: the reason, in the dock (15.4). Otherwise the server's sentence, or the generic line.
      setNotice(reason === 'expired' && sentence ? sentence : SESSION_END_NOTICE[reason])
    })
  }, [user, loading, unreachable])

  // Navigation is handled centrally in RootLayout to avoid race conditions/loops

  const [mapHeight, setMapHeight] = useState(0)
  /** What the map has left from the pin's upper edge down. */
  const [pinRoom, setPinRoom] = useState(0)
  // Not before both heights are known, so nobody sees it move. Not where the map has no room for all of it: a picture never pushes a way to sign in down the page.
  const pinFits = mapHeight > 0 && pinRoom >= SIZE.control

  /** How many times the can't-reach screen has tried, by hand or by itself ("Tried 2×"). */
  const [tries, setTries] = useState(0)
  /** Try again on the unreachable screen: a second failure is answered once (the first was the primary's press-in). */
  const retrying = useRef(false)
  /** When email was last pressed: a second tap before the form has risen opened it twice, one on the other. */
  const emailAt = useRef(0)
  /** One try at a time, by hand or by itself: a second while one runs is dropped, not stacked. */
  const attempt = async () => {
    if (retrying.current) return null
    retrying.current = true
    try {
      const state = await retryAuth()
      setTries((n) => n + 1)
      return state
    } finally {
      retrying.current = false
    }
  }
  const tryAgain = async () => {
    const state = await attempt()
    if (state?.unreachable) H.error()
  }
  // It keeps trying by itself, silently (Flow 15 15.13): no haptic, the button spins as it does for a hand's try.
  useAutoRetry(unreachable, attempt)

  const handleGoogleSignIn = async () => {
    if (signingIn) return
    try {
      setSigningIn('google')
      setError(null)
      Logger.info('auth', 'Starting Google Sign In...')

      if (Platform.OS === 'android') {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true })
      }
      const userInfo = await GoogleSignin.signIn()

      if (userInfo.data?.idToken) {
        // Get device info for the backend
        const deviceInfo = currentDeviceInfo()

        // Sign in via admin backend
        const result = await signInWithGoogle(userInfo.data.idToken, deviceInfo)

        if (!result.success) {
          // The server's reason when it refused the account (SCRUM-289);
          // thrown into the catch below it became the generic line.
          Logger.error('auth', 'Backend auth error', { error: result.error, errorCode: result.errorCode })
          // The server said no: answered once, as the refusal lands (not for a cancelled chooser).
          H.error()
          const refusal = accountRefusalOf(result)
          if (refusal) return setAccountState({ kind: refusal, sentence: result.error })
          setError(socialSignInMessage('Google', result))
          return
        }

        // The server's yes, once (readme #97); a refusal above played its H.error.
        H.success()
        Logger.info('auth', 'Google Sign In successful', { isNewUser: result.isNewUser })

        // Where a new account goes is decided in `app/_layout.tsx`, which
        // owns routing. Pushing from here raced that effect and lost.
      } else {
        throw new Error('No ID token received from Google')
      }
    } catch (err: any) {
      Logger.error('auth', 'Google Sign In failed', { error: err })

      // Cancelling is a choice, not a failure — saying "something went wrong"
      // when someone deliberately backed out is both wrong and irritating.
      if (err.code === statusCodes.SIGN_IN_CANCELLED) {
        Logger.info('auth', 'User cancelled sign in')
      } else if (err.code === statusCodes.IN_PROGRESS) {
        Logger.info('auth', 'Sign in already in progress')
      } else if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        // Actionable, and nothing we do can fix it — so it gets its own copy
        // rather than the generic message.
        setError('Google Play services needs updating before you can sign in with Google.')
        H.error()
      } else {
        setError("Couldn’t sign in with Google. Try again.")
        H.error()
      }
    } finally {
      setSigningIn(null)
    }
  }

  const handleAppleSignIn = async () => {
    if (signingIn) return
    try {
      setSigningIn('apple')
      setError(null)
      Logger.info('auth', 'Starting Apple Sign In...')

      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      })

      if (!credential.identityToken) {
        throw new Error('No identity token received from Apple')
      }

      const deviceInfo = currentDeviceInfo()

      const result = await signInWithApple(
        credential.identityToken,
        credential.fullName
          ? { givenName: credential.fullName.givenName, familyName: credential.fullName.familyName }
          : undefined,
        deviceInfo
      )

      if (!result.success) {
        Logger.error('auth', 'Backend auth error', { error: result.error, errorCode: result.errorCode })
        H.error()
        const refusal = accountRefusalOf(result)
        if (refusal) return setAccountState({ kind: refusal, sentence: result.error })
        setError(socialSignInMessage('Apple', result))
        return
      }

      H.success()
      Logger.info('auth', 'Apple Sign In successful', { isNewUser: result.isNewUser })

      // Same as Google above: the layout effect routes new accounts.
      // Navigation will happen automatically via useAuth hook
    } catch (err: any) {
      if (err.code === 'ERR_REQUEST_CANCELED') {
        Logger.info('auth', 'User cancelled Apple sign in')
      } else {
        Logger.error('auth', 'Apple Sign In failed', { error: err })
        setError("Couldn’t sign in with Apple. Try again.")
        H.error()
      }
    } finally {
      setSigningIn(null)
    }
  }

  /*
   * A session is stored, and the server could not be reached to confirm it.
   *
   * Nothing refused it, so this is not the sign-in screen: offering Google and
   * Apple to somebody who is already signed in sends them to redo something
   * that was never undone. Checked before `loading` so Try again keeps this
   * screen, with its button busy, instead of dropping to the splash.
   */
  if (accountState && !user) return <AccountStateScreen state={accountState} />

  if (unreachable) {
    const maintenance = outage?.kind === 'maintenance'
    const back = outage?.kind === 'maintenance' ? backByLabel(outage.until) : null
    return (
      <SystemScreen
        icon={maintenance ? 'wrench' : 'cloud-off'}
        title={maintenance ? 'Back in a moment' : 'Can’t reach Blend’n'}
        body={
          maintenance
            ? `Blend’n is being worked on. You’re still signed in.${back ? ` Expected back by ${back}.` : ''}`
            : 'You’re still signed in. Nothing you saved or said has gone anywhere.'
        }
        note={maintenance ? undefined : outageNote(tries)}
        // The state's one action: the gradient primary when the server is down (H.primary, a second failure H.error); maintenance is the secondary, since pressing it will not bring it back sooner.
        actions={[{ label: 'Try again', kind: maintenance ? 'secondary' : 'primary', loading, onPress: () => void tryAgain() }]}
        testID="unreachable"
      />
    )
  }

  /*
   * Auth is still resolving: the mark alone, for the frame or two the root layout takes to decide where to send
   * them, on ink. Authenticated is the same frame, held so nothing flashes on the way out.
   */
  if (loading || user) {
    return (
      <View style={styles.root}>
        <View
          accessible
          testID="auth-resolving"
          accessibilityRole="progressbar"
          accessibilityLabel="Loading"
          accessibilityState={{ busy: true }}
          style={styles.resolving}
        >
          <DiscMark height={MONOGRAM_HEIGHT} fill="gradient" />
        </View>
      </View>
    )
  }

  /*
   * Signed out (mock-up 01): the city's map with a pin on it, the lockup and its line on the left under it, and the ways in
   * on the page itself. The brand colour arrives through the mark and the pin rather than through a button, because Google's
   * mark has to sit on Google's chrome and Apple's button is Apple's.
   */
  const google = signingIn === 'google'
  const apple = signingIn === 'apple'
  const dimmed = (own: boolean) => (signingIn && !own ? styles.dim : null)
  // Each way in rises 12 pt, 40 ms after the one above (motion #1); the message above them is not one of them.
  const rise = (index: number) => ({ delay: ENTRANCE_AT + index * STAGGER.loose, distance: RISE.message, duration: DURATION.medium })

  return (
    <View
      testID="landing-root"
      style={styles.root}
      // Under the sheet the form is the screen: a screen reader stays on it.
      accessibilityElementsHidden={underSheet}
      importantForAccessibility={underSheet ? 'no-hide-descendants' : 'auto'}
    >
      {/* At rest it fills the screen; when the words and the buttons outgrow it (large text), the page scrolls. */}
      <ScrollView testID="landing-scroll" contentContainerStyle={styles.page} alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
      {/* The map takes what the words and the buttons leave. */}
      <View testID="landing-map" style={styles.map} onLayout={(e) => setMapHeight(e.nativeEvent.layout.height)}>
        {/* A picture: none of it is read. */}
        <View testID="landing-picture" style={styles.picture} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Image source={MAP_STILL} contentFit="cover" transition={DURATION.medium} style={StyleSheet.absoluteFill} />
          <SolidBarFade color={COLOR.ink} pointerEvents="none" style={styles.mapFade} />
        </View>
        {/* In the flow, so the map always reaches the foot of the credit. Gone under the sheet: its Back sits here, and it says the invite itself. */}
        <Animated.View
          testID="landing-notes"
          style={[styles.notes, { paddingTop: insets.top + SPACE.md, minHeight: mapHeight / 2 }, dockFade]}
          pointerEvents={underSheet || signingIn ? 'none' : 'box-none'}
        >
          {/* A link tapped while signed out is held through sign-in; say so (Flow 15 15.12 02). */}
          {pendingEventLink() ? <HeldLink eventId={pendingEventId()} /> : null}
          {/* Whose invite is waiting, when an invite link brought them here. */}
          <PendingInvite />
          <MapCredit text={mapCreditLine(false)} stays />
        </Animated.View>
        {/* A picture too. It follows the notes in their column, so an invite that moves the credit moves the pin in the same frame: it is never under the credit (SCRUM-1779). */}
        <View
          testID="landing-pin-room"
          style={styles.pinRoom}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          onLayout={(e) => setPinRoom(e.nativeEvent.layout.height)}
        >
          {pinFits ? (
            <View testID="landing-pin" style={styles.pinRing}>
              <GradientFill style={styles.pin}>
                <Icon name="map-pin" size={ICON.control} color={COLOR.textPrimary} />
              </GradientFill>
            </View>
          ) : null}
        </View>
      </View>

      <Animated.View style={[styles.brand, settle]} testID="landing-brand">
        <Animated.View style={[styles.words, wordsFade]}>
          <Lockup testID="landing-lockup" />
          <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE.display} style={[font('display', bold), styles.tagline]}>
            {'Same place. Same vibe.\nInstant connections.'}
          </Text>
        </Animated.View>
      </Animated.View>

      <Animated.View style={dockFade} pointerEvents={underSheet ? 'none' : 'auto'}>
      <Dock glass={false} gap={SPACE.md} testID="landing-dock" onHeight={markDrawn}>
        {/*
          * Said to screen readers as it arrives (`useAnnounced`, the live region on Android), so someone mid-gesture is
          * told rather than left waiting. A toast would auto-dismiss and be missed entirely.
          */}
        {error && (
          <Animated.View entering={bannerFadeIn} exiting={bannerOut} style={styles.message}>
            <Icon name="circle-alert" size={ICON.inline} color={COLOR.destructive} />
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.errorText]} accessibilityRole="alert" accessibilityLiveRegion="assertive">
              {error}
            </Text>
          </Animated.View>
        )}
        {!error && notice && (
          <Animated.Text entering={bannerFadeIn} exiting={bannerOut} maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.notice]} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {notice}
          </Animated.Text>
        )}

        {/*
          * "Continue with Google", not "Get Started".
          *
          * The old label was a black pill wired to Google with no Google
          * branding anywhere on it. That is three problems: it breaks Google's
          * sign-in branding requirements, it is deceptive — a user expecting a
          * signup form gets an account chooser for an identity they may not
          * want to use — and once email sign-in exists it is ambiguous between
          * three different flows.
          */}
        <FadeInUp {...rise(0)}>
          <ScalePress
            onPress={handleGoogleSignIn}
            disabled={!!signingIn}
            pressedScale={Platform.OS === 'android' ? 1 : PRESS.scale}
            android_ripple={{ color: PRESSED_WASH.android }}
            accessibilityRole="button"
            accessibilityLabel="Continue with Google"
            accessibilityState={{ disabled: !!signingIn, busy: google }}
            style={[styles.googleButton, dimmed(google)]}
          >
            {google ? (
              <Spinner size={20} dark />
            ) : (
              <>
                <GoogleMark />
                <Text style={[font(providerLabel.role, bold), styles.googleLabel]} maxFontSizeMultiplier={providerLabel.grows}>Continue with Google</Text>
              </>
            )}
          </ScalePress>
        </FadeInUp>

        {Platform.OS === 'ios' && appleSignInAvailable && (
          /*
           * WHITE, not BLACK: the page is ink, and a black button would vanish.
           */
          <FadeInUp {...rise(1)}>
            <View pointerEvents={signingIn ? 'none' : 'auto'} style={dimmed(apple)}>
              {/* The system draws this button and has no busy state; its spinner sits over it. */}
              <AppleAuthentication.AppleAuthenticationButton
                // "Continue with Apple", parallel to Google's and email's (D11).
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
                cornerRadius={RADIUS.button}
                style={styles.appleButton}
                onPress={handleAppleSignIn}
              />
              {apple ? (
                <View style={styles.appleBusy} pointerEvents="none">
                  <Spinner size={20} dark />
                </View>
              ) : null}
            </View>
          </FadeInUp>
        )}

        {/* Outlined rather than filled: email is the third option, and the same weight as the two providers would make the screen three shouts. */}
        <FadeInUp {...rise(2)}>
          <ScalePress
            /*
             * The notice goes with them. Somebody the server signed out who
             * picks email lands on a form that otherwise says nothing about
             * why they are there.
             */
            onPress={() => {
              // abs: a phone clock set back would otherwise hold email off until it caught up.
              if (Math.abs(Date.now() - emailAt.current) < DURATION.long) return
              emailAt.current = Date.now()
              router.push(notice ? { pathname: '/sign-in', params: { notice } } : '/sign-in')
            }}
            disabled={!!signingIn}
            pressedScale={Platform.OS === 'android' ? 1 : PRESS.scale}
            android_ripple={{ color: PRESSED_WASH.android }}
            accessibilityRole="button"
            accessibilityLabel="Continue with email"
            accessibilityState={{ disabled: !!signingIn }}
            style={[styles.emailButton, signingIn ? styles.dim : null]}
          >
            <Icon name="mail" size={ICON.control} color={COLOR.textPrimary} />
            <Text style={[font(providerLabel.role, bold), styles.emailLabel]} maxFontSizeMultiplier={providerLabel.grows}>Continue with email</Text>
          </ScalePress>
        </FadeInUp>

        <FadeInUp {...rise(3)}>
          <LegalLine lead="By continuing you" />
        </FadeInUp>
      </Dock>
      </Animated.View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLOR.ink },
  resolving: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },

  page: { flexGrow: 1 },
  map: { flexGrow: 1, minHeight: MAP_MIN },
  picture: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  // A held link, an invite, then the map's credit under them: down to the middle of the map at least. The pin starts this padding above their foot, so it stands right under the credit.
  notes: { gap: SPACE.sm, paddingHorizontal: SPACE.gutter, paddingBottom: PIN_ABOVE_MIDDLE },
  // The rest of the map. Its own height is 0, so the map never grows for the pin.
  pinRoom: { height: 0, flexGrow: 1, marginTop: -PIN_ABOVE_MIDDLE, alignItems: 'center', overflow: 'hidden' },
  mapFade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: MAP_FADE },
  // An ink ring round the disc, so it reads on any street. Not a border on the gradient: Android paints the gradient over it.
  pinRing: { width: SIZE.control, height: SIZE.control, padding: SPACE.xs, borderRadius: RADIUS.capsule, backgroundColor: COLOR.ink },
  pin: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.capsule, overflow: 'hidden' },
  brand: { alignItems: 'flex-start', paddingTop: SPACE.sm, paddingBottom: SPACE.xl, paddingHorizontal: SPACE.gutter },
  words: { alignItems: 'flex-start', gap: SPACE.lg },
  tagline: { color: COLOR.textPrimary },

  // Centred under the buttons like the notice (owner, 2026-10-21: the frame's left-aligned refusal read as off-centre).
  message: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: SPACE.sm },
  errorText: { flexShrink: 1, textAlign: 'center', color: COLOR.destructive },
  notice: { color: COLOR.textSecondary, textAlign: 'center' },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    height: SIZE.primary,
    borderRadius: RADIUS.button,
    backgroundColor: GOOGLE_FILL,
    overflow: 'hidden',
  },
  googleLabel: { color: GOOGLE_INK },
  emailLabel: { color: COLOR.textPrimary },
  appleButton: { width: '100%', height: SIZE.primary },
  emailButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    height: SIZE.primary,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    borderColor: COLOR.hairlineStrong,
    overflow: 'hidden',
  },
  dim: { opacity: OPACITY.disabled },
  // Over the system-drawn Apple button, which has no busy state of its own.
  appleBusy: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.button,
    backgroundColor: GOOGLE_FILL,
  },
})


/*
 * Wrapped so `lib/perf.tsx` can report what this screen costs to render.
 * `ScreenProfiler` is the children untouched in production — see its header.
 */
export default function Index() {
  return (
    <ScreenProfiler id="splash-signin">
      <IndexInner />
    </ScreenProfiler>
  )
}
