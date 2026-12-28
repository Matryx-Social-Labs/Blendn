/*
 * /sign-in (Flow 1 sign-in 01 to 15, R4.1 1.1): every problem under its own field, focus on the first, one shake and one
 * H.error; the server's refusal as a tinted card (the wait with a clock); busy; the keyboard up; the invite pill.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import React from 'react'
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native'
import { KeyboardEvents } from 'react-native-keyboard-controller'

import { COLOR } from '../lib/design/tokens'
import { SHEET } from '../lib/emailSheet'
import { H } from '../lib/haptics'

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
const mockSignIn = jest.fn()
const mockSignUp = jest.fn()
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({})),
  useIsFocused: () => true,
}))
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('../lib/useAuth', () => ({
  signInWithEmail: (...args: unknown[]) => mockSignIn(...args),
  signUp: (...args: unknown[]) => mockSignUp(...args),
}))
jest.mock('../lib/logger', () => ({ Logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } }))
jest.mock('../components/friends/PendingInvite', () => ({ PendingInvite: () => null }))

import { router, useLocalSearchParams } from 'expo-router'
import SignIn from '../app/sign-in'
import { forgetHeldForm } from '../lib/heldSignInForm'

let error: jest.SpyInstance
let success: jest.SpyInstance
beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
  error = jest.spyOn(H, 'error').mockImplementation(() => {})
  success = jest.spyOn(H, 'success').mockImplementation(() => {})
  jest.spyOn(H, 'primary').mockImplementation(() => {})
  jest.spyOn(H, 'select').mockImplementation(() => {})
  ;(useLocalSearchParams as jest.Mock).mockReturnValue({})
  // Each test is a fresh form: what one typed is held across a remount (M4), not across tests.
  forgetHeldForm()
})

describe('a remount (a text-size change re-lays the screen out, Opus review M4)', () => {
  it('keeps the mode and what was typed, never the password', async () => {
    const first = await render(<SignIn />)
    await createAccount()
    await type('sign-in-name', 'Asha')
    await type('sign-in-email', 'asha@example.com')
    await type('sign-in-password', 'correct horse battery')
    await type('sign-in-age', '27')
    await first.unmount()
    await render(<SignIn />)
    expect(screen.getByRole('tab', { name: 'Create account' }).props.accessibilityState).toMatchObject({ selected: true })
    expect(screen.getByDisplayValue('Asha')).toBeTruthy()
    expect(screen.getByDisplayValue('asha@example.com')).toBeTruthy()
    expect(screen.getByDisplayValue('27')).toBeTruthy()
    expect(screen.queryByDisplayValue('correct horse battery')).toBeNull()
  })
})
afterEach(() => jest.useRealTimers())

const type = (testID: string, text: string) => fireEvent.changeText(screen.getByTestId(`${testID}-input`), text)
const submit = () => fireEvent.press(screen.getByTestId('sign-in-primary'))
const createAccount = () => fireEvent.press(screen.getByRole('tab', { name: 'Create account' }))

describe('mode', () => {
  it('opens on Sign in with email and password only, under "Sign in with email", and Forgot on the Password label row', async () => {
    await render(<SignIn />)
    expect(screen.getByRole('header', { name: 'Sign in with email' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Sign in' }).props.accessibilityState).toMatchObject({ selected: true })
    expect(screen.getByTestId('sign-in-primary').props.accessibilityLabel).toBe('Sign in')
    expect(screen.queryByTestId('sign-in-name')).toBeNull()
    expect(screen.queryByTestId('sign-in-age')).toBeNull()
    // Flow 1c (owner's pick, C): at the end of the Password label, not under the primary; the dock keeps one action.
    const row = screen.getByTestId('sign-in-password-label-row')
    expect(row.queryAll((n) => n.props.testID === 'sign-in-forgot')).toHaveLength(1)
    expect(screen.getByTestId('sign-in-forgot').props.accessibilityLabel).toBe('Forgot password?')
  })

  it('Create account: Email and Password stay first, Name and Age open below them (M7), the legal line, no Forgot', async () => {
    await render(<SignIn />)
    await createAccount()
    expect(screen.getByRole('header', { name: 'Create your account' })).toBeTruthy()
    const order = screen.getAllByTestId(/^sign-in-(email|password|name|age)-input$/).map((n) => n.props.testID)
    expect(order).toEqual(['sign-in-email-input', 'sign-in-password-input', 'sign-in-name-input', 'sign-in-age-input'])
    expect(screen.queryByTestId('sign-in-forgot')).toBeNull()
    expect(screen.getByText('At least 12 characters.')).toBeTruthy()
    expect(screen.getByText(/By creating an account you/)).toBeTruthy()
  })

  it('the legal line sits 8 pt under Create account, as the board draws it', async () => {
    await render(<SignIn />)
    await createAccount()
    expect(StyleSheet.flatten(screen.getByTestId('sign-in-legal').props.style).marginTop).toBe(4)
  })

  it('no placeholders: the labels name the fields (the board)', async () => {
    await render(<SignIn />)
    await createAccount()
    for (const id of ['email', 'password', 'name', 'age']) expect(screen.getByTestId(`sign-in-${id}-input`).props.placeholder).toBeUndefined()
  })
})

describe('validation, each under its own field (R4.1 sign-in 06)', () => {
  it('names every problem at once, plays one H.error, and takes no round trip', async () => {
    await render(<SignIn />)
    await createAccount()
    await type('sign-in-email', 'sam@example')
    await type('sign-in-password', 'hunter2')
    await type('sign-in-age', '17')
    await submit()
    expect(screen.getByText('Enter your name.')).toBeTruthy()
    expect(screen.getByText('Use at least 12 characters. Length beats symbols.')).toBeTruthy()
    expect(screen.getByText("Blend’n is for people 18 and over.")).toBeTruthy()
    expect(error).toHaveBeenCalledTimes(1)
    expect(mockSignUp).not.toHaveBeenCalled()
  })

  it('a one-letter name gets the length sentence under it, a blank one still "Enter your name."', async () => {
    await render(<SignIn />)
    await createAccount()
    await type('sign-in-name', 'S')
    await type('sign-in-email', 'sam@example.com')
    await type('sign-in-password', 'a-long-enough-pass')
    await type('sign-in-age', '30')
    await submit()
    expect(screen.getByText('Use 2 to 100 letters.')).toBeTruthy()
    expect(screen.queryByText('Enter your name.')).toBeNull()
    expect(mockSignUp).not.toHaveBeenCalled()
  })

  it('a bad email says so under the email, not at the foot', async () => {
    await render(<SignIn />)
    await type('sign-in-email', 'nobody')
    await type('sign-in-password', 'whatever')
    await submit()
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy()
    expect(mockSignIn).not.toHaveBeenCalled()
  })

  it('a field’s sentence goes when its value changes, and the others stay', async () => {
    await render(<SignIn />)
    await submit()
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy()
    expect(screen.getByText('Enter your password.')).toBeTruthy()
    await type('sign-in-email', 'sam@example.com')
    expect(screen.queryByText('Enter a valid email address.')).toBeNull()
    expect(screen.getByText('Enter your password.')).toBeTruthy()
  })
})

describe('the server answers', () => {
  const fill = async () => {
    await render(<SignIn />)
    await type('sign-in-email', ' Sam@Example.com ')
    await type('sign-in-password', 'correct horse battery')
  }

  it('signs in with the trimmed, lower-cased address and shows nothing on success', async () => {
    mockSignIn.mockResolvedValue({ success: true })
    await fill()
    await submit()
    expect(mockSignIn).toHaveBeenCalledWith('sam@example.com', 'correct horse battery', expect.any(Object))
    expect(screen.queryByTestId('sign-in-error')).toBeNull()
    expect(error).not.toHaveBeenCalled()
  })

  it('plays H.success once on the server\'s yes, and never on a refusal (OUT-04)', async () => {
    mockSignIn.mockResolvedValue({ success: true })
    await fill()
    await submit()
    expect(success).toHaveBeenCalledTimes(1)

    jest.clearAllMocks()
    mockSignIn.mockResolvedValue({ success: false, error: 'Invalid email or password' })
    await submit()
    expect(success).not.toHaveBeenCalled()
  })

  it('stays busy after success, until the root layout replaces the screen (no idle form for the blank frame)', async () => {
    mockSignIn.mockResolvedValue({ success: true })
    await fill()
    await submit()
    expect(screen.getByTestId('sign-in-primary').props.accessibilityState).toMatchObject({ busy: true })
  })

  it('is released after 8 s if the screen was never replaced, so a routing that never came does not leave the form dead', async () => {
    mockSignIn.mockResolvedValue({ success: true })
    await fill()
    await submit()
    const primary = () => screen.getByTestId('sign-in-primary').props.accessibilityState
    await act(async () => {
      jest.advanceTimersByTime(7_900)
    })
    expect(primary()).toMatchObject({ busy: true })
    await act(async () => {
      jest.advanceTimersByTime(200)
    })
    expect(primary()).toMatchObject({ busy: false })
  })

  it('is free again after a refusal', async () => {
    mockSignIn.mockResolvedValue({ success: false, error: 'Invalid email or password' })
    await fill()
    await submit()
    expect(screen.getByTestId('sign-in-primary').props.accessibilityState).toMatchObject({ busy: false })
  })

  it('its sentence is a tinted card, with one H.error (the primary’s refusal)', async () => {
    mockSignIn.mockResolvedValue({ success: false, error: 'Invalid email or password' })
    await fill()
    await submit()
    expect(screen.getByText('Invalid email or password')).toBeTruthy()
    expect(screen.getByTestId('sign-in-error').props.accessibilityRole).toBe('alert')
    expect(error).toHaveBeenCalledTimes(1)
  })

  it('the wait the server names is the same card, in the server’s words', async () => {
    mockSignIn.mockResolvedValue({ success: false, error: 'Too many sign-in attempts. Try again in 14 minutes.', errorCode: 'RATE_LIMITED' })
    await fill()
    await submit()
    expect(screen.getByText('Too many sign-in attempts. Try again in 14 minutes.')).toBeTruthy()
  })

  it('a thrown request is “Something went wrong”, in the card', async () => {
    mockSignIn.mockRejectedValue(new Error('offline'))
    await fill()
    await submit()
    expect(screen.getByText('Something went wrong. Please try again.')).toBeTruthy()
    expect(error).toHaveBeenCalledTimes(1)
  })

  it('switching mode drops the old attempt’s sentence', async () => {
    mockSignIn.mockResolvedValue({ success: false, error: 'Invalid email or password' })
    await fill()
    await submit()
    await createAccount()
    expect(screen.queryByText('Invalid email or password')).toBeNull()
  })

  it('the segments are off while the request runs', async () => {
    let finish: (value: { success: boolean }) => void = () => {}
    mockSignIn.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    await fill()
    await submit()
    expect(screen.getByTestId('sign-in-primary').props.accessibilityState).toMatchObject({ busy: true })
    expect(screen.getByRole('tab', { name: 'Create account' }).props.accessibilityState).toMatchObject({ disabled: true })
    await act(async () => {
      finish({ success: true })
    })
  })
})

describe('haptics', () => {
  it('the press-in is silent: a refusal plays its one H.error, so nothing fires twice', async () => {
    const primary = jest.spyOn(H, 'primary')
    await render(<SignIn />)
    await fireEvent(screen.getByTestId('sign-in-primary'), 'pressIn')
    expect(primary).not.toHaveBeenCalled()
  })
})

describe('the entry screen’s notice', () => {
  it('is shown on the form, and goes when the server refuses something', async () => {
    ;(useLocalSearchParams as jest.Mock).mockReturnValue({ notice: 'You were signed out. Sign in again to continue.' })
    mockSignIn.mockResolvedValue({ success: false, error: 'Invalid email or password' })
    await render(<SignIn />)
    expect(screen.getByText('You were signed out. Sign in again to continue.')).toBeTruthy()
    await type('sign-in-email', 'sam@example.com')
    await type('sign-in-password', 'pw')
    await submit()
    expect(screen.queryByText('You were signed out. Sign in again to continue.')).toBeNull()
  })
})

describe('forgot and the keyboard', () => {
  it('forgot takes the typed address with it', async () => {
    await render(<SignIn />)
    await type('sign-in-email', 'Sam@Example.com')
    await fireEvent.press(screen.getByTestId('sign-in-forgot'))
    expect(router.push).toHaveBeenCalledWith({ pathname: '/forgot-password', params: { email: 'sam@example.com' } })
  })

  it('with the keyboard up the primary and "Forgot password?" both stay above it (GO-15, A29: never under the keys)', async () => {
    const listeners: Record<string, () => void> = {}
    ;(KeyboardEvents.addListener as jest.Mock).mockImplementation(((event: string, cb: () => void) => {
      listeners[event] = cb
      return { remove: jest.fn() }
    }) as never)
    await render(<SignIn />)
    expect(screen.getByTestId('sign-in-forgot')).toBeTruthy()
    await act(async () => {
      listeners.keyboardWillShow?.()
    })
    // The way out of a forgotten password is not under the keyboard: it is on the Password row, in the sheet on the keys.
    expect(screen.getByTestId('sign-in-forgot')).toBeTruthy()
    expect(screen.getByTestId('sign-in-primary')).toBeTruthy()
  })
})

describe('the focused field over the keyboard', () => {
  /*
   * The sign-up stack on a 390 pt iPhone with the keys up, as driven on 2026-12-22: where each piece is in the stack
   * (`top`), and the y of its own layout event (`own`), which is from the wrapper Name and Age share, not from the stack.
   */
  const PIECES: Record<string, { top: number; own: number; height: number }> = {
    'sign-in-mode': { top: 0, own: 0, height: 48 },
    'sign-in-email': { top: 64, own: 64, height: 84 },
    'sign-in-password': { top: 164, own: 164, height: 112 },
    'sign-in-name': { top: 292, own: 0, height: 84 },
    'sign-in-age': { top: 392, own: 100, height: 112 },
  }
  /** The server's sentence for the whole form, at the largest text: the last of the stack, a gap under Age. */
  const FORM_ERROR = { top: 520, height: 144 }
  const VISIBLE = 316
  const CONTENT = 528
  const STACK = 504
  let scrollTo: jest.SpyInstance
  let measure: jest.SpyInstance
  /** What an error line has added under a field since it was laid out. */
  let grown: Record<string, number>
  type Child = { props?: { testID?: string; children?: Child } }
  const stackOf = () => screen.getByTestId('sign-in-mode').parent!.parent!.parent!

  beforeEach(async () => {
    grown = {}
    scrollTo = jest.spyOn(ScrollView.prototype as unknown as ScrollView, 'scrollTo').mockImplementation(() => {})
    // The tops are the stack's, so only the stack may be measured from: the switch, its wrap, its piece, then the stack.
    const stackLayout = () => stackOf().props.onLayout
    measure = jest.spyOn(View.prototype as unknown as View, 'measureLayout').mockImplementation(function (this: { props: { children?: Child } }, to: { props: { onLayout?: unknown } }, found: (x: number, y: number, w: number, h: number) => void) {
      // The piece's own child, or the card inside its presence.
      const child = this.props.children?.props
      const id = child?.testID ?? child?.children?.props?.testID ?? ''
      const piece = id === 'sign-in-error' ? FORM_ERROR : PIECES[id]
      if (piece && to.props.onLayout && to.props.onLayout === stackLayout()) found(0, piece.top, 342, piece.height + (grown[id] ?? 0))
    } as never)
    await render(<SignIn />)
    await createAccount()
    for (const [id, { own, height }] of Object.entries(PIECES)) {
      await fireEvent(screen.getByTestId(id).parent!, 'layout', { nativeEvent: { layout: { x: 0, y: own, width: 342, height } } })
    }
    await fireEvent(screen.getByTestId('sign-in-scroll'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: VISIBLE } } })
    await fireEvent(screen.getByTestId('sign-in-scroll'), 'contentSizeChange', 390, CONTENT)
    await fireEvent(stackOf(), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 342, height: STACK } } })
    scrollTo.mockClear()
  })
  let keysUp: jest.SpyInstance | undefined
  afterEach(() => {
    jest.useRealTimers()
    scrollTo.mockRestore()
    measure.mockRestore()
    keysUp?.mockRestore()
  })

  it.each([
    ['age', CONTENT - VISIBLE],
    // Clear of the switch: 24 over the stack, the switch's 48 and the gap of 16.
    ['name', 88],
    ['password', 0],
    ['email', 0],
  ])('%s is scrolled into the room left (%i pt)', async (field, y) => {
    await fireEvent(screen.getByTestId(`sign-in-${field}-input`), 'focus')
    expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y }))
  })

  /** The stack takes its new size, and the sheet eases to it. */
  const stackGrows = async (by: number) => {
    jest.useFakeTimers()
    await fireEvent(screen.getByTestId('sign-in-scroll'), 'contentSizeChange', 390, CONTENT + by)
    await fireEvent(stackOf(), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 342, height: STACK + by } } })
    await act(async () => {
      jest.advanceTimersByTime(1000)
    })
  }

  // The Android drive of 2026-12-22, largest text: a refused Name took the focus, the scroll went to its box, and
  // "Enter your name." arrived after it, half under the button.
  const errorArrives = async (field: string, by: number, keys = true) => {
    keysUp = jest.spyOn(Keyboard, 'isVisible').mockReturnValue(keys)
    await fireEvent(screen.getByTestId(`sign-in-${field}-input`), 'focus')
    scrollTo.mockClear()
    grown = { [`sign-in-${field}`]: by }
    await stackGrows(by)
  }

  it.each([
    ['name', 64, 148],
    ['age', 40, CONTENT + 40 - VISIBLE],
  ])('an error line that arrives under a focused %s is scrolled to as well', async (field, by, y) => {
    await errorArrives(field, by)
    expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y }))
  })

  it('with the keyboard away nothing is scrolled: the title stays in view', async () => {
    await errorArrives('age', 40, false)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('a stack that only moved, the title stepping aside, is not scrolled', async () => {
    await errorArrives('age', 0)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  /** The sheet's own listener is the newest: it is set again with each focus. */
  const keyboard = async (event: 'keyboardDidShow' | 'keyboardDidHide') => {
    const heard = (KeyboardEvents.addListener as jest.Mock).mock.calls.filter((call) => call[0] === event)
    await act(async () => {
      heard[heard.length - 1][1]()
    })
  }

  /*
   * The simulator drive of 2026-12-22, largest text: the server's sentence for the whole form came in under the last
   * field, the scroll stayed on the field with the focus, and the sentence was under the button.
   */
  describe('the sentence for the whole form', () => {
    const FORM_ERROR_Y = FORM_ERROR.top + FORM_ERROR.height + (CONTENT - STACK) - VISIBLE
    const serverRefuses = async (focused: string, keys = true) => {
      keysUp = jest.spyOn(Keyboard, 'isVisible').mockReturnValue(keys)
      mockSignUp.mockResolvedValue({ success: false, error: 'That email is already registered.' })
      await type('sign-in-email', 'asha@example.com')
      await type('sign-in-password', 'correct horse battery')
      await type('sign-in-name', 'Asha')
      await type('sign-in-age', '27')
      await fireEvent(screen.getByTestId(`sign-in-${focused}-input`), 'focus')
      scrollTo.mockClear()
      await submit()
      expect(screen.getByTestId('sign-in-error')).toBeTruthy()
      await stackGrows(FORM_ERROR.top + FORM_ERROR.height - STACK)
    }

    it.each([
      ['with the keyboard up', true],
      ['when "go" has put the keyboard away', false],
    ])('is scrolled over the button %s', async (_when, keys) => {
      await serverRefuses('password', keys)
      expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: FORM_ERROR_Y }))
    })

    it('stays in view as the keyboard goes and the title steps back in over it', async () => {
      await serverRefuses('password')
      const title = 40
      await fireEvent(screen.getByTestId('sign-in-title'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 342, height: title } } })
      await fireEvent(screen.getByTestId('sign-in-scroll'), 'contentSizeChange', 390, FORM_ERROR_Y + VISIBLE + title + SHEET.titleGap)
      scrollTo.mockClear()
      // React Native's own word on the keyboard may still be the old one: the event is what counts.
      await keyboard('keyboardDidHide')
      expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: FORM_ERROR_Y + title + SHEET.titleGap }))
    })

    it('gives way to the next field with the focus', async () => {
      await serverRefuses('age')
      await fireEvent(screen.getByTestId('sign-in-name-input'), 'focus')
      expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: 88 }))
    })

    it('gives way to the same field when the keyboard comes back for it, and does not return as it goes', async () => {
      await serverRefuses('password')
      await keyboard('keyboardDidShow')
      expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: 0 }))
      scrollTo.mockClear()
      await keyboard('keyboardDidHide')
      expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: 0 }))
    })

    it('gives way to a field refused after it, which had the focus all along', async () => {
      await serverRefuses('name')
      await type('sign-in-name', '')
      await submit()
      expect(screen.queryByTestId('sign-in-error')).toBeNull()
      grown = { 'sign-in-name': 64 }
      await stackGrows(64)
      expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: 148 }))
    })
  })

  // A refused age is the last of the stack and takes no focus, so nothing brought its sentence into view (SCRUM-1462).
  describe('a refused Age', () => {
    const SENTENCE = 40
    const SAID_Y = CONTENT + SENTENCE - VISIBLE
    const refuse17 = async (focused: string, email: string) => {
      keysUp = jest.spyOn(Keyboard, 'isVisible').mockReturnValue(true)
      await type('sign-in-email', email)
      await type('sign-in-password', 'correct horse battery')
      await type('sign-in-name', 'Asha')
      await type('sign-in-age', '17')
      await fireEvent(screen.getByTestId(`sign-in-${focused}-input`), 'focus')
      scrollTo.mockClear()
      await submit()
      expect(screen.getByText('Blend’n is for people 18 and over.')).toBeTruthy()
      grown = { 'sign-in-age': SENTENCE }
      await stackGrows(SENTENCE)
    }

    it('with a bad email too, its sentence is the one scrolled to, not the email', async () => {
      await refuse17('email', 'asha')
      expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: SAID_Y }))
    })

    it.each([
      ['alone', 'age', 'asha@example.com'],
      ['with a bad email', 'email', 'asha'],
    ])('%s: its sentence is over the button once the keys are gone and the title is back', async (_what, focused, email) => {
      await refuse17(focused, email)
      const title = 40
      await fireEvent(screen.getByTestId('sign-in-title'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 342, height: title } } })
      await fireEvent(screen.getByTestId('sign-in-scroll'), 'contentSizeChange', 390, CONTENT + SENTENCE + title + SHEET.titleGap)
      scrollTo.mockClear()
      await keyboard('keyboardDidHide')
      expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: SAID_Y + title + SHEET.titleGap }))
    })

    it('a press while it is held, with the keys away and nothing new on the page, brings it back into view', async () => {
      await refuse17('age', 'asha@example.com')
      keysUp?.mockReturnValue(false)
      scrollTo.mockClear()
      await submit()
      expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: SAID_Y }))
    })

    it('is kept in view when the server’s sentence for the whole form was there before it and leaves', async () => {
      mockSignUp.mockResolvedValue({ success: false, error: 'That email is already registered.' })
      await type('sign-in-email', 'asha@example.com')
      await type('sign-in-password', 'correct horse battery')
      await type('sign-in-name', 'Asha')
      await type('sign-in-age', '27')
      await submit()
      expect(screen.getByTestId('sign-in-error')).toBeTruthy()
      await refuse17('age', 'asha@example.com')
      expect(screen.queryByTestId('sign-in-error')).toBeNull()
      scrollTo.mockClear()
      await keyboard('keyboardDidHide')
      expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: SAID_Y }))
    })

    it('is let go on the way to Sign in: back on Create account the sheet stays at its top', async () => {
      await refuse17('age', 'asha@example.com')
      keysUp?.mockReturnValue(false)
      await fireEvent.press(screen.getByRole('tab', { name: 'Sign in' }))
      await stackGrows(PIECES['sign-in-password'].top + PIECES['sign-in-password'].height - STACK)
      await createAccount()
      scrollTo.mockClear()
      await stackGrows(SENTENCE)
      expect(scrollTo).not.toHaveBeenCalled()
    })

    it('gives way to the next field with the focus, and does not return as the keys go', async () => {
      await refuse17('age', 'asha@example.com')
      await fireEvent(screen.getByTestId('sign-in-name-input'), 'focus')
      expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: 88 }))
      await keyboard('keyboardDidHide')
      expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: 0 }))
    })
  })
})

describe('an empty form (GO-15, D10)', () => {
  it('Sign in stays pressable on empty fields and refuses with its reasons, one H.error, no round trip', async () => {
    await render(<SignIn />)
    expect(screen.getByTestId('sign-in-primary').props.accessibilityState).not.toMatchObject({ disabled: true })
    await submit()
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy()
    expect(screen.getByText('Enter your password.')).toBeTruthy()
    expect(error).toHaveBeenCalledTimes(1)
    expect(mockSignIn).not.toHaveBeenCalled()
  })

  it('the age asks for a number, not a yes (A31): "Age" and a number pad', async () => {
    await render(<SignIn />)
    await createAccount()
    expect(screen.getByTestId('sign-in-age-input').props.keyboardType).toBe('number-pad')
  })
})

describe('the Return key walks the form (Flow 1c)', () => {
  const returnKey = (id: string) => screen.getByTestId(`sign-in-${id}-input`).props.returnKeyType
  const submitEditing = (id: string) => act(async () => screen.getByTestId(`sign-in-${id}-input`).props.onSubmitEditing())

  it('sign in: Email "next" to Password, Password "go" submits', async () => {
    await render(<SignIn />)
    expect(returnKey('email')).toBe('next')
    expect(returnKey('password')).toBe('go')
    await type('sign-in-email', 'sam@example.com')
    await type('sign-in-password', 'correct horse battery')
    mockSignIn.mockResolvedValue({ success: true })
    await submitEditing('password')
    expect(mockSignIn).toHaveBeenCalledTimes(1)
  })

  it('create account: Email → Password → Name → Age, and Age "go" submits', async () => {
    await render(<SignIn />)
    await createAccount()
    expect(['email', 'password', 'name', 'age'].map(returnKey)).toEqual(['next', 'next', 'next', 'go'])
    await type('sign-in-name', 'Asha')
    await type('sign-in-email', 'asha@example.com')
    await type('sign-in-password', 'correct horse battery')
    await type('sign-in-age', '27')
    mockSignUp.mockResolvedValue({ success: true })
    await submitEditing('age')
    expect(mockSignUp).toHaveBeenCalledTimes(1)
  })
})

describe('the sheet over the landing (Flow 1c, option C)', () => {
  it('is the email sheet, with Back, and lets the landing under it show', async () => {
    const { setLandingUnder } = require('../lib/emailSheet') as typeof import('../lib/emailSheet')
    setLandingUnder(true)
    await render(<SignIn />)
    expect(screen.getByTestId('sign-in-sheet', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByLabelText('Back')).toBeTruthy()
    expect(screen.queryByTestId('sign-in-ink', { includeHiddenElements: true })).toBeNull()
    setLandingUnder(false)
  })

  it('opened from a link, with no landing under it, it stands on plain ink: no sky', async () => {
    await render(<SignIn />)
    expect(StyleSheet.flatten(screen.getByTestId('sign-in-ink', { includeHiddenElements: true }).props.style).backgroundColor).toBe(COLOR.ink)
    expect(screen.queryByTestId(/^galaxy-/, { includeHiddenElements: true })).toBeNull()
  })

  it('labels its fields in sentence case, as every form does since mock-up 01', async () => {
    await render(<SignIn />)
    for (const label of ['Email', 'Password']) {
      expect(screen.getByText(label)).toBeTruthy()
      expect(screen.queryByText(label.toUpperCase())).toBeNull()
    }
  })

  it('the title keeps its own height while the keys squeeze it away, so it comes back when they go', async () => {
    await render(<SignIn />)
    const title = screen.getByTestId('sign-in-title', { includeHiddenElements: true })
    expect(StyleSheet.flatten(title.props.style).flexShrink).toBe(0)
  })

  it('a tap on the sky above the sheet puts the keyboard away, and is not a control', async () => {
    const dismiss = jest.spyOn(require('react-native').Keyboard, 'dismiss')
    await render(<SignIn />)
    const sky = screen.getByTestId('sign-in-sky')
    expect(sky.props.accessible).toBe(false)
    await fireEvent.press(sky)
    expect(dismiss).toHaveBeenCalled()
  })
})
