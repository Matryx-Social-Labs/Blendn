import { useState } from 'react'
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { type IconName } from '../ui/Icon'
import { Material } from '../ui/Material'
import { BAR_BOTTOM, barTop } from '../../lib/barGeometry'
import { COLOR, FONT_FAMILY, MATERIAL, MAX_FONT_SCALE, SIZE, SPACE, TYPE } from '../../lib/design/tokens'
import { Button } from './Button'
import { IconButton } from './IconButton'
import { Title } from './Title'
import { CONTROL_FONT_CAP, font, useBoldText, useIncreaseContrast, useLargeText } from './shared'

/** The large bar's Save (mock-up 09): 72 × 40. */
const SAVE_MIN_WIDTH = 72

/** rest: no bar, straight on the body · scrolled: the bar glass behind · condensed: a 17 pt centred title. */
export type TopBarState = 'rest' | 'scrolled' | 'condensed'

export type TopBarProps = {
  /** Omitted on a screen that draws only its circle (Event preferences: the ✕, no heading). */
  title?: string
  /** A line under the title ("4 people · 2 here now", "60 waiting"): a leading count is set in Geist Mono. */
  sub?: string
  /** The sub's lines: two by default; one where the board ellipsizes it (the Lobby's event, L-A). */
  subLines?: 1 | 2
  /** The screen decides from its scroll offset. */
  state?: TopBarState
  /**
   * Header mode B (D-070, mock-ups 06–10): a 40 pt row (a bare chevron, bare actions, a 40 pt Save), and the title large
   * (28/36) under it, left-aligned. Without it, mode A (mock-ups 11–21): the hairline circle and the title in `heading` beside it.
   */
  large?: boolean
  onBack: () => void
  /** The leading circle is a ✕ named Close, for a screen presented as a modal (Flow 3 `prefs`, Flow 12 `page`), not a back arrow. */
  close?: boolean
  /** Circles on the right, bare glyphs in mode B, named by what they do. */
  actions?: readonly { icon: IconName; label: string; onPress: () => void }[]
  /**
   * Where you are in a short run of steps ("2 of 3", Rate: the night, then each person): Geist Mono 13/20, `textSecondary`,
   * centred in the circle row (Flow 4 `rate`, `.pg3`). Read as "Step 2 of 3". It is the type's cap that holds the bar's
   * height, as the title's does.
   */
  progress?: string
  /** The Save pill: `H.primary` on press-in; `H.success` is the screen's, when the save lands. */
  save?: { onPress: () => void; saving?: boolean; disabled?: boolean }
  testID?: string
}

/**
 * The pushed screen's header (guidelines/components/TopBar.html, D-070 patterns A and B): at rest no
 * bar, 24 in, the hairline back circle (44 iOS · 48 Android, chevron · arrow) and the
 * title in `heading` beside it, straight on the body (A); or the bare chevron and the large title under it (B). Scrolled, the bar glass
 * sits behind; further, the title condenses to 17 pt centred. Tab roots use
 * their display title, never this.
 *
 * The bar is mounted, not faded in: glass never fades (§5.2 rule 6, as the P0
 * toast and sheet), so Reduce Motion has nothing to change. Back is silent;
 * Save plays `H.primary`. The title caps at 1.3× in the fixed bar and
 * truncates; the sub line stops at the meta cap in two lines, so at AX XXXL it
 * never runs down over the content (B-R4, C4). Reduce Transparency: the solid bar
 * (through <Material>). Increase Contrast: the 50% hairline under the bar
 * (the circles draw their own).
 *
 * Save is as tall as the row: 44 / 48 in mode A, the 40 pt `pill` in mode B.
 */
export function TopBar({ title, sub, subLines = 2, state = 'rest', large: largeTitle = false, onBack, close = false, actions = [], progress, save, testID }: TopBarProps) {
  const android = Platform.OS === 'android'
  const insets = useSafeAreaInsets()
  const bold = useBoldText()
  const contrast = useIncreaseContrast()
  const circle = android ? SIZE.circleButtonAndroid : SIZE.circleButton
  const rowHeight = largeTitle ? SIZE.circleButtonSm : circle
  const condensed = state === 'condensed'
  // The circle row starts at the safe-area top, as every frame draws it (`lib/barGeometry`).
  const top = barTop(insets.top)
  // The condensed title is centred, so it keeps clear of the wider side on both: the back circle, or the actions and Save.
  const [rightWidth, setRightWidth] = useState(0)
  const inset = SPACE.xl + Math.max(circle, rightWidth) + SPACE.md
  // At the large sizes the title and its sub outgrow the circle: the circle sits level with the title line, not
  // mid-block (SCRUM-1059 A). The title is capped, so its line is the heading's at most 1.3×.
  const { fontScale } = useWindowDimensions()
  const large = useLargeText()
  const titleLine = TYPE.heading.lineHeight * Math.min(fontScale, CONTROL_FONT_CAP)
  const levelWithTitle = large && !largeTitle ? { paddingTop: Math.max(0, (circle - titleLine) / 2) } : null
  const titles =
    condensed || !title ? null : (
      <>
        {largeTitle ? (
          // The title role is <Title>'s alone (SCRUM-1041): it shrinks a word that will not fit rather than split it.
          <Title accessibilityRole="header" style={styles.ink} maxFontSizeMultiplier={CONTROL_FONT_CAP} numberOfLines={2}>
            {title}
          </Title>
        ) : (
          <Text accessibilityRole="header" style={[font('heading', bold, undefined, CONTROL_FONT_CAP), styles.ink]} maxFontSizeMultiplier={CONTROL_FONT_CAP} numberOfLines={1}>
            {title}
          </Text>
        )}
        {sub ? <SubLine text={sub} bold={bold} lines={subLines} /> : null}
      </>
    )
  const backIcon = close ? 'x' : android ? 'arrow-left' : 'chevron-left'
  const backLabel = close ? 'Close' : 'Back'

  return (
    <View testID={testID} style={[styles.header, { paddingTop: top }, !condensed && styles.roomBelow]}>
      {state !== 'rest' ? (
        <View testID={testID && `${testID}-bar`} pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Material role="bar" style={StyleSheet.absoluteFill} />
          {contrast ? <View testID={testID && `${testID}-bar-contrast`} style={styles.contrast} /> : null}
        </View>
      ) : null}
      <View testID={testID && `${testID}-row`} style={[styles.row, { minHeight: rowHeight }, large && styles.rowTop]}>
        {largeTitle ? (
          <View testID={testID && `${testID}-back-box`} style={styles.bareBack}>
            <IconButton tier="bare" size="sm" icon={backIcon} accessibilityLabel={backLabel} onPress={onBack} testID={testID && `${testID}-back`} />
          </View>
        ) : (
          <IconButton icon={backIcon} accessibilityLabel={backLabel} onPress={onBack} testID={testID && `${testID}-back`} />
        )}
        <View testID={testID && `${testID}-titles`} style={[styles.titles, levelWithTitle]}>
          {largeTitle ? null : titles}
        </View>
        <View testID={testID && `${testID}-right`} onLayout={(e) => setRightWidth(e.nativeEvent.layout.width)} style={[styles.right, largeTitle && !save && styles.bareRight]}>
          {actions.map((a) => (
            <IconButton key={a.label} tier={largeTitle ? 'bare' : 'control'} size={largeTitle ? 'sm' : 'md'} icon={a.icon} accessibilityLabel={a.label} onPress={a.onPress} />
          ))}
          {save ? (
            <Button
              label="Save"
              size={largeTitle ? 'pill' : android ? 'md' : 'raised'}
              onPress={save.onPress}
              loading={save.saving}
              disabled={save.disabled}
              style={largeTitle && styles.save}
            />
          ) : null}
        </View>
      </View>
      {largeTitle && titles ? (
        <View testID={testID && `${testID}-large`} style={styles.large}>
          {titles}
        </View>
      ) : null}
      {progress ? (
        <View pointerEvents="none" style={[styles.condensed, styles.pagerRow, { top, height: rowHeight, left: inset, right: inset }]}>
          <Text
            testID={testID && `${testID}-progress`}
            accessibilityLabel={`Step ${progress}`}
            maxFontSizeMultiplier={CONTROL_FONT_CAP}
            style={[font('note', bold, FONT_FAMILY.mono[500]), styles.sub, styles.centre, styles.pager]}
          >
            {progress}
          </Text>
        </View>
      ) : null}
      {condensed && title ? (
        <View testID={testID && `${testID}-condensed`} pointerEvents="none" style={[styles.condensed, { top, height: rowHeight, left: inset, right: inset }]}>
          <Text
            accessibilityRole="header"
            style={[font('bodyStrong', bold, FONT_FAMILY.brand[500]), styles.ink, styles.centre]}
            maxFontSizeMultiplier={CONTROL_FONT_CAP}
            numberOfLines={1}
          >
            {title}
          </Text>
        </View>
      ) : null}
    </View>
  )
}

/** A leading count ("60", "1,002"): the number in Geist Mono, the words after it in the sans. A whole word only, so an event title like "90s Night" stays in the sans. */
const LEADING_COUNT = /^[\d,]+(?=\s|$)/

function SubLine({ text, bold, lines }: { text: string; bold: boolean; lines: 1 | 2 }) {
  const count = LEADING_COUNT.exec(text)?.[0]
  return (
    <Text numberOfLines={lines} maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.sub]}>
      {count ? <Text style={[font('meta', bold, FONT_FAMILY.mono[500]), styles.tabular]}>{count}</Text> : null}
      {count ? text.slice(count.length) : text}
    </Text>
  )
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: SPACE.xl },
  roomBelow: { paddingBottom: BAR_BOTTOM },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
  rowTop: { alignItems: 'flex-start' },
  titles: { flex: 1, minWidth: 0 },
  // The 40 pt box is 8 wider than its 24 glyph each side: pulled back 8, the chevron sits on the title's edge (mock-ups 06–10).
  bareBack: { marginLeft: -SPACE.sm },
  bareRight: { marginRight: -SPACE.sm },
  save: { minWidth: SAVE_MIN_WIDTH },
  large: { marginTop: SPACE.sm },
  ink: { color: COLOR.textPrimary },
  sub: { color: COLOR.textSecondary },
  tabular: { fontVariant: ['tabular-nums'] },
  right: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  condensed: { position: 'absolute', justifyContent: 'center' },
  centre: { textAlign: 'center' },
  // design-exception: the board's pager is Geist Mono 13/20 (`.pg3`): `note`'s 13 in mono, on meta's 20 line
  pager: { lineHeight: TYPE.meta.lineHeight },
  pagerRow: { alignItems: 'center' },
  contrast: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, backgroundColor: MATERIAL.hairlineIncreaseContrast },
})
