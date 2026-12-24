/*
 * The credit over a map that stays on the page (the landing, the location step) stays with it (SCRUM-1745): no timer, a
 * button that opens the sources with their links, the same list About › Map data shows. The home map's fades as before
 * (`homeMapOverlay.test.tsx`).
 */
import { act, render, screen, userEvent, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo, Linking, Platform, StyleSheet } from 'react-native'

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('expo-router', () => ({ router: { back: jest.fn() }, usePathname: () => '/' }))
jest.mock('../components/onboarding/Backdrop', () => ({ Backdrop: () => null, ORB_LEVEL: { landing: 1 } }))
jest.mock('../components/ds/TopBar', () => ({ TopBar: () => null }))
const mockToast = jest.fn()
jest.mock('../components/Toast', () => ({ useToast: () => ({ showToast: mockToast }) }))

/* eslint-disable import/first */
import AboutScreen from '../app/about'
import { IC_HAIRLINE } from '../components/ds/shared'
import { MapCredit } from '../components/home/MapCredit'
import { SIZE } from '../lib/design/tokens'
import { MAP_CREDITS, MAP_DATA, mapCreditLine } from '../lib/mapStyleEmber'
import { MAP_THEME } from '../lib/mapTheme'
/* eslint-enable import/first */

const text = mapCreditLine(false)
const HOUR = 60 * 60 * 1000
const on = (os: 'ios' | 'android') => Object.defineProperty(Platform, 'OS', { value: os, configurable: true })
const credit = () => screen.getByRole('button', { name: `Map data, ${text}` })
const links = () => screen.getAllByRole('link').map((row) => row.props.accessibilityLabel as string)
const open = async () => {
  await render(<MapCredit text={text} stays />)
  await userEvent.setup({ advanceTimers: jest.advanceTimersByTime }).press(credit())
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
  on('ios')
})
afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

it('is still there long after the home map’s would have faded', async () => {
  await render(<MapCredit text={text} stays />)
  await act(async () => jest.advanceTimersByTime(MAP_THEME.credit.showForMs + MAP_THEME.credit.fadeMs))
  expect(screen.getByText(text)).toBeTruthy()
  await act(async () => jest.advanceTimersByTime(HOUR))
  expect(screen.getByText(text)).toBeTruthy()
})

it('is a button that says what it opens, and nothing is open before the press', async () => {
  await render(<MapCredit text={text} stays />)
  expect(credit().props.accessibilityHint).toBe('Opens the sources and their licences')
  expect(screen.queryByRole('link')).toBeNull()
})

it.each([
  ['ios', SIZE.targetIos],
  ['android', SIZE.targetAndroid],
] as const)('on %s its target is %d tall, and grows with a second line', async (os, least) => {
  on(os)
  await render(<MapCredit text={text} stays />)
  const box = StyleSheet.flatten(credit().props.style)
  expect(box.minHeight).toBe(least)
  expect(box.height).toBeUndefined()
  expect(screen.getByText(text).props.numberOfLines).toBeUndefined()
})

/** WCAG luminance of `[r, g, b]`, 0 to 255. */
const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

it('its words read at 4.5:1 or more on their plate over anything the map can draw, white included (a lit roof can lie under it)', async () => {
  await render(<MapCredit text={text} stays />)
  const plate = StyleSheet.flatten(screen.getByTestId('map-credit-plate').props.style)
  const words = StyleSheet.flatten(screen.getByText(text).props.style)
  expect([plate.opacity, words.opacity]).toEqual([undefined, undefined])
  expect(plate.borderWidth).toBeUndefined() // the edge is for Increase Contrast alone
  const [r, g, b, alpha] = String(plate.backgroundColor).match(/[\d.]+/g)!.map(Number)
  const behind = [r, g, b].map((v) => v * alpha + 255 * (1 - alpha))
  const ink = String(words.color).match(/[\da-f]{2}/gi)!.map((v) => parseInt(v, 16))
  expect((luminance(ink) + 0.05) / (luminance(behind) + 0.05)).toBeGreaterThanOrEqual(4.5)
})

it('opens every source About › Map data lists, the same rows in the same order, each read as a link', async () => {
  await open()
  const sheet = links()
  expect(sheet).toHaveLength(Object.values(MAP_CREDITS).length)
  await screen.unmount()
  await render(<AboutScreen />)
  expect(links().filter((label) => sheet.includes(label))).toEqual(sheet)
})

it.each(MAP_DATA.map((c) => [c.title, c.url] as const))('“%s” opens its own page', async (title, url) => {
  const system = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
  await open()
  await userEvent.setup({ advanceTimers: jest.advanceTimersByTime }).press(screen.getByRole('link', { name: `${title}, opens in browser` }))
  expect(system.mock.calls).toEqual([[url]])
  expect(mockToast).not.toHaveBeenCalled()
})

it('a page that does not open closes the sheet and says so, because a toast is hidden behind an open sheet', async () => {
  jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'))
  await open()
  await userEvent.setup({ advanceTimers: jest.advanceTimersByTime }).press(screen.getAllByRole('link')[0])
  await waitFor(() => expect(mockToast).toHaveBeenCalledWith('That page didn’t open. Try again.', 'error'))
  await act(async () => jest.advanceTimersByTime(2000))
  expect(screen.queryByRole('link')).toBeNull()
  expect(credit()).toBeTruthy()
})

it('under Increase Contrast its plate has the edge the other plates over the map have', async () => {
  jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
  await render(<MapCredit text={text} stays />)
  await act(async () => {})
  expect(StyleSheet.flatten(screen.getByTestId('map-credit-plate').props.style)).toMatchObject(IC_HAIRLINE)
})
