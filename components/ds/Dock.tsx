import { useEffect, useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { SolidBarFade } from '../ui/GradientFill'
import { Material, SOLID, useMaterialTier } from '../ui/Material'
import { useToastDock } from '../toastDock'
import { RADIUS, SPACE } from '../../lib/design/tokens'
import { useKeyboardShown } from '../../lib/keyboard'
import { IC_HAIRLINE, useIncreaseContrast } from './shared'

/**
 * The bottom dock (guidelines/components/Material.html, `bar`): a glass bar holding a screen's one primary at 56 and what
 * goes with it under it, 8 pt apart. It clears the home indicator, drops that room above the keyboard (inside a
 * `KeyboardFrame` it rides the keyboard's top edge), tells the Android snackbar where it stands, and reports its height
 * so a page that scrolls under it can pad for it.
 *
 * The landing and the onboarding steps draw it in the flow with no backing (`glass={false}`, D-070, mock-ups 01, 10, 15, 22
 * to 27 and 32): only the layout, its foot 40 from the bottom of a phone with a 34 pt inset. The Scene, event preferences and
 * Rate pin it over their scroll (`floating`) as a straight bar, as Flow 3 draws it.
 */
export function Dock({
  glass = true,
  keyboardUp,
  gap = SPACE.sm,
  floating = false,
  line = false,
  one = false,
  round = !floating,
  onHeight,
  children,
  testID,
}: {
  /** The bar's glass; off, the dock is only the layout: no fill, no corner, and its foot nearer the edge (`BARE_FOOT`). */
  glass?: boolean
  /** The keyboard is up: from the screen when it tracks it itself, else read from the keyboard. */
  keyboardUp?: boolean
  /** 8 under a step's primary, 12 between the landing's buttons. */
  gap?: number
  /** Pinned to the screen's foot over a scroll, instead of in the flow. */
  floating?: boolean
  /**
   * One line (Flow 4's dock, `.dock4`): the state on the left, one action on the right, 12 above and the home indicator's
   * own room below (98 pt on a 34 pt inset). The event and venue pages; the children are a `DockRow`.
   */
  line?: boolean
  /** With `line`: one full-width action and the gutter on both sides (Flow 4's `.dock4.one`, event preferences' Save). */
  one?: boolean
  /** The 32 pt top corner (the entry screens'); a floating dock is straight. */
  round?: boolean
  /** What the dock covers of the page: its height as laid out, and the solid tier's fade above it. The page scrolls clear of it. */
  onHeight?: (height: number) => void
  children: ReactNode
  testID?: string
}) {
  const insets = useSafeAreaInsets()
  const contrast = useIncreaseContrast()
  const typing = useKeyboardShown()
  const keyboard = keyboardUp ?? typing
  const [height, setHeight] = useState(0)
  const solid = useMaterialTier() === 'solid'
  // The toast adds the bottom inset itself, and this dock holds it only at rest: over the keyboard its padding has none to subtract.
  useToastDock(Math.max(0, height - (keyboard ? 0 : insets.bottom)))
  const foot = glass ? insets.bottom + SPACE.lg : Math.max(insets.bottom + BARE_FOOT.overInset, BARE_FOOT.least)
  const style = [
    styles.dock,
    floating && styles.floating,
    round && glass && styles.round,
    line ? [styles.line, one && styles.one, { paddingBottom: Math.max(insets.bottom, SPACE.md) }] : { gap, paddingBottom: keyboard ? SPACE.md : foot },
  ]
  const onLayout = (e: { nativeEvent: { layout: { height: number } } }) => setHeight(e.nativeEvent.layout.height)
  // The fade is drawn over the page above the bar, so a page padded by the bar alone ended under it: the Scene's last
  // rows (a short run's struck-through day strip) stayed behind the fade at the foot of the scroll (RC 7). Reported
  // after the tier is known, which can be after layout (Reduce Transparency is read async).
  const fadeAbove = glass && solid && floating ? DOCK_FADE : 0
  useEffect(() => {
    if (height > 0) onHeight?.(height + fadeAbove)
  }, [height, fadeAbove, onHeight])

  if (!glass) {
    return (
      <View testID={testID} onLayout={onLayout} style={style}>
        {children}
      </View>
    )
  }
  return (
    <Material role="bar" testID={testID} onLayout={onLayout} style={[...style, contrast && IC_HAIRLINE, solid && floating && styles.unclipped]}>
      {/* Pinned over a scroll on the solid tier (Android): the page fades into the bar rather than being cut by it (r7 L7). */}
      {solid && floating ? <SolidBarFade testID={testID && `${testID}-fade`} color={SOLID.bar} pointerEvents="none" style={styles.fade} /> : null}
      {children}
    </Material>
  )
}

/** With no backing, the foot is the inset and 6 (40 on the mock-ups' phone), and 24 where the phone has no inset. */
const BARE_FOOT = { overInset: SPACE.xs + SPACE.xxs, least: SPACE.xl } as const

/** The solid tier's fade above a floating dock. */
export const DOCK_FADE = SPACE.xxxl

const styles = StyleSheet.create({
  dock: { paddingTop: SPACE.lg, paddingHorizontal: SPACE.gutter },
  floating: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  /** The fade sits above the bar's top edge, outside its box. */
  unclipped: { overflow: 'visible' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: '100%', height: DOCK_FADE },
  /** `.dock4`: 12 over the row, 24 in on the left, 16 on the right (the action sits nearer the edge than the words). */
  line: { paddingTop: SPACE.md, paddingLeft: SPACE.gutter, paddingRight: SPACE.lg },
  one: { paddingRight: SPACE.gutter },
  round: { borderTopLeftRadius: RADIUS.card, borderTopRightRadius: RADIUS.card },
})
