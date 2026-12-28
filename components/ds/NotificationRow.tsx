import { Image } from 'expo-image'
import { useEffect, useRef, useState } from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { Easing, FadeIn, FadeOut, ReduceMotion, withTiming } from 'react-native-reanimated'

import { Glyph } from '../ui/Glyph'
import { Icon, type IconName } from '../ui/Icon'
import { COLOR, DURATION, EASING, ICON, MATERIAL, PRESS, RADIUS, SPACE, MAX_FONT_SCALE } from '../../lib/design/tokens'
import { H } from '../../lib/haptics'
import { useReducedMotion } from '../../lib/motion'
import { Avatar } from './Avatar'
import { Button, ROW_ACTION_HEIGHT } from './Button'
import { Creature, creatureFor } from './Creature'
import { CrewEmblem } from './CrewEmblem'
import { CategoryPlate } from './EventCard'
import { Badge, PresenceDot } from './MonoFamily'
import { announceOutcome, font, PRESSED_WASH, useBoldText, useIncreaseContrast, useLargeText, useSelection, useTwoLineNames } from './shared'
import { ContainedCover } from './LinkPreviewCard'

/** Someone in a stack, as the server lets you see them: a photo only where the face is already yours to see. */
export type StackPerson = { pseudonym: string } | { uri: string }

/**
 * Who the actor is to you (Flow 9 `visual`, 9.3): a photo only where you may
 * already see the face; a creature for someone pseudonymous; a raised glyph
 * tile for the system; the emblem for a crew; the event's cover with a badge
 * for logistics; a stack with +N for merged rows.
 */
export type NotificationVisualSpec =
  /** A named person's photo, over their initial while it loads (`Avatar` photo); with no `name`, over their hue disc alone. */
  | { type: 'photo'; uri: string; name?: string }
  | { type: 'creature'; pseudonym: string }
  /** A named person with no photo: their initial on their hue disc (`personFace`). */
  | { type: 'initial'; name: string }
  | { type: 'glyph'; icon: IconName }
  | { type: 'emblem'; seed: string }
  | { type: 'event'; cover?: string | null; badge: IconName; cancelled?: boolean; category?: string }
  | { type: 'stack'; people: readonly StackPerson[]; extra?: number }

/** Flow 9 `visual`, as shares of the visual's side: a tile's corner, a stack's faces and their step, up to three. */
const TILE_CORNER = 0.25
const STACK_FACE = 0.7
const STACK_STEP = 0.15
const STACK_MAX = 3
/** The event badge: a 20 pt disc of the ground, 4 past the cover's corner, its glyph quiet and 12 (mock-up 06); 10 and white on the 32 pt banner. */
const EVENT_BADGE = SPACE.lg + SPACE.xs
const EVENT_BADGE_GLYPH = { 48: SPACE.md, 32: SPACE.sm + SPACE.xxs } as const
/** A cancelled cover: grey at 70% (the greyscale is Android's; iOS draws the fade alone). */
const CANCELLED_OPACITY = 0.7
const STALE_OPACITY = 0.5
/** A title's and a context's lines below the accessibility sizes (mock-up 06). */
const TITLE_LINES = 2
const CONTEXT_LINES = 1
/** From `TWO_LINE_NAMES_FROM`, where one line starts to cut the context's end, which is when it happened. */
const LARGER_CONTEXT_LINES = 2
/**
 * At the accessibility sizes the verb must never be cut (Flow 9 · 8), but a cap, not unclamped: iOS lays an unclamped Text out
 * with NSLineBreakByClipping, and a word wider than the column ("Thiruvananthapuram" at AX) broke mid-word and pushed the next
 * line out of the row ("…Night Owls are her", seen on the sim). Eight lines hold the 89-character title at the largest size.
 */
const AX_TITLE_LINES = 8
const AX_CONTEXT_LINES = 3
/** Mock-up 06: a row's visual (the in-app banner draws it at 32), and the row with its line. */
const ROW_VISUAL = 48
const ROW_HEIGHT = 80

/**
 * A notification's leading visual at 48 (a row, mock-up 06) or 32 (the in-app banner).
 * Decorative: the title beside it names the actor. `ground` is the colour it
 * sits on, so a stack's faces and the event badge cut out of it. `play` runs a glyph tile's verb once (a row's; the banner has none).
 */
export function NotificationVisual({
  visual,
  size,
  ground = COLOR.ink,
  play,
  testID,
}: {
  visual: NotificationVisualSpec
  size: 32 | 48
  ground?: string
  play?: boolean
  testID?: string
}) {
  const corner = Math.round(size * TILE_CORNER)
  const box = { width: size, height: size }
  return (
    <View testID={testID} style={box} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {visual.type === 'photo' ? <Avatar kind="photo" uri={visual.uri} name={visual.name ?? ''} size={size} testID={testID && `${testID}-face`} /> : null}
      {visual.type === 'creature' ? <Avatar kind="creature" pseudonym={visual.pseudonym} size={size} testID={testID && `${testID}-face`} /> : null}
      {visual.type === 'initial' ? <Avatar kind="initial" name={visual.name} size={size} testID={testID && `${testID}-face`} /> : null}
      {visual.type === 'emblem' ? <CrewEmblem seed={visual.seed} size={size} /> : null}
      {visual.type === 'glyph' ? (
        <View testID={testID && `${testID}-tile`} style={[box, styles.center, styles.tile, { borderRadius: corner }]}>
          {play === undefined ? <Icon name={visual.icon} size={ICON.inline} /> : <Glyph name={visual.icon} size={ICON.control} color={COLOR.textPrimary} play={play} />}
        </View>
      ) : null}
      {visual.type === 'event' ? (
        <>
          <View testID={testID && `${testID}-cover`} style={[box, styles.cover, { borderRadius: corner }, visual.cancelled && styles.cancelled]}>
            {visual.cover ? (
              <ContainedCover uri={visual.cover} auto />
            ) : (
              <CategoryPlate category={visual.category} size={size} testID="notification-event-plate" />
            )}
          </View>
          <View testID={testID && `${testID}-badge`} style={[styles.eventBadge, { backgroundColor: ground }]}>
            <Icon name={visual.badge} size={EVENT_BADGE_GLYPH[size]} color={size === ROW_VISUAL ? COLOR.textSecondary : undefined} />
          </View>
        </>
      ) : null}
      {visual.type === 'stack' ? <Stack people={visual.people} extra={visual.extra} size={size} ground={ground} /> : null}
    </View>
  )
}

function Stack({ people, extra, size, ground }: { people: readonly StackPerson[]; extra?: number; size: number; ground: string }) {
  const shown = people.slice(0, STACK_MAX)
  const face = Math.round(size * STACK_FACE)
  const step = Math.round(size * STACK_STEP)
  return (
    <>
      {shown.map((p, i) => (
        <View key={i} style={[styles.stacked, { left: i * step, top: i * step, zIndex: shown.length - i }]}>
          {'uri' in p ? (
            <View style={[styles.stackPhoto, { width: face, height: face, borderColor: ground }]}>
              <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
            </View>
          ) : (
            <Creature {...creatureFor(p.pseudonym)} size={face} ring={ground} />
          )}
        </View>
      ))}
      {extra ? (
        <View style={styles.extra}>
          <Badge text={`+${extra}`} ring={ground} />
        </View>
      ) : null}
    </>
  )
}

/** Accept and Join are `lit` (a glyph before the label); Decline and View are `secondary`. */
export type NotificationAction = { label: string; kind: 'lit' | 'secondary'; icon?: IconName; onPress: () => void }

export type NotificationRowProps = {
  visual: NotificationVisualSpec
  title: string
  /** One line (more as the text grows): where it came from and when, as the flow writes it ("Vinyl Night · 2 min ago"). */
  context: string
  /** Unseen: the 8 pt orange dot (none on a request: its pills say it). */
  fresh?: boolean
  /** A request's 36 pt pills: Accept / Join lit, Decline / View / Not now raised. */
  actions?: NotificationAction[]
  /** pending: the tapped pill is busy (the first, if it came in pending) and the rest wait · done: the outcome replaces the pills · stale: dimmed, "This request is no longer open". */
  state?: 'pending' | 'done' | 'stale'
  /** The outcome, "You're friends". */
  doneText?: string
  /** Where the push would go. */
  onPress?: () => void
  /** A history line that leads somewhere to be answered (a talk-ask, requests placement A): the chevron, never the unread dot. */
  chevron?: boolean
  testID?: string
}

/**
 * `H.success` and the outcome said once when a request is recorded (pending → done, the server's answer); never for a row that
 * arrives done. Returns whether this row was answered while it was on screen: only then does the outcome come in and the ✓ draw.
 */
function useRecordedOutcome(state: NotificationRowProps['state'], doneText: string | undefined) {
  const was = useRef(state)
  // Derived during render (not from the ref, which is for the effect): the previous state is kept beside the verdict.
  const [seen, setSeen] = useState(state)
  const [answered, setAnswered] = useState(false)
  if (seen !== state) {
    setSeen(state)
    setAnswered(seen === 'pending' && state === 'done')
  }
  useEffect(() => {
    if (state === 'done' && was.current === 'pending') {
      H.success()
      if (doneText) announceOutcome(doneText)
    }
    was.current = state
    // `doneText` is read as it stood when the answer came.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])
  return answered
}

/** The outcome line, in the pills' slot: it comes in over `base` and the ✓ draws itself on the frame it lands (Reduce Motion: the fade alone, the ✓ drawn at once, `Glyph`). */
function DoneLine({ text, answered, bold, reduceMotion, testID }: { text: string; answered: boolean; bold: boolean; reduceMotion: boolean; testID?: string }) {
  const sel = useSelection()
  // `Glyph` plays on the edge false → true after mount, so an answered row's ✓ draws once; a row that arrives done shows it drawn.
  const [drawn, setDrawn] = useState(false)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (answered) setDrawn(true)
  }, [answered])
  return (
    <Animated.View testID={testID} entering={answered ? (reduceMotion ? OUTCOME_IN_REDUCED : OUTCOME_IN) : undefined} accessibilityLiveRegion="polite" style={styles.done}>
      <Glyph name="check" size={ICON.inline} color={sel.glyph} active play={drawn} testID={testID && `${testID}-check`} />
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.ink]}>{text}</Text>
    </Animated.View>
  )
}

/**
 * One notification, a flat row on the page (mock-up 06; its states, Flow 9 · 9.3): a 48 pt visual, the title and one line of
 * context (they grow to 2x and open up at the accessibility sizes), the orange dot at its end while new, and a line under it.
 * The screen's gutter is its inset. A request hangs from its title's first line and adds its pills; a stale row dims its visual
 * to 50% and says "This request is no longer open".
 *
 * The row is one button, "{title}, {context}, new", silent like every row; the
 * pills follow it as buttons. Unread → read (motion #29): the dot leaves over `quick`, never while it is being read (the screen decides when `fresh` ends). A lit pill (Accept, Join) plays `H.primary`
 * on press-in and the row plays `H.success` when the server records it (the
 * Flow 9 prototype); Decline plays nothing. Pressed: the row wash on iOS, the
 * ripple on Android. Text scales and the row grows.
 */
export function NotificationRow({
  visual,
  title,
  context,
  fresh = false,
  actions,
  state,
  doneText,
  onPress,
  chevron = false,
  testID,
}: NotificationRowProps) {
  const bold = useBoldText()
  const contrast = useIncreaseContrast()
  // At the accessibility sizes the title takes up to eight lines: two cut the verb ("Marc-André wants to be frie…", Flow 9 · 8).
  const large = useLargeText()
  const twoLines = useTwoLineNames()
  const reduceMotion = useReducedMotion()
  const answered = useRecordedOutcome(state, doneText)
  /** The pill that was tapped carries the spinner while the request is pending; the others wait. */
  const [tapped, setTapped] = useState(0)
  const stale = state === 'stale'
  const done = state === 'done' && doneText ? doneText : null
  const line = stale ? 'This request is no longer open' : context
  const pills = actions?.length && !stale && state !== 'done' ? actions : null
  const detail = contrast ? COLOR.textPrimary : COLOR.textSecondary
  // A request keeps its slot whatever it became (the pills, the outcome, or empty once stale), so the row never jumps.
  const slot = pills || done || stale

  return (
    <View testID={testID} style={[styles.row, contrast && styles.rowContrast]}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessible
        accessibilityLabel={[title, line, done, fresh ? 'new' : null].filter(Boolean).join(', ')}
        android_ripple={{ color: PRESSED_WASH.android }}
        style={({ pressed }) => [styles.press, large && styles.hung, slot ? [styles.hung, styles.overSlot] : null, pressed && Platform.OS === 'ios' ? { backgroundColor: PRESSED_WASH.ios } : null]}
      >
        <View testID={testID && `${testID}-visual`} style={stale ? { opacity: STALE_OPACITY } : null}>
          <NotificationVisual visual={visual} size={ROW_VISUAL} play={state === 'done'} testID={testID && `${testID}-art`} />
        </View>
        <View style={styles.text}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE.bodyStrong}
            numberOfLines={large ? AX_TITLE_LINES : TITLE_LINES}
            style={[font('control', bold), { color: stale ? COLOR.textSecondary : COLOR.textPrimary }]}
          >
            {title}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} numberOfLines={large ? AX_CONTEXT_LINES : twoLines ? LARGER_CONTEXT_LINES : CONTEXT_LINES} style={[font('note', bold), { color: stale ? COLOR.textTertiary : detail }]}>{line}</Text>
        </View>
        {chevron ? (
          <View style={styles.dot} testID={testID && `${testID}-chevron`}>
            <Icon name="chevron-right" size={ICON.control} color={detail} />
          </View>
        ) : fresh && !pills ? (
          // Motion #29, unread → read: the dot leaves over `quick`. Reduce Motion: it goes.
          <Animated.View style={styles.dot} exiting={reduceMotion ? undefined : DOT_EXIT}>
            <PresenceDot size={SPACE.sm} color={COLOR.brandOrange} testID={testID && `${testID}-dot`} />
          </Animated.View>
        ) : null}
      </Pressable>
      {slot ? (
        // One slot at the pills' height: the pills fold away over `quick` (scaled to 0.97) as the outcome line comes in over them,
        // so the row never changes height. Reduce Motion: a crossfade.
        <View testID={testID && `${testID}-slot`} style={styles.slot}>
          {done ? <DoneLine text={done} answered={answered} bold={bold} reduceMotion={reduceMotion} testID={testID && `${testID}-done`} /> : null}
          {pills ? (
            <Animated.View exiting={reduceMotion ? PILLS_OUT_REDUCED : pillsOut} style={styles.pills}>
              {pills.map((a, i) => (
                <Button
                  key={a.label}
                  testID={testID && `${testID}-pill-${i}`}
                  kind={a.kind}
                  size="sm"
                  icon={a.icon}
                  label={a.label}
                  loading={state === 'pending' && i === tapped}
                  disabled={state === 'pending' && i !== tapped}
                  pressHaptic={a.kind === 'lit' ? H.primary : false}
                  onPress={() => {
                    setTapped(i)
                    a.onPress()
                  }}
                />
              ))}
            </Animated.View>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

/** The pills fold: opacity to 0 and a squeeze to the press scale over `quick`, as the outcome takes their place. */
const pillsOut = () => {
  'worklet'
  const t = { duration: DURATION.quick, easing: Easing.bezier(...EASING.exit) }
  return {
    initialValues: { opacity: 1, transform: [{ scale: 1 }] },
    animations: { opacity: withTiming(0, t), transform: [{ scale: withTiming(PRESS.scale, t) }] },
  }
}
/** Reduce Motion keeps the crossfade (the spec: "crossfade only"): opacity alone, so it plays whatever the setting. */
const PILLS_OUT_REDUCED = FadeOut.duration(DURATION.quick).easing(Easing.bezier(...EASING.exit)).reduceMotion(ReduceMotion.Never)
/** The outcome line arrives over `base` on the entrance curve, over the pills it replaces. */
const OUTCOME_IN = FadeIn.duration(DURATION.base).easing(Easing.bezier(...EASING.entrance))
const OUTCOME_IN_REDUCED = OUTCOME_IN.reduceMotion(ReduceMotion.Never)

/** The unread dot's way out (motion #29). */
const DOT_EXIT = FadeOut.duration(DURATION.quick).easing(Easing.bezier(...EASING.exit))

/** Where the text column starts: past the visual and the gap. */
const TEXT_INSET = ROW_VISUAL + SPACE.lg

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  tile: { backgroundColor: COLOR.surfaceRaised },
  cover: { overflow: 'hidden', backgroundColor: COLOR.surfaceRaised },
  cancelled: { opacity: CANCELLED_OPACITY, filter: [{ grayscale: 1 }] },
  stackPhoto: { borderRadius: RADIUS.capsule, borderWidth: SPACE.xxs, overflow: 'hidden' },
  // Centred whatever the row does: beside a tall title the dot is the row's, not a line's.
  dot: { alignSelf: 'center' },
  eventBadge: {
    position: 'absolute',
    right: -SPACE.xs,
    bottom: -SPACE.xs,
    width: EVENT_BADGE,
    height: EVENT_BADGE,
    borderRadius: RADIUS.capsule,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stacked: { position: 'absolute' },
  extra: { position: 'absolute', right: -(SPACE.xs + SPACE.xxs), bottom: -SPACE.xs },
  // The line is inside the 80, as the mock-up's border is.
  row: { minHeight: ROW_HEIGHT, borderBottomWidth: 1, borderBottomColor: COLOR.divider },
  rowContrast: { borderBottomColor: MATERIAL.hairlineIncreaseContrast },
  press: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: SPACE.lg, paddingVertical: SPACE.sm },
  hung: { alignItems: 'flex-start' },
  overSlot: { flexGrow: 0, paddingTop: SPACE.lg, paddingBottom: SPACE.md },
  text: { flex: 1, minWidth: 0 },
  ink: { color: COLOR.textPrimary },
  // The pills' slot: the row's height is the same with the pills and with the outcome line.
  slot: { minHeight: ROW_ACTION_HEIGHT, marginBottom: SPACE.lg, marginLeft: TEXT_INSET },
  done: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm },
})
