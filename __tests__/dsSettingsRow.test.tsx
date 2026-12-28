/*
 * <SettingsRow> and <SettingsGroup> (guidelines/components/SettingsRow.html):
 * switch, chevron, external and plain trails; pressed, focused, disabled,
 * busy, error (a rollback, #39) and destructive; one element per row for a
 * screen reader; the grouped card with hairlines from the text edge.
 */
import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, Dimensions, Platform, StyleSheet, Text } from 'react-native'

import { RowsCard } from '../components/crews/RowsCard'
import { SettingsGroup, SettingsRow } from '../components/ds/SettingsRow'
import { HueProvider, PRESSED_WASH, SELECTION } from '../components/ds/shared'
import { COLOR, FONT_FAMILY, ICON, MATERIAL, RADIUS, TYPE } from '../lib/design/tokens'
import { H } from '../lib/haptics'
import { OPACITY } from '../lib/theme'

const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)
const text = (t: string) => StyleSheet.flatten(screen.getByText(t).props.style)

let toggle: jest.SpyInstance
let error: jest.SpyInstance
beforeEach(() => {
  toggle = jest.spyOn(H, 'toggle').mockImplementation(() => {})
  error = jest.spyOn(H, 'error').mockImplementation(() => {})
})

const push = (props: Partial<React.ComponentProps<typeof SettingsRow>> = {}) => (
  <SettingsRow
    icon="bell"
    title="Push notifications"
    hint="Matches, messages and reminders"
    trail="switch"
    value
    onValueChange={jest.fn()}
    testID="r"
    {...props}
  />
)

describe('<SettingsRow>', () => {
  it('is at least 56 pt tall', async () => {
    await render(push())
    expect(flat('r').minHeight).toBe(56)
  })

  it('a switch row is one switch element: “{title}, {hint}, switch, on”', async () => {
    await render(push())
    const row = screen.getByRole('switch', { name: 'Push notifications, Matches, messages and reminders' })
    expect(row.props.accessibilityState).toMatchObject({ checked: true })
  })

  it('tapping the row flips the switch and plays H.toggle', async () => {
    const onValueChange = jest.fn()
    await render(push({ value: false, onValueChange }))
    await fireEvent.press(screen.getByTestId('r'))
    expect(onValueChange).toHaveBeenCalledWith(true)
    expect(toggle).toHaveBeenCalledWith(true)
  })

  it('draws the P1 Toggle: on is the light track (mock 07), not the hue’s edge', async () => {
    await render(<HueProvider value="violet">{push()}</HueProvider>)
    expect(flat('r-toggle-on').backgroundColor).toBe(COLOR.lightFill)
    expect(flat('r-toggle-on').backgroundColor).not.toBe(COLOR.brandViolet)
  })

  // D-070, mock-up 07: the tiles are gone; every glyph is bare, 20 pt, textSecondary, as is the chevron.
  describe('the bare glyph (mock-up 07: no tile, no hue)', () => {
    it.each(['switch', 'chevron'] as const)('a %s row draws its glyph bare, in textSecondary, never in a tile', async (trail) => {
      await render(<SettingsRow icon="bell" title="Push" trail={trail} value onValueChange={jest.fn()} onPress={jest.fn()} testID="r" />)
      expect(screen.queryByTestId('r-tile', { includeHiddenElements: true })).toBeNull()
      expect(JSON.stringify(screen.toJSON())).not.toContain(SELECTION.rose.fill)
      expect(screen.root!.queryAll((n) => n.props.stroke === COLOR.textSecondary && n.props.width === ICON.control).length).toBeGreaterThan(0)
    })

    it('the chevron is 20 pt in textSecondary', async () => {
      await render(<SettingsRow title="Blocked" trail="chevron" onPress={jest.fn()} testID="r" />)
      expect(screen.root!.queryAll((n) => n.props.stroke === COLOR.textSecondary && n.props.width === ICON.control).length).toBe(1)
    })

    it('a row with its own leading mark keeps it', async () => {
      await render(push({ leading: <Text testID="mark">M</Text> }))
      expect(screen.getByTestId('mark')).toBeTruthy()
    })

    it('at the accessibility sizes every row of a card with a switch stacks the same way; a card of arrows does not (SCRUM-1568)', async () => {
      // jest's window is at fontScale 2.
      await render(
        <SettingsGroup testID="g">
          <SettingsRow icon="hand" title="Waves" trail="switch" value onValueChange={jest.fn()} testID="s" />
          <SettingsRow icon="users" title="Your crew" trail="external" onPress={jest.fn()} testID="r" />
        </SettingsGroup>
      )
      expect(flat('s').flexDirection).toBe('column')
      expect(flat('r').flexDirection).toBe('column')
      await render(
        <SettingsGroup>
          <SettingsRow icon="info" title="About" trail="chevron" onPress={jest.fn()} testID="r" />
        </SettingsGroup>
      )
      expect(flat('r').flexDirection).toBe('row')
    })

    it('a crew’s card (RowsCard) with a switch stacks its arrow rows too', async () => {
      await render(
        <RowsCard>
          <SettingsRow icon="bell-off" title="Mute the crew chat" trail="switch" value={false} onValueChange={jest.fn()} />
          <SettingsRow icon="pencil" title="Edit crew" trail="chevron" onPress={jest.fn()} testID="r" />
        </RowsCard>
      )
      expect(flat('r').flexDirection).toBe('column')
    })
  })

  it('the row’s press reaches the toggle: its thumb grows under the finger', async () => {
    await render(push())
    await fireEvent(screen.getByTestId('r'), 'pressIn')
    expect(flat('r-toggle-thumb').width).toBe(28)
    await fireEvent(screen.getByTestId('r'), 'pressOut')
    expect(flat('r-toggle-thumb').width).toBe(24)
  })

  it('busy dims the toggle, not the row', async () => {
    await render(push({ busy: true }))
    expect(flat('r-toggle').opacity).toBe(OPACITY.disabled)
    expect(flat('r').opacity).toBeUndefined()
  })

  it('a chevron row is a silent button; an external row is a link that says where it goes', async () => {
    const onPress = jest.fn()
    await render(<SettingsRow icon="shield" title="Blocked users" hint="3" trail="chevron" onPress={onPress} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Blocked users, 3' }))
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(toggle).not.toHaveBeenCalled()

    await render(<SettingsRow icon="file-text" title="Privacy policy" trail="external" onPress={onPress} />)
    expect(screen.getByRole('link', { name: 'Privacy policy, opens in browser' })).toBeTruthy()
  })

  it('disabled: 45%, announced, not pressable', async () => {
    const onValueChange = jest.fn()
    await render(push({ disabled: true, onValueChange }))
    expect(flat('r-fade').opacity).toBe(OPACITY.disabled)
    // The dim fades, never snaps (M10): on an Animated wrapper, the only place a CSS transition runs, with a value both ways.
    expect(String(StyleSheet.flatten(screen.getByTestId('r-fade', { includeHiddenElements: true }).props.jestInlineStyle).transition)).toMatch(/^opacity 160ms/)
    expect(flat('r').opacity).toBeUndefined()
    expect(screen.getByTestId('r').props.accessibilityState).toMatchObject({ disabled: true })
    await fireEvent.press(screen.getByTestId('r'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('busy: a spinner beside the switch, which holds still', async () => {
    const onValueChange = jest.fn()
    await render(push({ busy: true, hint: 'Saving…', onValueChange }))
    expect(screen.getByTestId('r-spinner', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByTestId('r').props.accessibilityState).toMatchObject({ busy: true })
    await fireEvent.press(screen.getByTestId('r'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('a rollback (#39): the hint in red, and H.error once, when the error arrives', async () => {
    await render(push({ value: true }))
    expect(error).not.toHaveBeenCalled()
    await screen.rerender(push({ value: false, error: true, hint: 'Couldn’t save. Try again.' }))
    expect(text('Couldn’t save. Try again.').color).toBe(COLOR.destructive)
    expect(error).toHaveBeenCalledTimes(1)
    await screen.rerender(push({ value: false, error: true, hint: 'Couldn’t save. Try again.' }))
    expect(error).toHaveBeenCalledTimes(1)
  })

  it('destructive: the title and glyph in red', async () => {
    await render(<SettingsRow icon="trash" title="Delete account" trail="chevron" destructive onPress={jest.fn()} />)
    expect(text('Delete account').color).toBe(COLOR.destructive)
  })

  it('pressed on iOS washes 6% white; focused draws the inset ring', async () => {
    await render(push({ previewState: 'pressed' }))
    expect(flat('r').backgroundColor).toBe(PRESSED_WASH.ios)
    await render(<SettingsRow icon="shield" title="Blocked users" trail="chevron" previewState="focused" testID="r" />)
    expect(flat('r-focus').borderColor).toBe(COLOR.focusRing)
    // A switch row is focused as a row too: the switch inside is drawn, not focused.
    await render(push({ previewState: 'focused' }))
    expect(flat('r-focus').borderColor).toBe(COLOR.focusRing)
  })

  describe('a touch', () => {
    const was = Platform.OS
    const on = (os: string) => Object.defineProperty(Platform, 'OS', { value: os, configurable: true })
    afterEach(() => on(was))
    const touch = () => fireEvent(screen.getByTestId('r'), 'responderGrant', { nativeEvent: { timestamp: 0 }, persist: () => {}, currentTarget: { measure: () => {} } })
    const plain = <SettingsRow title="App" accessory={<Text>1.0.0 (118)</Text>} testID="r" />
    const opens = <SettingsRow title="Tips" trail="chevron" onPress={jest.fn()} testID="r" />

    it.each([
      ['a row that opens something washes (control)', opens, PRESSED_WASH.ios],
      ['a plain row, which does nothing, does not', plain, undefined],
    ])('iOS: %s', async (_, row, wash) => {
      on('ios')
      await render(row)
      await act(async () => touch())
      expect(flat('r').backgroundColor).toBe(wash)
    })

    it.each([
      ['a row that opens something ripples (control)', opens, true],
      ['a plain row, which does nothing, does not', plain, false],
    ])('Android: %s', async (_, row, ripples) => {
      on('android')
      await render(row)
      expect(!!screen.getByTestId('r').props.nativeBackgroundAndroid).toBe(ripples)
    })

    // A real touch: `fireEvent.press` finds the handler on <SettingsRow> itself, and passed while the row dropped it.
    it('a row with an action and no trailing glyph is a button, and a touch runs it', async () => {
      const onPress = jest.fn()
      await render(<SettingsRow icon="bell" title="Push notifications" hint="Tap to try again." onPress={onPress} testID="r" />)
      await userEvent.press(screen.getByRole('button', { name: /^Push notifications/ }))
      expect(onPress).toHaveBeenCalledTimes(1)
    })

    it('a plain row is no button (control)', async () => {
      await render(plain)
      expect(screen.queryByRole('button')).toBeNull()
    })
  })
})

describe('<SettingsGroup> (D-070, mock-up 07: flat rows under the section label, a 0.08 divider under each)', () => {
  // Increase Contrast off: an earlier test may have turned it on, and its answer is cached until the query settles.
  beforeEach(() => jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(false))
  const group = () => (
    <SettingsGroup title="Privacy" testID="g">
      <SettingsRow icon="shield" title="Blocked users" trail="chevron" onPress={jest.fn()} testID="r" />
      <SettingsRow icon="download" title="Get a copy of your data" trail="chevron" onPress={jest.fn()} />
    </SettingsGroup>
  )

  it('heads the rows with the section label: 14/20/500 in textTertiary, 24 above and 8 below', async () => {
    await render(group())
    await act(async () => {})
    const label = StyleSheet.flatten(screen.getByRole('header', { name: 'Privacy' }).props.style)
    expect(label).toMatchObject({ fontSize: 14, lineHeight: 20, fontFamily: FONT_FAMILY.brand[500], color: COLOR.textTertiary, paddingTop: 24, paddingBottom: 8 })
    expect(label.textTransform).toBeUndefined()
  })

  it('no card: the rows sit on the page, 64 tall, 8 above and below, no side padding, 12 between glyph and text', async () => {
    await render(group())
    await act(async () => {})
    const card = flat('g-card') ?? {}
    expect(card.backgroundColor).toBeUndefined()
    expect(card.borderRadius).toBeUndefined()
    expect(flat('r')).toMatchObject({ minHeight: 64, paddingVertical: 8, paddingHorizontal: 0, gap: 12 })
  })

  it('a full-width 1 pt divider at 8% under every row, the last too', async () => {
    await render(group())
    await act(async () => {})
    const lines = screen.getAllByTestId('g-divider', { includeHiddenElements: true })
    expect(lines).toHaveLength(2)
    const line = StyleSheet.flatten(lines[0].props.style)
    expect(line).toMatchObject({ height: 1, backgroundColor: COLOR.divider })
    expect(line.marginLeft).toBeUndefined()
  })

  it('a row on its own (in a card or a sheet) keeps its 16 pt padding and 56 pt height (control)', async () => {
    await render(<SettingsRow icon="shield" title="Blocked users" trail="chevron" onPress={jest.fn()} testID="r" />)
    expect(flat('r')).toMatchObject({ minHeight: 56, padding: 16 })
  })

  it('the glyph has 2 pt either side, so the text starts 36 in (mock 07 flow.css:16-17; decided per advisor)', async () => {
    await render(group())
    await act(async () => {})
    expect(flat('r-glyph')).toMatchObject({ marginHorizontal: 2 })
    // 2 + 20 + 2 + the 12 gap: the text at gutter + 36, not the 32 it was.
    expect(2 + ICON.control + 2 + flat('r').gap).toBe(36)
  })

  // 01b item 19: mock-ups 08 (the phone's row) and 10 rule above the first row; 07 does not.
  describe('ruledAbove', () => {
    const above = () => screen.queryByTestId('g-line-above', { includeHiddenElements: true })
    const ruled = (props: Partial<React.ComponentProps<typeof SettingsGroup>>) => (
      <SettingsGroup testID="g" {...props}>
        <SettingsRow title="Sounds" trail="external" onPress={jest.fn()} testID="r" />
      </SettingsGroup>
    )

    it('draws the row divider’s line above the first row, over its first point, so the row stays its own height', async () => {
      await render(ruled({ ruledAbove: true }))
      await act(async () => {})
      expect(StyleSheet.flatten(above()!.props.style)).toMatchObject({ height: 1, marginTop: 0, marginBottom: -1, backgroundColor: COLOR.divider })
      expect(screen.getAllByTestId('g-divider', { includeHiddenElements: true })).toHaveLength(1)
    })

    it('is off unless asked for, and only a flat group draws it: a list and a card have their own edge (control)', async () => {
      await render(ruled({}))
      expect(above()).toBeNull()
      await render(ruled({ ruledAbove: true, look: 'list' }))
      expect(above()).toBeNull()
      await render(ruled({ ruledAbove: true, look: 'card' }))
      expect(above()).toBeNull()
    })

    it('Increase Contrast: at 50%, as the dividers', async () => {
      jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
      await render(ruled({ ruledAbove: true }))
      await act(async () => {})
      expect(StyleSheet.flatten(above()!.props.style).backgroundColor).toBe(MATERIAL.hairlineIncreaseContrast)
    })
  })

  it('tall: 72 pt rows (mock 08 "Tell me about", all of mock 10); the default stays 64 (control)', async () => {
    await render(
      <SettingsGroup title="Tell me about" tall testID="g">
        <SettingsRow icon="bell" title="Waves" trail="switch" value onValueChange={jest.fn()} testID="r" />
      </SettingsGroup>
    )
    await act(async () => {})
    expect(flat('r').minHeight).toBe(72)
    await render(group())
    expect(flat('r').minHeight).toBe(64)
  })

  // 01b item 13, measured against mock-ups 07, 08, 10, 19 and 20. The heights are the default text size's: past it a row grows.
  describe('a grouped row is as tall as the mock-up draws it', () => {
    const line = () => StyleSheet.flatten(screen.getAllByTestId('g-divider', { includeHiddenElements: true })[0].props.style)
    const textBox = () => StyleSheet.flatten(screen.getByTestId('r-text').props.style)
    const arrowInset = () => StyleSheet.flatten(screen.queryByTestId('r-arrow', { includeHiddenElements: true })?.props.style)?.marginHorizontal
    const atScale = (fontScale: number) => {
      const window = { ...Dimensions.get('window'), fontScale }
      Dimensions.set({ window, screen: window })
    }
    const before = Dimensions.get('window')
    afterEach(() => Dimensions.set({ window: before, screen: before }))
    const row = (look: 'flat' | 'list' | 'card', tall = false) => (
      <SettingsGroup look={look} tall={tall} testID="g">
        <SettingsRow icon="bell" title="Waves" hint="When someone waves" trail="chevron" onPress={jest.fn()} testID="r" />
        <SettingsRow icon="bell" title="Matches" trail="chevron" onPress={jest.fn()} />
      </SettingsGroup>
    )

    it.each(['flat', 'list', 'card'] as const)('%s: the divider is the row’s own last point, not one more under it', async (look) => {
      await render(row(look))
      await act(async () => {})
      expect(line()).toMatchObject({ height: 1, marginTop: -1 })
    })

    it.each(['flat', 'card'] as const)('%s: the hint sits straight under the title', async (look) => {
      await render(row(look))
      await act(async () => {})
      expect(textBox().gap).toBe(0)
    })

    it('a tall row holds a two-line hint in its 72: 4 above and below the 24 and two 20s', async () => {
      atScale(1)
      await render(row('flat', true))
      await act(async () => {})
      const { minHeight, paddingVertical, paddingBottom } = flat('r')
      expect({ minHeight, paddingVertical, paddingBottom }).toEqual({ minHeight: 72, paddingVertical: 4, paddingBottom: 4 })
      expect(2 * paddingVertical + TYPE.bodyStrong.lineHeight + 2 * TYPE.meta.lineHeight).toBe(72)
    })

    /** How tall the row comes out around `content` (jest has no layout), and what is left under it once the line is drawn. */
    const drawn = (content: number) => {
      const { minHeight, padding, paddingVertical = padding, paddingTop = paddingVertical, paddingBottom = paddingVertical } = flat('r')
      return { tall: Math.max(minHeight, paddingTop + content + paddingBottom), under: paddingBottom + line().marginTop }
    }
    const lines = (hint: number) => TYPE.bodyStrong.lineHeight + hint * TYPE.meta.lineHeight

    it.each([
      ['a two-line hint (Show online status)', lines(2), 81],
      ['a three-line hint (Friends can see I’m here)', lines(3), 101],
      ['a 48 pt face (the account row)', 48, 65],
      ['a one-line hint', lines(1), 64],
      ['a title alone', lines(0), 64],
    ])('flat: %s is as tall as mock-up 07 draws it, the line after the 8 and not over it', async (_, content, tall) => {
      atScale(1)
      await render(row('flat'))
      await act(async () => {})
      expect(drawn(content)).toEqual({ tall, under: 8 })
    })

    it.each([lines(1), lines(2)])('tall: holds its 72 around %d pt (control)', async (content) => {
      atScale(1)
      await render(row('flat', true))
      await act(async () => {})
      expect(drawn(content).tall).toBe(72)
    })

    // A list row with a hint takes 16 (mock-up 19's Grievances); a card row keeps its 8.
    it.each([['list', 56, 16], ['card', 48, 8]] as const)('%s: keeps %d, with the same above and below (control)', async (look, tall, paddingVertical) => {
      atScale(1)
      await render(row(look))
      await act(async () => {})
      expect(flat('r')).toMatchObject({ minHeight: tall, paddingVertical })
      expect(flat('r').paddingBottom).toBeUndefined()
    })

    it('a row outside a group keeps 16 all round (control)', async () => {
      await render(<SettingsRow icon="bell" title="Waves" testID="r" />)
      await act(async () => {})
      expect(flat('r')).toMatchObject({ minHeight: 56, padding: 16 })
      expect(flat('r').paddingBottom).toBeUndefined()
    })

    it('a row of a group that is not tall keeps its 8 at the default size (control)', async () => {
      atScale(1)
      await render(row('flat'))
      await act(async () => {})
      expect(flat('r')).toMatchObject({ minHeight: 64, paddingVertical: 8 })
    })

    it('Delete’s group stands 24 from what is above it, and no other does', async () => {
      const group = (danger: boolean) => (
        <SettingsGroup danger={danger} testID="g">
          <SettingsRow title="Delete account" onPress={jest.fn()} />
        </SettingsGroup>
      )
      await render(group(true))
      expect(flat('g').marginTop).toBe(24)
      await render(group(false))
      expect(flat('g')?.marginTop).toBeUndefined()
    })

    it('at the accessibility sizes a tall row grows past 72 and takes the 8 of every flat row', async () => {
      atScale(3)
      await render(row('flat', true))
      await act(async () => {})
      // 9 under: the flat row's 8 and its line.
      expect(flat('r')).toMatchObject({ minHeight: 72, paddingVertical: 8, paddingBottom: 9 })
      expect(flat('r').height).toBeUndefined()
    })

    it.each(['chevron', 'external'] as const)('flat: the %s ends 2 pt inside the gutter', async (trail) => {
      await render(
        <SettingsGroup>
          <SettingsRow title="Blocked" trail={trail} onPress={jest.fn()} testID="r" />
        </SettingsGroup>
      )
      await act(async () => {})
      expect(arrowInset()).toBe(2)
    })

    it.each(['list', 'card'] as const)('%s: the trail glyph ends on the edge, as mock-ups 19 and 20 draw it', async (look) => {
      await render(row(look))
      await act(async () => {})
      expect(arrowInset()).toBeUndefined()
    })

    it.each([
      ['on its own', (r: React.ReactElement) => r],
      ['in a crew’s RowsCard', (r: React.ReactElement) => <RowsCard>{r}</RowsCard>],
    ])('a row %s does not change: 2 between title and hint, 16 in, the chevron on its edge (control)', async (_, wrap) => {
      await render(wrap(<SettingsRow icon="bell" title="Waves" hint="When someone waves" trail="chevron" onPress={jest.fn()} testID="r" />))
      await act(async () => {})
      expect(textBox().gap).toBe(2)
      expect(flat('r')).toMatchObject({ minHeight: 56, padding: 16 })
      expect(flat('r').paddingVertical).toBeUndefined()
      expect(arrowInset()).toBeUndefined()
    })
  })

  describe('look="list" (mock 19, About)', () => {
    const list = () => (
      <SettingsGroup look="list" testID="g">
        <SettingsRow icon="file-text" title="Terms" trail="external" onPress={jest.fn()} testID="r" />
        <SettingsRow icon="lock" title="Privacy" trail="external" onPress={jest.fn()} />
        <SettingsRow icon="flag" title="Guidelines" trail="external" onPress={jest.fn()} />
      </SettingsGroup>
    )
    it('56 pt rows with no side padding, the glyph on the edge and 16 to the text (text at 36)', async () => {
      await render(list())
      await act(async () => {})
      expect(flat('r')).toMatchObject({ minHeight: 56, paddingHorizontal: 0, gap: 16 })
      expect((flat('r-glyph') ?? {}).marginHorizontal).toBeUndefined()
    })
    it('a 10% line above and below the list, and 10% dividers between rows, inset 36', async () => {
      await render(list())
      await act(async () => {})
      expect(flat('g-card')).toMatchObject({ borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLOR.hairline })
      const lines = screen.getAllByTestId('g-divider', { includeHiddenElements: true })
      expect(lines).toHaveLength(2)
      expect(StyleSheet.flatten(lines[0].props.style)).toMatchObject({ height: 1, backgroundColor: COLOR.hairline, marginLeft: 36 })
    })
    it('the trail glyph is 16 pt in textTertiary', async () => {
      await render(list())
      await act(async () => {})
      expect(screen.root!.queryAll((n) => n.props.stroke === COLOR.textTertiary && n.props.width === ICON.inline).length).toBe(3)
    })
  })

  describe('look="card" (mock 20, Support)', () => {
    it('a 10% outlined card at radius 16, 48 pt rows 16 in, 10% dividers between rows only', async () => {
      await render(
        <SettingsGroup look="card" testID="g">
          <SettingsRow title="Version" accessory={<Text>1.0.0 (1)</Text>} testID="r" />
          <SettingsRow title="System" accessory={<Text>26.5</Text>} />
        </SettingsGroup>
      )
      await act(async () => {})
      expect(flat('g-card')).toMatchObject({ borderWidth: 1, borderColor: COLOR.hairline, borderRadius: RADIUS.card, overflow: 'hidden' })
      expect(flat('r')).toMatchObject({ minHeight: 48, paddingHorizontal: 16, gap: 12 })
      const lines = screen.getAllByTestId('g-divider', { includeHiddenElements: true })
      expect(lines).toHaveLength(1)
      expect(StyleSheet.flatten(lines[0].props.style)).toMatchObject({ height: 1, backgroundColor: COLOR.hairline })
    })
  })

  // 01b item 23: the two looks as mock-ups 19 and 20 draw them, and the lone row under 20's button.
  describe('rows as mock-ups 19 and 20 draw them', () => {
    const LOOKS = ['flat', 'list', 'card', 'single'] as const
    const row = (look: (typeof LOOKS)[number], hint?: string) => (
      <SettingsGroup look={look} testID="g">
        <SettingsRow icon="scale" title="Grievances" hint={hint} trail="external" onPress={jest.fn()} testID="r" />
      </SettingsGroup>
    )
    const strokes = (size: number) => screen.root!.queryAll((n) => n.props.width === size && !!n.props.stroke).map((n) => n.props.stroke)
    const draw = async (el: React.ReactElement) => {
      await render(el)
      await act(async () => {})
    }

    it.each([
      ['list', 400, COLOR.textSecondary, ICON.inline, COLOR.textTertiary],
      ['card', 400, COLOR.textTertiary, ICON.control, COLOR.textSecondary],
      ['single', 500, COLOR.textTertiary, ICON.inline, COLOR.textTertiary],
      ['flat', 500, COLOR.textSecondary, ICON.control, COLOR.textSecondary],
    ] as const)('%s: the title at %i, its glyph and its arrow (flat is the control)', async (look, weight, glyph, arrow, arrowInk) => {
      await draw(row(look))
      expect(StyleSheet.flatten(screen.getByText('Grievances').props.style)).toMatchObject({ fontFamily: FONT_FAMILY.brand[weight], fontSize: 16, lineHeight: 24 })
      expect(strokes(ICON.control)[0]).toBe(glyph)
      expect(strokes(arrow).at(-1)).toBe(arrowInk)
    })

    it('list: a row with a hint has 16 above and below and 4 between its lines, its glyph and arrow level with the title', async () => {
      await draw(row('list', 'Grievance officer'))
      expect(flat('r')).toMatchObject({ paddingVertical: 16, alignItems: 'flex-start', gap: 16 })
      expect(flat('r-text').gap).toBe(4)
      for (const id of ['r-glyph', 'r-arrow']) expect(StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)).toMatchObject({ justifyContent: 'center' })
    })

    describe('at text size 2.0 the glyph and arrow keep the height of the title’s first line', () => {
      const was = { OS: Platform.OS, Version: Platform.Version }
      const window = Dimensions.get('window')
      const os = (OS: string, Version: number | string) => {
        Object.defineProperty(Platform, 'OS', { value: OS, configurable: true })
        Object.defineProperty(Platform, 'Version', { value: Version, configurable: true })
      }
      afterEach(async () => {
        os(was.OS, was.Version)
        await act(async () => Dimensions.set({ window, screen: window }))
      })
      it.each([
        ['ios', 26, 48],
        // Android 14+ grows a 24 line to 36, not to 48.
        ['android', 34, 36],
      ])('%s %i: %i', async (OS, version, height) => {
        os(OS, version)
        await act(async () => Dimensions.set({ window: { ...window, fontScale: 2 }, screen: { ...window, fontScale: 2 } }))
        await draw(row('list', 'Grievance officer'))
        for (const id of ['r-glyph', 'r-arrow']) expect(StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style).height).toBe(height)
      })
    })

    it('list: a row without one stays 56, centred (control)', async () => {
      await draw(row('list'))
      expect(flat('r')).toMatchObject({ minHeight: 56, paddingVertical: 8, alignItems: 'center' })
    })

    it('single: 78 with its two lines, no side padding, 12 to the text', async () => {
      await draw(row('single', 'Answers'))
      expect(flat('g-card')).toMatchObject({ borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLOR.hairline })
      expect(flat('r')).toMatchObject({ paddingVertical: 16, paddingHorizontal: 0, gap: 12, alignItems: 'center' })
      expect(flat('r-text').gap).toBe(0)
      expect(screen.queryByTestId('g-divider', { includeHiddenElements: true })).toBeNull()
    })

    it.each([
      ['on its own', (r: React.ReactElement) => r],
      ['in a flat group', (r: React.ReactElement) => <SettingsGroup>{r}</SettingsGroup>],
    ])('a row %s with a hint does not change: centred, the title at 500 (control)', async (_, wrap) => {
      await draw(wrap(<SettingsRow icon="scale" title="Grievances" hint="Grievance officer" trail="external" onPress={jest.fn()} testID="r" />))
      expect(flat('r').alignItems).toBe('center')
      expect(StyleSheet.flatten(screen.getByText('Grievances').props.style).fontFamily).toBe(FONT_FAMILY.brand[500])
      expect(strokes(ICON.control)).toEqual(expect.arrayContaining([COLOR.textSecondary]))
    })
  })

  it('Increase Contrast: the dividers at 50%', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await render(group())
    await act(async () => {})
    const line = StyleSheet.flatten(screen.getAllByTestId('g-divider', { includeHiddenElements: true })[0].props.style)
    expect(line).toMatchObject({ height: 1, backgroundColor: MATERIAL.hairlineIncreaseContrast })
  })
})

describe('a leading mark and an accessory (Flow 6: Crews, Friend requests)', () => {
  it('draws the leading mark in place of the glyph, and says the whole sentence', async () => {
    await render(
      <SettingsGroup>
        <SettingsRow leading={<Text testID="emblems">E</Text>} title="Crews" label="Crews, 2, 1 invite waiting" accessory={<Text testID="count">2</Text>} trail="chevron" onPress={() => {}} />
      </SettingsGroup>
    )
    expect(screen.getByTestId('emblems')).toBeTruthy()
    expect(screen.getByLabelText('Crews, 2, 1 invite waiting').props.accessibilityRole).toBe('button')
    // The accessory is decorative: the label carries it.
    expect(screen.getByTestId('count', { includeHiddenElements: true }).parent?.props.accessibilityElementsHidden).toBe(true)
  })
})

describe('the Danger zone: flat rows, the label and glyph in red, no outline (mock 34; decided per advisor)', () => {
  beforeEach(() => jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(false))
  it('the brand face at 14/500, as written, in the destructive red; the rows flat, with no outline', async () => {
    await render(
      <SettingsGroup title="Danger zone" danger testID="g">
        <SettingsRow icon="trash" title="Delete account" trail="chevron" onPress={jest.fn()} destructive testID="r" />
      </SettingsGroup>
    )
    await act(async () => {})
    const label = StyleSheet.flatten(screen.getByRole('header', { name: 'Danger zone' }).props.style)
    expect(label).toMatchObject({ fontFamily: FONT_FAMILY.brand[500], fontSize: TYPE.sectionLabel.fontSize, color: COLOR.destructive })
    expect(label.textTransform).toBeUndefined()
    // Negative control: the 38% destructive outline is gone.
    expect((flat('g-card') ?? {}).borderWidth).toBeUndefined()
    expect(flat('r')).toMatchObject({ minHeight: 64, paddingHorizontal: 0 })
    expect(screen.root!.queryAll((n) => n.props.stroke === COLOR.destructive && n.props.width === ICON.control).length).toBeGreaterThan(0)
  })
})
