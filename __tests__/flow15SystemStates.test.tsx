/**
 * Flow 15 system states: the reason classifier, the account screens, not found, update required, and the outage lines.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo, Linking } from 'react-native'

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('../components/onboarding/Backdrop', () => ({ Backdrop: () => null, ORB_LEVEL: { form: 0.6 } }))
const mockReplace = jest.fn()
let mockPath = '/e/7f3a/tickets'
jest.mock('expo-router', () => ({ router: { replace: (...a: unknown[]) => mockReplace(...a) }, usePathname: () => mockPath }))
jest.mock('../lib/haptics', () => ({ H: { primary: jest.fn(), error: jest.fn(), destructive: jest.fn() } }))
const mockShowToast = jest.fn()
jest.mock('../components/Toast', () => ({ useToast: () => ({ showToast: mockShowToast }) }))

/* eslint-disable import/first */
import NotFoundScreen from '../app/+not-found'
import { AccountStateScreen } from '../components/system/AccountStateScreen'
import { UpdateRequiredScreen } from '../components/system/UpdateRequiredScreen'
import { accountStateCopy } from '../lib/accountStateCopy'
import { setAccountState, getAccountState } from '../lib/accountState'
import { H } from '../lib/haptics'
import { AUTO_RETRY_MS, backByLabel, outageFrom, outageNote } from '../lib/outage'
import { accountRefusalOf, classifySessionEnd, SESSION_END_NOTICE } from '../lib/sessionEnd'
import { SUPPORT_EMAIL } from '../lib/support'
import { STORE_UPDATE } from '../lib/updateRequired'
/* eslint-enable import/first */

const SUSPENDED = "This account has been suspended. Contact support@blendn.app if you think that’s a mistake."
const STAFF = 'This app is for attendees. Organizers, venue owners and sponsors sign in at the dashboard.'

beforeEach(() => {
  jest.clearAllMocks()
  mockPath = '/e/7f3a/tickets'
})

describe('classifySessionEnd', () => {
  it('reads the server’s codes first', () => {
    expect(classifySessionEnd({ errorCode: 'ACCOUNT_SUSPENDED' })).toBe('suspended')
    expect(classifySessionEnd({ errorCode: 'ACCOUNT_STAFF' })).toBe('staff')
    expect(classifySessionEnd({ errorCode: 'ACCOUNT_DELETED' })).toBe('deleted')
    expect(classifySessionEnd({ errorCode: 'SESSION_REVOKED_ELSEWHERE' })).toBe('elsewhere')
    expect(classifySessionEnd({ errorCode: 'PASSWORD_RESET' })).toBe('reset')
  })

  it('falls back to the two sentences the server writes today, and to a deleted social account', () => {
    expect(classifySessionEnd({ errorCode: 'FORBIDDEN', error: SUSPENDED })).toBe('suspended')
    expect(classifySessionEnd({ errorCode: 'FORBIDDEN', error: STAFF })).toBe('staff')
    expect(classifySessionEnd({ errorCode: 'UNAUTHORIZED', error: 'Account not found' })).toBe('deleted')
  })

  it('a code beats the sentence, and anything it cannot tell is expired, never a guess', () => {
    expect(classifySessionEnd({ errorCode: 'ACCOUNT_STAFF', error: SUSPENDED })).toBe('staff')
    expect(classifySessionEnd({ errorCode: 'FORBIDDEN', error: 'Nope' })).toBe('expired')
    expect(classifySessionEnd({ errorCode: 'UNAUTHORIZED', error: 'Invalid email or password' })).toBe('expired')
    expect(classifySessionEnd({})).toBe('expired')
  })

  it('only an account state is a refusal; a wrong password is a failed attempt', () => {
    expect(accountRefusalOf({ errorCode: 'FORBIDDEN', error: SUSPENDED })).toBe('suspended')
    expect(accountRefusalOf({ errorCode: 'ACCOUNT_DELETED' })).toBe('deleted')
    expect(accountRefusalOf({ errorCode: 'UNAUTHORIZED', error: 'Invalid email or password' })).toBeNull()
    expect(accountRefusalOf({ errorCode: 'PASSWORD_RESET' })).toBeNull()
  })

  it('has a notice for each session end that is not a screen', () => {
    expect(Object.keys(SESSION_END_NOTICE).sort()).toEqual(['elsewhere', 'expired', 'reset'])
  })
})

describe('accountStateCopy', () => {
  it('suspended: the first sentence is the title, the rest the body, word for word', () => {
    const copy = accountStateCopy('suspended', SUSPENDED)
    expect(copy.title).toBe('This account has been suspended.')
    expect(copy.body).toBe("Contact support@blendn.app if you think that’s a mistake.")
    expect(copy.link).toBe(SUPPORT_EMAIL)
    expect(copy.note).toBe('Replies within two days. Say which account and what happened.')
  })

  it('suspended with no sentence still names where to write', () => {
    expect(accountStateCopy('suspended').body).toBe(`Contact ${SUPPORT_EMAIL} if you think that’s a mistake.`)
  })

  it('staff: the server’s sentence verbatim, and where the dashboard is', () => {
    expect(accountStateCopy('staff', STAFF)).toMatchObject({ title: 'Sign in at the dashboard', body: STAFF, note: 'dashboard.blendn.app' })
  })

  it('deleted: ours, neutral, never "try again" and never says deleted as a fact', () => {
    const copy = accountStateCopy('deleted', 'Account not found')
    expect(copy.title).toBe('We couldn’t sign you in with that account')
    expect(copy.body).not.toMatch(/try again/i)
    expect(copy.body).toMatch(/^If you deleted/)
  })
})

describe('AccountStateScreen', () => {
  it('suspended: Email support is the strong action and plays H.primary on press-in; the support address in the sentence is the same action', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
    await render(<AccountStateScreen state={{ kind: 'suspended', sentence: SUSPENDED }} />)
    const email = screen.getByRole('button', { name: 'Email support' })
    await act(async () => fireEvent(email, 'pressIn'))
    expect(H.primary).toHaveBeenCalledTimes(1)
    await act(async () => fireEvent.press(email))
    expect(decodeURIComponent(String(open.mock.calls[0][0]))).toContain(`mailto:${SUPPORT_EMAIL}`)
    await act(async () => fireEvent.press(screen.getByRole('link', { name: SUPPORT_EMAIL })))
    expect(open).toHaveBeenCalledTimes(2)
    open.mockRestore()
  })

  it('no sign-in button anywhere, and Back to start plays nothing and clears the state', async () => {
    setAccountState({ kind: 'suspended', sentence: SUSPENDED })
    await render(<AccountStateScreen state={getAccountState()!} />)
    expect(screen.queryByLabelText(/Continue with/)).toBeNull()
    const back = screen.getByRole('button', { name: 'Back to start' })
    await act(async () => fireEvent(back, 'pressIn'))
    await act(async () => fireEvent.press(back))
    expect(getAccountState()).toBeNull()
    expect(H.primary).not.toHaveBeenCalled()
  })

  it('staff: Open the dashboard leaves the app', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
    await render(<AccountStateScreen state={{ kind: 'staff', sentence: STAFF }} />)
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Open the dashboard' })))
    expect(open).toHaveBeenCalledWith('https://dashboard.blendn.app')
    open.mockRestore()
  })

  describe('the one action never fails silently (motion audit M23)', () => {
    const refuse = () => jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no handler'))
    const toastSays = async (text: RegExp) => waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(expect.stringMatching(text), 'info'))

    it('no mail app: says where to write', async () => {
      const open = refuse()
      await render(<AccountStateScreen state={{ kind: 'suspended', sentence: SUSPENDED }} />)
      await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Email support' })))
      await toastSays(new RegExp(`Write to ${SUPPORT_EMAIL}`))
      open.mockRestore()
    })

    it('the dashboard did not open: says its address', async () => {
      const open = refuse()
      await render(<AccountStateScreen state={{ kind: 'staff', sentence: STAFF }} />)
      await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Open the dashboard' })))
      await toastSays(/dashboard\.blendn\.app/)
      open.mockRestore()
    })

    it('the store did not open: says to update from it', async () => {
      const open = refuse()
      await render(<UpdateRequiredScreen />)
      await act(async () => fireEvent.press(screen.getByRole('button', { name: /^Open (the App Store|Google Play)$/ })))
      await toastSays(/update/i)
      open.mockRestore()
    })
  })

  it('deleted: Contact support and Use a different account', async () => {
    await render(<AccountStateScreen state={{ kind: 'deleted' }} />)
    expect(screen.getByRole('button', { name: 'Contact support' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Use a different account' })).toBeTruthy()
  })
})

describe('Not found (15.12)', () => {
  it('says there is nothing here, shows what was asked for, and offers the one way on', async () => {
    await render(<NotFoundScreen />)
    expect(screen.getByText('Nothing here')).toBeTruthy()
    expect(screen.getByText('That link doesn’t go anywhere in Blend’n. It may be old, or missing a part.')).toBeTruthy()
    expect(screen.getByText('blendn.app/e/7f3a/tickets')).toBeTruthy()
    const go = screen.getByRole('button', { name: 'Go to the Pulse' })
    await act(async () => fireEvent(go, 'pressIn'))
    expect(H.primary).not.toHaveBeenCalled()
    await act(async () => fireEvent.press(go))
    expect(mockReplace).toHaveBeenCalledWith('/(tabs)/events')
  })

  it('has no native header: the route is registered with headerShown false (the stack titled it "+not-found" in white)', () => {
    const layout = require('fs').readFileSync(require('path').join(__dirname, '../app/_layout.tsx'), 'utf8') as string
    expect(layout).toMatch(/<Stack\.Screen name="\+not-found" options=\{\{ headerShown: false \}\} \/>/)
  })

  it('draws the mark in a box that only holds it: the optical box does the rest, nothing here shifts it again', async () => {
    const { StyleSheet } = require('react-native') as typeof import('react-native')
    await render(<NotFoundScreen />)
    const lead = screen.getByTestId('not-found-lead', { includeHiddenElements: true })
    const style = StyleSheet.flatten(lead.props.style) ?? {}
    expect(style.width).toBeUndefined()
    expect(style.alignSelf).toBeUndefined()
    expect(style.marginLeft).toBeUndefined()
    // A whole screen's state is left-aligned since D-070 (mock-ups 13, 17): the column does not centre it either.
    const column = StyleSheet.flatten(lead.parent?.props.style)
    expect(column.alignItems).toBeUndefined()
  })

  it('with no path asked for, shows no address line', async () => {
    mockPath = '/'
    await render(<NotFoundScreen />)
    expect(screen.queryByText(/^blendn\.app/)).toBeNull()
  })
})

describe('Update required (15.14)', () => {
  it('names the store, and the one button opens it', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
    await render(<UpdateRequiredScreen />)
    expect(screen.getByText('Update Blend’n to keep going')).toBeTruthy()
    expect(screen.getByText('This version can’t talk to Blend’n any more. The update takes about a minute and keeps you signed in.')).toBeTruthy()
    await act(async () => fireEvent.press(screen.getByRole('button', { name: STORE_UPDATE.ios.label })))
    expect(open).toHaveBeenCalledWith(STORE_UPDATE.ios.url)
    open.mockRestore()
  })
})

describe('the outage lines (15.13)', () => {
  it('says nothing is wrong with the account until the server says it is being worked on', () => {
    expect(outageFrom(undefined)).toEqual({ kind: 'down' })
    expect(outageFrom({ errorCode: 'SERVER_ERROR' })).toEqual({ kind: 'down' })
  })

  it('maintenance carries the time the server named, from Retry-After', () => {
    expect(outageFrom({ errorCode: 'MAINTENANCE', retryAfter: 600 }, 1_000)).toEqual({ kind: 'maintenance', until: 601_000 })
    expect(outageFrom({ errorCode: 'MAINTENANCE' })).toEqual({ kind: 'maintenance', until: null })
    expect(backByLabel(null)).toBeNull()
    expect(backByLabel(new Date(2026, 9, 21, 2, 30).getTime())).toMatch(/2:30/)
  })

  it('reads reasonCode ?? errorCode: MAINTENANCE in either field is maintenance', () => {
    expect(outageFrom({ errorCode: 'SERVER_ERROR', reasonCode: 'MAINTENANCE', retryAfter: 600 }, 1_000)).toEqual({ kind: 'maintenance', until: 601_000 })
    expect(outageFrom({ errorCode: 'MAINTENANCE', reasonCode: undefined })).toEqual({ kind: 'maintenance', until: null })
    // A reason that is not maintenance wins over an errorCode that was.
    expect(outageFrom({ errorCode: 'MAINTENANCE', reasonCode: 'SOMETHING_ELSE' })).toEqual({ kind: 'down' })
  })

  it('counts its tries', () => {
    expect(AUTO_RETRY_MS).toBe(30_000)
    expect(outageNote(0)).toBe('Retries on its own every 30 s')
    expect(outageNote(2)).toBe('Tried 2× · retries on its own every 30 s')
  })
})

describe('"This isn’t here any more" (#11)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { GoneCard } = require('../components/system/GoneCard') as typeof import('../components/system/GoneCard')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { GONE } = require('../lib/goneCopy') as typeof import('../lib/goneCopy')

  it.each(Object.keys(GONE) as (keyof typeof GONE)[])('%s: the object’s own sentence, one button that goes back, and no haptic', async (kind) => {
    const back = jest.fn()
    await render(<GoneCard kind={kind} onBack={back} testID="gone" />)
    expect(screen.getByText(GONE[kind].title)).toBeTruthy()
    expect(screen.getByText(GONE[kind].body)).toBeTruthy()
    const card = screen.getByRole('button', { name: `${GONE[kind].title}. ${GONE[kind].body}` })
    await act(async () => fireEvent(card, 'pressIn'))
    await act(async () => fireEvent.press(card))
    expect(back).toHaveBeenCalledTimes(1)
    expect(H.primary).not.toHaveBeenCalled()
    expect(H.error).not.toHaveBeenCalled()
  })

  it('is said on arrival, queued behind what is being read (motion audit M29: it replaces the content and said nothing)', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {})
    const r = await render(<GoneCard kind="crew" onBack={jest.fn()} />)
    expect(announce).toHaveBeenCalledWith(`${GONE.crew.title}. ${GONE.crew.body}`, { queue: true })
    await r.rerender(<GoneCard kind="crew" onBack={jest.fn()} />)
    expect(announce).toHaveBeenCalledTimes(1)
    announce.mockRestore()
  })

  it('names no raw error in any of them', () => {
    for (const copy of Object.values(GONE)) expect(`${copy.title} ${copy.body}`).not.toMatch(/error|failed|404|couldn’t/i)
  })
})

describe('rate-limited reads (#15)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const rl = require('../lib/rateLimited') as typeof import('../lib/rateLimited')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { RateLimitedBanner } = require('../components/system/RateLimitedBanner') as typeof import('../components/system/RateLimitedBanner')

  it('reads the wait from the server, the longest of several refusals, and a minute when it names none', () => {
    expect(rl.rateLimitWait([{ errorCode: 'RATE_LIMITED', retryAfter: 52 }, { errorCode: 'RATE_LIMITED', retryAfter: 9.2 }, { errorCode: 'NOT_FOUND' }])).toBe(52)
    expect(rl.rateLimitWait([{ errorCode: 'RATE_LIMITED' }])).toBe(60)
    expect(rl.rateLimitWait([{ errorCode: 'NOT_FOUND' }, null, undefined])).toBeNull()
    expect(rl.rateLimitWait([])).toBeNull()
  })

  it('counts minutes and seconds', () => {
    expect(rl.formatCountdown(52)).toBe('0:52')
    expect(rl.formatCountdown(65)).toBe('1:05')
    expect(rl.formatCountdown(0)).toBe('0:00')
    expect(rl.formatCountdown(-3)).toBe('0:00')
  })

  it('counts down once a second in the banner, never says "connection", and reads again at zero', async () => {
    jest.useFakeTimers()
    try {
      const done = jest.fn()
      await render(<RateLimitedBanner seconds={3} onDone={done} testID="rl" />)
      // The words and the clock are one sentence, and the words never name a time of their own (drive 4 D-9b).
      expect(screen.getByText('Slow down — try again in 0:03')).toBeTruthy()
      expect(screen.queryByText(/a minute/)).toBeNull()
      expect(screen.queryByText(/connection/i)).toBeNull()
      await act(async () => {
        jest.advanceTimersByTime(1000)
      })
      expect(screen.getByText(/0:02/)).toBeTruthy()
      expect(done).not.toHaveBeenCalled()
      await act(async () => {
        jest.advanceTimersByTime(2000)
      })
      expect(done).toHaveBeenCalledTimes(1)
      expect(screen.queryByTestId('rl')).toBeNull()
    } finally {
      jest.useRealTimers()
    }
  })
})

describe('where the banners are wired (source shape; Going and the Board have no render harness)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { readFileSync } = require('fs') as typeof import('fs')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { join } = require('path') as typeof import('path')
  const src = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8')

  it('Going says what it is showing offline, and says the wait for a refused read instead of "couldn’t load"', () => {
    const going = src('app/(tabs)/going.tsx')
    expect(going).toContain('testID="going-offline"')
    expect(going).toMatch(/rateLimitWait\(\[saved, rsvps, past\]\.map/)
    expect(going).toMatch(/items\.length === 0 && rateLimit !== null/)
    // The refused-read branch comes before the failed-read one, so a 429 is never worded as a dead connection.
    expect(going.indexOf('items.length === 0 && rateLimit !== null')).toBeLessThan(going.indexOf('items.length === 0 && loadFailed'))
  })

  it('the Board, Settings and the Going tab carry the offline banner', () => {
    expect(src('app/board/[eventId].tsx')).toContain('testID="board-offline"')
    expect(src('app/settings.tsx')).toContain('testID="settings-offline"')
  })
})

describe('the socket says why the handshake was refused (#21)', () => {
  it('reads the server’s code from error.data.code, and only an account state counts', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { endedByOf } = require('../lib/sessionEnd') as typeof import('../lib/sessionEnd')
    const refused = (code: unknown) => Object.assign(new Error('Authentication required'), { data: { code } })
    expect(endedByOf(refused('ACCOUNT_DELETED'))).toBe('deleted')
    expect(endedByOf(refused('ACCOUNT_SUSPENDED'))).toBe('suspended')
    expect(endedByOf(refused('ACCOUNT_STAFF'))).toBe('staff')
    expect(endedByOf(refused('PASSWORD_RESET'))).toBeNull()
    expect(endedByOf(refused(undefined))).toBeNull()
    expect(endedByOf(new Error('Authentication required'))).toBeNull()
  })
})
