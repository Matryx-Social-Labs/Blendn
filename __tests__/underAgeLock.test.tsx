/*
 * A submitted age under 18 holds both age entries on this phone for a day (SCRUM-1462, D-027b): sign-up's Age and
 * onboarding's birthday. Only the time of the refusal is kept. The clock is the test's, never the machine's.
 */
import AsyncStorage from '@react-native-async-storage/async-storage'
import { act, fireEvent, render, renderHook, screen, userEvent, within } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, AppState, Keyboard, StyleSheet, TextInput } from 'react-native'

import { forgetHeldForm } from '../lib/heldSignInForm'
import { ADULTS_ONLY } from '../lib/onboarding'
import { isUnderAgeLocked, lockUnderAge, UNDER_AGE_LOCK_MS, useUnderAgeLock } from '../lib/underAgeLock'

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react')
  return {
    router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() },
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]),
    useIsFocused: () => true,
    useLocalSearchParams: () => ({}),
  }
})
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('../components/friends/PendingInvite', () => ({ PendingInvite: () => null }))
jest.mock('../lib/logger', () => ({ Logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } }))
jest.mock('../lib/perf', () => ({ ScreenProfiler: ({ children }: { children: React.ReactNode }) => children }))
const mockSignUp = jest.fn(async (..._args: unknown[]) => ({ success: true }))
const mockSignIn = jest.fn(async (..._args: unknown[]) => ({ success: true }))
const mockCommit = jest.fn(async () => true)
const mockUpdate = jest.fn()
jest.mock('../lib/useAuth', () => ({
  signInWithEmail: (...args: unknown[]) => mockSignIn(...args),
  signUp: (...args: unknown[]) => mockSignUp(...args),
  signOut: jest.fn(),
  useAuth: () => ({ user: { name: 'Sam Mehta' } }),
}))
jest.mock('../lib/useOnboarding', () => ({
  useOnboarding: () => ({ draft: {}, loaded: true, saving: false, commit: mockCommit, update: mockUpdate, skip: jest.fn(), goBack: jest.fn() }),
}))

import BasicsScreen from '../app/onboarding/basics'
import SignIn from '../app/sign-in'

const NOW = Date.UTC(2026, 11, 22, 12)
const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
beforeEach(() => {
  jest.useFakeTimers({ now: NOW })
  jest.clearAllMocks()
  forgetHeldForm()
})
afterEach(() => jest.useRealTimers())

/** The app closed and opened again: what the form held in memory is gone, what the phone stored is not. */
const reopen = async (screenUnder: React.ReactElement, open: Awaited<ReturnType<typeof render>>) => {
  await open.unmount()
  forgetHeldForm()
  return shown(screenUnder)
}
const shown = async (element: React.ReactElement) => {
  const open = await render(element)
  await act(async () => {})
  return open
}
/** The day passes with the page left open, and the app comes back to the front. */
const aDayLater = async (listen: jest.SpyInstance) => {
  // From now, not from NOW: a press moves this clock, and the day is counted from the press.
  jest.setSystemTime(Date.now() + UNDER_AGE_LOCK_MS)
  await act(async () => listen.mock.calls.forEach(([, changed]) => changed('active')))
}
const age = () => screen.getByTestId('sign-in-age-input')
const signUpForm = async () => {
  const open = await shown(<SignIn />)
  await user.press(screen.getByRole('tab', { name: 'Create account' }))
  return open
}
const fill = async (years: string) => {
  await fireEvent.changeText(screen.getByTestId('sign-in-email-input'), 'asha@example.com')
  await fireEvent.changeText(screen.getByTestId('sign-in-password-input'), 'correct horse battery')
  await fireEvent.changeText(screen.getByTestId('sign-in-name-input'), 'Asha')
  await fireEvent.changeText(age(), years)
}
const press = () => user.press(screen.getByTestId('sign-in-primary'))
const birthdayPage = async () => {
  await shown(<BasicsScreen />)
  await user.press(screen.getByTestId('onboarding-primary'))
}
const dob = async (day: string, month: string, year: string) => {
  await fireEvent.changeText(screen.getByLabelText('Date of birth, day'), day)
  await fireEvent.changeText(screen.getByLabelText('Date of birth, month'), month)
  await fireEvent.changeText(screen.getByLabelText('Date of birth, year'), year)
}
const dateBoxes = () => ['day', 'month', 'year'].map((box) => screen.getByLabelText(`Date of birth, ${box}`).props)
const typedDate = () => dateBoxes().map((box) => box.value)
const next = () => screen.getByTestId('onboarding-primary')
const off = { accessibilityState: expect.objectContaining({ disabled: true }) }
/** The refusal is there as text, at full strength: the box over it is off, and a field that is off is dimmed. */
const refusalReads = (field: string) => {
  expect(screen.getByText(ADULTS_ONLY)).toBeTruthy()
  expect(StyleSheet.flatten(screen.getByTestId(field).props.style).opacity).toBeUndefined()
}

describe('what the phone remembers', () => {
  it('holds for 24 hours from the refusal, then opens by itself', async () => {
    expect(await isUnderAgeLocked(NOW)).toBe(false)
    await lockUnderAge(NOW)
    expect(await isUnderAgeLocked(NOW)).toBe(true)
    expect(await isUnderAgeLocked(NOW + UNDER_AGE_LOCK_MS - 1)).toBe(true)
    expect(await isUnderAgeLocked(NOW + UNDER_AGE_LOCK_MS)).toBe(false)
    expect(UNDER_AGE_LOCK_MS).toBe(86_400_000)
  })

  it('keeps the time and nothing else: no age, no date, no account', async () => {
    await lockUnderAge(NOW)
    const keys = await AsyncStorage.getAllKeys()
    expect(keys).toHaveLength(1)
    expect(await AsyncStorage.getItem(keys[0])).toBe(String(NOW))
  })

  it('a clock set back counts the day from the new time, so a wrong clock never holds anyone for longer', async () => {
    const back = NOW - 400 * UNDER_AGE_LOCK_MS
    await lockUnderAge(NOW)
    expect(await isUnderAgeLocked(back)).toBe(true)
    expect(await isUnderAgeLocked(back + UNDER_AGE_LOCK_MS)).toBe(false)
  })

  it('a store that cannot be read or written holds nobody and never throws', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('no store'))
    expect(await isUnderAgeLocked(NOW)).toBe(false)
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('no store'))
    await expect(lockUnderAge(NOW)).resolves.toBeUndefined()
  })
})

it('a read that began before the refusal never undoes it', async () => {
  let answer: (stored: null) => void = () => {}
  jest.spyOn(AsyncStorage, 'getItem').mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
  const { result } = await renderHook(() => useUnderAgeLock())
  await act(async () => result.current.lock())
  await act(async () => answer(null))
  expect(result.current.locked).toBe(true)
})

describe('sign-up’s Age', () => {
  it('17 is held and refused at that press whatever else is wrong: the keys go, and no other field takes the focus', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {})
    const focus = jest.spyOn(TextInput.prototype, 'focus')
    await signUpForm()
    await fireEvent.changeText(age(), '17')
    await press()
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy()
    refusalReads('sign-in-age')
    expect(await isUnderAgeLocked(NOW)).toBe(true)
    expect(dismiss).toHaveBeenCalledTimes(1)
    expect(focus).not.toHaveBeenCalled()
  })

  it.each([
    ['Age is all that is wrong', true],
    ['the email is wrong too', false],
  ])('a press while it is held says why again when %s, and does not start the day again', async (_when, filled) => {
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {})
    await lockUnderAge(NOW - 1000)
    await signUpForm()
    if (filled) await fill('')
    // The other fields' own sentences are spoken as they arrive, at the first press.
    await press()
    say.mockClear()
    await press()
    // Queued, as every field's sentence is, so the reader's own word for the button does not cut it off.
    expect(say.mock.calls).toEqual([[ADULTS_ONLY, { queue: true }]])
    expect(await isUnderAgeLocked(NOW - 1000 + UNDER_AGE_LOCK_MS)).toBe(false)
  })

  it('Name’s Return goes to Age, and while Age is held it presses Create account', async () => {
    const back = () => act(async () => screen.getByTestId('sign-in-name-input').props.onSubmitEditing())
    await lockUnderAge(NOW)
    await signUpForm()
    expect(screen.getByTestId('sign-in-name-input').props.returnKeyType).toBe('go')
    await back()
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy()
  })

  it('17 submitted is refused, an adult age after it too, and still when the app is opened again; nothing is sent', async () => {
    const open = await signUpForm()
    await fill('17')
    await press()
    refusalReads('sign-in-age')
    expect(age().props).toMatchObject({ value: '', editable: false, ...off })

    await fireEvent.changeText(age(), '25')
    expect(age().props.value).toBe('')
    await press()
    refusalReads('sign-in-age')

    await reopen(<SignIn />, open)
    await user.press(screen.getByRole('tab', { name: 'Create account' }))
    refusalReads('sign-in-age')
    await fill('25')
    expect(age().props).toMatchObject({ value: '', editable: false })
    await press()
    expect(mockSignUp).not.toHaveBeenCalled()
  })

  it('opens on the page itself a day later, without the refused age', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener')
    await signUpForm()
    await fill('17')
    await press()
    await aDayLater(listen)
    expect(screen.queryByText(ADULTS_ONLY)).toBeNull()
    expect(age().props).toMatchObject({ value: '', editable: true })
  })

  it('17 typed and never submitted holds nothing', async () => {
    const open = await signUpForm()
    await fill('17')
    await reopen(<SignIn />, open)
    await user.press(screen.getByRole('tab', { name: 'Create account' }))
    expect(screen.queryByText(ADULTS_ONLY)).toBeNull()
    await fill('25')
    await press()
    expect(mockSignUp).toHaveBeenCalledTimes(1)
  })

  it('an adult age signs up and leaves nothing on the phone', async () => {
    await signUpForm()
    await fill('25')
    await press()
    expect(mockSignUp).toHaveBeenCalledTimes(1)
    expect(await isUnderAgeLocked(NOW)).toBe(false)
  })

  it('an account that exists signs in while the entries are held', async () => {
    await lockUnderAge(NOW)
    await shown(<SignIn />)
    await fireEvent.changeText(screen.getByTestId('sign-in-email-input'), 'asha@example.com')
    await fireEvent.changeText(screen.getByTestId('sign-in-password-input'), 'correct horse battery')
    await press()
    expect(mockSignIn).toHaveBeenCalledTimes(1)
    expect(screen.queryByText(ADULTS_ONLY)).toBeNull()
  })
})

describe('the birthday page', () => {
  it('17 typed in full shows nothing and leaves Continue on; pressed, it is refused, held, and nothing is saved', async () => {
    await birthdayPage()
    await dob('14', '05', '2009')
    expect(screen.queryByText(ADULTS_ONLY)).toBeNull()
    expect(screen.queryByTestId('onboarding-under-age-sign-out')).toBeNull()
    expect(next().props.accessibilityState).toMatchObject({ disabled: false })

    const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {})
    await user.press(next())
    expect(screen.getByTestId('onboarding-primary-refused')).toBeTruthy()
    expect(dismiss).toHaveBeenCalledTimes(1)
    refusalReads('onboarding-dob')
    expect(typedDate()).toEqual(['', '', ''])
    for (const box of dateBoxes()) expect(box).toMatchObject({ editable: false, ...off })
    expect(next().props.accessibilityState).toMatchObject({ disabled: true })
    expect(screen.getByTestId('onboarding-under-age-sign-out')).toBeTruthy()
    // The draft on the phone keeps no date either: the time is all that stays.
    expect(mockUpdate).toHaveBeenLastCalledWith({ dateOfBirth: undefined })

    await dob('14', '05', '1998')
    expect(typedDate()).toEqual(['', '', ''])
    expect(mockCommit).not.toHaveBeenCalled()
    expect(await isUnderAgeLocked(NOW)).toBe(true)
  })

  it('opens on the page itself a day later, without the refused date', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener')
    await birthdayPage()
    await dob('14', '05', '2009')
    await user.press(next())
    await aDayLater(listen)
    expect(screen.queryByText(ADULTS_ONLY)).toBeNull()
    expect(typedDate()).toEqual(['', '', ''])
    expect(dateBoxes()[0].editable).toBe(true)
  })

  it('17 typed in full and never submitted: signing out keeps the name and no date, and holds nothing', async () => {
    await birthdayPage()
    await dob('14', '05', '2009')
    await user.press(screen.getByTestId('onboarding-header-action'))
    await user.press(screen.getByLabelText('Sign out'))
    expect(mockUpdate).toHaveBeenLastCalledWith({ name: 'Sam Mehta', dateOfBirth: undefined })
    expect(await isUnderAgeLocked(NOW)).toBe(false)
  })

  it('held by a refusal at sign-up: signing out leaves the date already in the draft alone', async () => {
    await lockUnderAge(NOW)
    await birthdayPage()
    // The name page's Continue saved the name already.
    mockUpdate.mockClear()
    await user.press(screen.getByTestId('onboarding-header-action'))
    await user.press(within(screen.getByTestId('sign-out-sheet')).getByLabelText('Sign out'))
    // Not `toHaveBeenLastCalledWith`: to it a date of `undefined`, which clears the draft's, is no date at all.
    expect(mockUpdate.mock.calls).toStrictEqual([[{ name: 'Sam Mehta' }]])
  })

  it('17 typed in full and put right before any press holds nothing', async () => {
    await birthdayPage()
    await dob('14', '05', '2009')
    await dob('14', '05', '1998')
    await user.press(next())
    expect(mockCommit).toHaveBeenCalledWith({ name: 'Sam Mehta', dateOfBirth: '1998-05-14' })
    expect(await isUnderAgeLocked(NOW)).toBe(false)
  })

  it('held by a refusal at sign-up: the sentence stands, no date is taken, Continue is off and the way out is there', async () => {
    await lockUnderAge(NOW)
    await birthdayPage()
    refusalReads('onboarding-dob')
    await dob('14', '05', '1998')
    expect(typedDate()).toEqual(['', '', ''])
    expect(next().props.accessibilityState).toMatchObject({ disabled: true })
    expect(screen.getByTestId('onboarding-under-age-sign-out')).toBeTruthy()
    expect(mockCommit).not.toHaveBeenCalled()
  })

  it('a day later it takes a date again', async () => {
    await lockUnderAge(NOW - UNDER_AGE_LOCK_MS)
    await birthdayPage()
    expect(screen.queryByText(ADULTS_ONLY)).toBeNull()
    await dob('14', '05', '1998')
    expect(typedDate()).toEqual(['14', '05', '1998'])
    await user.press(next())
    expect(mockCommit).toHaveBeenCalledTimes(1)
  })
})
