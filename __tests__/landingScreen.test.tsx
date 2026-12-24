/*
 * `/` (Flow 1 landing 01 to 10): auth resolving (the mark alone), unreachable (Try again, answered once when it fails
 * again), the three ways in, Google and Apple busy (the others dim), a refusal inline with its one H.error (a cancelled
 * chooser has none), and the session-ended notice. Laid out as mock-up 01: the map on top, the lockup and its line on the
 * left over the buttons, on the page itself.
 */
import { act, fireEvent, render, screen, userEvent, within } from '@testing-library/react-native'
import React from 'react'
import { AppState, Platform, StyleSheet } from 'react-native'

import { DURATION, MAX_FONT_SCALE, TYPE } from '../lib/design/tokens'
import { H } from '../lib/haptics'

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
const mockAuth = jest.fn()
const mockRetry = jest.fn()
const mockGoogle = jest.fn()
const mockSignInWithGoogle = jest.fn()
const mockSignInWithApple = jest.fn()
const mockNotice = jest.fn()
let mockPath = '/'
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, usePathname: () => mockPath }))
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('../lib/perf', () => ({ ScreenProfiler: ({ children }: { children: React.ReactNode }) => children }))
jest.mock('../lib/logger', () => ({ Logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } }))
jest.mock('../lib/useAuth', () => ({
  useAuth: () => mockAuth(),
  retryAuth: () => mockRetry(),
  signInWithGoogle: (...args: unknown[]) => mockSignInWithGoogle(...args),
  signInWithApple: (...args: unknown[]) => mockSignInWithApple(...args),
}))
// What the last session's end was: null, or `{ reason, sentence? }` (Flow 15 #1 to #4).
jest.mock('../lib/sessionEvents', () => ({ consumeSessionEnd: () => mockNotice() }))
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { configure: jest.fn(), hasPlayServices: jest.fn(), signIn: (...args: unknown[]) => mockGoogle(...args) },
  statusCodes: { SIGN_IN_CANCELLED: 'CANCELLED', IN_PROGRESS: 'IN_PROGRESS', PLAY_SERVICES_NOT_AVAILABLE: 'NO_PLAY' },
}))
jest.mock('expo-apple-authentication', () => {
  const { View } = jest.requireActual('react-native')
  return {
    isAvailableAsync: jest.fn(async () => true),
    signInAsync: jest.fn(),
    AppleAuthenticationButton: (props: object) => <View testID="apple-button" {...props} />,
    AppleAuthenticationButtonType: { SIGN_IN: 0, CONTINUE: 1 },
    AppleAuthenticationButtonStyle: { WHITE: 0 },
    AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
  }
})
jest.mock('../components/friends/PendingInvite', () => {
  const { Text } = jest.requireActual('react-native')
  return { PendingInvite: () => <Text>Priya invited you</Text> }
})

// Any glass or blur says so: a bare dock draws neither (control: the same dock with its bar).
jest.mock('expo-glass-effect', () => {
  const { View: V } = jest.requireActual('react-native')
  return { GlassView: ({ children, ...props }: { children?: React.ReactNode }) => <V {...props}><V testID="glass" />{children}</V>, isGlassEffectAPIAvailable: () => true, isLiquidGlassAvailable: () => true }
})
jest.mock('expo-blur', () => {
  const { View: V } = jest.requireActual('react-native')
  return { BlurView: ({ children, ...props }: { children?: React.ReactNode }) => <V {...props}><V testID="glass" />{children}</V> }
})

import { router } from 'expo-router'
import Index from '../app/index'
import { setAccountState } from '../lib/accountState'
import { mapCreditLine } from '../lib/mapStyleEmber'
import { openWhenReady, resetPendingRoute } from '../lib/pendingRoute'

const HIDDEN = { includeHiddenElements: true }
const TAGLINE = 'Same place. Same vibe. Instant connections.'
const signedOut = { user: null, loading: false, unreachable: false }
const on = (os: 'ios' | 'android') => Object.defineProperty(Platform, 'OS', { value: os, configurable: true })
let error: jest.SpyInstance
let success: jest.SpyInstance
beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
  mockPath = '/'
  on('ios')
  mockAuth.mockReturnValue(signedOut)
  mockNotice.mockResolvedValue(null)
  error = jest.spyOn(H, 'error').mockImplementation(() => {})
  success = jest.spyOn(H, 'success').mockImplementation(() => {})
  jest.spyOn(H, 'primary').mockImplementation(() => {})
})
afterEach(() => jest.useRealTimers())

const draw = async () => {
  await render(<Index />)
  await act(async () => {})
}
const google = () => screen.getByLabelText('Continue with Google')

describe('holding states', () => {
  it('auth resolving is the mark alone, announced as loading, with no way in', async () => {
    mockAuth.mockReturnValue({ ...signedOut, loading: true })
    await draw()
    expect(screen.getByTestId('auth-resolving').props.accessibilityState).toMatchObject({ busy: true })
    expect(screen.queryByTestId(/^galaxy-/, { includeHiddenElements: true })).toBeNull()
    expect(screen.queryByLabelText('Continue with Google')).toBeNull()
  })

  it('a signed-in person sees the same frame until the root layout routes them', async () => {
    mockAuth.mockReturnValue({ ...signedOut, user: { id: 'u1' } })
    await draw()
    expect(screen.getByTestId('auth-resolving')).toBeTruthy()
  })

  it('unreachable keeps the session and offers Try again, not sign-in', async () => {
    mockAuth.mockReturnValue({ ...signedOut, unreachable: true })
    await draw()
    expect(screen.getByText('Can’t reach Blend’n')).toBeTruthy()
    expect(screen.getByText('You’re still signed in. Nothing you saved or said has gone anywhere.')).toBeTruthy()
    expect(screen.getByText('Retries on its own every 30 s')).toBeTruthy()
    expect(screen.queryByLabelText('Continue with Google')).toBeNull()
  })

  it('Try again that fails again is answered once; one that works is silent', async () => {
    mockAuth.mockReturnValue({ ...signedOut, unreachable: true })
    mockRetry.mockResolvedValue({ unreachable: true })
    await draw()
    await fireEvent.press(screen.getByLabelText('Try again'))
    expect(mockRetry).toHaveBeenCalledTimes(1)
    expect(error).toHaveBeenCalledTimes(1)
    mockRetry.mockResolvedValue({ unreachable: false })
    await fireEvent.press(screen.getByLabelText('Try again'))
    expect(error).toHaveBeenCalledTimes(1)
  })
})

describe('the ways in', () => {
  it('iOS: Google, Apple, then email, and the legal line', async () => {
    await draw()
    expect(google()).toBeTruthy()
    expect(screen.getByTestId('apple-button')).toBeTruthy()
    expect(screen.getByLabelText('Continue with email')).toBeTruthy()
    expect(screen.getByText(/By continuing you/)).toBeTruthy()
    expect(screen.getByText(TAGLINE)).toBeTruthy()
    expect(screen.getByText('Priya invited you')).toBeTruthy()
  })

  it('its line is the page’s one heading, for a screen reader', async () => {
    await draw()
    expect(screen.getAllByRole('header').map((h) => h.props.children)).toEqual(['Same place. Same vibe.\nInstant connections.'])
  })

  it('the legal line never breaks inside "Privacy Policy" or after "Terms"', async () => {
    await draw()
    expect(screen.getByText('Privacy\u00A0Policy')).toBeTruthy()
    expect(screen.getByText(/By continuing you/).props.children).toContain('\u00A0and ')
  })

  // Apple's button draws its own label on iOS: capitals 15 pt tall at every text size (measured, SCRUM-1758). Ours, at 0.754 of the
  // font size, are within 1 pt of it at the default size (15.1). Above it they grow on, to 22 pt, and stand up to 1.6 pt taller:
  // larger text never gets smaller words for the sake of the match.
  it.each([
    ['ios', TYPE.heading, 1.1],
    ['android', TYPE.button, 1.3],
  ] as const)('on %s Google and email say their name at the size that reads alike there, 8 from their mark', async (os, role, grows) => {
    on(os)
    await draw()
    for (const label of ['Continue with Google', 'Continue with email']) {
      const words = screen.getByText(label)
      expect(StyleSheet.flatten(words.props.style)).toMatchObject({ fontFamily: role.fontFamily, fontSize: role.fontSize })
      expect(words.props.maxFontSizeMultiplier).toBe(grows)
      expect(StyleSheet.flatten(screen.getByLabelText(label).props.style).gap).toBe(8)
    }
  })

  it('Android has no Apple button', async () => {
    on('android')
    await draw()
    expect(screen.queryByTestId('apple-button')).toBeNull()
    expect(google()).toBeTruthy()
  })

  it('email carries the session-ended notice to the form', async () => {
    mockNotice.mockResolvedValue({ reason: 'expired' })
    await draw()
    expect(screen.getByText('You were signed out. Sign in again to continue.')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Continue with email'))
    expect(router.push).toHaveBeenCalledWith({ pathname: '/sign-in', params: { notice: 'You were signed out. Sign in again to continue.' } })
  })

  it('email without a notice is a plain push', async () => {
    await draw()
    await fireEvent.press(screen.getByLabelText('Continue with email'))
    expect(router.push).toHaveBeenCalledWith('/sign-in')
  })

  it('two quick taps on email open the form once (control: a later tap opens it again)', async () => {
    await draw()
    const email = screen.getByLabelText('Continue with email')
    await userEvent.press(email)
    await userEvent.press(email)
    expect(router.push).toHaveBeenCalledTimes(1)
    jest.advanceTimersByTime(DURATION.long)
    await userEvent.press(email)
    expect(router.push).toHaveBeenCalledTimes(2)
  })

  it('a clock set back between two taps does not lock email out', async () => {
    await draw()
    const email = screen.getByLabelText('Continue with email')
    await userEvent.press(email)
    jest.setSystemTime(Date.now() - 60 * 60 * 1000)
    await userEvent.press(email)
    expect(router.push).toHaveBeenCalledTimes(2)
  })
})

describe('the success haptic on the server\'s yes (OUT-04)', () => {
  const appleButton = () => screen.getByTestId('apple-button')
  const AppleAuth = () => jest.requireMock('expo-apple-authentication') as { signInAsync: jest.Mock }

  it('Google: once on success, none on a refusal', async () => {
    mockGoogle.mockResolvedValue({ data: { idToken: 't' } })
    mockSignInWithGoogle.mockResolvedValue({ success: true, isNewUser: false })
    await draw()
    await userEvent.press(google())
    expect(success).toHaveBeenCalledTimes(1)

    jest.clearAllMocks()
    mockSignInWithGoogle.mockResolvedValue({ success: false, error: 'no', errorCode: 'FORBIDDEN' })
    await fireEvent.press(google())
    expect(success).not.toHaveBeenCalled()
  })

  it('Apple: once on success, none on a refusal', async () => {
    AppleAuth().signInAsync.mockResolvedValue({ identityToken: 'i', fullName: null })
    mockSignInWithApple.mockResolvedValue({ success: true, isNewUser: false })
    await draw()
    await fireEvent(appleButton(), 'press')
    expect(success).toHaveBeenCalledTimes(1)

    jest.clearAllMocks()
    mockSignInWithApple.mockResolvedValue({ success: false, error: 'no', errorCode: 'FORBIDDEN' })
    await fireEvent(appleButton(), 'press')
    expect(success).not.toHaveBeenCalled()
  })
})

describe('Google', () => {
  it('the server’s refusal is shown inline as an alert with one H.error, and it replaces the notice', async () => {
    mockNotice.mockResolvedValue({ reason: 'expired' })
    mockGoogle.mockResolvedValue({ data: { idToken: 't' } })
    mockSignInWithGoogle.mockResolvedValue({ success: false, error: 'Your account is suspended.', errorCode: 'FORBIDDEN' })
    await draw()
    await fireEvent.press(google())
    expect(screen.getByText('Your account is suspended.')).toBeTruthy()
    expect(screen.getByRole('alert', { name: 'Your account is suspended.' })).toBeTruthy()
    expect(screen.queryByText('You were signed out. Sign in again to continue.')).toBeNull()
    expect(error).toHaveBeenCalledTimes(1)
  })

  it('a cancelled chooser is a choice: no sentence, no haptic', async () => {
    mockGoogle.mockRejectedValue({ code: 'CANCELLED' })
    await draw()
    await fireEvent.press(google())
    expect(screen.queryByRole('alert')).toBeNull()
    expect(error).not.toHaveBeenCalled()
  })

  it('anything else is the generic line, once', async () => {
    mockGoogle.mockRejectedValue(new Error('boom'))
    await draw()
    await fireEvent.press(google())
    expect(screen.getByText("Couldn’t sign in with Google. Try again.")).toBeTruthy()
    expect(error).toHaveBeenCalledTimes(1)
  })

  it('while it runs it is busy in place and the other ways dim to 45% and cannot be pressed', async () => {
    let finish: (value: unknown) => void = () => {}
    mockGoogle.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    await draw()
    // The handler stays pending until `finish`: the press is made inside one act, which does not wait for it.
    await act(async () => {
      fireEvent.press(google())
    })
    expect(google().props.accessibilityState).toMatchObject({ busy: true })
    expect(StyleSheet.flatten(screen.getByLabelText('Continue with email').props.style).opacity).toBe(0.45)
    expect(screen.getByLabelText('Continue with email').props.accessibilityState).toMatchObject({ disabled: true })
    await act(async () => {
      finish({ data: {} })
    })
  })
})

describe('the account states (Flow 15 15.1 to 15.4)', () => {
  const SUSPENDED = "This account has been suspended. Contact support@blendn.app if you think that’s a mistake."
  const STAFF = 'This app is for attendees. Organizers, venue owners and sponsors sign in at the dashboard.'

  beforeEach(() => setAccountState(null))

  it('a suspended Google account is a screen of its own, the server’s sentence split into title and body, no way in', async () => {
    mockGoogle.mockResolvedValue({ data: { idToken: 't' } })
    mockSignInWithGoogle.mockResolvedValue({ success: false, error: SUSPENDED, errorCode: 'FORBIDDEN' })
    await draw()
    await fireEvent.press(google())
    await act(async () => {})
    expect(screen.getByText('This account has been suspended.')).toBeTruthy()
    expect(screen.getByTestId('account-suspended')).toBeTruthy()
    expect(screen.getByText(/Contact/)).toBeTruthy()
    expect(screen.queryByLabelText('Continue with Google')).toBeNull()
    expect(screen.queryByLabelText('Continue with email')).toBeNull()
    expect(error).toHaveBeenCalledTimes(1)
  })

  it('Back to start returns to the landing', async () => {
    setAccountState({ kind: 'suspended', sentence: SUSPENDED })
    await draw()
    await fireEvent.press(screen.getByRole('button', { name: 'Back to start' }))
    expect(google()).toBeTruthy()
  })

  it('a suspension that ended the session mid-use goes straight to the screen, not a notice', async () => {
    mockNotice.mockResolvedValue({ reason: 'suspended', sentence: SUSPENDED })
    await draw()
    expect(screen.getByTestId('account-suspended')).toBeTruthy()
    expect(screen.queryByText('You were signed out. Sign in again to continue.')).toBeNull()
  })

  it('a staff account says where to sign in, and opens the dashboard', async () => {
    mockNotice.mockResolvedValue({ reason: 'staff', sentence: STAFF })
    await draw()
    expect(screen.getByText('Sign in at the dashboard')).toBeTruthy()
    expect(screen.getByText(STAFF)).toBeTruthy()
    expect(screen.getByText('dashboard.blendn.app')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Open the dashboard' })).toBeTruthy()
  })

  it('a deleted Apple or Google account is told, once, that it cannot be signed into again', async () => {
    mockGoogle.mockResolvedValue({ data: { idToken: 't' } })
    mockSignInWithGoogle.mockResolvedValue({ success: false, error: 'Account not found', errorCode: 'UNAUTHORIZED' })
    await draw()
    await fireEvent.press(google())
    await act(async () => {})
    expect(screen.getByText('We couldn’t sign you in with that account')).toBeTruthy()
    expect(screen.queryByText(/try again/i)).toBeNull()
    expect(screen.getByRole('button', { name: 'Use a different account' })).toBeTruthy()
  })

  it.each([
    ['elsewhere', 'You were signed out on another device. Sign in again to continue.'],
    ['reset', 'Your password was reset. Sign in with the new one.'],
    ['expired', 'You were signed out. Sign in again to continue.'],
  ] as const)('%s is a notice in the dock, with the sign-in buttons still there', async (reason, line) => {
    mockNotice.mockResolvedValue({ reason })
    await draw()
    expect(screen.getByText(line)).toBeTruthy()
    expect(google()).toBeTruthy()
  })

  it('a session end the server worded itself shows its own sentence', async () => {
    mockNotice.mockResolvedValue({ reason: 'expired', sentence: 'Please sign in again.' })
    await draw()
    expect(screen.getByText('Please sign in again.')).toBeTruthy()
  })
})

describe('can’t reach, retrying, maintenance (Flow 15 15.13)', () => {
  it('counts its tries and keeps going by itself every 30 s, silently', async () => {
    // Mid-jitter: exactly 30 s (the wait is 24 to 36 s).
    jest.spyOn(Math, 'random').mockReturnValue(0.5)
    Object.defineProperty(AppState, 'currentState', { configurable: true, get: () => 'active' })
    mockAuth.mockReturnValue({ ...signedOut, unreachable: true })
    mockRetry.mockResolvedValue({ unreachable: true })
    await draw()
    expect(screen.getByText('Retries on its own every 30 s')).toBeTruthy()
    await act(async () => {
      jest.advanceTimersByTime(30_000)
    })
    expect(mockRetry).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Tried 1× · retries on its own every 30 s')).toBeTruthy()
    await act(async () => {
      jest.advanceTimersByTime(30_000)
    })
    expect(screen.getByText('Tried 2× · retries on its own every 30 s')).toBeTruthy()
    // An automatic try plays nothing.
    expect(error).not.toHaveBeenCalled()
  })

  it('maintenance says it is being worked on, when it is expected back, and is the secondary', async () => {
    const until = new Date(2026, 9, 21, 2, 30).getTime()
    mockAuth.mockReturnValue({ ...signedOut, unreachable: true, outage: { kind: 'maintenance', until } })
    await draw()
    expect(screen.getByText('Back in a moment')).toBeTruthy()
    expect(screen.getByText(/Blend’n is being worked on\. You’re still signed in\. Expected back by /)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
  })

  it('maintenance with no time named says only what it knows', async () => {
    mockAuth.mockReturnValue({ ...signedOut, unreachable: true, outage: { kind: 'maintenance', until: null } })
    await draw()
    expect(screen.getByText('Blend’n is being worked on. You’re still signed in.')).toBeTruthy()
  })
})

describe('a link held through sign-in (Flow 15 15.12 02)', () => {
  afterEach(() => resetPendingRoute())

  it('an event link says Sign in to open this', async () => {
    openWhenReady('/event/e1' as never)
    await draw()
    expect(screen.getByText('Sign in to open this')).toBeTruthy()
    expect(screen.getByText('An event · held for you')).toBeTruthy()
  })

  it('no held link, no pill', async () => {
    await draw()
    expect(screen.queryByTestId('held-link')).toBeNull()
  })
})

describe('one try at a time on the can’t-reach screen', () => {
  it('a press while a try is running (by hand or by itself) is dropped, not stacked', async () => {
    mockAuth.mockReturnValue({ ...signedOut, unreachable: true })
    let finish: (v: unknown) => void = () => {}
    mockRetry.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    await draw()
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Try again'))
    })
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Try again'))
    })
    expect(mockRetry).toHaveBeenCalledTimes(1)
    await act(async () => {
      finish({ unreachable: true })
    })
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Try again'))
    })
    expect(mockRetry).toHaveBeenCalledTimes(2)
  })
})

describe('the entry at large text and its parallel verbs (GO-12, A7/A27/A28)', () => {
  it('Apple says Continue, as Google and email do', async () => {
    await draw()
    expect(screen.getByTestId('apple-button').props.buttonType).toBe(1)
  })

  it('the tagline is a display line at display’s cap, and the page scrolls rather than cut it when it does not fit', async () => {
    await draw()
    expect(screen.getByText(TAGLINE).props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.display)
    expect(StyleSheet.flatten(screen.getByTestId('landing-scroll').props.contentContainerStyle)).toMatchObject({ flexGrow: 1 })
    expect(screen.getByTestId('landing-scroll').props.scrollEnabled).not.toBe(false)
  })

  it('a held link and an invite sit on the map and give it its least height, so they never land on the lockup', async () => {
    openWhenReady('/event/e1' as never)
    await draw()
    const map = screen.getByTestId('landing-map')
    expect(within(map).getByTestId('held-link')).toBeTruthy()
    expect(within(map).getByText('Priya invited you')).toBeTruthy()
    // In the flow: the map grows for them. And never so short that the pin goes under the clock.
    expect(StyleSheet.flatten(screen.getByTestId('landing-notes').props.style).position).not.toBe('absolute')
    expect(StyleSheet.flatten(map.props.style).minHeight).toBe(232)
    resetPendingRoute()
  })

  it('a screen reader hears whose invite is waiting before the ways in', async () => {
    await draw()
    const order = JSON.stringify(screen.toJSON())
    expect(order.indexOf('Priya invited you')).toBeGreaterThan(-1)
    expect(order.indexOf('Priya invited you')).toBeLessThan(order.indexOf('Continue with Google'))
  })

  it('no "or" between the ways in (mock-up 01)', async () => {
    await draw()
    expect(screen.queryByText('or', HIDDEN)).toBeNull()
  })
})

/** What the phone says after a layout: the height of the map, and what the map has left from the pin's upper edge down. */
const laidOut = async (map: number, room: number) => {
  for (const [id, height] of [['landing-map', map], ['landing-pin-room', room]] as const) {
    if (height) await fireEvent(screen.getByTestId(id, HIDDEN), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 402, height } } })
  }
}

describe('the pin on the map, clear of the credit (SCRUM-1779)', () => {
  const at = (id: string) => screen.getByTestId(id, HIDDEN)
  const styleOf = (id: string) => StyleSheet.flatten(at(id).props.style)
  it('it follows the invite and the credit in the one column of the map, so what moves them moves it in the same frame', async () => {
    await draw()
    await laidOut(442, 241)
    expect(at('landing-map').children.map((child) => typeof child !== 'string' && child.props.testID)).toEqual(['landing-picture', 'landing-notes', 'landing-pin-room'])
    expect(within(at('landing-notes')).getByText('Priya invited you')).toBeTruthy()
    expect(within(at('landing-notes')).getByTestId('map-credit')).toBeTruthy()
    expect(within(at('landing-pin-room')).getByTestId('landing-pin', HIDDEN)).toBeTruthy()
    // The picture is out of the column, and the column has nothing of its own that would move the pin.
    expect(styleOf('landing-picture').position).toBe('absolute')
    expect(styleOf('landing-map')).toEqual({ flexGrow: 1, minHeight: 232 })
    expect(styleOf('landing-pin-room')).toEqual({ height: 0, flexGrow: 1, marginTop: -20, alignItems: 'center', overflow: 'hidden' })
    for (const id of ['landing-notes', 'landing-pin-room', 'landing-pin']) {
      for (const moved of ['position', 'top', 'transform'] as const) expect(styleOf(id)[moved]).toBeUndefined()
    }
    expect(styleOf('landing-pin').marginTop).toBeUndefined()
  })

  // The heights are the ones measured on a simulator and an emulator on 24 December 2026: of the map, and down to the foot of the credit's target.
  it.each([
    ['402 pt, as mock-up 01 has it', 442, 118, 201],
    ['402 pt, an invite waiting', 442, 174, 201],
    ['411 dp', 556, 109, 258],
    ['411 dp, an invite waiting', 556, 165, 258],
    ['402 pt at the largest text size, the credit on two lines', 257, 140, 140],
    ['360 x 640 dp', 242, 102, 102],
    ['360 x 640 dp, an invite waiting', 242, 158, 158],
  ])('4 under the middle of the map, or right under the credit’s target where that reaches lower: %s', async (_, map, credit, top) => {
    await draw()
    await laidOut(map, map - top)
    // The column's own sum: the notes are as tall as what is in them, or as their least height, and the pin comes next.
    const { minHeight, paddingBottom } = styleOf('landing-notes')
    expect(Math.max(minHeight as number, credit + (paddingBottom as number)) + (styleOf('landing-pin-room').marginTop as number)).toBe(top)
    expect(at('landing-pin')).toBeTruthy()
  })

  it('no room for the whole pin: it is not drawn, and the map asks for no more height', async () => {
    await draw()
    await laidOut(242, 47)
    expect(screen.queryByTestId('landing-pin', HIDDEN)).toBeNull()
    await laidOut(242, 48)
    expect(at('landing-pin')).toBeTruthy()
    // An invite that comes later can take the room away. Until the phone has said so, the pin is cut off at the map's foot.
    await laidOut(242, 18)
    expect(screen.queryByTestId('landing-pin', HIDDEN)).toBeNull()
  })

  it.each([
    ['the map’s height first', 442, 0, 0, 324],
    ['the room’s first', 0, 324, 442, 0],
  ])('it is not shown before both heights are known, so nobody sees it move: %s', async (_, map, room, thenMap, thenRoom) => {
    await draw()
    expect(screen.queryByTestId('landing-pin', HIDDEN)).toBeNull()
    await laidOut(map, room)
    expect(screen.queryByTestId('landing-pin', HIDDEN)).toBeNull()
    await laidOut(thenMap, thenRoom)
    expect(at('landing-pin')).toBeTruthy()
  })

  it('it is a picture: a screen reader passes it, and a touch goes through', async () => {
    await draw()
    await laidOut(442, 241)
    expect(at('landing-pin')).toBeTruthy()
    expect(screen.queryByTestId('landing-pin')).toBeNull()
    // Each phone reads its own of the first two.
    expect(at('landing-pin-room').props).toMatchObject({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', pointerEvents: 'none' })
  })
})

describe('the map, the words and the buttons (mock-up 01)', () => {
  it('the lockup and its line on the left, under a still of the map with a pin on it; no sky', async () => {
    await draw()
    expect(screen.getByTestId('landing-lockup', HIDDEN).props.accessibilityElementsHidden).toBe(true)
    expect(screen.getByText(TAGLINE)).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId('landing-brand').props.style).alignItems).toBe('flex-start')
    // The map takes what the words and the buttons leave.
    expect(StyleSheet.flatten(screen.getByTestId('landing-map', HIDDEN).props.style).flexGrow).toBe(1)
    await laidOut(442, 241)
    expect(screen.getByTestId('landing-pin', HIDDEN)).toBeTruthy()
    expect(screen.queryByTestId(/^galaxy-/, HIDDEN)).toBeNull()
  })

  const credit = () => screen.queryByRole('button', { name: `Map data, ${mapCreditLine(false)}` })

  it('the map carries its credit for as long as it shows, as a button; the picture itself is not read by a screen reader', async () => {
    await draw()
    expect(credit()).toBeTruthy()
    await act(async () => jest.advanceTimersByTime(60 * 60 * 1000))
    expect(credit()).toBeTruthy()
    expect(screen.queryByTestId('landing-picture')).toBeNull()
    expect(screen.getByTestId('landing-picture', HIDDEN)).toBeTruthy()
  })

  it('the credit takes a finger on the landing, and none under the sheet or while a sign-in runs', async () => {
    const touches = () => screen.getByTestId('landing-notes', HIDDEN).props.pointerEvents
    await draw()
    expect(touches()).toBe('box-none')
    await userEvent.setup({ advanceTimers: jest.advanceTimersByTime }).press(credit()!)
    expect(screen.getByRole('link', { name: /^OpenFreeMap, / })).toBeTruthy()
    await screen.unmount()

    mockGoogle.mockReturnValue(new Promise(() => {}))
    await draw()
    await fireEvent.press(google())
    expect(touches()).toBe('none')
    await screen.unmount()

    mockPath = '/sign-in'
    await draw()
    expect(touches()).toBe('none')
  })

  it('the buttons sit on the page: no glass behind them', async () => {
    await draw()
    expect(screen.queryByTestId('glass', HIDDEN)).toBeNull()
  })

  it('with the sheet up what is over the map leaves with the buttons: its Back sits there, and it says the invite itself', async () => {
    const { emailSheet } = require('../lib/emailSheet') as typeof import('../lib/emailSheet')
    emailSheet().progress.set(1)
    mockPath = '/sign-in'
    await draw()
    const opacity = (id: string) => StyleSheet.flatten(screen.getByTestId(id, HIDDEN).props.style).opacity
    expect(opacity('landing-notes')).toBe(0)
    emailSheet().progress.set(0)
  })

  it('says it is there for the sheet to go over once it is drawn, and takes that back when it goes', async () => {
    const { landingUnder } = require('../lib/emailSheet') as typeof import('../lib/emailSheet')
    expect(landingUnder()).toBe(false)
    const { unmount } = await render(<Index />)
    await act(async () => {
      screen.getByTestId('landing-dock').props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 610, width: 402, height: 264 } } })
    })
    expect(landingUnder()).toBe(true)
    await unmount()
    expect(landingUnder()).toBe(false)
  })

  it('under the sheet it is not read: a screen reader stays on the form', async () => {
    mockPath = '/sign-in'
    await draw()
    const root = screen.getByTestId('landing-root', { includeHiddenElements: true })
    expect(root.props.accessibilityElementsHidden).toBe(true)
    expect(root.props.importantForAccessibility).toBe('no-hide-descendants')
  })
})
