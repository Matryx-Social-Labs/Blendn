/*
 * /forgot-password (Flow 1 forgot 01 to 09): the entry with its address prefilled, the invalid address under the field, the
 * server's failure and the wait as a tinted card, the one H.success on the server's yes, the Check your inbox page with its
 * draining Resend, the toasts, and the refusals' one H.error each.
 */
import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, Keyboard, Linking, ScrollView, View } from 'react-native'

import { DURATION } from '../lib/design/tokens'
import { H } from '../lib/haptics'

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
const mockForgot = jest.fn()
const mockToast = jest.fn()
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({})),
  useIsFocused: () => true,
}))
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('../lib/apiClient', () => ({ apiClient: { forgotPassword: (...args: unknown[]) => mockForgot(...args) } }))
jest.mock('../lib/logger', () => ({ Logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } }))
jest.mock('../components/Toast', () => ({ useToast: () => ({ showToast: mockToast }) }))
// Wrapped to count its renders: the countdown is the Resend button's own, never the sheet's (owner: "the entire resend button is flickering").
const mockMounts: string[] = []
jest.mock('../components/onboarding/EmailSheet', () => {
  const actual = jest.requireActual('../components/onboarding/EmailSheet')
  const { useEffect } = jest.requireActual('react')
  return {
    ...actual,
    EmailSheet: jest.fn((props: { testID?: string }) => {
      // Each sheet's own mount: the entry's and Check your inbox's are two sheets, not one carrying the other's measures.
      useEffect(() => void mockMounts.push(String(props.testID)), []) // eslint-disable-line react-hooks/exhaustive-deps
      return actual.EmailSheet(props)
    }),
  }
})

import { useLocalSearchParams } from 'expo-router'
import ForgotPassword from '../app/forgot-password'
import { EmailSheet } from '../components/onboarding/EmailSheet'
import { rowThatOverflows, slotOf, WORST } from './helpers/longText'

let success: jest.SpyInstance
let error: jest.SpyInstance
beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
  success = jest.spyOn(H, 'success').mockImplementation(() => {})
  error = jest.spyOn(H, 'error').mockImplementation(() => {})
  jest.spyOn(H, 'primary').mockImplementation(() => {})
  ;(useLocalSearchParams as jest.Mock).mockReturnValue({ email: 'sam@example.com' })
  mockForgot.mockResolvedValue({ success: true })
})
afterEach(() => jest.useRealTimers())

const send = () => fireEvent.press(screen.getByTestId('forgot-send'))
const sent = async () => {
  await render(<ForgotPassword />)
  await send()
}
/** The cooldown is one timer a second, each set by the render the last one caused: so it is run a second at a time. */
const wait = async (seconds: number) => {
  for (let i = 0; i < seconds; i++) {
    await act(async () => {
      jest.advanceTimersByTime(1000)
    })
  }
}

describe('the entry', () => {
  it('shows the question in the design’s words, with the address from sign-in already in', async () => {
    await render(<ForgotPassword />)
    expect(screen.getByText('Forgot your password?')).toBeTruthy()
    expect(screen.getByText('Enter your email and we’ll send a link to reset it. The link opens in your browser.')).toBeTruthy()
    expect(screen.getByTestId('forgot-email-input').props.value).toBe('sam@example.com')
  })

  it('the press-in is silent: the server’s answer plays the one haptic', async () => {
    const primary = jest.spyOn(H, 'primary')
    await render(<ForgotPassword />)
    await fireEvent(screen.getByTestId('forgot-send'), 'pressIn')
    expect(primary).not.toHaveBeenCalled()
  })

  it('an address that is not one is told under the field, shakes the primary once, and goes nowhere', async () => {
    ;(useLocalSearchParams as jest.Mock).mockReturnValue({})
    await render(<ForgotPassword />)
    await fireEvent.changeText(screen.getByTestId('forgot-email-input'), 'nobody')
    await send()
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy()
    expect(error).toHaveBeenCalledTimes(1)
    expect(mockForgot).not.toHaveBeenCalled()
    await fireEvent.changeText(screen.getByTestId('forgot-email-input'), 'nobody@')
    expect(screen.queryByText('Enter a valid email address.')).toBeNull()
  })

  it('the server’s failure is a tinted card with one H.error, and the page stays', async () => {
    mockForgot.mockResolvedValue({ success: false, error: 'Boom', errorCode: 'SERVER' })
    await sent()
    expect(screen.getByTestId('forgot-error')).toBeTruthy()
    expect(error).toHaveBeenCalledTimes(1)
    expect(success).not.toHaveBeenCalled()
    expect(screen.queryByText('Check your inbox')).toBeNull()
  })

  it('an address refused after a failure takes the card away: the one thing to fix is the one told', async () => {
    mockForgot.mockResolvedValue({ success: false, error: 'No', errorCode: 'SERVER' })
    await sent()
    expect(screen.getByTestId('forgot-error')).toBeTruthy()
    await fireEvent.changeText(screen.getByTestId('forgot-email-input'), 'sam')
    await send()
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy()
    expect(screen.queryByTestId('forgot-error')).toBeNull()
  })

  it('a rate limit says the wait in the card', async () => {
    mockForgot.mockResolvedValue({ success: false, error: 'Too many requests', errorCode: 'RATE_LIMITED', retryAfter: 720 })
    await sent()
    expect(screen.getByText('Too many reset requests. Try again in 12 minutes.')).toBeTruthy()
  })

  it('a thrown request is the design’s sentence', async () => {
    mockForgot.mockRejectedValue(new Error('offline'))
    await sent()
    expect(screen.getByText("Couldn’t send the reset link. Try again.")).toBeTruthy()
  })
})

describe('Check your inbox', () => {
  it('plays the one H.success on the server’s yes, and names the address the answer is about', async () => {
    await sent()
    expect(success).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Check your inbox')).toBeTruthy()
    expect(screen.getByText('sam@example.com')).toBeTruthy()
    expect(screen.getByTestId('forgot-sent-well', { includeHiddenElements: true })).toBeTruthy()
  })

  it('a short address stays in the sentence; a long one gets its own line (no lone "If", no mid-token break)', async () => {
    await sent()
    expect(screen.getByTestId('forgot-sent-body').props.children).not.toContain('\n')
    await screen.unmount()
    ;(useLocalSearchParams as jest.Mock).mockReturnValue({ email: 'someone.with.a.long.name@subdomain.example.app' })
    await sent()
    expect(screen.getByTestId('forgot-sent-body').props.children.filter((c: unknown) => c === '\n')).toHaveLength(2)
  })

  it('the worst-case address (long-text audit) is on its own lines, wrapping whole, with no line cap and no row to push it', async () => {
    ;(useLocalSearchParams as jest.Mock).mockReturnValue({ email: WORST.email })
    await sent()
    const body = screen.getByTestId('forgot-sent-body')
    expect(body.props.children.filter((c: unknown) => c === '\n')).toHaveLength(2)
    expect(slotOf(body as never).lines).toBeUndefined()
    expect(rowThatOverflows(screen.getByText(WORST.email) as never)).toBeNull()
  })

  it('Resend counts down from 30 with a draining ring, then is ready', async () => {
    await sent()
    const resend = screen.getByTestId('forgot-resend')
    expect(resend.props.accessibilityLabel).toBe('Resend in 30s')
    expect(resend.props.accessibilityState).toMatchObject({ disabled: true })
    expect(screen.getByTestId('forgot-ring', { includeHiddenElements: true })).toBeTruthy()
    await wait(12)
    // The digits roll; the sentence a screen reader hears settles a moment after them.
    await act(async () => jest.advanceTimersByTime(400))
    expect(screen.getByTestId('forgot-resend').props.accessibilityLabel).toBe('Resend in 18s')
    await wait(18)
    expect(screen.getByTestId('forgot-resend').props.accessibilityLabel).toBe('Resend link')
    expect(screen.queryByTestId('forgot-ring', { includeHiddenElements: true })).toBeNull()
  })

  it('Resend, once it can, says so in a success toast with no haptic of its own: the first send had its H.success', async () => {
    await sent()
    await wait(30)
    await fireEvent.press(screen.getByTestId('forgot-resend'))
    expect(mockForgot).toHaveBeenCalledTimes(2)
    expect(mockToast).toHaveBeenCalledWith('Sent again. Give it a minute to arrive.', 'success')
    // The press played H.success once for the first send, and the resend adds none.
    expect(success).toHaveBeenCalledTimes(1)
  })

  it('a refused Resend is the card and one H.error on Resend, with the page kept', async () => {
    await sent()
    await wait(30)
    mockForgot.mockResolvedValue({ success: false, error: 'No', errorCode: 'SERVER' })
    await fireEvent.press(screen.getByTestId('forgot-resend'))
    expect(screen.getByTestId('forgot-error')).toBeTruthy()
    expect(error).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Check your inbox')).toBeTruthy()
  })

  it('Open mail app falls back to mailto, and says so when there is no mail app', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('none'))
    await sent()
    await fireEvent.press(screen.getByTestId('forgot-open-mail'))
    expect(mockToast).toHaveBeenCalledWith('No mail app found. Open your email to find the link.', 'info')
  })

  it('Use a different email returns to the entry', async () => {
    await sent()
    await fireEvent.press(screen.getByTestId('forgot-different'))
    expect(screen.getByText('Forgot your password?')).toBeTruthy()
  })

  it('a screen reader is taken to the new heading once its sheet has risen, both ways (control: not when the page opens, nor on Resend)', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {})
    const settle = () => act(async () => jest.advanceTimersByTime(DURATION.long))
    const on = (heading: string) => [expect.objectContaining({ props: expect.objectContaining({ children: heading }) }), 'focus'] as const
    await render(<ForgotPassword />)
    await settle()
    expect(focus).not.toHaveBeenCalled()
    await send()
    await settle()
    expect(focus).toHaveBeenCalledTimes(1)
    expect(focus).toHaveBeenLastCalledWith(...on('Check your inbox'))
    await wait(30)
    await userEvent.press(screen.getByTestId('forgot-resend'))
    await settle()
    expect(mockForgot).toHaveBeenCalledTimes(2)
    expect(focus).toHaveBeenCalledTimes(1)
    await userEvent.press(screen.getByTestId('forgot-different'))
    await settle()
    expect(focus).toHaveBeenCalledTimes(2)
    expect(focus).toHaveBeenLastCalledWith(...on('Forgot your password?'))
    focus.mockRestore()
  })
})

describe('the sheet over the landing (Flow 1c, option C)', () => {
  it('the entry is the email sheet: Back, the question as its heading, the address with no placeholder', async () => {
    await render(<ForgotPassword />)
    expect(screen.getByTestId('forgot-sheet', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByLabelText('Back')).toBeTruthy()
    expect(screen.getByRole('header', { name: 'Forgot your password?' })).toBeTruthy()
    expect(screen.getByTestId('forgot-email-input').props.placeholder).toBeUndefined()
  })

  it('Check your inbox is an email sheet too, and keeps all three ways on: Open mail app, Resend, Use a different email', async () => {
    await sent()
    expect(screen.getByTestId('forgot-sent-sheet', { includeHiddenElements: true })).toBeTruthy()
    for (const id of ['forgot-open-mail', 'forgot-resend', 'forgot-different']) expect(screen.getByTestId(id)).toBeTruthy()
  })
})

describe('the Resend countdown never flickers (owner, 2026-11-05)', () => {
  it('ticks inside the button: the sheet, and the screen with it, does not re-render each second', async () => {
    await sent()
    const before = (EmailSheet as jest.Mock).mock.calls.length
    await wait(5)
    expect((EmailSheet as jest.Mock).mock.calls.length).toBe(before)
    await act(async () => jest.advanceTimersByTime(400))
    expect(screen.getByTestId('forgot-resend').props.accessibilityLabel).toBe('Resend in 25s')
  })

  it('the words stay and only the digits roll: "Resend in", the rolling number, "s" — no label swap each second', async () => {
    await sent()
    expect(screen.getByText('Resend in')).toBeTruthy()
    expect(screen.getByText('s')).toBeTruthy()
    expect(screen.getByTestId('forgot-resend-count')).toBeTruthy()
    await wait(3)
    expect(screen.getByText('Resend in')).toBeTruthy()
  })
})

describe('Check your inbox is a sheet of its own (a drive, 2026-11-05)', () => {
  it('mounts afresh, so the entry’s title leaves no empty room in it', async () => {
    mockMounts.length = 0
    await sent()
    expect(mockMounts).toEqual(['forgot', 'forgot-sent'])
  })
})

/*
 * The card is the last of the sheet's stack. At the largest text it came in under the button (a simulator drive of the
 * sign-in sheet, 2026-12-22; this page draws its card the same way), so the sheet scrolls to it.
 */
describe('the card over the button at the largest text', () => {
  /** Where the field and the card are in the stack; what the scroll shows of it. */
  const BOXES: Record<string, { top: number; height: number }> = { 'forgot-email': { top: 100, height: 84 }, 'forgot-error': { top: 200, height: 120 } }
  const PAD = 24
  const VISIBLE = 240
  const STACK = { before: 184, after: 320 }
  type Child = { props?: { testID?: string; children?: Child } }
  let spies: jest.SpyInstance[] = []
  afterEach(() => {
    spies.forEach((spy) => spy.mockRestore())
    spies = []
  })

  it.each([
    ['on the entry, the keyboard up', 'forgot'],
    ['on Check your inbox', 'forgot-sent'],
  ])('%s', async (_where, sheet) => {
    const entry = sheet === 'forgot'
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as ScrollView, 'scrollTo').mockImplementation(() => {})
    const measure = jest.spyOn(View.prototype as unknown as View, 'measureLayout').mockImplementation(function (this: { props: { children?: Child } }, _to: unknown, found: (x: number, y: number, w: number, h: number) => void) {
      // The piece's own child, or the card inside its presence.
      const child = this.props.children?.props
      const box = BOXES[child?.testID ?? child?.children?.props?.testID ?? '']
      if (box) found(0, box.top, 342, box.height)
    } as never)
    spies = [scrollTo, measure, jest.spyOn(Keyboard, 'isVisible').mockReturnValue(entry)]
    if (entry) await render(<ForgotPassword />)
    else {
      await sent()
      await wait(30)
    }
    // A child of the stack; the stack is the first above it that listens for its size.
    const stackOf = () => {
      let node = screen.getByText(entry ? /send a link to reset it/ : /a reset link is on its way/)
      while (!node.props.onLayout) node = node.parent!
      return node
    }
    const sized = async (height: number) => {
      await fireEvent(screen.getByTestId(`${sheet}-scroll`), 'contentSizeChange', 390, height + PAD)
      await fireEvent(stackOf(), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 342, height } } })
    }
    await fireEvent(screen.getByTestId(`${sheet}-scroll`), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: VISIBLE } } })
    await sized(STACK.before)

    mockForgot.mockResolvedValue({ success: false, error: 'No', errorCode: 'SERVER' })
    await userEvent.press(screen.getByTestId(entry ? 'forgot-send' : 'forgot-resend'))
    expect(screen.getByTestId('forgot-error')).toBeTruthy()
    scrollTo.mockClear()
    jest.useFakeTimers()
    await sized(STACK.after)
    await act(async () => {
      jest.advanceTimersByTime(1000)
    })

    expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: STACK.after + PAD - VISIBLE }))
  })
})
