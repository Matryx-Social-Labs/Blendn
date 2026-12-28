/**
 * Contact support: the card says what the draft carries (app, phone, account), Email support opens the mail app with
 * it, no mail app is an info toast with the address, the address copies, and the Help center failing is a toast.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import * as WebBrowser from 'expo-web-browser'
import { Dimensions, Linking, Platform, StyleSheet } from 'react-native'

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }))
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
  // An iPhone 17's: the mock-up's back circle is at y 64.
  useSafeAreaInsets: () => ({ top: 62, bottom: 34, left: 0, right: 0 }),
}))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
jest.mock('../components/ds/TopBar', () => ({ TopBar: () => null }))
const mockToast = jest.fn()
jest.mock('../components/Toast', () => ({ useToast: () => ({ showToast: mockToast }) }))
const mockAuth = { user: { id: '8f3a5d2e-9b1c-4c77-a0de-5b6c7d8e21c1' } }
jest.mock('../lib/useAuth', () => ({ useAuth: () => mockAuth }))

/* eslint-disable import/first */
import * as Clipboard from 'expo-clipboard'
import SupportScreen from '../app/support'
import { COLOR, FONT_FAMILY } from '../lib/design/tokens'
import { BLENDN_LINKS } from '../lib/links'
import { appVersionLabel, SUPPORT_EMAIL } from '../lib/support'
import { COPIED_MS } from '../lib/useCopy'
/* eslint-enable import/first */

beforeEach(() => jest.clearAllMocks())

it('says what the draft includes: the app, the phone and a short account id', async () => {
  await render(<SupportScreen />)
  expect(screen.getByLabelText(/^App, /)).toBeTruthy()
  expect(screen.getByLabelText(/^iOS, /)).toBeTruthy()
  expect(screen.getByLabelText('Account ID, 8f3a…21c1')).toBeTruthy()
})

it('Email support opens the mail app with the whole account id in the draft', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
  await render(<SupportScreen />)
  fireEvent.press(screen.getByTestId('support-email'))
  await waitFor(() => expect(open).toHaveBeenCalled())
  const url = decodeURIComponent(String(open.mock.calls[0][0]))
  expect(url).toContain(`mailto:${SUPPORT_EMAIL}`)
  expect(url).toContain(mockAuth.user.id)
  open.mockRestore()
})

it('no mail app is an info toast that carries the address', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no mail'))
  await render(<SupportScreen />)
  fireEvent.press(screen.getByTestId('support-email'))
  await waitFor(() => expect(mockToast).toHaveBeenCalledWith(`No email app opened. Write to ${SUPPORT_EMAIL}.`, 'info'))
  open.mockRestore()
})

it('the address copies, and the toast names it', async () => {
  await render(<SupportScreen />)
  fireEvent.press(screen.getByTestId('support-address'))
  await waitFor(() => expect(Clipboard.setStringAsync).toHaveBeenCalledWith(SUPPORT_EMAIL))
  await waitFor(() => expect(mockToast).toHaveBeenCalledWith(`Copied ${SUPPORT_EMAIL}`, 'success'))
})

it('the Help center opens in the app, and a refusal is a toast', async () => {
  await render(<SupportScreen />)
  fireEvent.press(screen.getByLabelText(/^Help center/))
  await waitFor(() => expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(BLENDN_LINKS.help, expect.any(Object)))
  ;(WebBrowser.openBrowserAsync as jest.Mock).mockRejectedValueOnce(new Error('no browser'))
  fireEvent.press(screen.getByLabelText(/^Help center/))
  await waitFor(() => expect(mockToast).toHaveBeenCalledWith("That page didn’t open. Try again.", 'error'))
})

/*
 * D-M9 / D-L12 at AX XXXL (3.571): a detail's value goes under its label where the two no longer fit side by side (the label
 * was squeezed to nothing), both capped; the address stays one line and shrinks to fit rather than breaking mid-address.
 */
describe('at the accessibility sizes', () => {
  const window = Dimensions.get('window')
  afterEach(() => act(async () => Dimensions.set({ window, screen: window })))

  it('lets each detail wrap under its label, caps both, and keeps the address on one line', async () => {
    await act(async () => Dimensions.set({ window: { ...window, fontScale: 3.571 }, screen: { ...window, fontScale: 3.571 } }))
    await render(<SupportScreen />)
    expect(StyleSheet.flatten(screen.getByTestId('support-detail-0-body').props.style)).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' })
    for (const words of ['App', appVersionLabel()])
      expect(screen.getByText(words, { includeHiddenElements: true }).props.maxFontSizeMultiplier).toBeLessThanOrEqual(2)
    const address = screen.getByText(SUPPORT_EMAIL)
    expect(address.props.numberOfLines).toBe(1)
    expect(address.props.adjustsFontSizeToFit).toBe(true)
  })
})

// Board remaining-screens 04 A: a topic first; it becomes the email's subject, so the right person reads it first.

describe('the topic', () => {
  const subjectOf = (open: jest.SpyInstance) => decodeURIComponent(String(open.mock.calls[0][0])).match(/subject=([^&]*)/)?.[1]

  it('asks what it is about, with four topics, none picked, and never names Blend’n+ (launch gate 5)', async () => {
    await render(<SupportScreen />)
    expect(screen.getByText('What is it about?')).toBeTruthy()
    for (const t of ['My account', 'A person or a room', 'Something broke', 'Something else'])
      expect(screen.getByRole('button', { name: t, selected: false })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Blend’n+ or a payment' })).toBeNull()
    expect(screen.getByText('Your email includes these')).toBeTruthy()
  })

  it('a picked topic is the subject line; tapping it again clears it back to the plain subject', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
    await render(<SupportScreen />)
    await fireEvent.press(screen.getByRole('button', { name: 'A person or a room' }))
    fireEvent.press(screen.getByTestId('support-email'))
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1))
    expect(subjectOf(open)).toBe('Blend’n support: A person or a room')
    await fireEvent.press(screen.getByRole('button', { name: 'A person or a room' }))
    fireEvent.press(screen.getByTestId('support-email'))
    await waitFor(() => expect(open).toHaveBeenCalledTimes(2))
    expect(decodeURIComponent(String(open.mock.calls[1][0])).match(/subject=([^&]*)/)?.[1]).toBe('Blend’n support')
    open.mockRestore()
  })
})

/** Mock-up 20 at 402 x 874, by its measured boxes (x, y, w x h). */
describe('mock-up 20', () => {
  const window = Dimensions.get('window')
  const hidden = { includeHiddenElements: true }
  const styleOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id, hidden).props.style)
  const textStyle = (words: string | RegExp) => StyleSheet.flatten(screen.getByText(words, hidden).props.style)
  beforeEach(async () => {
    await act(async () => Dimensions.set({ window: { ...window, fontScale: 1 }, screen: { ...window, fontScale: 1 } }))
    await render(<SupportScreen />)
  })
  afterEach(() => act(async () => Dimensions.set({ window, screen: window })))

  it('starts with the question as the page’s title, 28/36 at y 132, and ends 40 from the foot', () => {
    const content = StyleSheet.flatten(screen.getByTestId('support-scroll').props.contentContainerStyle)
    expect(content).toMatchObject({ paddingTop: 132, paddingHorizontal: 24, paddingBottom: 40, flexGrow: 1 })
    expect(content.gap).toBeUndefined()
    screen.getByRole('header', { name: 'What is it about?' })
    expect(textStyle('What is it about?')).toMatchObject({ fontSize: 28, lineHeight: 36, fontFamily: FONT_FAMILY.brand[500] })
  })

  it('draws the topics as a grid of 48 pt cells 16 under it, and the help line 12 under them', () => {
    expect(styleOf('support-topics')).toMatchObject({ marginTop: 16 })
    expect(styleOf('support-topic-My account')).toMatchObject({ minHeight: 48, borderRadius: 12 })
    expect(textStyle(/^It becomes the subject line/)).toMatchObject({ marginTop: 12, fontSize: 14, lineHeight: 20, color: COLOR.textTertiary })
  })

  it('labels the details in 14/20 regular, 32 above and 8 below', () => {
    screen.getByRole('header', { name: 'Your email includes these' })
    expect(textStyle('Your email includes these')).toMatchObject({
      marginTop: 32, marginBottom: 8, fontSize: 14, lineHeight: 20, color: COLOR.textSecondary, fontFamily: FONT_FAMILY.brand[400],
    })
  })

  it('draws the details as one outlined card of 48 pt rows, each value in Geist Mono at the end', () => {
    expect(styleOf('support-details-card')).toMatchObject({ borderWidth: 1, borderRadius: 16, borderColor: COLOR.hairline })
    expect(styleOf('support-detail-0')).toMatchObject({ minHeight: 48, paddingHorizontal: 16, gap: 12 })
    const value = within(screen.getByTestId('support-detail-0-accessory', hidden)).getByText(appVersionLabel(), hidden)
    expect(StyleSheet.flatten(value.props.style)).toMatchObject({ fontSize: 14, color: COLOR.textSecondary, fontFamily: FONT_FAMILY.mono[500] })
    // A detail is something to read, not a button.
    expect(screen.getByTestId('support-detail-0').props.accessibilityRole).not.toBe('button')
  })

  it('keeps the ways to write at the foot: the primary, the address 4 under it, the Help center 8 under that, the note 16', () => {
    expect(styleOf('support-foot')).toMatchObject({ marginTop: 'auto', paddingTop: 24 })
    expect(styleOf('support-address')).toMatchObject({ marginTop: 4, minHeight: 44, gap: 8, alignSelf: 'center' })
    expect(textStyle(SUPPORT_EMAIL)).toMatchObject({ fontSize: 15, color: COLOR.textSecondary, fontFamily: FONT_FAMILY.brand[400] })
    expect(styleOf('support-help')).toMatchObject({ marginTop: 8 })
    expect(styleOf('support-help-group-card')).toMatchObject({ borderTopWidth: 1, borderBottomWidth: 1 })
    expect(textStyle(/^Nothing is sent until/)).toMatchObject({ marginTop: 16, fontSize: 13, lineHeight: 20, textAlign: 'center', color: COLOR.textTertiary })
  })

  it.each([['ios', 0], ['android', 2]] as const)('%s: the address takes a tap over the whole least target, 44 or 48', async (os, slop) => {
    const real = Platform.OS
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true })
    try {
      await render(<SupportScreen />)
      expect(screen.getAllByTestId('support-address').at(-1)?.props.hitSlop).toMatchObject({ top: slop, bottom: slop })
    } finally {
      Object.defineProperty(Platform, 'OS', { value: real, configurable: true })
    }
  })

  it('turns the address’s copy glyph into a tick while the copy is fresh, then back', async () => {
    jest.useFakeTimers()
    try {
      expect(screen.getByTestId('support-address-copy', hidden)).toBeTruthy()
      await act(async () => fireEvent.press(screen.getByTestId('support-address')))
      expect(screen.getByTestId('support-address-copied', hidden)).toBeTruthy()
      await act(async () => jest.advanceTimersByTime(COPIED_MS))
      expect(screen.getByTestId('support-address-copy', hidden)).toBeTruthy()
    } finally {
      jest.useRealTimers()
    }
  })
})

it('the line that says nothing is sent yet grows to twice its size, as it did before', async () => {
  await render(<SupportScreen />)
  expect(screen.getByText(/^Nothing is sent until/).props.maxFontSizeMultiplier).toBe(2)
})
