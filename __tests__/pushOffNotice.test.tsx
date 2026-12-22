/**
 * "Push is off" as a row of the page (D-070, mock-ups 06 and 08): lines above and below, a quiet bell-off, two lines of `meta`,
 * and Turn on in the full gradient. It was an `info` Banner, a card with the dim `lit` button.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native'

import { PushOffNotice } from '../components/notifications/PushOffNotice'
import { COLOR, ICON, MATERIAL } from '../lib/design/tokens'

jest.mock('../lib/haptics', () => ({ H: { primary: jest.fn() } }))

const TEXT = 'Your phone is blocking Blend’n’s notifications'
const hidden = { includeHiddenElements: true }
const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, hidden).props.style)
const at = (fontScale: number) => jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 402, height: 874, scale: 3, fontScale })
const draw = (props: Partial<React.ComponentProps<typeof PushOffNotice>> = {}) => render(<PushOffNotice text={TEXT} onTurnOn={jest.fn()} testID="n" {...props} />)

let announce: jest.SpyInstance
beforeEach(() => {
  at(1)
  jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(false)
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {})
})
afterEach(() => jest.restoreAllMocks())

it('is a 64 pt row on the page: an 8% line above and below, no fill, the text 36 in', async () => {
  await draw()
  await act(async () => {})
  expect(flat('n')).toMatchObject({ minHeight: 64, paddingVertical: 8, gap: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLOR.divider, alignItems: 'center' })
  expect(flat('n').backgroundColor).toBeUndefined()
  expect(flat('n').borderRadius).toBeUndefined()
  expect(flat('n-glyph').marginHorizontal).toBe(2)
  expect(screen.root!.queryAll((node) => node.props.stroke === COLOR.textSecondary && node.props.width === ICON.control).length).toBeGreaterThan(0)
  expect(StyleSheet.flatten(screen.getByText(TEXT).props.style)).toMatchObject({ fontSize: 14, lineHeight: 20, color: COLOR.textSecondary })
})

it('Turn on is the 40 pt pill in the full gradient, and turns push on', async () => {
  const onTurnOn = jest.fn()
  await draw({ onTurnOn })
  expect(flat('n-action')).toMatchObject({ height: 40 })
  expect(screen.getByTestId('n-action-fill', hidden)).toBeTruthy()
  fireEvent.press(screen.getByRole('button', { name: 'Turn on' }))
  expect(onTurnOn).toHaveBeenCalledTimes(1)
})

it('busy: the button says so and takes no second press', async () => {
  const onTurnOn = jest.fn()
  await draw({ onTurnOn, busy: true })
  const button = screen.getByRole('button', { name: 'Turn on' })
  expect(button.props.accessibilityState).toMatchObject({ busy: true })
  fireEvent.press(button)
  expect(onTurnOn).not.toHaveBeenCalled()
})

it('says itself as it arrives: announced on iOS, a polite live region on Android', async () => {
  await draw()
  // Queued: it comes with the screen, whose own title VoiceOver is still reading.
  expect(announce).toHaveBeenCalledWith(TEXT, { queue: true })
  expect(screen.getByText(TEXT).props.accessibilityLiveRegion).toBe('polite')
  announce.mockClear()
  jest.replaceProperty(Platform, 'OS', 'android')
  await draw()
  expect(announce).not.toHaveBeenCalled()
})

it('past 1.3× Turn on goes under the sentence, and the bell hangs from its first line', async () => {
  at(2)
  await draw()
  expect(flat('n').alignItems).toBe('flex-start')
  expect(flat('n-slot').flexBasis).toBe('100%')
  expect(flat('n-glyph').height).toBe(40)
  // Negative control: beside it at the default size.
  at(1)
  await draw()
  expect((flat('n-slot') ?? {}).flexBasis).toBeUndefined()
  expect(flat('n-glyph').height).toBeUndefined()
})

it('Increase Contrast: the lines at 50%', async () => {
  jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
  await draw()
  await act(async () => {})
  expect(flat('n').borderColor).toBe(MATERIAL.hairlineIncreaseContrast)
})
