import { Children, createContext, Fragment, isValidElement, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated from 'react-native-reanimated'

import { Icon, type IconName } from '../ui/Icon'
import { COLOR, ICON, MATERIAL, MAX_FONT_SCALE, RADIUS, SIZE, SPACE, TYPE } from '../../lib/design/tokens'
import { H } from '../../lib/haptics'
import { OPACITY } from '../../lib/theme'
import { Spinner } from './Loader'
import { drawnSize } from './Title'
import { font, PRESSED_WASH, useBoldText, useIncreaseContrast, useLargeText, useMinMeasure, quickTransition } from './shared'
import { Toggle } from './Toggle'

export type SettingsTrail = 'switch' | 'chevron' | 'external' | 'none'

const ROW_MIN_HEIGHT = SIZE.row
const LINE = 1
const ROLE = { switch: 'switch', chevron: 'button', external: 'link', none: undefined } as const

export type SettingsRowProps = {
  /** The 20 pt glyph. Omit when `leading` stands in its place. */
  icon?: IconName
  /** In place of the glyph: a crew's emblems, say. Decorative; the title is what is read. */
  leading?: ReactNode
  title: string
  /** A line under the title; on a rollback, the sentence that names it. */
  hint?: string
  /** Clamp the hint (an email on the account card); default: it wraps to whatever it needs. */
  hintLines?: number
  /** What a screen reader says in place of "{title}, {hint}": the whole sentence, when a count is part of it ("3 friend requests"). */
  label?: string
  /** What the row reports before its chevron: a count (the DS `Badge`, Geist Mono), a dot. Decorative; `label` carries it for a screen reader. */
  accessory?: ReactNode
  trail?: SettingsTrail
  /** The switch's value (`trail="switch"`). */
  value?: boolean
  onValueChange?: (next: boolean) => void
  /** The row's action (a switch row has `onValueChange`). */
  onPress?: () => void
  /** What an external row does, for a screen reader (", opens in browser" by default; "opens your mail app" for a mailto). */
  opens?: string
  /** Saving: a spinner beside the switch, which holds still. */
  busy?: boolean
  disabled?: boolean
  /** The server refused an optimistic change (#39): roll `value` back and say so in `hint`. Plays `H.error` as it turns on. */
  error?: boolean
  destructive?: boolean
  /** The design gallery only: draws a transient state with no finger or keyboard. */
  previewState?: 'pressed' | 'focused'
  testID?: string
}

/** `H.error` when `error` turns on, not when a row mounts already in error. */
function useRollbackHaptic(error: boolean) {
  const was = useRef(error)
  useEffect(() => {
    if (error && !was.current) H.error()
    was.current = error
  }, [error])
}

/**
 * One column per card (SCRUM-1568, board waves-row-00p-2 A): in a card that holds a switch row, every row stacks at the
 * accessibility sizes as a switch row does, so switch rows and arrow rows share one text edge at every size. A card without a
 * switch is untouched.
 */
export const SwitchCardContext = createContext(false)
SwitchCardContext.displayName = 'SwitchCard'

/**
 * How a SettingsGroup draws its rows (D-070, decided per advisor). `flat` (mock-ups 07, 08, 10): on the page, the gutter their
 * inset, 64 tall (72 `tall`), the glyph 2 in either side. `list` (19): 56 tall, the glyph on the edge, a 16 pt trail glyph.
 * `card` (20): 48 tall, 16 in, inside a 10% outline. `single` (20's Help center): one row between two 10% lines, 16 above and
 * below, 12 to the text, a 16 pt trail glyph. In `list` and `card` the title is 400.
 */
export type SettingsLook = 'flat' | 'list' | 'card' | 'single'
const GroupedContext = createContext<{ look: SettingsLook; tall: boolean } | null>(null)

const rowProps = (row: unknown) => (isValidElement(row) ? (row.props as Partial<SettingsRowProps>) : null)

/**
 * A card holds a switch when one of its rows is a switch, or when it says so (`force`). Any card of rows provides it
 * (`SwitchCardContext`): SettingsGroup, and a crew's RowsCard. It reads the card's direct `SettingsRow` children only: a switch
 * row drawn by another component (OffersFromPlacesRow) is not seen, so its card says `switches`.
 */
export function isSwitchCard(rows: ReactNode, force = false): boolean {
  return force || Children.toArray(rows).some((row) => rowProps(row)?.trail === 'switch')
}

/**
 * A settings row (guidelines/components/SettingsRow.html): at least 56 pt (64 and flat in a group, mock-up 07), a bare
 * 20 pt glyph in textSecondary (D-070: no tile), a title, a hint, and a switch, chevron or external-link trail.
 *
 * One element for a screen reader: "{title}, {hint}, switch, on" — the whole
 * row toggles, so the switch is drawn, not focused. It plays `H.toggle` (§10.2,
 * a switch changes); a chevron or external row is silent. Pressed: a 6% wash on
 * iOS, a ripple on Android; no scale on rows, but the row's press reaches the
 * <Toggle>'s thumb. Busy dims the toggle beside its spinner. The title and
 * hint grow to their roles' caps and the row grows. At the accessibility sizes
 * a switch row stacks, as iOS Settings does: the glyph, the text at the card's
 * full width, then the switch under it. In a card with a switch (`SwitchCardContext`)
 * every row is drawn that way, its arrow under its text: one column (SCRUM-1568). Side by side, the 51 pt switch left the
 * text a column one to three words wide, four screens tall (RC drive 3 D-D).
 * Increase Contrast whitens the trailing glyph.
 */
/** A row dimming (or coming back) fades over `DURATION.quick`, as Button's does: a block switched off never snaps (M10). */
const DISABLE_FADE = quickTransition('opacity')

export function SettingsRow({
  icon,
  leading,
  title,
  hint,
  hintLines,
  label,
  accessory,
  trail = 'none',
  value = false,
  onValueChange,
  onPress,
  opens = 'opens in browser',
  busy = false,
  disabled = false,
  error = false,
  destructive = false,
  previewState,
  testID,
}: SettingsRowProps) {
  const bold = useBoldText()
  const contrast = useIncreaseContrast()
  const [focused, setFocused] = useState(false)
  // The finger on the row reaches the toggle's thumb.
  const [down, setDown] = useState(false)
  useRollbackHaptic(error)

  const isSwitch = trail === 'switch'
  // A switch row, or any row of a card with one (`SwitchCardContext`), stacks at the accessibility sizes.
  const switchCard = useContext(SwitchCardContext)
  const large = useLargeText()
  const stacked = large && (switchCard || isSwitch)
  const grouped = useContext(GroupedContext)
  const measure = useMinMeasure('bodyStrong')
  // Text and an accessory share a row that wraps: past the text's measure the accessory goes under it (`useMinMeasure`).
  const beside = !!accessory && !stacked
  const ink = destructive ? COLOR.destructive : COLOR.textPrimary
  const look = grouped?.look
  const smallTrail = look === 'list' || look === 'single'
  const titleRole = look === 'list' || look === 'card' ? 'body' : 'bodyStrong'
  const quietGlyph = look === 'card' || look === 'single'
  // A list row with a hint (mock-up 19's Grievances): its glyph and arrow stand level with the title, in a box its line's height.
  const hung = look === 'list' && !!hint
  const { fontScale } = useWindowDimensions()
  const level = hung && { height: drawnSize(TYPE.body.lineHeight, fontScale, MAX_FONT_SCALE.body), justifyContent: 'center' as const }
  const press = isSwitch
    ? () => {
        H.toggle(!value)
        onValueChange?.(!value)
      }
    : onPress
  // No action: nothing to press, so no wash, no ripple and no role. With one it is a button, whatever stands at its end.
  const plain = trail === 'none' && !onPress
  const external = trail === 'external' ? `, ${opens}` : ''
  const words = (
    <View testID={testID && `${testID}-text`} style={[stacked ? styles.textStacked : beside ? [styles.textBeside, measure] : styles.text, grouped && styles.textGrouped, hung && styles.textHung]}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE[titleRole]} style={[font(titleRole, bold), { color: ink }]}>
        {title}
      </Text>
      {hint ? (
        <Text numberOfLines={hintLines} maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), { color: error ? COLOR.destructive : COLOR.textSecondary }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  )
  const extra = accessory ? (
    <View testID={testID && `${testID}-accessory`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.accessory}>
      {accessory}
    </View>
  ) : null

  return (
    // The dim lives on an animated wrapper with an explicit value both ways: a CSS transition runs only on an Animated component.
    <Animated.View testID={testID && `${testID}-fade`} style={[{ opacity: disabled ? OPACITY.disabled : 1 }, DISABLE_FADE]}>
    <Pressable
      testID={testID}
      // A plain row is not disabled: it must not read as dimmed.
      onPress={press}
      disabled={disabled || busy}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      android_ripple={plain ? undefined : { color: PRESSED_WASH.android }}
      accessibilityRole={ROLE[trail] ?? (plain ? undefined : 'button')}
      accessibilityLabel={label ?? `${title}${hint ? `, ${hint}` : ''}${external}`}
      accessibilityState={{ disabled, busy, checked: isSwitch ? value : undefined }}
      style={({ pressed }) => [
        styles.row,
        grouped && LOOK_ROW[grouped.look],
        hung && styles.rowHung,
        grouped?.tall && styles.rowTall,
        // The 72 is the default size's: past it the row grows, and at the accessibility sizes keeps the flat row's 8.
        grouped?.tall && !large && styles.rowTallSnug,
        stacked && styles.stacked,
        // Android's live press is the ripple; the wash stands in for it only in the gallery.
        ((pressed && !plain && Platform.OS !== 'android') || previewState === 'pressed') && {
          backgroundColor: PRESSED_WASH[Platform.OS === 'android' ? 'android' : 'ios'],
        },
      ]}
    >
      {leading ??
        (icon ? (
          <View testID={testID && `${testID}-glyph`} style={[look === 'flat' && styles.glyphFlat, level]}>
            <Icon name={icon} size={ICON.control} color={destructive ? COLOR.destructive : quietGlyph ? COLOR.textTertiary : COLOR.textSecondary} />
          </View>
        ) : null)}
      {beside ? (
        <View testID={testID && `${testID}-body`} style={styles.body}>
          {words}
          {extra}
        </View>
      ) : (
        <>
          {words}
          {extra}
        </>
      )}
      {busy && !isSwitch ? <Spinner testID={testID && `${testID}-spinner`} size={18} /> : null}
      {isSwitch ? (
        // The spinner and the switch are one trail, so stacked they stay side by side under the text.
        <View testID={testID && `${testID}-trail`} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.trail}>
          {busy ? <Spinner testID={testID && `${testID}-spinner`} size={18} /> : null}
          <Toggle value={value} disabled={busy} pressed={down || previewState === 'pressed'} testID={testID && `${testID}-toggle`} />
        </View>
      ) : null}
      {trail === 'chevron' || trail === 'external' ? (
        <View testID={testID && `${testID}-arrow`} style={[look === 'flat' && styles.glyphFlat, level]}>
          <Icon
            name={trail === 'chevron' ? 'chevron-right' : 'external-link'}
            size={smallTrail ? ICON.inline : ICON.control}
            color={contrast ? COLOR.textPrimary : smallTrail ? COLOR.textTertiary : COLOR.textSecondary}
          />
        </View>
      ) : null}
      {focused || previewState === 'focused' ? (
        <View testID={testID && `${testID}-focus`} pointerEvents="none" style={styles.focus} />
      ) : null}
    </Pressable>
    </Animated.View>
  )
}

/**
 * Settings rows under a section label (D-070), in sentence case as written: `sectionLabel` 14/20 at 500. `flat` (mock-up 07):
 * no card, the rows on the page with the screen's gutter as their inset, a full-width 0.08 divider under each. `list` (19): a
 * 10% line above and below and 10% dividers between the rows, inset to the text. `card` (20): a 10% outline at radius 16,
 * 10% dividers between the rows. `single` (20): a 10% line above and below its one row. The Danger zone (mock-up 34, decided per advisor): flat rows, the label and glyph in red, no
 * outline. Increase Contrast: the lines at 50%, the label white.
 */
export function SettingsGroup({
  title,
  children,
  danger = false,
  switches = false,
  look = 'flat',
  tall = false,
  ruledAbove = false,
  testID,
}: {
  title?: string
  children: ReactNode
  /** The Danger zone: the label in the destructive red, and 24 pt more room above it. Its rows say `destructive`. */
  danger?: boolean
  /** The group holds a switch row drawn by another component (OffersFromPlacesRow), which `isSwitchCard` cannot see. */
  switches?: boolean
  /** How the rows are drawn; the Danger zone is always `flat`. */
  look?: SettingsLook
  /** `flat` rows at 72 rather than 64 (mock-up 08's "Tell me about", mock-up 10). */
  tall?: boolean
  /** `flat`: a line above the first row too (mock-ups 08's last row and 10; 07 draws none). */
  ruledAbove?: boolean
  testID?: string
}) {
  const bold = useBoldText()
  const contrast = useIncreaseContrast()
  const drawn: SettingsLook = danger ? 'flat' : look
  const rows = Children.toArray(children)
  // A flat group rules under every row, the last too; a list or card closes on its own edge.
  const ruled = (i: number) => drawn === 'flat' || i < rows.length - 1
  const line = contrast ? MATERIAL.hairlineIncreaseContrast : drawn === 'flat' ? COLOR.divider : COLOR.hairline
  return (
    <View testID={testID} style={danger && styles.dangerRoom}>
      {title ? (
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={MAX_FONT_SCALE.sectionLabel}
          style={[font('sectionLabel', bold), styles.label, danger && styles.labelDanger, contrast && !danger && styles.labelContrast]}
        >
          {title}
        </Text>
      ) : null}
      <View testID={testID && `${testID}-card`} style={drawn === 'flat' ? undefined : [LOOK_GROUP[drawn], contrast && { borderColor: MATERIAL.hairlineIncreaseContrast }]}>
        <SwitchCardContext.Provider value={isSwitchCard(children, switches)}>
          <GroupedContext.Provider value={{ look: drawn, tall }}>
            {ruledAbove && drawn === 'flat' ? (
              <View testID={testID && `${testID}-line-above`} accessibilityElementsHidden style={[styles.divider, styles.lineAbove, { backgroundColor: line }]} />
            ) : null}
            {rows.map((row, i) => (
              // `toArray` keys each row, so a row's focus and rollback state stay with it when rows come and go.
              <Fragment key={isValidElement(row) ? row.key : i}>
                {row}
                {ruled(i) ? (
                  <View
                    testID={testID && `${testID}-divider`}
                    accessibilityElementsHidden
                    style={[styles.divider, { backgroundColor: line }, drawn === 'list' && styles.dividerList]}
                  />
                ) : null}
              </Fragment>
            ))}
          </GroupedContext.Provider>
        </SwitchCardContext.Provider>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.lg,
    padding: SPACE.lg,
    minHeight: ROW_MIN_HEIGHT,
  },
  // Flat (mock-up 07): 64 tall, 8 above and below and then its line, no side padding (the screen's gutter), 12 to the text.
  rowFlat: { minHeight: SIZE.rowTall, paddingVertical: SPACE.sm, paddingBottom: SPACE.sm + LINE, paddingHorizontal: 0, gap: SPACE.md },
  rowTall: { minHeight: SIZE.rowTwoLine },
  // 4 above and below, so a title and a two-line hint (24 + 40) are the 72 itself (mock-up 08).
  rowTallSnug: { paddingVertical: SPACE.xs, paddingBottom: SPACE.xs },
  // List (mock-up 19): 56 tall, no side padding, the glyph on the edge and 16 to the text (text at 36).
  rowList: { minHeight: SIZE.row, paddingVertical: SPACE.sm, paddingHorizontal: 0, gap: SPACE.lg },
  // Card (mock-up 20): 48 tall, 16 in, 12 to the text.
  rowCard: { minHeight: SIZE.control, paddingVertical: SPACE.sm, paddingHorizontal: SPACE.lg, gap: SPACE.md },
  // A list row with a hint (mock-up 19's Grievances): 16 above and below, everything from its first line.
  rowHung: { alignItems: 'flex-start', paddingVertical: SPACE.lg },
  // Single (mock-up 20's Help center): 78 with its two lines of text and the rules above and below.
  rowSingle: { minHeight: SIZE.row, paddingVertical: SPACE.lg, paddingHorizontal: 0, gap: SPACE.md },
  // 2 either side of a 20 pt glyph, the leading one and the arrow (mock-up 07 flow.css:16-17): the text at gutter + 36.
  glyphFlat: { marginHorizontal: SPACE.xxs },
  /** Stacked: a column at the card's width, everything from its leading edge. */
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: SPACE.md },
  text: { flex: 1, minWidth: 0, gap: SPACE.xxs },
  /** No `flex: 1` in a column of auto height: its zero basis would collapse the text. */
  textStacked: { alignSelf: 'stretch', gap: SPACE.xxs },
  // In a group the hint sits straight under the title (mock-ups 07, 08, 10).
  textGrouped: { gap: 0 },
  textHung: { gap: SPACE.xs },
  trail: { flexDirection: 'row', alignItems: 'center', gap: SPACE.lg },
  accessory: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, flexShrink: 1 },
  /** The text and its accessory: a row that wraps, so the accessory goes under the text rather than squeeze it (RC drive 3, "Make / a / crew"). */
  body: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: SPACE.lg, rowGap: SPACE.xxs },
  textBeside: { flexGrow: 1, flexShrink: 1, minWidth: 0, gap: SPACE.xxs },
  focus: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: RADIUS.rowInCard, borderWidth: SPACE.xxs, borderColor: COLOR.focusRing },
  label: { color: COLOR.textTertiary, paddingTop: SPACE.xl, paddingBottom: SPACE.sm },
  labelContrast: { color: COLOR.textPrimary },
  labelDanger: { color: COLOR.destructive },
  dangerRoom: { marginTop: SPACE.xl },
  // Drawn over the row's last point, as the mock-ups' border is inside its row: a 64 pt row is 64 with its line.
  divider: { height: LINE, marginTop: -LINE },
  // Over the first row's first point, for the same reason (mock-up 10's first row is 72 with both its lines).
  lineAbove: { marginTop: 0, marginBottom: -LINE },
  // Inset to the text: the 20 pt glyph and its 16.
  dividerList: { marginLeft: ICON.control + SPACE.lg },
  groupList: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLOR.hairline },
  groupCard: { borderWidth: 1, borderColor: COLOR.hairline, borderRadius: RADIUS.card, overflow: 'hidden' },
})

const LOOK_ROW = { flat: styles.rowFlat, list: styles.rowList, card: styles.rowCard, single: styles.rowSingle } as const
const LOOK_GROUP = { list: styles.groupList, card: styles.groupCard, single: styles.groupList } as const
