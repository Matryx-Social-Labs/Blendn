/*
 * The two places that ask how old someone is, sign-up's Age and the birthday page, do not say which age is looked for
 * until an under-18 one has been submitted (SCRUM-1462). After it the refusal keeps its full sentence.
 */
import AsyncStorage from '@react-native-async-storage/async-storage'
import { fireEvent, render, screen, userEvent } from '@testing-library/react-native'
import React from 'react'

import { H } from '../lib/haptics'

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react')
  return {
    router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() },
    useLocalSearchParams: () => ({}),
    useIsFocused: () => true,
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]),
  }
})
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('../lib/perf', () => ({ ScreenProfiler: ({ children }: { children: React.ReactNode }) => children }))
const mockSignUp = jest.fn()
jest.mock('../lib/useAuth', () => ({
  useAuth: () => ({ user: { name: 'Sam Mehta' } }),
  signInWithEmail: jest.fn(),
  signUp: (...args: unknown[]) => mockSignUp(...args),
  signOut: jest.fn(),
}))
jest.mock('../lib/useOnboarding', () => ({
  useOnboarding: () => ({ draft: {}, loaded: true, saving: false, commit: jest.fn(async () => true), update: jest.fn(), skip: jest.fn(), goBack: jest.fn() }),
}))
jest.mock('../lib/logger', () => ({ Logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } }))
jest.mock('../components/friends/PendingInvite', () => ({ PendingInvite: () => null }))

import BasicsScreen from '../app/onboarding/basics'
import SignIn from '../app/sign-in'

const REFUSAL = 'Blend’n is for people 18 and over.'

/** Everything on the page that is read, by eye or by a screen reader, and holds an 18. */
const eighteens = () => {
  const all = { includeHiddenElements: true }
  return [
    ...screen.queryAllByText(/18/, all),
    ...screen.queryAllByLabelText(/18/, all),
    ...screen.queryAllByHintText(/18/, all),
    ...screen.queryAllByPlaceholderText(/18/, all),
  ]
}

beforeEach(async () => {
  // The refusal of one test must not hold the next one's boxes.
  await AsyncStorage.clear()
  jest.useFakeTimers()
  for (const play of ['error', 'success', 'primary', 'select'] as const) jest.spyOn(H, play).mockImplementation(() => {})
})

it('sign-up: no 18 beside Age, nor when it is left empty; under 18 gets the full sentence', async () => {
  await render(<SignIn />)
  await fireEvent.press(screen.getByRole('tab', { name: 'Create account' }))
  expect(screen.getByTestId('sign-in-age-input')).toBeTruthy()
  expect(eighteens()).toEqual([])

  await fireEvent.press(screen.getByTestId('sign-in-primary'))
  expect(screen.getByText('Enter your age.')).toBeTruthy()
  expect(eighteens()).toEqual([])

  await fireEvent.changeText(screen.getByTestId('sign-in-age-input'), '17')
  expect(eighteens()).toEqual([])
  await fireEvent.press(screen.getByTestId('sign-in-primary'))
  expect(screen.getByText(REFUSAL)).toBeTruthy()
  expect(mockSignUp).not.toHaveBeenCalled()
})

it('the birthday page: no 18 under its question; under 18 gets the full sentence', async () => {
  await render(<BasicsScreen />)
  await fireEvent.press(screen.getByTestId('onboarding-primary'))
  expect(screen.getByText('People see your age, never your birthday.')).toBeTruthy()
  expect(eighteens()).toEqual([])

  await fireEvent.changeText(screen.getByLabelText('Date of birth, day'), '01')
  await fireEvent.changeText(screen.getByLabelText('Date of birth, month'), '01')
  await fireEvent.changeText(screen.getByLabelText('Date of birth, year'), String(new Date().getFullYear() - 15))
  expect(eighteens()).toEqual([])
  await userEvent.press(screen.getByTestId('onboarding-primary'))
  expect(screen.getByText(REFUSAL)).toBeTruthy()
})
