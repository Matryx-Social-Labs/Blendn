/**
 * About: our own documents open in the in-app browser (blendn.app only); the
 * map's credits — OpenStreetMap's ODbL one among them is required — are other
 * sites' and open in the system browser. A refused link was six dead rows.
 * The version copies on a tap, and the grievance officer is a row that opens the mail app.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import * as WebBrowser from 'expo-web-browser'
import { AccessibilityInfo, Dimensions, Linking, StyleSheet } from 'react-native'

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }))
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
  // An iPhone 17's: the mock-up's back circle is at y 64.
  useSafeAreaInsets: () => ({ top: 62, bottom: 34, left: 0, right: 0 }),
}))
jest.mock('../components/onboarding/Backdrop', () => {
  const { View } = require('react-native')
  return { Backdrop: () => <View testID="backdrop" />, ORB_LEVEL: { landing: 1 } }
})
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
jest.mock('../components/ds/TopBar', () => ({ TopBar: () => null }))
jest.mock('../components/ds/DiscMark', () => {
  const { View } = require('react-native')
  return { ...jest.requireActual('../components/ds/DiscMark'), DiscMark: ({ fill = 'gradient' }: { fill?: string }) => <View testID="about-mark-drawn" accessibilityLabel={fill} /> }
})
jest.mock('../components/motion/ScalePress', () => ({ __esModule: true, default: require('react-native').Pressable }))
const mockToast = jest.fn()
jest.mock('../components/Toast', () => ({ useToast: () => ({ showToast: mockToast }) }))

/* eslint-disable import/first */
import * as Clipboard from 'expo-clipboard'
import AboutScreen from '../app/about'
import { appVersionLabel, GRIEVANCE, grievanceMailto } from '../lib/support'
import { BLENDN_LINKS } from '../lib/links'
import { MAP_CREDITS } from '../lib/mapStyleEmber'
import { COLOR, FONT_FAMILY } from '../lib/design/tokens'
import { COPIED_MS } from '../lib/useCopy'
/* eslint-enable import/first */

const credits = Object.values(MAP_CREDITS)

it.each(credits.map((c) => [c.text, c.href] as const))('the map credit “%s” opens in the system browser', async (text, href) => {
  const system = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
  await render(<AboutScreen />)
  fireEvent.press(screen.getByLabelText(new RegExp(text.replace(/[©.]/g, '.'))))
  await waitFor(() => expect(system).toHaveBeenCalledWith(href))
  expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled()
  expect(mockToast).not.toHaveBeenCalled()
  system.mockRestore()
})

it('there are six credits, and the OpenStreetMap licence link is one of them', () => {
  expect(credits).toHaveLength(6)
  expect(credits.map((c) => c.href)).toContain('https://www.openstreetmap.org/copyright')
})

it.each([
  ['Terms of Service', BLENDN_LINKS.terms],
  ['Privacy Policy', BLENDN_LINKS.privacy],
  ['Community guidelines', BLENDN_LINKS.guidelines],
])('%s opens in the in-app browser', async (title, url) => {
  const system = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
  await render(<AboutScreen />)
  fireEvent.press(screen.getByLabelText(new RegExp(`^${title}`)))
  await waitFor(() => expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(url, expect.any(Object)))
  expect(system).not.toHaveBeenCalled()
  system.mockRestore()
})

it('a link that will not open is a toast, not a silent row', async () => {
  const system = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'))
  await render(<AboutScreen />)
  fireEvent.press(screen.getByLabelText(/OpenFreeMap/))
  await waitFor(() => expect(mockToast).toHaveBeenCalledWith("That page didn’t open. Try again.", 'error'))
  system.mockRestore()
})

describe('the version', () => {
  it('copies on a tap and says what it copied, with no haptic of its own', async () => {
    await render(<AboutScreen />)
    fireEvent.press(screen.getByLabelText(/^Version /))
    await waitFor(() => expect(Clipboard.setStringAsync).toHaveBeenCalledWith(appVersionLabel()))
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith(`Copied ${appVersionLabel()}`, 'success'))
  })

  it('says so when the clipboard refuses', async () => {
    ;(Clipboard.setStringAsync as jest.Mock).mockRejectedValueOnce(new Error('no'))
    await render(<AboutScreen />)
    fireEvent.press(screen.getByLabelText(/^Version /))
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith("Couldn’t copy that. Try again.", 'error'))
  })
})

describe('the grievance officer', () => {
  it('is named with the legal company and address, and the row opens the mail app', async () => {
    const system = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
    await render(<AboutScreen />)
    const row = screen.getByTestId('about-grievances')
    expect(row.props.accessibilityLabel).toContain(GRIEVANCE.officer)
    expect(row.props.accessibilityLabel).toContain('Matryx Social Labs Private Limited')
    expect(row.props.accessibilityLabel).toContain('opens your mail app')
    fireEvent.press(row)
    await waitFor(() => expect(system).toHaveBeenCalledWith(grievanceMailto()))
    expect(grievanceMailto()).toContain('grievance@blendn.app')
    system.mockRestore()
  })
})

it('keeps a licence whole when a map-data row wraps: "(CC BY 4.0)" has non-breaking spaces', async () => {
  await render(<AboutScreen />)
  expect(screen.getByText('Google Open Buildings (CC BY 4.0)')).toBeTruthy()
})

// D-M10: the wordmark never breaks "Blend’ / n" at AX. Negative control: without `numberOfLines={1}` it fails.
it('sets the wordmark on one line, shrunk to fit', async () => {
  await render(<AboutScreen />)
  const mark = screen.getByTestId('about-wordmark')
  expect(mark.props.numberOfLines).toBe(1)
  expect(mark.props.adjustsFontSizeToFit).toBe(true)
})

/** Mock-up 19 at 402 pt wide, by its measured boxes (x, y, w x h). */
describe('mock-up 19', () => {
  const window = Dimensions.get('window')
  // The mark and the glyphs are hidden from a screen reader: the name and the pill's label say them.
  const hidden = { includeHiddenElements: true }
  const styleOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id, hidden).props.style)
  beforeEach(async () => {
    await act(async () => Dimensions.set({ window: { ...window, fontScale: 1 }, screen: { ...window, fontScale: 1 } }))
    await render(<AboutScreen />)
  })
  afterEach(() => act(async () => Dimensions.set({ window, screen: window })))

  it('is flat ink: no galaxy behind it, and no disc under the mark', () => {
    expect(screen.queryByTestId('backdrop')).toBeNull()
    expect(styleOf('about-mark')).toMatchObject({ width: 48, height: 48 })
    expect(styleOf('about-mark').borderRadius).toBeUndefined()
    // The brand gradient is the mark's own ink now, not a disc's fill.
    expect(within(screen.getByTestId('about-mark', hidden)).getByTestId('about-mark-drawn', hidden).props.accessibilityLabel).toBe('gradient')
  })

  it('starts at the left gutter, the mark at y 136 and 12 from its name', () => {
    const content = StyleSheet.flatten(screen.getByTestId('about-scroll').props.contentContainerStyle)
    expect(content.alignItems).toBeUndefined()
    expect(content.paddingHorizontal).toBe(24)
    expect(content.paddingTop).toBe(136)
    expect(styleOf('about-lockup')).toMatchObject({ flexDirection: 'row', alignItems: 'center', gap: 12 })
    expect(styleOf('about-wordmark')).toMatchObject({ fontSize: 32, lineHeight: 40, fontFamily: FONT_FAMILY.brand[500] })
  })

  it('draws the version as an outlined 36 pt pill, 16 under the mark, in sentence case and Satoshi', () => {
    expect(styleOf('about-version')).toMatchObject({
      alignSelf: 'flex-start', marginTop: 16, minHeight: 36, borderRadius: 12, borderWidth: 1, borderColor: COLOR.hairline, paddingHorizontal: 12, gap: 8,
    })
    expect(styleOf('about-version').backgroundColor).toBeUndefined()
    const label = StyleSheet.flatten(screen.getByText('Version').props.style)
    expect(label).toMatchObject({ fontSize: 14, color: COLOR.textSecondary, fontFamily: FONT_FAMILY.brand[400] })
    expect(label.textTransform).toBeUndefined()
    const value = StyleSheet.flatten(screen.getByText(appVersionLabel()).props.style)
    expect(value).toMatchObject({ fontSize: 14, color: COLOR.textPrimary, fontFamily: FONT_FAMILY.brand[500], fontVariant: ['tabular-nums'] })
  })

  it('draws both groups as lists: the legal one 24 under the pill, the map data 42 under that, its label 12 above it', () => {
    expect(styleOf('about-legal')).toMatchObject({ marginTop: 24 })
    for (const id of ['about-legal-list-card', 'about-map-card'])
      expect(styleOf(id)).toMatchObject({ borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLOR.hairline })
    const label = screen.getByRole('header', { name: 'Map data' })
    expect(StyleSheet.flatten(label.props.style)).toMatchObject({ marginTop: 42, marginBottom: 12, fontSize: 14, lineHeight: 20, color: COLOR.textSecondary, fontFamily: FONT_FAMILY.brand[500] })
  })

  it('keeps the typefaces’ credit, which the mock-up does not draw, at the left', () => {
    const credit = screen.getByText(/Indian Type Foundry/)
    expect(StyleSheet.flatten(credit.props.style).textAlign).toBeUndefined()
  })

  it('turns the copy glyph into a tick while the copy is fresh, then back', async () => {
    jest.useFakeTimers()
    try {
      expect(screen.getByTestId('about-version-copy', hidden)).toBeTruthy()
      await act(async () => fireEvent.press(screen.getByTestId('about-version')))
      expect(screen.getByTestId('about-version-copied', hidden)).toBeTruthy()
      expect(screen.queryByTestId('about-version-copy', hidden)).toBeNull()
      await act(async () => jest.advanceTimersByTime(COPIED_MS))
      expect(screen.getByTestId('about-version-copy', hidden)).toBeTruthy()
    } finally {
      jest.useRealTimers()
    }
  })

  it('shows no tick for a copy the clipboard refused', async () => {
    ;(Clipboard.setStringAsync as jest.Mock).mockRejectedValueOnce(new Error('no'))
    await act(async () => fireEvent.press(screen.getByTestId('about-version')))
    expect(screen.queryByTestId('about-version-copied', hidden)).toBeNull()
  })
})

it.each([
  [true, COLOR.textPrimary],
  [false, COLOR.textSecondary],
])('Increase Contrast %s: the Map data label is %s, as every section label', async (dark, ink) => {
  jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(dark)
  await render(<AboutScreen />)
  await act(async () => {})
  expect(StyleSheet.flatten(screen.getByRole('header', { name: 'Map data' }).props.style).color).toBe(ink)
})
