import { LinearGradient } from 'expo-linear-gradient'
import { useId, useState } from 'react'
import { View, type LayoutChangeEvent, type ViewProps } from 'react-native'
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'

import { COLOR, GRADIENT } from '../../lib/design/tokens'
import { tint } from '../../lib/theme'

type Point = { x: number; y: number }

/**
 * A CSS `linear-gradient(<angle>deg, …)` as expo-linear-gradient's start and end points, for a box `width` × `height`: the
 * line runs through the centre at the angle (0° up, clockwise), as long as it must be for the corners to sit on its end
 * lines. So 135° is corner to corner only on a square, and the 100° fill keeps its slant on a 354 × 52 button rather than
 * running corner to corner (D-070, decided per advisor).
 */
export function gradientPoints(angle: number, width: number, height: number): { start: Point; end: Point } {
  const rad = (angle * Math.PI) / 180
  const dx = Math.sin(rad)
  const dy = -Math.cos(rad)
  const half = (Math.abs(width * dx) + Math.abs(height * dy)) / 2
  const along = { x: (dx * half) / width, y: (dy * half) / height }
  return { start: { x: 0.5 - along.x, y: 0.5 - along.y }, end: { x: 0.5 + along.x, y: 0.5 + along.y } }
}

/**
 * The brand gradients, and the only way the app draws one, at the token's angle across the size it is drawn at.
 *
 * - `fill` (default): any surface with white text on it — the screen's one
 *   primary action, the hold pill's fill, the Send disc. White is ≥4.5:1 at
 *   every point of it.
 * - `brand`: the mark, large graphics, the centre disc's fill. Never under
 *   text: white on its orange end is 3.50:1.
 *
 * At most one thing per screen wears `fill` (§4.7). A gradient anywhere else
 * — a hand-rolled `LinearGradient` — fails `scripts/check-design-tokens.js`.
 */
export function GradientFill({ gradient = 'fill', onLayout, ...rest }: ViewProps & { gradient?: keyof typeof GRADIENT }) {
  const { colors, locations, angle } = GRADIENT[gradient]
  // A square until it is measured: one frame of the angle on a square, then the angle on the real box.
  const [size, setSize] = useState({ width: 1, height: 1 })
  const measure = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout
    if (width > 0 && height > 0 && (width !== size.width || height !== size.height)) setSize({ width, height })
    onLayout?.(e)
  }
  const { start, end } = gradientPoints(angle, size.width, size.height)
  return <LinearGradient {...rest} onLayout={measure} colors={colors} locations={locations} start={start} end={end} />
}

/** The scrim's ink at the photo's foot (the EventCard page: 0 → 88%); Increase Contrast adds 20% (§14), to solid. */
export const PHOTO_SCRIM = { foot: 0.88, contrast: 0.2 } as const

/**
 * The ink fade that carries words on a photo (EventCard, TonightCard): clear
 * at its top, `PHOTO_SCRIM.foot` ink at its foot, top → bottom. Never a brand
 * colour, never under anything but text on a photo (DESIGN-BRIEF §4.5: white
 * text over at least 60%). The caller places it (its height is the page's).
 */
export function PhotoScrim({ contrast = false, foot: ends, ...rest }: ViewProps & { contrast?: boolean; foot?: number }) {
  // `foot` where the scrim must meet solid ink with no seam (a hero over the page, a dock over its fade): 1, not the photo's 0.88.
  const foot = ends ?? Math.min(1, PHOTO_SCRIM.foot + (contrast ? PHOTO_SCRIM.contrast : 0))
  return <LinearGradient {...rest} colors={[tint(COLOR.ink, 0), tint(COLOR.ink, foot)]} />
}

/**
 * The Pulse lead's rotation scrim (pulse-media sheet 08, owner 2026-11-17): Featured C rotates through frames nobody chose
 * as the cover, so the words must hold over any of them. Ink from 15% of the card: 62% by 35%, 86% by 70%, 94% at the
 * foot (the board's worst staging frame: overline 5.9:1, 3-line title 7.4:1). Increase Contrast deepens it 20%, as the
 * photo scrim's.
 */
export const ROTATION_SCRIM = [
  { at: 0, alpha: 0 },
  { at: 0.15, alpha: 0 },
  { at: 0.35, alpha: 0.62 },
  { at: 0.7, alpha: 0.86 },
  { at: 1, alpha: 0.94 },
] as const
/** At large text the words climb to about a quarter of the card (AX5 on iOS): the same curve, reached 15% sooner. */
export const ROTATION_SCRIM_LARGE = [
  { at: 0, alpha: 0 },
  { at: 0.05, alpha: 0.3 },
  { at: 0.2, alpha: 0.66 },
  { at: 0.55, alpha: 0.86 },
  { at: 1, alpha: 0.94 },
] as const
export function RotationScrim({ contrast = false, large = false, ...rest }: ViewProps & { contrast?: boolean; large?: boolean }) {
  const deeper = (a: number) => (a > 0 && contrast ? Math.min(1, a + PHOTO_SCRIM.contrast) : a)
  const stops = large ? ROTATION_SCRIM_LARGE : ROTATION_SCRIM
  return <LinearGradient {...rest} colors={stops.map((s) => tint(COLOR.ink, deeper(s.alpha))) as [string, string, ...string[]]} locations={stops.map((s) => s.at) as [number, number, ...number[]]} />
}

/** A photo's head under the status bar (Flow 5 Room info hero: 45% → 0), so the clock reads over any cover. */
export const STATUS_SCRIM = 0.45
export function StatusScrim(props: ViewProps) {
  return <LinearGradient {...props} colors={[tint(COLOR.ink, STATUS_SCRIM), tint(COLOR.ink, 0)]} />
}

/** The page's wash under the hero (fullpages.js: 300 tall, the hero's warm 50% fading to the page ink). */
/** `leadIn`: the share of the wash over which it rises from the hero's ink foot to its 50%. */
export const PAGE_WASH = { height: 300, alpha: 0.5, leadIn: 0.2 } as const
export function PageWash({ color, ...rest }: ViewProps & { color: string }) {
  // It rises out of the ink the hero's foot scrim ends on, rather than starting at full strength on that edge: the venue's
  // body stepped from 19 to 36 luminance on one hard line under the hero (r7 L2).
  return <LinearGradient {...rest} colors={[COLOR.ink, tint(color, PAGE_WASH.alpha), COLOR.ink]} locations={[0, PAGE_WASH.leadIn, 1]} />
}

/** A sideways fade's ends, from clear to the colour at the named edge. */
const SIDEWAYS = {
  right: { start: { x: 0, y: 0.5 }, end: { x: 1, y: 0.5 } },
  left: { start: { x: 1, y: 0.5 }, end: { x: 0, y: 0.5 } },
} as const

/**
 * The fade above an opaque bar (r7 L7): the page's content dissolves into the bar's own colour over `height` instead of
 * meeting it on a hard edge. Only where the bar is solid; glass shows what is under it and needs none.
 *
 * `toward="right"` / `"left"`: the same fade sideways, at a horizontal rail's edge (the onboarding prompts rail), so a
 * chip cut by the edge dissolves into the page instead.
 */
export function SolidBarFade({ color, toward = 'bottom', ...rest }: ViewProps & { color: string; toward?: 'bottom' | keyof typeof SIDEWAYS }) {
  return <LinearGradient {...rest} colors={[tint(color, 0), color]} {...(toward === 'bottom' ? null : SIDEWAYS[toward])} />
}

/** The board's corner light on a card (`.fc`: ember at 20% from the top-left, gone by 60%), as a diagonal fade. */
export const CORNER_GLOW = { alpha: 0.2, reach: 0.6 } as const
export function CornerGlow({ color, ...rest }: ViewProps & { color: string }) {
  // ponytail: expo-linear-gradient has no radial; a diagonal fade from the corner reads the same on a card this size.
  return <LinearGradient {...rest} colors={[tint(color, CORNER_GLOW.alpha), tint(color, 0)]} locations={[0, CORNER_GLOW.reach]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
}

/**
 * One layer of a board's `radial-gradient(<w>% <h>% at <x>% <y>%, <colour> <alpha>, transparent <reach>%)`: an ellipse of
 * the box's own proportions, the colour at its centre fading to nothing at `reach` of its radius.
 */
export type RadialLayer = { color: string; alpha: number; at: readonly [number, number]; size: readonly [number, number]; reach: number }

/**
 * The washes the boards light a page with (the event poster's light, the offer's, a world's corner): CSS radial
 * gradients, drawn with react-native-svg because expo-linear-gradient has no radial. Decorative, never under text alone.
 */
export function RadialWash({ layers, ...rest }: ViewProps & { layers: readonly RadialLayer[] }) {
  const id = useId().replace(/:/g, '')
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" {...rest}>
      <Svg width="100%" height="100%">
        <Defs>
          {layers.map((l, i) => (
            <RadialGradient key={i} id={`${id}-${i}`} cx={`${l.at[0]}%`} cy={`${l.at[1]}%`} rx={`${l.size[0]}%`} ry={`${l.size[1]}%`} fx={`${l.at[0]}%`} fy={`${l.at[1]}%`}>
              <Stop offset="0" stopColor={l.color} stopOpacity={l.alpha} />
              <Stop offset={l.reach} stopColor={l.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {layers.map((_, i) => (
          <Rect key={i} width="100%" height="100%" fill={`url(#${id}-${i})`} />
        ))}
      </Svg>
    </View>
  )
}
