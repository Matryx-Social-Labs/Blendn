/*
 * <SettingsRow> and <SettingsGroup> (guidelines/components/SettingsRow.html):
 * switch, chevron, external and plain trails; pressed, focused, disabled,
 * busy, error (a rollback, #39) and destructive; one element per row for a
 * screen reader; the grouped card with hairlines from the text edge.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, StyleSheet, Text } from 'react-native'

import { RowsCard } from '../components/crews/RowsCard'
import { SettingsGroup, SettingsRow } from '../components/ds/SettingsRow'
import { HueProvider, PRESSED_WASH, SELECTION } from '../components/ds/shared'
import { COLOR, FONT_FAMILY, ICON, MATERIAL, TYPE } from '../lib/design/tokens'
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

describe('the Danger zone keeps its outline, the label in the section label face (sentence case, not mono)', () => {
  it('the brand face at 14/500, as written, and the destructive outline', async () => {
    await render(
      <SettingsGroup title="Danger zone" danger testID="g">
        <SettingsRow icon="trash" title="Delete account" trail="chevron" onPress={jest.fn()} />
      </SettingsGroup>
    )
    const label = StyleSheet.flatten(screen.getByRole('header', { name: 'Danger zone' }).props.style)
    expect(label).toMatchObject({ fontFamily: FONT_FAMILY.brand[500], fontSize: TYPE.sectionLabel.fontSize })
    expect(label.textTransform).toBeUndefined()
    expect(flat('g-card').borderWidth).toBe(1)
  })
})
