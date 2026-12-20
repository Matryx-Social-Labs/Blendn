import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native'
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import Svg, { Circle } from 'react-native-svg'

import { Icon } from '../ui/Icon'
import { Material } from '../ui/Material'
import { COLOR, FONT_FAMILY, ICON, RADIUS, SIZE, SPACE, MAX_FONT_SCALE, TYPE } from '../../lib/design/tokens'
import { tint } from '../../lib/theme'
import { HoldToConfirm } from './HoldToConfirm'
import { CONTROL_FONT_CAP, font, GroundProvider, IC_HAIRLINE, useBoldText, useIncreaseContrast } from './shared'
import { Title } from './Title'
import { ContainedCover } from './LinkPreviewCard'

const THUMB = SIZE.row
/** The tease's "?" discs: three at 32, overlapping by 8, ringed in 80% ink. */
const TEASE_DISC = SIZE.tag
const TEASE_SHOWN = 3
const TEASE_RING = tint(COLOR.ink, 0.8)
/** The least the server will count (3), so the least the tease will show. */
const TASTE_FLOOR = 3

export type VenuePassProps = {
  title: string
  cover?: string | null
  hereCount: number
  /** "N+ here share your taste": the server's bucket floor (3 or 10, never under three; null when withheld), read as a floor, never who. */
  tasteCount?: number | null
  /** "Hold to switch" when checking in here takes you out of another room (ROUND3 4.8). */
  holdLabel?: string
  /** The consequence under the hold, and its hint. */
  note?: string
  onConfirm: () => void
  busy?: boolean
  busyLabel?: string
  refused?: boolean
  /** The server said yes (#9): the hold stays full under "You’re in". */
  confirmed?: boolean
  /** The pour (MomentPour, #9), mounted in the panel so its flood rises through it and is clipped to it. */
  pour?: ReactNode
  /** Under the hold, over the note: "Tell your crew" after the server's yes (Flow 4 delta R2-D1 "success"; the pass grows to hold it). */
  children?: ReactNode
  /** Outside the fence: the hold dims under `holdLabel` ("Go live when you’re here · 350 m"). */
  disabled?: boolean
  /** The design gallery only: the hold frozen this far in. */
  previewProgress?: number
  testID?: string
}

/**
 * The pass that appears when the phone is inside the event's fence
 * (guidelines/components/VenuePass.html): a panel on the solid sheet material
 * (D-075, both platforms) pinned above the tab bar.
 * The thumb, the Geist Mono "You're here", the title, how many are inside,
 * three "?" discs with "N+ here share your taste" (never who), then the
 * HoldToConfirm and the consequence in one line.
 *
 * Its haptics are the hold's: `H.tick` ×3, `H.commit`, `H.error` on a refusal
 * (the fill drains, #10). On the server's yes (#9, the Flow 4 prototype) the
 * hold reads "You're in" and the screen mounts the pour in `pour`: its flood
 * rises through this panel and plays `H.success` (it is MomentPour's, not a
 * second one here). Read: "You're here. {title}. {N} inside now."
 * then the tease, then the hold, whose hint is the consequence. The panel
 * grows with its text; only the pill is fixed. Increase Contrast: the 50%
 * hairline.
 */
export function VenuePass({
  title,
  cover,
  hereCount,
  tasteCount,
  holdLabel = 'Hold to Blend’n',
  note = 'Checks you in. Other people at this event will see you.',
  onConfirm,
  busy,
  busyLabel = 'Checking you in…',
  refused,
  confirmed,
  pour,
  children,
  disabled,
  previewProgress,
  testID,
}: VenuePassProps) {
  const bold = useBoldText()
  const contrast = useIncreaseContrast()
  const inside = hereCount > 0 ? `${hereCount} inside now` : 'Be the first one in'
  // Disabled is away from the door (SCRUM-882): the pass says the night is on, never that you are there.
  const where = disabled ? 'Live now' : 'You’re here'
  // A floor, not a count (the server buckets it: 3 or 10), so "3+", never "3 people" when seven share.
  // Never under three (the server's own floor): a stale or older payload cannot show "1+" and point at one person.
  const tease = tasteCount && tasteCount >= TASTE_FLOOR ? `${tasteCount}+ here share your taste` : null

  return (
    <GroundProvider value="sheet">
      <View testID={testID} style={styles.pass}>
        <Material role="sheet" style={[StyleSheet.absoluteFill, styles.radius]} />
        <View accessible accessibilityLabel={`${where}. ${title}. ${inside}.`} style={styles.head}>
          <View testID={testID && `${testID}-thumb`} style={styles.thumb}>
            {cover ? <ContainedCover uri={cover} auto /> : null}
          </View>
          <View style={styles.headText}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE.label} style={[font('label', bold), styles.secondary]}>{where.toUpperCase()}</Text>
            <Title numberOfLines={1} style={styles.primary}>
              {title}
            </Title>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.secondary]}>
              {hereCount > 0 ? (
                <>
                  <Text style={[font('meta', bold, FONT_FAMILY.mono[500]), styles.primary, styles.tabular]}>{hereCount}</Text> inside now
                </>
              ) : (
                inside
              )}
            </Text>
          </View>
        </View>
        {tease ? (
          <View accessible accessibilityLabel={`${tasteCount} or more people here share your taste`} style={styles.tease}>
            <View style={styles.discs}>
              {Array.from({ length: TEASE_SHOWN }, (_, i) => (
                <View key={i} style={[styles.disc, i > 0 && styles.overlap]}>
                  <Text maxFontSizeMultiplier={CONTROL_FONT_CAP} style={[font('meta', bold, FONT_FAMILY.mono[500]), styles.secondary]}>
                    ?
                  </Text>
                </View>
              ))}
            </View>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.secondary, styles.shrink]}>{tease}</Text>
          </View>
        ) : null}
        <HoldToConfirm
          label={holdLabel}
          consequence={note}
          srLabel="Check in"
          onConfirm={onConfirm}
          busy={busy}
          busyLabel={busyLabel}
          refused={refused}
          confirmedLabel={confirmed ? 'You’re in' : undefined}
          disabled={disabled}
          previewProgress={previewProgress}
          testID={testID && `${testID}-hold`}
        />
        {children}
        {/* The hold's hint already says it: the line is for the eye. */}
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE.caption} accessibilityElementsHidden importantForAccessibility="no" style={[font('caption', bold), styles.secondary, styles.note]}>
          {note}
        </Text>
        {pour ? <View style={StyleSheet.absoluteFill}>{pour}</View> : null}
        {contrast ? <View testID={testID && `${testID}-contrast`} pointerEvents="none" style={[StyleSheet.absoluteFill, styles.radius, IC_HAIRLINE]} /> : null}
      </View>
    </GroundProvider>
  )
}

/** The code turns every 30 s on the server (`lib/offers/pass-code.ts`). */
const CODE_PERIOD_S = 30
/** The board's .ring beside "New code in". */
const RING = 16
const RING_STROKE = SPACE.xxs
/** The board's code line (40/48): the numeric display's 40 with 8 of leading. */
const CODE_LINE = TYPE.numericDisplay.fontSize + SPACE.sm
/** The seconds beside the ring change once a second; the ring itself drains on the UI thread, and the code comes from the server. */
const TICK_MS = 1000
const AnimatedCircle = Animated.createAnimatedComponent(Circle)

/** "K7QM2X" → "K7Q M2X"; read "K 7 Q, M 2 X". */
const grouped = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`
const spoken = (code: string) => `Offer code ${[...code.slice(0, 3)].join(' ')}, ${[...code.slice(3)].join(' ')}`

/** The still rows: the board's "Used tonight" over dim dashes (the time of a redeem is the disc's stamp). */
const STILL = {
  redeemed: { label: 'USED TONIGHT', line: null, spoken: (at?: string) => (at ? `Offer code redeemed ${at}` : 'Offer code redeemed') },
  used: { label: 'USED TONIGHT', line: null, spoken: () => 'Offer code used tonight' },
  // The day it ended is the ticket's validity line, the sentence the screen's (Flow 4 audit B-1): ENDED alone here.
  ended: { label: 'ENDED', line: null, spoken: () => 'Offer code ended' },
} as const
const DASHES = '— — —'
/** "0:20": the seconds to the code's turn, the board's "New code in 0:42". */
const clock = (s: number) => `0:${String(s).padStart(2, '0')}`

export type DoorCodeProps = {
  /** `GET /offers/:id`'s pass states, plus `offline` (no connection, so no code). */
  state: 'live' | 'offline' | 'redeemed' | 'used' | 'ended'
  /** The server's six characters. */
  code?: string
  /** When this code turns (ms since the epoch). */
  rotatesAt?: number
  /** "9:43 PM", on the phone's clock (`clockTime`). */
  redeemedAt?: string
  /** False while another screen covers it: no ticking, no announcing to someone elsewhere. */
  active?: boolean
  testID?: string
}

/**
 * The door pass's code (ROUND3 G3, guidelines/round3/r3g.js): staff type the
 * six characters on the venue dashboard and tap Redeemed, so nothing is held
 * on the phone. The board's code row (flow-4 .cd): SHOW THIS CODE, the code
 * large in Geist Mono, then a small ring draining to its turn beside "New code
 * in 0:42"; offline there is no code ("Needs a connection"). Redeemed and used
 * tonight say USED TONIGHT over dim dashes; ended says ENDED.
 *
 * The ring and the code change stay under Reduce Motion (they are the pass's
 * security function, WCAG 2.2.2's essential motion); the code swaps with no
 * animation. Read as six characters in two groups, and again when it changes;
 * the ring is not read. No haptic (`H.success` on the server's redeem is the
 * screen's).
 */
export function DoorCode({ state, code = '', rotatesAt = 0, redeemedAt, active = true, testID }: DoorCodeProps) {
  const bold = useBoldText()
  const live = state === 'live' && code.length > 0
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!live || !active) return
    const id = setInterval(() => setNow(Date.now()), TICK_MS)
    return () => clearInterval(id)
  }, [live, active])

  const announced = useRef(code)
  useEffect(() => {
    if (!live || announced.current === code) return
    announced.current = code
    if (active) AccessibilityInfo.announceForAccessibility(spoken(code))
  }, [live, active, code])

  /*
   * The ring drains from where this code is now to empty at its turn, in one
   * linear run on the UI thread (constant motion; the pass's security function,
   * so Reduce Motion keeps it): React is not re-rendered to move it.
   */
  const fraction = useSharedValue(1)
  useEffect(() => {
    if (!live || !active) {
      cancelAnimation(fraction)
      return
    }
    const leftMs = Math.max(0, rotatesAt - Date.now())
    fraction.set(Math.min(1, leftMs / (CODE_PERIOD_S * 1000)))
    fraction.set(withTiming(0, { duration: leftMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }))
    return () => cancelAnimation(fraction)
  }, [live, active, rotatesAt, code, fraction])

  const left = Math.min(CODE_PERIOD_S, Math.max(0, Math.ceil((rotatesAt - now) / 1000)))
  const still = state === 'redeemed' || state === 'used' || state === 'ended' ? STILL[state] : null
  const label = still?.label ?? 'SHOW THIS CODE'
  const line = font('meta', bold)

  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={live ? spoken(code) : still ? still.spoken(redeemedAt) : 'Offer code unavailable. It needs a connection to show.'}
      style={styles.door}
    >
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE.label} style={[font('label', bold), styles.secondary]}>{label}</Text>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE.numericDisplay} style={[font('numericDisplay', bold), styles.code, live ? styles.primary : styles.tertiary]}>
        {live ? grouped(code) : still ? DASHES : '··· ···'}
      </Text>
      {live ? (
        <View testID={testID && `${testID}-ring`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.turn}>
          <CountdownRing fraction={fraction} />
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[line, styles.secondary]}>
            {'New code in '}
            <Text style={[styles.mono, styles.tabular]}>{clock(left)}</Text>
          </Text>
        </View>
      ) : !still ? (
        <View testID={testID && `${testID}-offline`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.turn}>
          <Icon name="wifi-off" size={ICON.inline} color={COLOR.textSecondary} />
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[line, styles.secondary]}>Needs a connection</Text>
        </View>
      ) : still.line ? (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[line, styles.secondary]}>{still.line}</Text>
      ) : null}
    </View>
  )
}

/** A 16 pt ring (the board's .ring) that drains clockwise from the top: 16% white track, white arc. */
function CountdownRing({ fraction }: { fraction: SharedValue<number> }) {
  const r = RING / 2 - RING_STROKE
  const c = 2 * Math.PI * r
  const arc = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - fraction.get()) }))
  return (
    <Svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`} style={styles.ring}>
      <Circle cx={RING / 2} cy={RING / 2} r={r} fill="none" stroke={COLOR.hairlineStrong} strokeWidth={RING_STROKE} />
      <AnimatedCircle
        cx={RING / 2}
        cy={RING / 2}
        r={r}
        fill="none"
        stroke={COLOR.textPrimary}
        strokeWidth={RING_STROKE}
        strokeLinecap="round"
        strokeDasharray={c}
        animatedProps={arc}
      />
    </Svg>
  )
}

const styles = StyleSheet.create({
  pass: { borderRadius: RADIUS.sheet, padding: SPACE.lg, gap: SPACE.md, overflow: 'hidden' },
  radius: { borderRadius: RADIUS.sheet },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
  thumb: { width: THUMB, height: THUMB, borderRadius: RADIUS.thumb, overflow: 'hidden', backgroundColor: COLOR.surfaceSunken },
  headText: { flex: 1, minWidth: 0 },
  primary: { color: COLOR.textPrimary },
  secondary: { color: COLOR.textSecondary },
  tertiary: { color: COLOR.textTertiary },
  tabular: { fontVariant: ['tabular-nums'] },
  tease: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md, minHeight: TEASE_DISC },
  discs: { flexDirection: 'row' },
  disc: {
    width: TEASE_DISC,
    height: TEASE_DISC,
    borderRadius: RADIUS.capsule,
    backgroundColor: COLOR.surfaceRaised,
    borderWidth: SPACE.xxs,
    borderColor: TEASE_RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlap: { marginLeft: -SPACE.sm },
  shrink: { flexShrink: 1 },
  note: { textAlign: 'center' },
  /** The board's .cd: one centred column, 6 apart. */
  door: { alignItems: 'center', gap: SPACE.xs + SPACE.xxs },
  /** The board's .code: 40/48, 4 apart, so a code reads letter by letter across a counter. */
  code: { lineHeight: CODE_LINE, letterSpacing: SPACE.xs, fontVariant: ['tabular-nums'] },
  turn: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  mono: { fontFamily: FONT_FAMILY.mono[500] },
  ring: { transform: [{ rotate: '-90deg' }] },
})
