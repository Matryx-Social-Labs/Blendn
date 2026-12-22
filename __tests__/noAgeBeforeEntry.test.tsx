/*
 * The two places a new person gives their age, sign-up's Age and onboarding's birthday (SCRUM-1462, D-027): neither
 * names 18 before an age under it is entered, because a rule read first tells a child what to type. The refusal does.
 */
import { fireEvent, render, screen, userEvent } from '@testing-library/react-native'
import React from 'react'

import { ADULTS_ONLY } from '../lib/onboarding'

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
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
const mockSignUp = jest.fn()
const mockCommit = jest.fn()
jest.mock('../lib/useAuth', () => ({ signInWithEmail: jest.fn(), signUp: () => mockSignUp(), signOut: jest.fn(), useAuth: () => ({ user: { name: 'Sam Mehta' } }) }))
jest.mock('../lib/useOnboarding', () => ({
  useOnboarding: () => ({ draft: {}, loaded: true, saving: false, commit: mockCommit, update: jest.fn(), skip: jest.fn(), goBack: jest.fn() }),
}))

import BasicsScreen from '../app/onboarding/basics'
import SignIn from '../app/sign-in'

type Node = ReturnType<typeof screen.toJSON> | string
/** Every word on the screen, seen or read out. */
const words = (node: Node | Node[] = screen.toJSON()): string[] => {
  if (!node) return []
  if (typeof node === 'string') return [node]
  if (Array.isArray(node)) return node.flatMap((one) => words(one))
  const { accessibilityLabel, accessibilityHint, placeholder } = node.props
  return [accessibilityLabel, accessibilityHint, placeholder].filter((said) => typeof said === 'string').concat(words((node.children ?? []) as Node[]))
}

const signUp = {
  open: async () => {
    await render(<SignIn />)
    await userEvent.press(screen.getByRole('tab', { name: 'Create account' }))
    await userEvent.press(screen.getByTestId('sign-in-primary'))
    expect(screen.getByText('Enter your age.')).toBeTruthy()
  },
  enterSeventeen: async () => {
    await fireEvent.changeText(screen.getByTestId('sign-in-age-input'), '17')
    await userEvent.press(screen.getByTestId('sign-in-primary'))
  },
}
const birthday = {
  open: async () => {
    await render(<BasicsScreen />)
    await userEvent.press(screen.getByTestId('onboarding-primary'))
    expect(screen.getByLabelText('Date of birth, day')).toBeTruthy()
  },
  enterSeventeen: async () => {
    await fireEvent.changeText(screen.getByLabelText('Date of birth, day'), '01')
    await fireEvent.changeText(screen.getByLabelText('Date of birth, month'), '01')
    await fireEvent.changeText(screen.getByLabelText('Date of birth, year'), String(new Date().getFullYear() - 17))
  },
}

it.each([
  ['sign-up’s Age, also when it is sent empty', signUp],
  ['the birthday page', birthday],
])('%s names no 18 before an age under it is entered, and gives the reason after', async (_where, entry) => {
  await entry.open()
  expect(words().filter((said) => said.includes('18'))).toEqual([])

  await entry.enterSeventeen()
  expect(words().join('\n')).toContain(ADULTS_ONLY)
  expect(mockSignUp).not.toHaveBeenCalled()
  expect(mockCommit).not.toHaveBeenCalled()
})
