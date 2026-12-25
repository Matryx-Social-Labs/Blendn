import { useEffect, useState, type ReactNode } from 'react'
import { Platform, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'

import ScalePress from '../motion/ScalePress'
import { Glyph } from '../ui/Glyph'
import { Icon, type IconName } from '../ui/Icon'
import { COLOR, DURATION, EASING, FONT_FAMILY, ICON, MATERIAL, PRESS, RADIUS, SIZE, SPACE, SPRING, type TYPE } from '../../lib/design/tokens'
import { H } from '../../lib/haptics'
import { useReducedMotion } from '../../lib/motion'
import { OPACITY, tint } from '../../lib/theme'
import { DashedFrame } from './DashedFrame'
import { monoCaption } from './MonoFamily'
import { CONTROL_FONT_CAP, focusRing, font, minTarget, PRESSED_WASH, useBoldText, useIncreaseContrast } from './shared'

/** `outline`: clear, with a 1 pt edge at 22% white (A31: crew tags, overlap labels). */
const OUTLINE_EDGE = {
  borderWidth: 1,
  borderColor: tint(COLOR.textPrimary, 0.22),
} as const

/**
 * A selected chip is a solid light fill under ink type (D-070): it crosses over `quick` on the gentle curve, as a CSS
 * transition (Reanimated 4), the way `CountTicks` does: interruptible, off the JS thread, never played on mount. A colour
 * change is not movement, so Reduce Motion keeps it. The label's ink steps at t0 (text colour does not cross-fade cleanly).
 */
const CURVE = `cubic-bezier(${EASING.gentle.join(', ')})`
// ScalePress is a Reanimated Pressable, so the transition applies; its style prop is typed as a plain ViewStyle.
// The dim at a cap crosses on the same beat (opacity rides the fill's transition).
export const FILL = {
  transition: `background-color ${DURATION.quick}ms ${CURVE}, opacity ${DURATION.quick}ms ${CURVE}`,
} as unknown as ViewStyle
const EDGE_FADE = {
  transition: `opacity ${DURATION.quick}ms ${CURVE}`,
} as unknown as ViewStyle
/** The + → ✓ slot: the plus fades out as the check fades in and draws itself (`Glyph`); the slot never changes width. */
const SLOT_FADE = {
  transition: `opacity ${DURATION.quick}ms ${CURVE}`,
} as unknown as ViewStyle

const CHEVRON_OPEN_DEG = 180

/** The fold chip's chevron: one `chevron-down` that turns over on `SPRING.snap` as the fold opens (Reduce Motion: it turns at once). */
function MoreChevron({ expanded, testID }: { expanded: boolean; testID?: string }) {
  const reduceMotion = useReducedMotion()
  const turn = useSharedValue(expanded ? CHEVRON_OPEN_DEG : 0)
  useEffect(() => {
    const to = expanded ? CHEVRON_OPEN_DEG : 0
    turn.set(reduceMotion ? to : withSpring(to, SPRING.snap))
  }, [expanded, reduceMotion, turn])
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }))
  return (
    <Animated.View testID={testID} style={style}>
      <Icon name="chevron-down" size={ICON.inline} color={COLOR.textSecondary} />
    </Animated.View>
  )
}

export type ChipVariant = 'default' | 'outline' | 'dashed'
/**
 * `lg`: the 44 pt capsule in body, for a set that is the screen's one question (onboarding's interests, direction A).
 * `header`: the 36 pt capsule of a header row (the Pulse's chips and city chip, board `.qc` / `.cc`).
 * `cell`: one of a grid (Support's topics, mock 20): 48 tall, as wide as its cell, the label centred. Use it through a ChipSet.
 */
export type ChipSize = 'md' | 'lg' | 'header' | 'cell'
/** `single` picks one of a set; `multi` is pick-any and draws the + / ✓ slot. */
export type ChipSelection = 'single' | 'multi'

/** Mock 24's interest chip is 40 tall: between the 36 header chip and the 44 target, and no size token holds it. */
const CHIP_LG = 40

type Look = {
  height: number
  /** The type role off and on (mock 37 steps a filter's label to 500 when it is chosen). */
  role: keyof typeof TYPE
  weightOn: 400 | 500
  edge: string
  /** The selected fill. */
  on: string
}

/**
 * The four chips the mock-ups draw (D-070). All are 12-radius, clear, with a 1 pt edge, and fill solid light when chosen,
 * the type going ink. `md`: mock 37's filter (36, 0 12, 14/400 → 500, a 16% edge, white on). `lg`: mock 24's interest (40,
 * 0 16 0 12 beside a glyph, 15/500, a 16% edge, white on). `header`: mock 02's pill (36, 0 12, 14/500, a 10% edge, #F4F1F0 on).
 * `cell`: mock 20's topic (48, 15/500, a 16% edge, white on).
 */
const LOOK: Record<ChipSize, Look> = {
  md: { height: SIZE.tagHeader, role: 'meta', weightOn: 500, edge: COLOR.hairlineStrong, on: COLOR.textPrimary },
  lg: { height: CHIP_LG, role: 'control', weightOn: 500, edge: COLOR.hairlineStrong, on: COLOR.textPrimary },
  header: { height: SIZE.tagHeader, role: 'meta', weightOn: 500, edge: COLOR.hairline, on: COLOR.lightFill },
  cell: { height: SIZE.control, role: 'control', weightOn: 500, edge: COLOR.hairlineStrong, on: COLOR.textPrimary },
}

export type ChipProps = {
  label: string
  /** On: the solid light fill under ink type (mock 24, 37). */
  selected?: boolean
  /** A pick: toggles. `H.select` plays first. */
  onPress?: () => void
  /** A filter: the chip carries × and removes itself. `H.select` plays first. */
  onRemove?: () => void
  /** A 16 pt glyph before the label (in a `multi` chip it is the slot's off glyph, instead of the plus). */
  icon?: IconName
  /**
   * A picture before the label in place of the glyph ("With {crew}": the crew's emblem). A `multi` chip with one draws its
   * check after the label, as board crews/04 A2 does ("[emblem] With Nebula ✓").
   */
  lead?: ReactNode
  /** `multi`: a 16 pt slot that is + off and ✓ on, so the chip never changes width (Chip.html, the sweep). */
  selection?: ChipSelection
  /** After the label: a count in Geist Mono. */
  count?: number | string
  /** The fold chip of a ChipSet ("+18 more" / "Show fewer"): a chevron after the label, never selected. */
  kind?: 'more'
  /** With `kind="more"`: the fold is open. */
  expanded?: boolean
  /** The set's cap is reached: 45%, the tap does nothing and plays nothing. Never hidden. */
  dimmed?: boolean
  /** Why it's dimmed, read as the hint ("Up to 10"). */
  capHint?: string
  disabled?: boolean
  /** A read-only interest you share: a 1 pt white outline, no colour, never counted. */
  shared?: boolean
  /**
   * `outline`: no fill, a 1 pt edge at 22% white; read-only labels on a card (A31). `dashed`: no fill, the DashedFrame
   * edge; something offered, not yet yours (a crew's hashtag ideas, board crews/tags/01 A).
   */
  variant?: ChipVariant
  size?: ChipSize
  /** Read-only only: what it is read as, when that is more than the label ("Jazz, shared"). */
  accessibilityLabel?: string
  /**
   * `2`: a long label takes a second line in a chip that grows, rather than be cut ("Sales & Business Development" at
   * 360 dp and 1.3). For chips in a wrapping set (ChipSet); a chip in a fixed row (a header's city) keeps one line.
   */
  lines?: 1 | 2
  /** The design gallery only: draws a transient state with no finger or keyboard. */
  previewState?: 'pressed' | 'focused'
  /** A picker's chip (the Pulse's city, board `.cc`): a chevron after the label, saying it opens a choice. */
  chevron?: boolean
  testID?: string
}

/**
 * The chip (D-070, mocks 24, 37 and 02): a 12-radius chip for every pick-from-a-set. Off is clear with a 1 pt edge and a
 * tertiary glyph; on fills solid light, the edge fading out under it, and the label and glyph go ink. A cap dims the rest;
 * as a filter it carries ×.
 *
 * `H.select` on every change of state (on, off, × removed); none on a dimmed
 * chip. iOS presses scale 0.97; Android ripples at 12% white. The label caps at 1.3×; the target reaches
 * 44 / 48 with slop. Increase Contrast: the off edge at 1 pt, 50%.
 *
 * With neither `onPress` nor `onRemove` it is read-only: see `InterestChip`.
 */
export function Chip({
  label,
  selected: selectedProp = false,
  onPress,
  onRemove,
  icon,
  lead,
  selection = 'single',
  count,
  kind,
  expanded = false,
  dimmed = false,
  capHint,
  disabled = false,
  shared = false,
  variant = 'default',
  size = 'md',
  accessibilityLabel,
  lines = 1,
  previewState,
  chevron = false,
  testID,
}: ChipProps) {
  const more = kind === 'more'
  const selected = !more && selectedProp
  const multi = selection === 'multi' && !more
  const look = LOOK[size]
  const android = Platform.OS === 'android'
  const bold = useBoldText()
  const contrast = useIncreaseContrast()
  const [focused, setFocused] = useState(false)
  const act = onRemove ?? onPress
  const pressed = previewState === 'pressed'
  const lit = selected && !shared
  const ink = lit ? COLOR.ink : COLOR.textPrimary
  const glyphTone = lit ? COLOR.ink : COLOR.textTertiary
  const radius = RADIUS.control
  const slop = Math.max(0, minTarget() - look.height) / 2
  const cell = size === 'cell'
  const lead0 = !!lead || multi || !!icon

  // The edge the chip has when it is off; a selected chip keeps it drawn at 0 opacity, so it fades out as the fill comes in.
  const edge = shared
    ? { borderWidth: 1, borderColor: COLOR.textPrimary }
    : contrast
      ? { borderWidth: 1, borderColor: MATERIAL.hairlineIncreaseContrast }
      : variant === 'dashed'
        ? null
        : variant === 'outline'
          ? OUTLINE_EDGE
          : { borderWidth: 1, borderColor: look.edge }

  // The + → ✓ slot of a multi chip: before the label, or after it when a `lead` picture leads.
  const slot = multi ? (
    <View testID={testID && `${testID}-slot`} style={styles.slot16}>
      <Animated.View style={[styles.stack, { opacity: selected ? 0 : 1 }, SLOT_FADE]}>
        <Icon name={icon ?? 'plus'} size={ICON.inline} color={COLOR.textTertiary} />
      </Animated.View>
      <Animated.View
        testID={testID && `${testID}-check`}
        style={[styles.stack, { opacity: selected ? 1 : 0 }, SLOT_FADE]}
      >
        <Glyph name="check" size={ICON.inline} color={COLOR.ink} play={selected} testID={testID && `${testID}-check-glyph`} />
      </Animated.View>
    </View>
  ) : null

  const body = (
    <>
      {/* Android's live press is the ripple; the wash stands in for it only in the gallery. */}
      {previewState === 'pressed' && android ? <View style={[StyleSheet.absoluteFill, styles.wash]} /> : null}
      {lead ?? null}
      {multi && !lead ? slot : null}
      {!multi && !lead && icon ? <Glyph name={icon} size={ICON.inline} color={glyphTone} active={selected} play={selected} /> : null}
      <Text
        style={[font(look.role, bold, FONT_FAMILY.brand[lit ? look.weightOn : size === 'md' ? 400 : 500]), styles.label, cell && styles.labelCell, { color: ink }]}
        maxFontSizeMultiplier={CONTROL_FONT_CAP}
        // Past its lines it ends in an ellipsis; it is read whole either way (the label is the accessibility label).
        numberOfLines={lines}
      >
        {label}
      </Text>
      {multi && lead ? slot : null}
      {count !== undefined ? (
        <Text
          testID={testID && `${testID}-count`}
          maxFontSizeMultiplier={CONTROL_FONT_CAP}
          style={[
            monoCaption(bold),
            // Ink on the light fill, as the label is.
            { color: lit ? COLOR.ink : COLOR.textSecondary },
          ]}
        >
          {count}
        </Text>
      ) : null}
      {more || chevron ? <MoreChevron expanded={expanded} testID={testID && `${testID}-chevron`} /> : null}
      {onRemove ? <Icon name="x" size={ICON.inline} color={ink} /> : null}
      {variant === 'dashed' && !selected && !contrast ? <DashedFrame radius={radius} testID={testID && `${testID}-dashed`} /> : null}
      <Animated.View
        testID={testID && `${testID}-edge`}
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, edge, { borderRadius: radius, opacity: lit ? 0 : 1 }, EDGE_FADE]}
      />
    </>
  )
  const box = [
    styles.chip,
    { minHeight: look.height, borderRadius: radius, backgroundColor: lit ? look.on : 'transparent' },
    size === 'lg' && (lead0 ? styles.chipLgLed : styles.chipLg),
    size === 'header' && chevron && styles.chipPicker,
    cell && styles.chipCell,
    (dimmed || disabled) && { opacity: OPACITY.disabled },
  ]

  if (!act) {
    return (
      <View testID={testID} accessible accessibilityLabel={accessibilityLabel ?? (shared ? `${label}, shared` : label)} style={box}>
        {body}
      </View>
    )
  }

  return (
    <View style={[styles.slot, cell && styles.fill, pressed && !android ? styles.pressedIos : null]}>
      <ScalePress
        testID={testID}
        onPress={() => {
          H.select()
          act()
        }}
        disabled={dimmed || disabled}
        hitSlop={{ top: slop, bottom: slop, left: 0, right: 0 }}
        pressedScale={android ? 1 : PRESS.scale}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        android_ripple={{ color: PRESSED_WASH.android, foreground: true }}
        accessibilityRole="button"
        accessibilityLabel={onRemove ? (accessibilityLabel ?? `${label}, remove filter`) : (accessibilityLabel ?? (count !== undefined ? `${label}, ${count}` : label))}
        accessibilityHint={dimmed ? capHint : undefined}
        accessibilityState={{
          selected: onRemove || more ? undefined : selected,
          expanded: more ? expanded : undefined,
          disabled: dimmed || disabled,
        }}
        // Kept under Reduce Motion: a colour change is not movement (animate-expo §9). A read-only chip never changes.
        style={[box, FILL]}
      >
        {body}
      </ScalePress>
      {focused || previewState === 'focused'
        ? focusRing(RADIUS.control).map((ring, i) => (
            <View key={i} testID={i ? undefined : testID && `${testID}-focus`} pointerEvents="none" style={ring} />
          ))
        : null}
    </View>
  )
}

/** A chip read-only on a profile (DESIGN-BRIEF §12 Profile); `shared` outlines an interest you have too. */
export function InterestChip({ label, shared, testID }: { label: string; shared?: boolean; testID?: string }) {
  return <Chip label={label} shared={shared} testID={testID} />
}

const styles = StyleSheet.create({
  slot: { alignSelf: 'flex-start', maxWidth: '100%' },
  // As wide as its cell, and as tall as a neighbour whose label takes a second line.
  fill: { alignSelf: 'stretch', flexGrow: 1 },
  slot16: { width: ICON.inline, height: ICON.inline },
  stack: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: ICON.inline,
    height: ICON.inline,
  },
  label: { flexShrink: 1 },
  labelCell: { textAlign: 'center' },
  pressedIos: { transform: [{ scale: PRESS.scale }] },
  chip: {
    // The height is a minimum (LOOK): a two-line label (`lines`) grows it (shared.ts: a height is a minimum).
    paddingVertical: SPACE.xs,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: SPACE.sm,
    paddingHorizontal: SPACE.md,
    overflow: 'hidden',
  },
  // Mock 24: 16 either side, 12 before a leading glyph.
  chipLg: { paddingHorizontal: SPACE.lg },
  chipLgLed: { paddingLeft: SPACE.md, paddingRight: SPACE.lg },
  // Mock 02's city pill (`.bl-city`): 8 either side, 4 between its parts.
  chipPicker: { paddingHorizontal: SPACE.sm, gap: SPACE.xs },
  chipCell: { alignSelf: 'stretch', flexGrow: 1, justifyContent: 'center' },
  wash: { backgroundColor: PRESSED_WASH.android },
})
