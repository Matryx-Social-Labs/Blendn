import { useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { COLOR, FONT_FAMILY, MAX_FONT_SCALE, RADIUS, SPACE, TYPE } from '../../lib/design/tokens'
import { OPACITY } from '../../lib/theme'
import { PresenceDot } from './MonoFamily'
import { CONTROL_FONT_CAP, focusRing, font, minTarget, useBoldText, useLargeText, useSelection } from './shared'
import { compactCount } from '../../lib/format'

/** The lit count's capsule, as `Badge` at size 22. */
const CAPSULE = 22

/** `accessibilityLabel` only when the words on screen are not enough alone ("See all" says how many); it starts with the label. */
export type SectionAction = { label: string; onPress: () => void; busy?: boolean; accessibilityLabel?: string }

/** On screen a count in thousands is compact ("1.2k"), so it never wraps the header; heard, it is whole ("1,204"). */
const grouped = (n: number, floor = false) => `${n.toLocaleString('en-US')}${floor ? '+' : ''}`
const shown = (n: number, floor = false) => `${compactCount(n)}${floor ? '+' : ''}`

/**
 * How every section inside a screen starts (guidelines/components/SectionHeader.html):
 * the heading at 20, an optional count (the number alone, Satoshi 14 at textTertiary, 8 after the title),
 * and at the right a text action in 500 14 at textSecondary ("See all", "Edit") or a
 * built slot (`right`, a small control that carries its own haptic). An
 * optional caption in meta under it.
 *
 * The count and the action are as mock-ups 05, 28, 35 and 36 draw them (D-070), for every caller. The action
 * is silent (a push). A long title truncates before the action wraps.
 *
 * Screen reader: a heading "{title}, {N}", then the action as its own button.
 *
 * `countStyle="lit"` (a screen's own list, in its world): the count is a 22 pt capsule in the hue's fill with its 1 pt edge, the
 * number white in Geist Mono 700 12/16, `Badge`'s geometry. The reader still hears "{title}, {N}".
 *
 * `variant="label"` (D-070, the mock-ups' `ul-label` on 03, 04, 06, 07, 08, 10): a list's quiet label, `sectionLabel` 14/20 at
 * 500 in textTertiary, 24 above and 8 below, its count in the same type. Sentence case, as written.
 */
export function SectionHeader({
  title,
  count,
  more = false,
  countStyle = 'plain',
  action,
  live = false,
  caption,
  right,
  variant = 'heading',
  testID,
}: {
  title: string
  /** `heading`: the 20 pt section title. `label`: the quiet 14 pt list label. */
  variant?: 'heading' | 'label'
  count?: number
  /** The count is a floor (a full page was counted): it prints "N+" and is spoken the same (BAR-10). */
  more?: boolean
  /** `plain`: the number in textTertiary. `lit`: a capsule in the screen's hue (`HueProvider`). */
  countStyle?: 'plain' | 'lit'
  action?: SectionAction
  /** The live dot before the title ("Live now"). */
  live?: boolean
  caption?: string
  right?: ReactNode
  testID?: string
}) {
  const bold = useBoldText()
  const largeText = useLargeText()
  const sel = useSelection()
  const [focused, setFocused] = useState(false)
  const slop = (minTarget() - TYPE.meta.lineHeight) / 2
  const heading = count == null ? title : `${title}, ${grouped(count, more)}`
  const label = variant === 'label'
  const role = label ? 'sectionLabel' : 'heading'
  const cap = MAX_FONT_SCALE[role]

  return (
    <View testID={testID && `${testID}-block`} style={[styles.block, label && styles.labelBlock]}>
      <View testID={testID} style={[styles.row, { alignItems: right ? 'center' : 'baseline' }]}>
        <View accessible accessibilityRole="header" accessibilityLabel={heading} style={styles.left}>
          {live ? (
            <View style={styles.dot}>
              <PresenceDot kind="live" testID={testID && `${testID}-live`} />
            </View>
          ) : null}
          {/* A heading stops at its cap and, at the accessibility sizes, wraps in full ("Finish your pro…" at AX XXXL, D2). */}
          <Text numberOfLines={largeText ? undefined : 2} maxFontSizeMultiplier={cap} style={[font(role, bold), styles.title, label && styles.labelInk]}>
            {title}
          </Text>
          {count != null && countStyle === 'lit' ? (
            <View testID={testID && `${testID}-count`} style={[styles.capsule, { backgroundColor: sel.fill, borderColor: sel.edge }]}>
              <Text style={[font('caption', bold, FONT_FAMILY.mono[700]), styles.capsuleText, styles.tabular]} maxFontSizeMultiplier={CONTROL_FONT_CAP}>
                {shown(count, more)}
              </Text>
            </View>
          ) : count != null && label ? (
            <>
              <Text maxFontSizeMultiplier={cap} style={[font(role, bold), styles.labelInk]}>·</Text>
              <Text maxFontSizeMultiplier={cap} style={[font(role, bold), styles.labelInk, styles.tabular]}>{shown(count, more)}</Text>
            </>
          ) : count != null ? (
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.labelInk, styles.tabular, styles.count]}>{shown(count, more)}</Text>
          ) : null}
        </View>
        {action || right ? (
          <View style={styles.right}>
            {action ? (
              <View>
                <Pressable
                  testID={testID && `${testID}-action`}
                  onPress={action.onPress}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  disabled={action.busy}
                  hitSlop={{ top: slop, bottom: slop }}
                  accessibilityRole="button"
                  accessibilityLabel={action.accessibilityLabel ?? action.label}
                  accessibilityState={{ disabled: !!action.busy, busy: !!action.busy }}
                  style={[styles.actionBox, { minWidth: minTarget() }, action.busy && styles.busy]}
                >
                  <Text maxFontSizeMultiplier={CONTROL_FONT_CAP} style={[font('meta', bold, FONT_FAMILY.brand[500]), styles.action]}>
                    {action.label}
                  </Text>
                </Pressable>
                {focused
                  ? focusRing(RADIUS.thumb).map((ring, i) => (
                      <View key={i} testID={i ? undefined : testID && `${testID}-action-focus`} pointerEvents="none" style={ring} />
                    ))
                  : null}
              </View>
            ) : null}
            {right}
          </View>
        ) : null}
      </View>
      {caption ? <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.muted]}>{caption}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  block: { gap: SPACE.xs },
  labelBlock: { paddingTop: SPACE.xl, paddingBottom: SPACE.sm },
  labelInk: { color: COLOR.textTertiary },
  // The title is never given up for a slot: when the two do not fit, the slot wraps under it instead.
  row: { flexDirection: 'row', flexWrap: 'wrap', rowGap: SPACE.xs, columnGap: SPACE.md, justifyContent: 'space-between' },
  left: { flexDirection: 'row', alignItems: 'baseline', gap: SPACE.xs, flexShrink: 0, maxWidth: '100%' },
  dot: { alignSelf: 'center', marginRight: SPACE.xs },
  title: { color: COLOR.textPrimary, flexShrink: 0 },
  muted: { color: COLOR.textSecondary },
  tabular: { fontVariant: ['tabular-nums'] },
  // With the row's 4 this is the mock-ups' 8 after the title.
  count: { marginLeft: SPACE.xs },
  /**
   * `Badge`'s 22: a pill that grows with a large count, a 1 pt edge inside it. 6 a side, so one digit (Geist Mono 12, ~7.5 wide)
   * plus the padding and the edge stays inside the 22 and draws a circle; at 8 a side a single digit made a lozenge.
   */
  capsule: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: CAPSULE,
    minWidth: CAPSULE,
    paddingHorizontal: SPACE.xs + SPACE.xxs,
    borderRadius: RADIUS.capsule,
    borderWidth: 1,
  },
  capsuleText: { color: COLOR.textPrimary },
  right: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, flexShrink: 1, minWidth: 0, marginLeft: 'auto' },
  action: { color: COLOR.textSecondary },
  /** A short action ("Edit") still reaches the 44 / 48 width; the label sits at the right edge. */
  actionBox: { alignItems: 'flex-end' },
  busy: { opacity: OPACITY.disabled },
})
