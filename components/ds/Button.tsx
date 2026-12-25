import { useEffect, useState, type ReactNode } from 'react'
import { Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { LinearTransition, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated'

import ScalePress from '../motion/ScalePress'
import { GradientFill } from '../ui/GradientFill'
import { Icon, type IconName } from '../ui/Icon'
import { COLOR, DURATION, EASING, FONT_FAMILY, ICON, MATERIAL, PRESS, RADIUS, SIZE, SPACE, SPRING } from '../../lib/design/tokens'
import { H } from '../../lib/haptics'
import { Logger } from '../../lib/logger'
import { motionTokens, useReducedMotion } from '../../lib/motion'
import { OPACITY } from '../../lib/theme'
import { LIT_RIM, LitFill } from './LitFill'
import { Spinner } from './Loader'
import { RollingNumber } from './RollingNumber'
import { useLabelSwap } from './useLabelSwap'
import {
  CONTROL_FONT_CAP,
  focusRing,
  font,
  IC_HAIRLINE,
  minTarget,
  PRESSED_WASH,
  pourStyles,
  quickTransition,
  SPINNER_GRACE_MS,
  useBoldText,
  useGround,
  useIncreaseContrast,
  type Ground,
} from './shared'

/** `strong` (white) is retired (buttons board C, owner 2026-11-17): a screen's one CTA is `primary`, a sheet's yes is `lit`. */
export type ButtonKind = 'primary' | 'lit' | 'secondary' | 'line' | 'light' | 'tertiary' | 'destructive' | 'danger'
export type ButtonSize = 'lg' | 'md' | 'sm' | 'raised' | 'dock' | 'pill'

/**
 * 52 the screen primary and dock actions · 48 a secondary in a dock · 36 an
 * inline row action · 44 `raised`, a secondary on `surfaceRaised` inside a card
 * (A31: the crew strip's action). Under the 44 / 48 target, slop reaches it.
 */
export const ROW_ACTION_HEIGHT = 36
const RAISED_HEIGHT = 44
/** The board's `.db.sm` (C-A's Post, the photo warning's Use it): 40 tall, 16 in, hugging its label, in the control role at 700. */
const PILL_HEIGHT = 40
const ROW_ACTION_MIN_WIDTH = 72
/** Flow 4's one-line dock (`.dock4 .db`): 52 tall, 22 in, an 18 pt glyph, beside the state it acts on. */
const DOCK_HEIGHT = SIZE.primary
// design-exception: the board's dock button is 22 pt in (`.db` padding 0 22px) and its glyph 18 (`ic(icon,18)`); both off-scale.
const DOCK_PAD = 22
/** The dock button's glyph, 18 pt (`.dock4`): anything drawn in its place keeps this size. */
export const DOCK_GLYPH = 18
/** `md`'s glyph: mock-up 05, the only one that draws a 48 button with an icon (01b item 16). */
const MD_GLYPH = ICON.inline
const HEIGHT: Record<ButtonSize, number> = { lg: SIZE.primary, md: SIZE.control, sm: ROW_ACTION_HEIGHT, raised: RAISED_HEIGHT, dock: DOCK_HEIGHT, pill: PILL_HEIGHT }
/** The mock-ups (D-070): 16 at 44 pt and up, 12 below; never the capsule. */
const corner = (size: ButtonSize) => (size === 'sm' || size === 'pill' ? RADIUS.control : RADIUS.button)

/** #20: translateX 0, −8, 8, −6, 6, −3, 0, as fractions of `SHAKE.distance`. */
const SHAKE_STEPS = [-1, 1, -0.75, 0.75, -0.375, 0]
const PRESS_SPRING = { ...SPRING.press, reduceMotion: ReduceMotion.Never }
const DISABLE_FADE = quickTransition('opacity')
/** The width follows a label swap on M.settle (#45). */
const WIDTH_FOLLOWS = LinearTransition.springify().stiffness(SPRING.settle.stiffness).damping(SPRING.settle.damping).mass(SPRING.settle.mass)
/** The lit button's press: `GRADIENT.litPressed` poured in from the leading edge over `press` on `snapOut` (down, or busy), drained over `quick`. */
const FLARE = pourStyles(DURATION.press, DURATION.press, EASING.snapOut)
/** `lg` is the primary's 52 pt; a lit action is a row action (36) or a card / dock action (44, 48). */
const LIT_LG_WARNING = 'Button kind="lit" is never size="lg": 52 pt is the primary’s'
let warnedLitLg = false

/**
 * The neutral's fill, one tier up from the ground it sits on (the boards' `.b.neutral` / `.n9neu`): `surface` on the page
 * (`surfaceRaised` at 36, 44 and 48: every neutral control the mock-ups draw there, 05, 33, 34, 37), `surfaceRaised` on a surface card or the solid sheet (D-075), 8% white on glass. On the
 * solid sheet it was `surface`, the sheet's own colour, and Sign out read as plain text (Me + settings A drive, 2026-11-18).
 */
export function neutralFill(size: ButtonSize, ground: Ground) {
  if (ground === 'glass') return MATERIAL.fillOnGlass
  if (ground === 'surface' || ground === 'sheet' || size === 'sm' || size === 'raised' || size === 'md') return COLOR.surfaceRaised
  return COLOR.surface
}

/** The neutral's 1 pt rim: no fill a tier off its ground reaches 3:1, so the rim carries the boundary (SC 1.4.11), as the lit rim does. */
export const NEUTRAL_RIM = COLOR.inputBorder

function fill(kind: ButtonKind, size: ButtonSize, ground: Ground) {
  if (kind === 'destructive') return COLOR.destructiveFill
  if (kind === 'secondary') return neutralFill(size, ground)
  if (kind === 'light') return COLOR.lightFill
  return 'transparent'
}

/** Kinds that play a haptic on press-in (§10.2): the screen's one primary, and the destructive button in a confirm. `lit` is silent: a caller that wants one names it (`pressHaptic`). */
const PRESS_HAPTIC: Partial<Record<ButtonKind, () => void>> = { primary: () => H.primary(), destructive: () => H.destructive(), danger: () => H.destructive() }

/** A value once it has stopped changing for `DURATION.medium`: what a screen reader is told of a count that is still rolling. */
function useSettled(value: number | undefined) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    if (value === settled) return
    const timer = setTimeout(() => setSettled(value), DURATION.medium)
    return () => clearTimeout(timer)
  }, [value, settled])
  // The first number has nothing rolling to wait for: it is spoken at once.
  return value === undefined ? undefined : (settled ?? value)
}

/** The 300 ms grace before a busy control swaps its label for a spinner. */
export function useGrace(loading: boolean) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (!loading) return
    const timer = setTimeout(() => setShown(true), SPINNER_GRACE_MS)
    return () => {
      clearTimeout(timer)
      setShown(false)
    }
  }, [loading])
  return loading && shown
}

/** #20 when `refused` turns on: `H.error` at t0 and the shake, which Reduce Motion stops. */
function useRefusal(refused: boolean) {
  const reduceMotion = useReducedMotion()
  const offset = useSharedValue(0)
  useEffect(() => {
    if (!refused) return
    H.error()
    const { distance, duration } = motionTokens(reduceMotion).shake
    if (!distance) return
    const step = { duration: duration / SHAKE_STEPS.length }
    offset.set(withSequence(...SHAKE_STEPS.map((f) => withTiming(f * distance, step))))
  }, [refused, reduceMotion, offset])
  return useAnimatedStyle(() => ({ transform: [{ translateX: offset.get() }] }))
}

export type ButtonProps = {
  label: string
  onPress?: () => void
  kind?: ButtonKind
  size?: ButtonSize
  /**
   * A figure after the label, in Geist Mono (a countdown: "Try again 0:42"). The label is the words
   * before it; pass `accessibilityLabel` with the whole thing, since the price is not part of `label`.
   */
  price?: { amount: string; per?: string }
  /**
   * A number inside the label ("Show {n} places"): `label` holds `{n}`, the words before it, the count rolling in
   * Geist Mono (grouped, "6,422"), then the words after. Read as the whole sentence, once the number has settled.
   */
  count?: number
  /** A leading glyph: 20 pt at `lg`, 18 at `dock`, 16 at the rest. */
  icon?: IconName
  /** A leading mark that is not a glyph, in its place: a crew's emblem on "Wave for Nebula" (R2-D1). Decorative. */
  leading?: ReactNode
  disabled?: boolean
  /** Busy: the label stays (for width, and as the name read), a spinner covers it after 300 ms. */
  loading?: boolean
  /** The server said no (#20): a destructive border, the shake and `H.error`, when it turns on. */
  refused?: boolean
  /** A tertiary that is not the page's own voice (Remove friend, Reset link): its label in `textSecondary`, as the frames draw it. */
  muted?: boolean
  /** A secondary sitting on glass outside a `GroundProvider value="glass"` (a dock): 8% white (no glass on glass). */
  onGlass?: boolean
  /**
   * `false` when the action's own outcome haptic follows within ~1 s (I'm going, §10.2);
   * a vocabulary cue to play on press-in instead of the kind's own, where a page names one
   * (H.primary on "Use at the door", H.select on Extend).
   */
  pressHaptic?: boolean | (() => void)
  /**
   * Only when the label alone is ambiguous on its screen ("Accept" on a list of requests, "Ask to join,
   * Velvet Heron"): who it is for. It must start with the label (WCAG 2.5.3).
   */
  accessibilityLabel?: string
  accessibilityHint?: string
  /** The design gallery only: draws a transient state with no finger or keyboard. */
  previewState?: 'pressed' | 'focused'
  testID?: string
  /** Placement only (`alignSelf`, `flex`); never the look. A small button hugs its label (`flex-start`) unless this sets an `alignSelf`. */
  style?: StyleProp<ViewStyle>
}

/**
 * The button (DESIGN-BRIEF §12, guidelines/components/Button.html).
 *
 * - `primary`: the hero. The gradient fill and a white label, no glow or shadow (D-070). One per screen (§4.7).
 * - `lit`: every other positive action (Accept, Join, Message, Wave, Turn on), the same on every screen (buttons board C,
 *   owner 2026-11-17): the tinted gradient (`GRADIENT.lit`) inside the hold's 1.5 pt gradient rim, a white label and glyph.
 *   Press-in pours `GRADIENT.litPressed` in from the leading edge, and a busy button holds it. The screen's hue no longer tints
 *   it (chips, segments and toggles keep theirs). Never `lg`.
 * - `secondary`: one tier up from its ground (`neutralFill`) inside a 1 pt `inputBorder` rim. `line`: no fill, a 1 pt 16% rim (decided per advisor).
 *   `light`: the light fill with an ink label (mock-up 01). `tertiary`: text.
 * - `destructive`: `destructiveFill`, never the text red.
 * - `danger`: the one irreversible act on a sheet that also offers a way back (Delete account, Me + settings A, owner
 *   2026-11-18): no fill, a 1.5 pt `destructive` rim and a `destructive` label, so it is never the loudest thing there.
 *
 * Corners are 16 at 44 pt and up, 12 below (D-070). Press: iOS scales to 0.97 on `M.press`; Android ripples and squares off to a
 * 12 dp corner on the same spring, without scaling (the page). Disabled dims to
 * 45%, except the primary: it drops its gradient for the raised tier (glass: its
 * own fill) and a tertiary label (C1, (d)). Text caps at 1.3× inside the fixed height; past that the
 * label wraps to a second line on Android only. Increase Contrast adds the 50%
 * hairline to secondary, line, tertiary and the disabled primary; Bold Text steps the label to 700.
 */
export function Button({
  label,
  onPress,
  kind = 'primary',
  size = 'lg',
  icon,
  price,
  count,
  leading,
  disabled = false,
  loading = false,
  refused = false,
  onGlass = false,
  muted = false,
  pressHaptic = true,
  accessibilityLabel,
  accessibilityHint,
  previewState,
  testID,
  style,
}: ButtonProps) {
  const android = Platform.OS === 'android'
  const bold = useBoldText()
  const contrast = useIncreaseContrast()
  const contextGround = useGround()
  const ground: Ground = onGlass ? 'glass' : contextGround
  const spinner = useGrace(loading)
  const reduceMotion = useReducedMotion()
  const [down, setDown] = useState(false)
  const shake = useRefusal(refused)
  const [focused, setFocused] = useState(false)

  const height = HEIGHT[size]
  const round = corner(size)
  const pressed = previewState === 'pressed'
  /** Android squares off while pressed and while busy (the page); iOS stays round. */
  const rest = android && (pressed || loading) ? RADIUS.pressedAndroid : round
  const radius = useSharedValue<number>(rest)
  useEffect(() => {
    if (android) radius.set(withSpring(rest, PRESS_SPRING))
  }, [android, rest, radius])
  const shape = useAnimatedStyle(() => ({ borderRadius: radius.get() }))
  // ScalePress draws an Animated Pressable, which takes an animated style; its prop is typed as the plain one.
  const pressShape = shape as unknown as ViewStyle
  const squareOff = (to: number) => () => {
    if (android) radius.set(withSpring(to, PRESS_SPRING))
  }
  const lit = kind === 'lit'
  useEffect(() => {
    if (!lit || size !== 'lg' || warnedLitLg || !__DEV__) return
    warnedLitLg = true
    Logger.warn('general', LIT_LG_WARNING)
  }, [lit, size])
  const flareIn = down || loading || pressed
  const flare = reduceMotion ? (flareIn ? FLARE.pourReduced : FLARE.drainReduced) : flareIn ? FLARE.pour : FLARE.drain

  const danger = kind === 'danger'
  // C1 (decided per advisor): a disabled primary is a quiet step off its ground, not a dimmed gradient; a busy one keeps its gradient.
  const resting = disabled && !loading && kind === 'primary'
  const ink = resting ? COLOR.textTertiary : muted && kind === 'tertiary' ? COLOR.textSecondary : lit ? COLOR.textPrimary : danger ? COLOR.destructive : kind === 'light' ? COLOR.ink : COLOR.textOnGradient
  // The lit tint's inner corner follows the pill's as Android squares it off.
  const litInset = useAnimatedStyle(() => ({ borderRadius: Math.max(radius.get() - LIT_RIM, 0) }))
  const sm = size === 'sm'
  const pill = size === 'pill'
  /** Small glyphs: the row action and the raised action. */
  const compact = sm || pill || size === 'raised'
  const slop = (minTarget() - height) / 2
  // A small text button has no fill to pad: its label sits on the gutter, and the hit area reaches out past it instead.
  const textOnly = sm && kind === 'tertiary'
  const labelFont = sm ? font('meta', bold, FONT_FAMILY.brand[500]) : pill || size === 'md' || size === 'raised' ? font('control', bold) : font('button', bold)
  const outlined = contrast && (kind === 'secondary' || kind === 'line' || kind === 'tertiary' || resting)
  const neutral = kind === 'secondary' || kind === 'line'
  const settled = useSettled(count)
  const [sentenceWidth, setSentenceWidth] = useState(0)
  const swap = useLabelSwap(label, count === undefined)
  const [before, after = ''] = count === undefined ? [swap.shown, ''] : label.split('{n}')
  // The sentence a screen reader gets: the number formatted in, and only once it has stopped changing.
  const sentence = settled === undefined ? label : label.replace('{n}', settled.toLocaleString('en-US'))

  return (
    <Animated.View layout={swap.swapped ? WIDTH_FOLLOWS : undefined} style={[(sm || pill) && !StyleSheet.flatten(style)?.alignSelf ? styles.inline : null, pressed && !android ? styles.pressedIos : null, shake, style]}>
      <ScalePress
        testID={testID}
        onPress={onPress}
        disabled={disabled || loading}
        // Under the 44 / 48 target, slop reaches it, above and below only (pills sit side by side).
        hitSlop={textOnly ? { top: Math.max(slop, 0), bottom: Math.max(slop, 0), left: SPACE.lg, right: SPACE.lg } : slop > 0 ? { top: slop, bottom: slop } : undefined}
        haptic={typeof pressHaptic === 'function' ? pressHaptic : pressHaptic ? PRESS_HAPTIC[kind] : undefined}
        pressedScale={android ? 1 : PRESS.scale}
        // `down` drives the lit flare only: another kind's press costs no re-render.
        onPressIn={() => {
          if (lit) setDown(true)
          squareOff(RADIUS.pressedAndroid)()
        }}
        onPressOut={() => {
          if (lit) setDown(false)
          squareOff(rest)()
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        android_ripple={{ color: PRESSED_WASH.android, foreground: true }}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? sentence}
        accessibilityLiveRegion={count === undefined ? undefined : 'polite'}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled, busy: loading }}
        style={[
          styles.body,
          textOnly ? styles.bodyText : sm ? styles.bodySm : size === 'dock' ? styles.bodyDock : styles.bodyLg,
          { height, backgroundColor: resting ? (ground === 'glass' ? MATERIAL.fillOnGlass : COLOR.surfaceRaised) : fill(kind, size, ground) },
          // Enabled ↔ disabled crosses over `quick` (a count arriving, a field becoming valid); the primary swaps its fill instead (C1).
          { opacity: disabled && !resting ? OPACITY.disabled : 1 },
          DISABLE_FADE,
          pressShape,
        ]}
      >
        {kind === 'primary' && !resting ? <GradientFill testID={testID && `${testID}-fill`} style={StyleSheet.absoluteFill} /> : null}
        {lit ? (
          // The pour sits under the label, inside the tint's own corner: the clip follows the pill as Android squares it off.
          <LitFill radius={round} inset={litInset as unknown as ViewStyle} testID={testID && `${testID}-lit`}>
            <Animated.View testID={testID && `${testID}-flare`} style={[StyleSheet.absoluteFill, flare]}>
              <GradientFill gradient="litPressed" style={StyleSheet.absoluteFill} />
            </Animated.View>
          </LitFill>
        ) : null}
        {pressed && android ? <View style={[StyleSheet.absoluteFill, { backgroundColor: PRESSED_WASH.android }]} /> : null}
        {/*
          * Never flattened (SCRUM-1048): `hidden` is an opacity, and a View with an opacity is a real Android view while one
          * without is flattened away, so the spinner turning on and off moved the label between two parents. A save that
          * leaves turns it off while the screen is on its way out, where every view is held for the exit transition, and
          * the label could not be added to its new parent: Android died in addViewAt ("already has a parent").
          */}
        <View collapsable={false} style={[styles.content, spinner && styles.hidden]}>
          {leading ?? (icon ? <Icon name={icon} size={compact ? ICON.inline : size === 'md' ? MD_GLYPH : size === 'dock' ? DOCK_GLYPH : ICON.control} color={ink} /> : null)}
          {count !== undefined ? (
            // A rolling number is a row of columns, not a run of text: the sentence is a row, a word space apart.
            // It keeps the widest it has been, so a count losing a digit (10 → 9, "Resend in 9s") moves only the digits.
            <View
              testID={testID && `${testID}-sentence`}
              onLayout={(e) => setSentenceWidth((w) => Math.max(w, e.nativeEvent.layout.width))}
              style={[styles.sentence, sentenceWidth > 0 ? { minWidth: sentenceWidth } : null]}
            >
              {before.trim() ? (
                <Text style={[labelFont, { color: ink }, glued(before, 'end') && styles.gluedBefore]} maxFontSizeMultiplier={CONTROL_FONT_CAP} numberOfLines={1}>
                  {before.trim()}
                </Text>
              ) : null}
              <RollingNumber value={count} role="button" grouping color={ink} testID={testID && `${testID}-count`} />
              {after.trim() ? (
                // A unit written against the number ("{n}s") is drawn against it, not a word space away.
                <Text style={[labelFont, { color: ink }, glued(after, 'start') && styles.gluedAfter]} maxFontSizeMultiplier={CONTROL_FONT_CAP} numberOfLines={1}>
                  {after.trim()}
                </Text>
              ) : null}
            </View>
          ) : (
          <Animated.Text
            style={[labelFont, { color: ink }, swap.style]}
            maxFontSizeMultiplier={CONTROL_FONT_CAP}
            numberOfLines={android ? 2 : 1}
          >
            {before}
            {price ? (
              <>
                {' '}
                <Text style={[font('button', bold, FONT_FAMILY.mono[700]), { fontVariant: ['tabular-nums'] }]}>{price.amount}</Text>
                {price.per ? <Text style={font('meta', bold, FONT_FAMILY.brand[400])}>{` ${price.per}`}</Text> : null}
              </>
            ) : null}
          </Animated.Text>
          )}
        </View>
        {spinner ? (
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            <Spinner testID={testID && `${testID}-spinner`} size={compact ? 16 : 20} />
          </View>
        ) : null}
        {outlined || danger || neutral || (refused && kind !== 'tertiary') ? (
          <Animated.View
            testID={testID && `${testID}-${refused ? 'refused' : outlined ? 'contrast' : 'rim'}`}
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, refused ? styles.refused : outlined ? IC_HAIRLINE : danger ? styles.dangerRim : kind === 'line' ? styles.lineRim : styles.neutralRim, shape]}
          />
        ) : null}
      </ScalePress>
      {focused || previewState === 'focused'
        ? focusRing(round).map((ring, i) => (
            <View key={i} testID={i ? undefined : testID && `${testID}-focus`} pointerEvents="none" style={ring} />
          ))
        : null}
    </Animated.View>
  )
}

/** Whether the words touch the number on that side: "{n}s" ("Resend in 30s") is, "{n} places" is not. */
const glued = (words: string, side: 'start' | 'end') => (side === 'start' ? !/^\s/.test(words) : !/\s$/.test(words))

const styles = StyleSheet.create({
  inline: { alignSelf: 'flex-start' },
  pressedIos: { transform: [{ scale: PRESS.scale }] },
  body: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  bodyLg: { paddingHorizontal: SPACE.lg },
  bodyDock: { paddingHorizontal: DOCK_PAD },
  bodySm: { paddingHorizontal: SPACE.lg, minWidth: ROW_ACTION_MIN_WIDTH },
  bodyText: { paddingHorizontal: 0 },
  content: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  sentence: { flexDirection: 'row', alignItems: 'center', columnGap: SPACE.xs },
  gluedBefore: { marginRight: -SPACE.xs },
  gluedAfter: { marginLeft: -SPACE.xs },
  hidden: { opacity: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
  refused: { borderWidth: SPACE.xxs, borderColor: COLOR.destructive },
  dangerRim: { borderWidth: LIT_RIM, borderColor: COLOR.destructive },
  neutralRim: { borderWidth: 1, borderColor: NEUTRAL_RIM },
  // The line's own rim, as the mock-ups draw it (ui.css:10, mock 01 `.bl-btn--line`): its label identifies it (SC 1.4.11).
  lineRim: { borderWidth: 1, borderColor: COLOR.hairlineStrong },
})
