/*
 * /onboarding/basics (Flow 2 basics 01 to 07): the date as the design's field, the under-18 sentence with its exit, an
 * impossible date, the sign-out sheet, and Continue only when it could.
 */
import { act, fireEvent, render, screen, userEvent, within } from '@testing-library/react-native'
import React from 'react'

import { AccessibilityInfo, BackHandler, ScrollView, StyleSheet } from 'react-native'
import { KeyboardEvents } from 'react-native-keyboard-controller'

import { DURATION, SIZE } from '../lib/design/tokens'
import { H } from '../lib/haptics'

const mockCommit = jest.fn(async () => true)
const mockUpdate = jest.fn()
const mockSignOut = jest.fn(async () => {})
let mockDraft: Record<string, unknown> = {}
let mockFocused = true
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react')
  // Focus as the stack has it: a step under another one is not focused, so its focus effect never runs.
  return { router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() }, useFocusEffect: (effect: () => void | (() => void)) => useEffect(() => (mockFocused ? effect() : undefined), [effect]) }
})
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('../lib/perf', () => ({ ScreenProfiler: ({ children }: { children: React.ReactNode }) => children }))
jest.mock('../lib/useOnboarding', () => ({
  useOnboarding: () => ({ draft: mockDraft, loaded: true, saving: false, commit: mockCommit, update: mockUpdate, skip: jest.fn(), goBack: jest.fn() }),
}))
jest.mock('../lib/useAuth', () => ({ useAuth: () => ({ user: { name: 'Sam Mehta' } }), signOut: () => mockSignOut() }))

import BasicsScreen from '../app/onboarding/basics'

const year = new Date().getFullYear()
beforeEach(() => {
  jest.clearAllMocks()
  mockDraft = {}
  mockFocused = true
})

const dob = async (day: string, month: string, y: string) => {
  await fireEvent.changeText(screen.getByLabelText('Date of birth, day'), day)
  await fireEvent.changeText(screen.getByLabelText('Date of birth, month'), month)
  await fireEvent.changeText(screen.getByLabelText('Date of birth, year'), y)
}
const primary = () => screen.getByTestId('onboarding-primary')
/** Step 1 is two screens (direction A): the name, then the birthday. */
const toBirthday = async () => {
  await fireEvent.press(primary())
  expect(screen.getByLabelText('Date of birth, day')).toBeTruthy()
}

it('opens on the name alone, the account’s name in and Continue live; no date or gender yet', async () => {
  await render(<BasicsScreen />)
  expect(screen.getByRole('header', { name: 'What should we call you?' })).toBeTruthy()
  expect(screen.getByTestId('onboarding-name-input').props.value).toBe('Sam Mehta')
  expect(screen.queryByLabelText('Date of birth, day')).toBeNull()
  expect(screen.queryByLabelText('Man')).toBeNull()
  expect(screen.getByRole('progressbar').props.accessibilityLabel).toBe('Step 1 of 5')
  expect(primary().props.accessibilityState).toMatchObject({ disabled: false })
})

it('says who sees your name as three lines, each its own, over the field (mock-up 22), and not on the birthday screen', async () => {
  await render(<BasicsScreen />)
  const list = screen.getByTestId('onboarding-name-seen')
  expect(within(list).getAllByText(/./).map((line) => line.props.children)).toEqual([
    'In rooms you’re a made-up name.',
    'If you show yours, people there see your first name.',
    'Your full name is for people you match or talk with.',
  ])
  await toBirthday()
  expect(screen.queryByTestId('onboarding-name-seen')).toBeNull()
})

it('the name field is the large one, with its label in sentence case', async () => {
  await render(<BasicsScreen />)
  expect(screen.getByText('Your name')).toBeTruthy()
  expect(screen.queryByText('YOUR NAME')).toBeNull()
  expect(StyleSheet.flatten(screen.getByTestId('onboarding-name-box').props.style).height).toBe(SIZE.inputLarge)
})

it('Continue on the name opens the birthday screen inside step 1: the name kept in the draft, nothing committed', async () => {
  await render(<BasicsScreen />)
  await toBirthday()
  expect(screen.getByRole('header', { name: 'When’s your birthday?' })).toBeTruthy()
  expect(screen.getByText('People see your age, never your birthday.')).toBeTruthy()
  expect(screen.getByRole('progressbar').props.accessibilityLabel).toBe('Step 1 of 5')
  expect(mockUpdate).toHaveBeenCalledWith({ name: 'Sam Mehta' })
  expect(mockCommit).not.toHaveBeenCalled()
  expect(primary().props.accessibilityState).toMatchObject({ disabled: true })
})

it('the birthday screen names no age before a date is entered: a hint tells a child what to type (D-027)', async () => {
  await render(<BasicsScreen />)
  await toBirthday()
  expect(screen.queryByText(/18/)).toBeNull()
  expect(screen.queryByLabelText(/18/)).toBeNull()
  expect(screen.queryByPlaceholderText(/18/)).toBeNull()
})

it('Android back on the birthday screen returns to the name while the screen is focused', async () => {
  const listen = jest.spyOn(BackHandler, 'addEventListener')
  await render(<BasicsScreen />)
  await toBirthday()
  const handler = listen.mock.calls.at(-1)?.[1] as () => boolean
  expect(handler()).toBe(true)
  expect(await screen.findByTestId('onboarding-name-input')).toBeTruthy()
  listen.mockRestore()
})

it('a step on top of it keeps Android back: the birthday screen underneath takes no press (drive, Android)', async () => {
  mockFocused = false
  const listen = jest.spyOn(BackHandler, 'addEventListener')
  await render(<BasicsScreen />)
  await toBirthday()
  expect(listen).not.toHaveBeenCalled()
  listen.mockRestore()
})

it('back on the birthday screen returns to the name, as typed (control: the name screen has no back)', async () => {
  await render(<BasicsScreen />)
  expect(screen.queryByTestId('onboarding-back')).toBeNull()
  await fireEvent.changeText(screen.getByTestId('onboarding-name-input'), 'Sam M')
  await toBirthday()
  await fireEvent.press(screen.getByTestId('onboarding-back'))
  expect(screen.getByTestId('onboarding-name-input').props.value).toBe('Sam M')
  expect(screen.queryByLabelText('Date of birth, day')).toBeNull()
})

it('a screen reader is taken to the new question as the page changes in place, both ways, and is told once (control: not when step 1 opens)', async () => {
  jest.useFakeTimers()
  const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {})
  const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
  const settle = () => act(async () => jest.advanceTimersByTime(DURATION.quick))
  try {
    await render(<BasicsScreen />)
    await settle()
    expect(focus).not.toHaveBeenCalled()
    await toBirthday()
    await settle()
    expect(focus).toHaveBeenCalledTimes(1)
    expect(focus).toHaveBeenLastCalledWith(expect.objectContaining({ props: expect.objectContaining({ testID: 'onboarding-title', children: 'When’s your birthday?' }) }), 'focus')
    // The heading read by focus is the whole message: an announcement beside it would say it twice.
    expect(say).not.toHaveBeenCalled()
    await userEvent.press(screen.getByTestId('onboarding-back'))
    await settle()
    expect(focus).toHaveBeenCalledTimes(2)
  } finally {
    focus.mockRestore()
    say.mockRestore()
    jest.useRealTimers()
  }
})

it('a full adult date makes Continue live, and commits what was typed', async () => {
  await render(<BasicsScreen />)
  await toBirthday()
  await dob('14', '03', '1998')
  expect(primary().props.accessibilityState).toMatchObject({ disabled: false })
  await fireEvent.press(primary())
  expect(mockCommit).toHaveBeenCalledWith({ name: 'Sam Mehta', dateOfBirth: '1998-03-14' })
})

it('asks no gender, and a resumed draft that holds one does not send it (D-002: gender was for dating)', async () => {
  mockDraft = { gender: 'woman' }
  await render(<BasicsScreen />)
  await toBirthday()
  expect(screen.queryByTestId('onboarding-gender')).toBeNull()
  for (const label of ['Woman', 'Man', 'Non-binary']) expect(screen.queryByLabelText(label)).toBeNull()
  await dob('14', '03', '1998')
  await fireEvent.press(primary())
  expect(mockCommit).toHaveBeenCalledWith({ name: 'Sam Mehta', dateOfBirth: '1998-03-14' })
})

it('under 18 says so under the date and offers Sign out beside it, and Continue stays off', async () => {
  await render(<BasicsScreen />)
  await toBirthday()
  await dob('01', '01', String(year - 15))
  expect(screen.getByText("Blend’n is for people 18 and over.")).toBeTruthy()
  expect(screen.getByTestId('onboarding-under-age-sign-out')).toBeTruthy()
  expect(primary().props.accessibilityState).toMatchObject({ disabled: true })
})

it('30 February is “not a date we recognise”, not under 18, with no exit offered', async () => {
  await render(<BasicsScreen />)
  await toBirthday()
  await dob('30', '02', '1998')
  expect(screen.getByText('That is not a date we recognise.')).toBeTruthy()
  expect(screen.queryByTestId('onboarding-under-age-sign-out')).toBeNull()
})

it('a date more than 100 years back is told to enter the real one, not that Blend’n is 18+ (SCRUM-923)', async () => {
  await render(<BasicsScreen />)
  await toBirthday()
  await dob('15', '06', '1912')
  expect(screen.getByText('Enter your real date of birth.')).toBeTruthy()
  expect(screen.queryByText('That is not a date we recognise.')).toBeNull()
  expect(screen.queryByText('Blend’n is for people 18 and over.')).toBeNull()
  expect(screen.queryByTestId('onboarding-under-age-sign-out')).toBeNull()
  expect(primary().props.accessibilityState).toMatchObject({ disabled: true })
})

it('a one-letter name is told "Use 2 to 100 letters." once the field is left, and Continue waits', async () => {
  mockDraft = { name: '' }
  await render(<BasicsScreen />)
  await fireEvent.changeText(screen.getByTestId('onboarding-name-input'), 'S')
  expect(screen.queryByText('Use 2 to 100 letters.')).toBeNull()
  await fireEvent(screen.getByTestId('onboarding-name-input'), 'blur')
  expect(screen.getByText('Use 2 to 100 letters.')).toBeTruthy()
  expect(primary().props.accessibilityState).toMatchObject({ disabled: true })
  await fireEvent.changeText(screen.getByTestId('onboarding-name-input'), 'Sa')
  expect(screen.queryByText('Use 2 to 100 letters.')).toBeNull()
  expect(primary().props.accessibilityState).toMatchObject({ disabled: false })
})

it('pressing the dead Continue says why: the name’s sentence shows at once, without leaving the field', async () => {
  mockDraft = { name: '' }
  await render(<BasicsScreen />)
  await fireEvent.changeText(screen.getByTestId('onboarding-name-input'), 'S')
  expect(screen.queryByText('Use 2 to 100 letters.')).toBeNull()
  await fireEvent.press(screen.getByTestId('onboarding-primary'))
  expect(screen.getByText('Use 2 to 100 letters.')).toBeTruthy()
  expect(mockCommit).not.toHaveBeenCalled()
  expect(screen.queryByLabelText('Date of birth, day')).toBeNull()
})

it.each(['', '   '])('an empty name (%j) keeps Continue off, and pressing it says to enter one', async (blank) => {
  mockDraft = { name: blank }
  await render(<BasicsScreen />)
  expect(primary().props.accessibilityState).toMatchObject({ disabled: true })
  // Nothing typed yet is not a mistake: the sentence waits for the press.
  expect(screen.queryByText('Enter your name.')).toBeNull()
  await userEvent.press(primary())
  expect(screen.getByText('Enter your name.')).toBeTruthy()
  expect(screen.queryByLabelText('Date of birth, day')).toBeNull()
  expect(mockUpdate).not.toHaveBeenCalled()
  await fireEvent.changeText(screen.getByTestId('onboarding-name-input'), 'Sam')
  expect(screen.queryByText('Enter your name.')).toBeNull()
  expect(primary().props.accessibilityState).toMatchObject({ disabled: false })
})

it('a one-letter name already there (a resume) shows its sentence on opening', async () => {
  mockDraft = { name: 'S' }
  await render(<BasicsScreen />)
  expect(screen.getByText('Use 2 to 100 letters.')).toBeTruthy()
})

it('nothing is said while the boxes are half full', async () => {
  await render(<BasicsScreen />)
  await toBirthday()
  await fireEvent.changeText(screen.getByLabelText('Date of birth, day'), '14')
  expect(screen.queryByText('That is not a date we recognise.')).toBeNull()
})

it('Not you? Sign out asks first, and only the sheet’s Sign out ends the session', async () => {
  await render(<BasicsScreen />)
  await userEvent.press(screen.getByTestId('onboarding-header-action'))
  expect(screen.getByText('Sign out?')).toBeTruthy()
  expect(mockSignOut).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByLabelText('Sign out'))
  expect(mockSignOut).toHaveBeenCalledTimes(1)
})

it('the docked primary plays H.primary on press-in, once, as every design-system primary does', async () => {
  const primarySpy = jest.spyOn(H, 'primary').mockImplementation(() => {})
  mockDraft = { name: 'Sam', dateOfBirth: '1990-01-01' }
  await render(<BasicsScreen />)
  await fireEvent(screen.getByTestId('onboarding-primary'), 'pressIn')
  expect(primarySpy).toHaveBeenCalledTimes(1)
})

it('no back on the first screen, and the five segments under the header', async () => {
  await render(<BasicsScreen />)
  expect(screen.getByTestId('onboarding-header')).toBeTruthy()
  expect(screen.queryByTestId('onboarding-back')).toBeNull()
  expect(screen.getByTestId('onboarding-progress', { includeHiddenElements: true })).toBeTruthy()
  expect(screen.getByTestId('onboarding-dock')).toBeTruthy()
})

it('a name past 100 is not cut: it stays, says by how much, and Continue waits (SCRUM-745)', async () => {
  await render(<BasicsScreen />)
  const long = 'N'.repeat(105)
  await fireEvent.changeText(screen.getByTestId('onboarding-name-input'), long)
  expect(screen.getByTestId('onboarding-name-input').props.value).toBe(long)
  expect(screen.getByText('100 characters at most.')).toBeTruthy()
  expect(primary().props.accessibilityState).toMatchObject({ disabled: true })
  await fireEvent.press(primary())
  expect(mockCommit).not.toHaveBeenCalled()
  await fireEvent.changeText(screen.getByTestId('onboarding-name-input'), 'N'.repeat(100))
  expect(screen.queryByText(/characters at most/)).toBeNull()
  expect(primary().props.accessibilityState).toMatchObject({ disabled: false })
  // The counter shows from 80% of the cap.
  expect(screen.getByText('100/100', { includeHiddenElements: true })).toBeTruthy()
})

it('the name shows no counter far from its cap', async () => {
  await render(<BasicsScreen />)
  expect(screen.queryByText(/^\d+\/100$/, { includeHiddenElements: true })).toBeNull()
})

it('signing out keeps what was typed in the draft, as the sheet promises (SCRUM-658)', async () => {
  await render(<BasicsScreen />)
  await fireEvent.changeText(screen.getByTestId('onboarding-name-input'), 'Sam M')
  await toBirthday()
  await dob('14', '03', '1998')
  await fireEvent.press(screen.getByTestId('onboarding-header-action'))
  await fireEvent.press(screen.getByLabelText('Sign out'))
  expect(mockUpdate).toHaveBeenLastCalledWith({ name: 'Sam M', dateOfBirth: '1998-03-14' })
  expect(mockSignOut).toHaveBeenCalled()
  expect(mockUpdate.mock.invocationCallOrder.at(-1)).toBeLessThan(mockSignOut.mock.invocationCallOrder[0])
})

it('the way out sits in the header’s top-right, out of the primary column (Flow 2, SCRUM-1002)', async () => {
  await render(<BasicsScreen />)
  expect(screen.queryByTestId('onboarding-secondary')).toBeNull()
  expect(screen.getByTestId('onboarding-header-action')).toBeTruthy()
  expect(screen.getByLabelText('Not you? Sign out')).toBeTruthy()
})

describe('a refusal’s sentence is brought clear of the dock (AX5 on iOS: it scrolled under the dock’s edge at rest)', () => {
  const SCROLL = 300
  let toEnd: jest.SpyInstance
  let keyboard: Record<string, (() => void)[]>
  const send = (event: string) => act(async () => keyboard[event]?.forEach((cb) => cb()))
  const grow = (height: number) => act(async () => fireEvent(screen.getByTestId('onboarding-scroll'), 'contentSizeChange', 390, height))
  beforeEach(() => {
    keyboard = {}
    ;(KeyboardEvents.addListener as jest.Mock).mockImplementation((event: string, cb: () => void) => {
      ;(keyboard[event] ??= []).push(cb)
      return { remove: () => (keyboard[event] = keyboard[event].filter((c) => c !== cb)) }
    })
    toEnd = jest.spyOn(ScrollView.prototype as unknown as { scrollToEnd: () => void }, 'scrollToEnd').mockImplementation(() => {})
    mockDraft = { name: '' }
  })
  afterEach(() => toEnd.mockRestore())
  const open = async () => {
    await render(<BasicsScreen />)
    await act(async () => fireEvent(screen.getByTestId('onboarding-scroll'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: SCROLL } } }))
    await grow(700)
  }

  it('with the keyboard down, the page goes to its end once the sentence has its room (control: opening it does not)', async () => {
    await open()
    expect(toEnd).not.toHaveBeenCalled()
    await userEvent.press(primary())
    await grow(740)
    expect(toEnd).toHaveBeenCalledTimes(1)
  })

  it('with the keyboard up it waits, and goes to the end when the keyboard has gone', async () => {
    await open()
    await send('keyboardWillShow')
    await userEvent.press(primary())
    await grow(740)
    expect(toEnd).not.toHaveBeenCalled()
    await send('keyboardWillHide')
    await send('keyboardDidHide')
    expect(toEnd).toHaveBeenCalledTimes(1)
  })

  it('the birthday’s sentence is brought up too', async () => {
    mockDraft = { name: 'Sam Mehta' }
    await open()
    await toBirthday()
    toEnd.mockClear()
    await dob('01', '01', String(year - 15))
    await grow(780)
    expect(toEnd).toHaveBeenCalledTimes(1)
  })

  it('a page that opens with its sentence (a resumed one-letter name) opens at its top, on the question', async () => {
    mockDraft = { name: 'S' }
    await open()
    expect(screen.getByText('Use 2 to 100 letters.')).toBeTruthy()
    expect(toEnd).not.toHaveBeenCalled()
  })

  it('content that shrinks moves nothing', async () => {
    mockDraft = { name: 'S' }
    await open()
    await grow(660)
    expect(toEnd).not.toHaveBeenCalled()
  })

  it('a keyboard dragged away to read further up leaves the page there; put away any other way, the sentence is shown', async () => {
    mockDraft = { name: 'S' }
    await open()
    const scroll = screen.getByTestId('onboarding-scroll')
    await send('keyboardDidShow')
    await act(async () => fireEvent(scroll, 'scrollBeginDrag'))
    await send('keyboardDidHide')
    expect(toEnd).not.toHaveBeenCalled()
    await send('keyboardDidShow')
    await send('keyboardDidHide')
    expect(toEnd).toHaveBeenCalledTimes(1)
  })

  it('with nothing refused the page stays where the person left it (control)', async () => {
    await open()
    await send('keyboardWillShow')
    await send('keyboardWillHide')
    await send('keyboardDidHide')
    await grow(760)
    expect(toEnd).not.toHaveBeenCalled()
  })
})
