/*
 * <TextField> and <TextArea> (D-070, mocks 15 and 09; ROUND3 "one field"): the solid surface field and its
 * multi-line sibling, every state the pages draw, the counter, the secure eye,
 * no haptic, and the accessibility matrix.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, Platform, StyleSheet, TextInput } from 'react-native'

import { FieldLabelCase, TextArea, TextField } from '../components/ds/TextField'
import { COLOR, FONT_FAMILY, MATERIAL, MAX_FONT_SCALE, RADIUS, SIZE, SPACE, TYPE } from '../lib/design/tokens'
import { H } from '../lib/haptics'
import { OPACITY } from '../lib/theme'

const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)
const input = () => screen.getByTestId('f-input')

let haptics: jest.SpyInstance[]
beforeEach(() => {
  haptics = (['error', 'select', 'primary'] as const).map((k) => jest.spyOn(H, k).mockImplementation(() => {}))
})

const field = (props: Partial<React.ComponentProps<typeof TextField>> = {}) => (
  <TextField label="Email" value="" onChangeText={jest.fn()} placeholder="you@example.com" testID="f" {...props} />
)

describe('<TextField>', () => {
  it('mock 15: a 56 pt surface field, radius 16, 16 in, under a Geist Mono label', async () => {
    await render(field())
    expect(flat('f-box')).toMatchObject({ height: SIZE.input, borderRadius: RADIUS.button, backgroundColor: COLOR.surface, paddingHorizontal: SPACE.lg })
    // Negative control: not the old capsule, 24 in.
    expect(flat('f-box').borderRadius).not.toBe(RADIUS.capsule)
    expect(flat('f-box').paddingHorizontal).not.toBe(SPACE.xl)
    const label = StyleSheet.flatten(screen.getByText('Email').props.style)
    expect(label).toMatchObject({ fontFamily: FONT_FAMILY.mono[500], color: COLOR.textSecondary })
  })

  it('rests on a 1 pt 10% hairline (mock 15); focus is the 16% edge and the orange caret (mock 22), not the white ring; blur returns it', async () => {
    await render(field())
    expect(flat('f-border')).toMatchObject({ borderWidth: 1, borderColor: COLOR.hairline })
    expect(flat('f-border').borderColor).not.toBe(COLOR.inputBorder)
    await fireEvent(input(), 'focus')
    expect(flat('f-border')).toMatchObject({ borderWidth: 1, borderColor: COLOR.hairlineStrong })
    await fireEvent(input(), 'blur')
    expect(flat('f-border').borderWidth).toBe(1)
  })

  it('the caret and selection are the brand orange (mock 22 `.bl-ob1-input i`), not white', async () => {
    await render(field())
    expect(input().props.selectionColor).toBe(COLOR.brandOrange)
    expect(input().props.cursorColor).toBe(COLOR.brandOrange)
    // Negative control: not the old white caret.
    expect(input().props.selectionColor).not.toBe(COLOR.textPrimary)
  })

  it('error: a destructive ring and one sentence, read as the hint', async () => {
    await render(field({ value: 'sam@blendn', error: 'That doesn’t look like an email.' }))
    expect(flat('f-border').borderColor).toBe(COLOR.destructive)
    expect(StyleSheet.flatten(screen.getByText('That doesn’t look like an email.').props.style).color).toBe(COLOR.destructive)
    expect(input().props.accessibilityHint).toBe('That doesn’t look like an email.')
    expect(input().props.accessibilityLabel).toBe('Email')
  })

  it('an error is announced when it arrives: iOS speaks it, Android’s line is an assertive live region', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {})
    await render(field({ value: 'sam@blendn' }))
    expect(announce).not.toHaveBeenCalled()
    await screen.rerender(field({ value: 'sam@blendn', error: 'That doesn’t look like an email.' }))
    expect(announce).toHaveBeenCalledWith('That doesn’t look like an email.', { queue: true })
    expect(screen.getByText('That doesn’t look like an email.').props.accessibilityLiveRegion).toBe('assertive')
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true })
    announce.mockClear()
    await render(field({ value: 'sam@blendn' }))
    await screen.rerender(field({ value: 'sam@blendn', error: 'That doesn’t look like an email.' }))
    expect(announce).not.toHaveBeenCalled()
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true })
  })

  it('a tap anywhere on the capsule focuses the field, not only on the text', async () => {
    const focus = jest.spyOn(TextInput.prototype, 'focus')
    await render(field())
    await fireEvent.press(screen.getByTestId('f-box'))
    expect(focus).toHaveBeenCalledTimes(1)
  })

  it('plays nothing on focus or typing (H.error is the submit button’s, once)', async () => {
    const onChangeText = jest.fn()
    await render(field({ onChangeText }))
    await fireEvent(input(), 'focus')
    await fireEvent.changeText(input(), 'sam@')
    expect(onChangeText).toHaveBeenCalledWith('sam@')
    for (const h of haptics) expect(h).not.toHaveBeenCalled()
  })

  it('disabled by its own refusal: the box is dimmed, and the sentence is not', async () => {
    await render(field({ value: '', disabled: true, error: 'No.' }))
    expect(flat('f').opacity).toBeUndefined()
    expect(flat('f-box').opacity).toBe(OPACITY.disabled)
    expect(input().props.editable).toBe(false)
  })

  it('disabled: 45%, not editable, announced', async () => {
    await render(field({ value: 'sam@blendn.app', disabled: true }))
    expect(flat('f').opacity).toBe(OPACITY.disabled)
    // Once, not twice over.
    expect(flat('f-box').opacity).toBeUndefined()
    expect(input().props.editable).toBe(false)
    expect(input().props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('a hint sits under the box in textTertiary', async () => {
    await render(field({ label: 'Age', hint: 'Blend’n is for people 18 and over.' }))
    expect(StyleSheet.flatten(screen.getByText('Blend’n is for people 18 and over.').props.style).color).toBe(COLOR.textTertiary)
    expect(input().props.accessibilityHint).toBe('Blend’n is for people 18 and over.')
  })

  it('secure: dots in Geist Mono, and an eye that is its own button', async () => {
    await render(field({ label: 'Password', value: 'hunter2hunter2', secure: true }))
    expect(input().props.secureTextEntry).toBe(true)
    expect(StyleSheet.flatten(input().props.style).fontFamily).toBe(FONT_FAMILY.mono[500])
    await fireEvent.press(screen.getByRole('button', { name: 'Show password' }))
    expect(input().props.secureTextEntry).toBe(false)
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeTruthy()
  })

  it('secure: the dots keep Geist Mono and the placeholder Satoshi through the Strong Password sheet (r7 H3)', async () => {
    // iOS's sheet fills the field and, dismissed, empties it again; the placeholder came back in Courier. The native field
    // changed font with the value then (Mono for dots, Satoshi empty), and drew the placeholder in whatever font it was left.
    const placeholder = 'At least 12 characters'
    const props = { label: 'Password', secure: true, placeholder }
    const family = () => StyleSheet.flatten(input().props.style).fontFamily
    const shown = () => screen.queryByText(placeholder, { includeHiddenElements: true })

    const view = await render(field({ ...props, value: '' }))
    expect(family()).toBe(FONT_FAMILY.mono[500])
    expect(input().props.placeholder).toBeUndefined()
    expect(StyleSheet.flatten(shown()!.props.style)).toMatchObject({ fontFamily: FONT_FAMILY.brand[400], color: COLOR.textTertiary })
    expect(input().props.accessibilityLabel).toBe('Password')

    await view.rerender(field({ ...props, value: 'Xa9q-Lm2p-Rt7w' }))
    expect(family()).toBe(FONT_FAMILY.mono[500])
    expect(shown()).toBeNull()

    await view.rerender(field({ ...props, value: '' }))
    expect(family()).toBe(FONT_FAMILY.mono[500])
    expect(StyleSheet.flatten(shown()!.props.style).fontFamily).toBe(FONT_FAMILY.brand[400])
  })

  it('a plain field keeps the native placeholder', async () => {
    await render(field())
    expect(input().props.placeholder).toBe('you@example.com')
  })

  it('the value is 17/400 (mock 15 `.bl-field__value`: the lede role), the placeholder tertiary', async () => {
    await render(field({ value: 'Nebula' }))
    await fireEvent(input(), 'focus')
    expect(StyleSheet.flatten(input().props.style)).toMatchObject({ fontSize: TYPE.lede.fontSize, fontFamily: FONT_FAMILY.brand[400] })
    expect(StyleSheet.flatten(input().props.style).fontSize).toBe(17)
    expect(input().props.placeholderTextColor).toBe(COLOR.textTertiary)
    // Negative control: not the old 16 pt body.
    expect(StyleSheet.flatten(input().props.style).fontSize).not.toBe(TYPE.body.fontSize)
  })

  it('a counter inside the box counts characters, not UTF-16 units, and reads as the hint', async () => {
    await render(field({ label: 'Crew name', value: 'Neb🌌', limit: 32 }))
    expect(screen.getByText('4/32', { includeHiddenElements: true })).toBeTruthy()
    // Mock 15 `.bl-field__count`: Satoshi 13, tabular, tertiary; not Geist Mono.
    const counter = StyleSheet.flatten(screen.getByText('4/32', { includeHiddenElements: true }).props.style)
    expect(counter).toMatchObject({ fontSize: TYPE.note.fontSize, fontFamily: FONT_FAMILY.brand[400], color: COLOR.textTertiary, fontVariant: ['tabular-nums'] })
    expect(counter.fontFamily).not.toBe(FONT_FAMILY.mono[500])
    expect(input().props.accessibilityHint).toBe('4 of 32 characters')
  })

  it('caps the value at 1.3× inside the fixed 56 pt; the label grows to its role’s cap, never past it (RC drive 2 D-8)', async () => {
    await render(field())
    expect(input().props.maxFontSizeMultiplier).toBe(1.3)
    expect(screen.getByText('Email').props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.label)
  })

  it('previewState focused draws the focus edge with no keyboard', async () => {
    await render(field({ previewState: 'focused' }))
    expect(flat('f-border')).toMatchObject({ borderWidth: 1, borderColor: COLOR.hairlineStrong })
  })

})

const BIO = 'Records, late trains, and arguing about B-sides. Usually at Toit on Fridays.'
const area = (props: Partial<React.ComponentProps<typeof TextArea>> = {}) => (
  <TextArea label="About me" value={BIO} onChangeText={jest.fn()} limit={500} testID="f" {...props} />
)

describe('<TextArea>', () => {
  it('is a 160 pt minimum box, radius 24, multi-line', async () => {
    await render(area())
    expect(flat('f-box')).toMatchObject({ minHeight: 160, borderRadius: RADIUS.sheet, backgroundColor: COLOR.surface })
    expect(input().props.multiline).toBe(true)
  })

  it('takes a shorter minimum (Make a crew’s line)', async () => {
    await render(area({ minHeight: 72 }))
    expect(flat('f-box').minHeight).toBe(72)
  })

  it('the counter sits in the label row, reads as the hint, and turns amber in the last 40', async () => {
    await render(area())
    const counter = screen.getByText(`${BIO.length}/500`, { includeHiddenElements: true })
    expect(StyleSheet.flatten(counter.props.style).color).toBe(COLOR.textTertiary)
    expect(input().props.accessibilityHint).toBe(`${BIO.length} of 500 characters`)
    await render(area({ value: 'x'.repeat(472) }))
    expect(StyleSheet.flatten(screen.getByText('472/500', { includeHiddenElements: true }).props.style).color).toBe(COLOR.warning)
  })

  it('the counter turns red over the cap, and is still amber at it', async () => {
    await render(area({ value: 'x'.repeat(500) }))
    expect(StyleSheet.flatten(screen.getByText('500/500', { includeHiddenElements: true }).props.style).color).toBe(COLOR.warning)
    await render(area({ value: 'x'.repeat(501) }))
    expect(StyleSheet.flatten(screen.getByText('501/500', { includeHiddenElements: true }).props.style).color).toBe(COLOR.destructive)
  })

  it('never truncates at the cap: the Save button refuses instead', async () => {
    await render(area())
    expect(input().props.maxLength).toBeUndefined()
  })

  it('grows with its text (flex-grow from its content, never basis 0), its text to the body role’s cap (RC drive 3 D-B)', async () => {
    await render(area())
    expect(StyleSheet.flatten(input().props.style)).toMatchObject({ flexGrow: 1 })
    expect(StyleSheet.flatten(input().props.style).flexBasis).toBeUndefined()
    expect(StyleSheet.flatten(input().props.style).flex).toBeUndefined()
    expect(input().props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.body)
  })

  it('error: the ring and the sentence; focus: the 16% edge', async () => {
    await render(area({ error: 'Keep contact details out of your bio.' }))
    expect(flat('f-border').borderColor).toBe(COLOR.destructive)
    expect(screen.getByText('Keep contact details out of your bio.')).toBeTruthy()
    await render(area({ previewState: 'focused' }))
    expect(flat('f-border')).toMatchObject({ borderWidth: 1, borderColor: COLOR.hairlineStrong })
  })
})

// Last: the settings are remembered for every component mounted after (shared.ts).
describe('the accessibility settings', () => {
  it('Increase Contrast: the resting border at 50% and the label white', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await render(field())
    await act(async () => {})
    expect(flat('f-border').borderColor).toBe(MATERIAL.hairlineIncreaseContrast)
    expect(StyleSheet.flatten(screen.getByText('Email').props.style).color).toBe(COLOR.textPrimary)
  })

  it('Increase Contrast: focus keeps the 2 pt white ring, so it still stands apart from the 50% rest', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await render(field())
    await act(async () => {})
    await fireEvent(input(), 'focus')
    expect(flat('f-border')).toMatchObject({ borderWidth: 2, borderColor: COLOR.focusRing })
  })

  it('Bold Text steps the value up a weight', async () => {
    jest.spyOn(AccessibilityInfo, 'isBoldTextEnabled').mockResolvedValue(true)
    await render(field({ value: 'sam@blendn.app' }))
    await act(async () => {})
    expect(StyleSheet.flatten(input().props.style).fontFamily).toBe(FONT_FAMILY.brand[700])
  })
})

describe('one label, one inset', () => {
  it('a field, an area and a chip set start their labels 4 pt in, at the same edge', async () => {
    const { ChipSet } = require('../components/ds/ChipSet') as typeof import('../components/ds/ChipSet')
    await render(
      <>
        <TextField label="Email" value="" onChangeText={jest.fn()} />
        <TextArea label="About me" value="" onChangeText={jest.fn()} />
        <ChipSet label="THIS OR THAT" items={[{ key: 'a', label: 'A' }]} selection="single" selected={[]} onToggle={jest.fn()} />
      </>,
    )
    for (const text of ['Email', 'About me', 'THIS OR THAT']) {
      expect(StyleSheet.flatten(screen.getByText(text).props.style).paddingLeft).toBe(SPACE.xs)
    }
  })
})

describe('labelAside: an action at the end of the label row (Flow 1c: "Forgot password?" on Password)', () => {
  const { Text } = jest.requireActual('react-native')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const windowHook = require('react-native/Libraries/Utilities/useWindowDimensions')
  const at = (fontScale: number) => jest.spyOn(windowHook, 'default').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale })
  afterEach(() => jest.restoreAllMocks())

  it('at the default size: in the label row, after the label, the row spreading them to its two ends', async () => {
    at(1)
    await render(field({ label: 'Password', secure: true, labelAside: <Text testID="aside">Forgot password?</Text> }))
    const row = screen.getByTestId('f-label-row')
    expect(row.queryAll((n) => n.props.testID === 'aside')).toHaveLength(1)
    expect(StyleSheet.flatten(row.props.style)).toMatchObject({ flexDirection: 'row', justifyContent: 'space-between' })
    // The field itself is untouched: the eye is still the capsule's.
    expect(screen.getByLabelText('Show password')).toBeTruthy()
  })

  it('at the accessibility sizes: stacked under the label, at the row’s end, so neither is cut', async () => {
    at(2)
    await render(field({ label: 'Password', secure: true, labelAside: <Text testID="aside">Forgot password?</Text> }))
    const row = screen.getByTestId('f-label-row')
    expect(StyleSheet.flatten(row.props.style).flexDirection).toBeUndefined()
    expect(row.queryAll((n) => n.props.testID === 'aside')).toHaveLength(1)
  })

  it('without one, the label row is as before: the label alone, no spread', async () => {
    at(1)
    await render(field({ label: 'Email' }))
    expect(StyleSheet.flatten(screen.getByTestId('f-label-row').props.style).justifyContent).toBeUndefined()
  })
})

/*
 * Me + settings A 03 (owner approved 2026-11-18): "Senior Product Designer, Accessibility & Design Systems" was cut at a
 * word with nothing to say it went on. At rest a long value ends in an ellipsis; focused, the field is the plain input.
 */
describe('a long value at rest ends in an ellipsis', () => {
  const JOB = 'Senior Product Designer, Accessibility & Design Systems'
  const rest = () => screen.getByTestId('f-rest', { includeHiddenElements: true })

  it('blurred: one line, tail ellipsis, the input’s own text hidden under it', async () => {
    await render(field({ value: JOB }))
    expect(rest().props).toMatchObject({ numberOfLines: 1, ellipsizeMode: 'tail' })
    expect(rest().props.children).toBe(JOB)
    expect(StyleSheet.flatten(input().props.style).color).toBe('transparent')
  })

  it('focused: the plain input, no overlay', async () => {
    await render(field({ value: JOB }))
    await fireEvent(input(), 'focus')
    expect(screen.queryByTestId('f-rest', { includeHiddenElements: true })).toBeNull()
    expect(StyleSheet.flatten(input().props.style).color).toBe(COLOR.textPrimary)
  })

  it('is not read twice: the overlay is hidden from a screen reader, the input keeps the value', async () => {
    await render(field({ value: JOB }))
    expect(rest().props).toMatchObject({ accessibilityElementsHidden: true, importantForAccessibility: 'no' })
    expect(input().props.value).toBe(JOB)
  })

  it.each([
    ['empty', { value: '' }],
    ['a password', { value: 'hunter22', secure: true }],
  ] as const)('control: %s draws no overlay', async (_name, props) => {
    await render(field(props))
    expect(screen.queryByTestId('f-rest', { includeHiddenElements: true })).toBeNull()
  })
})

/*
 * 01b item 28, seen on the iPhone: the focused value sat 5 pt under where it rests and lost the tails of "y" and "p".
 * React Native centres text in its line height only for <Text>; the one-line iOS input gets no such offset.
 */
describe('a one-line input on iOS has no line height, so its tails are whole', () => {
  const lineHeight = () => StyleSheet.flatten(input().props.style).lineHeight
  const SIZES = [['compact', 'body'], ['regular', 'lede'], ['large', 'entry']] as const
  afterEach(() => Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true }))

  it.each(SIZES)('%s: none on the input, focused or not; the text at rest keeps its own', async (size, role) => {
    await render(field({ value: 'happy.gypsy', size }))
    expect(lineHeight()).toBeUndefined()
    expect(StyleSheet.flatten(screen.getByTestId('f-rest', { includeHiddenElements: true }).props.style).lineHeight).toBe(TYPE[role].lineHeight)
    await fireEvent(input(), 'focus')
    expect(lineHeight()).toBeUndefined()
  })

  it('a password: none either', async () => {
    await render(field({ value: 'hunter22', secure: true }))
    expect(lineHeight()).toBeUndefined()
  })

  it.each(SIZES)('control, Android, %s: the line height stays', async (size, role) => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true })
    await render(field({ value: 'happy.gypsy', size }))
    expect(lineHeight()).toBe(TYPE[role].lineHeight)
  })
})

/* Mock 09 (edit profile, `.bl-field > span`): the editors' labels in sentence case, Satoshi 14/20 400 in textSecondary, not SHOUTED. */
describe('sentence-case labels inside FieldLabelCase "sentence"', () => {
  const label = () => screen.getByText('Job title · shown once you reveal')
  // Bold Text's last answer is shared across components: an earlier test turned it on.
  beforeEach(async () => {
    jest.spyOn(AccessibilityInfo, 'isBoldTextEnabled').mockResolvedValue(false)
    // And Increase Contrast's (it whitens the label).
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(false)
  })
  const settle = () => act(async () => {})

  it('draws the label as written, in Satoshi 400 at 14/20, textSecondary', async () => {
    await render(
      <FieldLabelCase.Provider value="sentence">
        {field({ label: 'Job title · shown once you reveal' })}
      </FieldLabelCase.Provider>
    )
    await settle()
    expect(StyleSheet.flatten(label().props.style)).toMatchObject({ fontFamily: FONT_FAMILY.brand[400], fontSize: 14, lineHeight: 20, color: COLOR.textSecondary })
    expect(StyleSheet.flatten(label().props.style).textTransform).toBeUndefined()
    // Negative control: not the old 13 pt 500 note label.
    expect(StyleSheet.flatten(label().props.style).fontSize).not.toBe(13)
  })

  it('a TextArea’s label too', async () => {
    await render(<FieldLabelCase.Provider value="sentence">{area({ label: 'Bio' })}</FieldLabelCase.Provider>)
    await settle()
    expect(StyleSheet.flatten(screen.getByText('Bio').props.style).fontFamily).toBe(FONT_FAMILY.brand[400])
  })

  it('starts where the field starts (mock-ups 09, 22, 24), and the mono label keeps its 4 (control)', async () => {
    await render(<FieldLabelCase.Provider value="sentence">{field({ label: 'Your name' })}</FieldLabelCase.Provider>)
    await settle()
    expect(StyleSheet.flatten(screen.getByText('Your name').props.style).paddingLeft).toBe(0)
    await render(field({ label: 'Your name' }))
    expect(StyleSheet.flatten(screen.getByText('Your name').props.style).paddingLeft).toBe(4)
  })

  it('control: outside it, the DS label stays Geist Mono uppercase', async () => {
    await render(field({ label: 'Job title · shown once you reveal' }))
    expect(StyleSheet.flatten(label().props.style)).toMatchObject({ textTransform: 'uppercase' })
  })
})

// Decided per advisor: one field cannot match mocks 09, 15 and 22 within ±1 pt, so it takes named sizes from tokens.
describe('the field’s sizes (mock 09 compact, 15 regular, 22 large)', () => {
  beforeEach(() => jest.spyOn(AccessibilityInfo, 'isBoldTextEnabled').mockResolvedValue(false))
  it.each([
    ['compact', 52, 16, 400, 16],
    ['regular', 56, 17, 400, 16],
    ['large', 64, 24, 500, 20],
  ] as const)('%s: %i pt, the value at %i/%i, %i in', async (size, height, fontSize, weight, pad) => {
    await render(field({ size, value: 'Hemanth' }))
    await act(async () => {})
    expect(flat('f-box')).toMatchObject({ height, paddingHorizontal: pad })
    expect(StyleSheet.flatten(input().props.style)).toMatchObject({ fontSize, fontFamily: FONT_FAMILY.brand[weight] })
  })

  // The gap a label keeps over its field: the field's own gap, and what the box takes back of it.
  const labelGap = () => (flat('f').gap as number) + ((flat('f-box').marginTop as number | undefined) ?? 0)
  it.each([
    ['compact', 4],
    ['regular', 8],
    ['large', 8],
  ] as const)('%s: the label %i over the field (09 draws 4; 22 and 24 draw 8, the control)', async (size, gap) => {
    await render(<FieldLabelCase.Provider value="sentence">{field({ size, label: 'Your name' })}</FieldLabelCase.Provider>)
    expect(labelGap()).toBe(gap)
  })
  it('a compact field with no label is not pulled up', async () => {
    await render(field({ size: 'compact', label: undefined }))
    expect(flat('f-box').marginTop ?? 0).toBe(0)
  })

  it('the default is regular (control): the 56 pt field of mock 15', async () => {
    await render(field())
    expect(flat('f-box').height).toBe(SIZE.input)
    expect(flat('f-box').height).not.toBe(SIZE.inputLarge)
  })
})
