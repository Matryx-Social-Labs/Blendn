import { BAR_BOTTOM, barCircle, barHeight, barTop } from '../../lib/barGeometry'
import { useBanterPress } from './pressGuard'
import { Image } from 'expo-image'
import type { ReactNode } from 'react'
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, FadeIn, FadeOut, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { COLOR, DURATION, EASING, FONT_FAMILY, ICON, MAX_FONT_SCALE, RADIUS, SIZE, SPACE, TYPE } from '../../lib/design/tokens'
import { useReducedMotion } from '../../lib/motion'
import { OPACITY } from '../../lib/theme'
import { clockTime, unbroken } from '../../lib/time'
import { personFace } from '../../lib/personFace'
import { Avatar } from '../ds/Avatar'
import { Button } from '../ds/Button'
import { CrewEmblem } from '../ds/CrewEmblem'
import { IconButton } from '../ds/IconButton'
import { CategoryPlate } from '../ds/EventCard'
import { Badge, monoCaption, MonoRun, PresenceDot, ScrimPill, TimeBadge } from '../ds/MonoFamily'
import { RollingNumber } from '../ds/RollingNumber'
import { CONTROL_FONT_CAP, font, GroundProvider, SELECTION, useAnnounced, useBoldText, useLargeText, useSelection, useTwoLineNames } from '../ds/shared'
import { Icon, type IconName } from '../ui/Icon'
import { Material } from '../ui/Material'
import { PhotoScrim } from '../ui/GradientFill'

/** The Banter's rows: 52 pt avatars on a 64 pt row (Flow 5 Banter frames). */
export const ROW_AVATAR = 52
const ROW_HEIGHT = 64
/** A room's or crew's square: 12 pt corners. */
const SQUARE_RADIUS = RADIUS.rowInCard - SPACE.xs
/** A Blend's two emblems, 36 pt, overlapping corner to corner. */
const PAIR = 36
/** The Live now hero: 148 tall, 24 round. */
const HERO_HEIGHT = 148
const REQUEST_FACE = 40
/** A Blend under Live now: an 88 pt card. */
const BLEND_HEIGHT = 88

/**
 * The Banter's glass header (Flow 5 #01–#15, R2-D2 #05): "Banter" in the
 * display face; on the right the bell (Notifications), search, and Mark all
 * read — dimmed when nothing is unread.
 */
export function BanterHeader({
  bell,
  searching,
  onSearch,
  canMarkAll,
  onMarkAll,
}: {
  bell: ReactNode
  searching: boolean
  onSearch: () => void
  canMarkAll: boolean
  onMarkAll: () => void
}) {
  const insets = useSafeAreaInsets()
  const bold = useBoldText()
  const android = Platform.OS === 'android'
  return (
    // The height is the one the list below is laid out from (`banterHeaderHeight`), so it cannot drift from it.
    // `-bar`: the visual checker reads rows scrolling under it as the design, not an overlap (rc7: "Farah Shah" over "Banter").
    <Material role="bar" testID="banter-bar" style={[styles.header, { paddingTop: barTop(insets.top), height: banterHeaderHeight(insets.top, android) }]}>
      <Text accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={titleScaleCap(android)} style={[font('display', bold, undefined, titleScaleCap(android)), styles.ink, styles.grow]}>
        Banter
      </Text>
      <View style={styles.actions}>
        {bell}
        <IconButton icon="search" accessibilityLabel="Search conversations" selected={searching} onPress={onSearch} testID="banter-search-toggle" />
        {/* Only when something is unread (Flow 9 A · 4): an action that does nothing is not drawn. It fades in with the first unread. */}
        {canMarkAll ? (
          <Animated.View entering={MARK_ALL_IN} exiting={MARK_ALL_OUT}>
            <IconButton icon="check-check" accessibilityLabel="Mark all read" onPress={onMarkAll} testID="banter-mark-all" />
          </Animated.View>
        ) : null}
      </View>
    </Material>
  )
}

const MARK_ALL_IN = FadeIn.duration(DURATION.quick).easing(Easing.bezier(...EASING.entrance))
const MARK_ALL_OUT = FadeOut.duration(DURATION.quick).easing(Easing.bezier(...EASING.exit))

/** The header's height under the status bar: the frames' 116 on a 402 pt iPhone, 120 on Android's 48 dp circles. */
export const banterHeaderHeight = (insetTop: number, android: boolean) => barHeight(insetTop, android)

/** The title grows with the text size only as far as its line still fits the circle row (40 pt in 44, 48 on Android), so the header's height holds. */
export const titleScaleCap = (android: boolean) => barCircle(android) / TYPE.display.lineHeight

/**
 * The room you're standing in (Flow 5 #03): its cover full-bleed under a
 * scrim, a still Live badge, a rolling "N in the room", the last line — or,
 * when the organiser locked it, that, as a status rather than speech.
 */
export function LiveHero({
  title,
  coverUrl,
  count,
  here = false,
  line,
  unread,
  muted,
  onPress,
  testID,
}: {
  title: string
  coverUrl?: string | null
  count: number
  /** A place's room: "You’re here", never a count (R4-D5 5-3, D-19). */
  here?: boolean
  line: string | null
  unread: number
  muted: boolean
  onPress: () => void
  testID?: string
}) {
  onPress = useBanterPress(onPress)
  const bold = useBoldText()
  const largeText = useLargeText()
  const twoLines = useTwoLineNames()
  const reduceMotion = useReducedMotion()
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[title, 'live', here ? 'You’re here' : count ? `${count} in the room` : null, unread ? `${unread} new` : null, line].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.hero, pressed && styles.pressed]}
    >
      {/* No cover is the plate in the Banter's hue, as the Scene and Room info draw it (D8, D31): never a flat grey card. */}
      {coverUrl ? (
        <Image source={{ uri: coverUrl }} recyclingKey={coverUrl} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} />
      ) : (
        <CategoryPlate testID={testID && `${testID}-plate`} />
      )}
      <PhotoScrim style={styles.heroScrim} />
      <View style={styles.heroTop}>
        <TimeBadge when="Live" />
        {muted ? (
          <ScrimPill>
            <Icon name="bell-off" size={ICON.inline} />
          </ScrimPill>
        ) : null}
      </View>
      {unread ? (
        <Animated.View style={styles.heroBadge} exiting={leaves(reduceMotion)}>
          <Badge text={`${unread} new`} size={22} />
        </Animated.View>
      ) : null}
      <View style={styles.heroFoot}>
        <View style={styles.grow}>
          <Text numberOfLines={twoLines ? 2 : 1} maxFontSizeMultiplier={MAX_FONT_SCALE.heading} style={[font('heading', bold), styles.ink]}>
            {title}
          </Text>
          {line ? (
            <Text numberOfLines={largeText ? 2 : 1} maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.ink]}>
              {line}
            </Text>
          ) : null}
        </View>
        {here ? (
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.ink]}>You’re here</Text>
        ) : count ? (
          <View style={styles.heroCount}>
            <RollingNumber value={count} role="title" />
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE.caption} style={[font('caption', bold), styles.ink]}>in the room</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  )
}

/** A Blend open tonight, under Live now (R2-D2 #03): the two sides' emblems, "Open now · closes 4 AM". */
export function BlendLiveCard({
  title,
  seeds,
  closesAt,
  unread,
  onPress,
}: {
  title: string
  seeds: [string | null, string | null]
  closesAt: string | null
  unread: number
  onPress: () => void
}) {
  onPress = useBanterPress(onPress)
  const bold = useBoldText()
  const twoLines = useTwoLineNames()
  const reduceMotion = useReducedMotion()
  // "4 AM": a Blend's closing hour, the app's one clock, kept in one piece when the line wraps (rc7 D13).
  const closes = closesAt ? unbroken(clockTime(closesAt)) : null
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[title, closes ? `open now, closes ${closes}` : 'open now', unread ? `${unread} new` : null].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.blend, pressed && styles.pressed]}
    >
      <PairEmblem seeds={seeds} ring={COLOR.surface} />
      <View style={styles.grow}>
        <Text numberOfLines={twoLines ? 2 : 1} maxFontSizeMultiplier={MAX_FONT_SCALE.bodyStrong} style={[font('bodyStrong', bold), styles.ink]}>
          {title}
        </Text>
        <View style={styles.inline}>
          <PresenceDot kind="live" />
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.secondary, styles.shrink]}>
            {closes ? 'Open now · closes ' : 'Open now'}
            {/* The close time is a tag: it stops at the control cap, so "4 AM" never outgrows its line (TG-03). */}
            {closes ? <Text maxFontSizeMultiplier={CONTROL_FONT_CAP} style={[font('meta', bold, FONT_FAMILY.mono[500]), styles.ink]}>{closes}</Text> : null}
          </Text>
        </View>
      </View>
      {unread ? (
        <Animated.View exiting={leaves(reduceMotion)}>
          <Badge text={`${unread} new`} size={22} />
        </Animated.View>
      ) : null}
    </Pressable>
  )
}


/**
 * A request that needs an answer (Flow 5 #05, R3-0 C11, R2-D2 #02): a solid
 * card, the asker and their note verbatim in two lines, the time, ⋯, then
 * Decline and Accept (or Join, for a crew invite) at 48 — Decline first.
 */
/** A quiet line with an eye: what an answer will show (the Lobby's names-on-accept, `NAMES_ON_ACCEPT`). */
export function EyeNote({ text, testID, style }: { text: string; testID?: string; style?: StyleProp<ViewStyle> }) {
  const bold = useBoldText()
  return (
    <View testID={testID} style={[styles.eyeNote, style]}>
      <Icon name="eye" size={ICON.inline} color={COLOR.textSecondary} />
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.secondary, styles.grow]}>
        {text}
      </Text>
    </View>
  )
}

export function RequestCard({
  face,
  name,
  met,
  note,
  consent,
  foot,
  time,
  pending = false,
  onAccept,
  onDecline,
  onMore,
  onOpen,
  testID,
}: {
  face: ReactNode
  name: string
  /** Where you met ("Met in the room at …", `metInLine`), on its own line in the world's light (Flow 5 · B-A rq). */
  met?: string | null
  note: string
  /** What saying yes will show, said above Decline / Accept (`EyeNote`). */
  consent?: string
  /** A quiet line under the answers: what became of one that did not go through. */
  foot?: string
  time: string
  pending?: boolean
  onAccept: () => void
  onDecline: () => void
  onMore?: () => void
  /** The face and name open their profile. */
  onOpen?: () => void
  testID?: string
}) {
  onAccept = useBanterPress(onAccept)
  onDecline = useBanterPress(onDecline)
  onMore = useBanterPress(onMore)
  onOpen = useBanterPress(onOpen)
  const bold = useBoldText()
  // A failed answer appears in place (M24): said on iOS, a live region on Android.
  useAnnounced(foot)
  const largeText = useLargeText()
  const twoLines = useTwoLineNames()
  const sel = useSelection()
  return (
    // The card is a surface: its "…" draws the solid disc in the card's chip tone, not glass with nothing to refract (C20).
    <GroundProvider value="surface">
      <View testID={testID} style={styles.request}>
        <View style={styles.requestHead}>
          <Pressable
            onPress={onOpen}
            disabled={!onOpen}
            accessibilityRole={onOpen ? 'button' : 'text'}
            accessibilityLabel={[name, met, note, time].filter(Boolean).join('. ')}
            accessibilityHint={onOpen ? 'Opens their profile' : undefined}
            style={styles.requestWho}
          >
            {face}
            <View style={styles.grow}>
              {/*
                Reading text, as a Banter row's (D2): each grows to its role's cap and, at the accessibility sizes, doubles its lines
                rather than cut the name to "Arn…" (RC drive 5: uncapped, the name was 61 pt on one line).
              */}
              <Text numberOfLines={twoLines ? 2 : 1} maxFontSizeMultiplier={MAX_FONT_SCALE.bodyStrong} style={[font('bodyStrong', bold), styles.ink]}>
                {name}
              </Text>
              {met ? (
                <Text testID={testID && `${testID}-met`} numberOfLines={largeText ? 2 : 1} maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), { color: sel.glyph }]}>
                  {met}
                </Text>
              ) : null}
              <Text numberOfLines={largeText ? 4 : 2} maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.secondary]}>
                {note}
              </Text>
            </View>
          </Pressable>
          {/* The time is a tag beside the row's control, as the Banter row's: it stops where a control does. Read in the card's label, not a stop alone. */}
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <TimeTag time={time} />
          </View>
          {onMore ? <IconButton icon="ellipsis" accessibilityLabel={`More options for the request from ${name}`} onPress={onMore} testID={testID && `${testID}-more`} /> : null}
        </View>
        {/* Board 06 (L-A): the line stands apart from the row above and the answer below (20 / 22 pt with the card's gap). */}
        {consent ? <EyeNote text={consent} testID={testID && `${testID}-consent`} style={styles.requestConsent} /> : null}
        <View style={styles.requestActions}>
          <Button
            kind="secondary"
            size="md"
            label="Decline"
            accessibilityLabel={`Decline the request from ${name}`}
            disabled={pending}
            onPress={onDecline}
            style={styles.grow}
            testID={testID && `${testID}-decline`}
          />
          {/* Its H.success comes with the server's answer (Flow 5 #05), so no press haptic. */}
          <Button
            kind="lit"
            size="md"
            icon="user-check"
            label="Accept"
            accessibilityLabel={`Accept the request from ${name}`}
            loading={pending}
            pressHaptic={false}
            onPress={onAccept}
            style={styles.grow}
            testID={testID && `${testID}-accept`}
          />
        </View>
        {foot ? (
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} accessibilityLiveRegion="polite" style={[font('meta', bold), styles.secondary]}>
            {foot}
          </Text>
        ) : null}
      </View>
    </GroundProvider>
  )
}

/**
 * A request's 40 pt face: a named sender (a message request carries their name) by `personFace`, their photo or initial; an
 * anonymous asker (a Lobby ask) their creature on `pseudonym`.
 */
export function RequestFace({ photo, name, pseudonym }: { photo?: string | null; name?: string; pseudonym?: string }) {
  const face = name !== undefined ? personFace({ named: true, name, photo }) : personFace({ named: false, name: pseudonym ?? 'Someone' })
  return <Avatar size={REQUEST_FACE} {...face} />
}

export type RowFace =
  /** `named`: the server shows who they are (a revealed DM, an accepted request); `personFace` picks the picture. */
  | { kind: 'person'; named: boolean; name: string; photo?: string | null }
  | { kind: 'room'; cover?: string | null }
  | { kind: 'crew'; seed: string | null }
  | { kind: 'pair'; seeds: [string | null, string | null] }
  /** A Lobby room (Flow 5 C5 B-A): what its post is about, on the rose tile, as the Lobby's own kind pill draws it. */
  | { kind: 'glyph'; icon: IconName }

/** What line 2 says (precedence: a status chip, then not sent, then a draft, then the last message). */
export type RowLine =
  | { kind: 'text'; text: string }
  | { kind: 'chip'; icon: IconName; text: string; warn?: boolean }
  | { kind: 'failed' }
  | { kind: 'draft'; text: string }

/**
 * A conversation row (Flow 5 #03–#15, R2-D2, R3-D5 5.8): 64 tall, never a
 * hairline. A person is round; a room or a crew is a rounded square. Unread
 * is three changes and a dot, never a height change: the line goes white and
 * medium, the time white, and the dot pops in (#28) into a slot kept for it.
 * Muted is a bell-slash, never the word. Opaque, so a SwipeRow's tray stays
 * under it.
 */
export function BanterRow({
  face,
  title,
  line,
  time,
  unread,
  muted = false,
  onPress,
  accessibilityLabel,
  testID,
}: {
  face: RowFace
  title: string
  line: RowLine
  time: string
  unread: boolean
  muted?: boolean
  /** Its own press; inside a SwipeRow the SwipeRow takes it. */
  onPress?: () => void
  /** Read as one element ("{title}, {line}, {time}, unread"); inside a SwipeRow the SwipeRow is read. */
  accessibilityLabel?: string
  testID?: string
}) {
  onPress = useBanterPress(onPress)
  const bold = useBoldText()
  const largeText = useLargeText()
  const twoLines = useTwoLineNames()
  const sel = useSelection()
  const reduceMotion = useReducedMotion()
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={!onPress}
      // Unlabelled, a SwipeRow around it is the element: no stop of its own (Android focuses a bare Pressable, so TalkBack stopped twice).
      accessible={!!accessibilityLabel}
      focusable={!!accessibilityLabel}
      importantForAccessibility={accessibilityLabel ? 'auto' : 'no'}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <RowAvatar face={face} />
      <View style={styles.rowText}>
        <View style={styles.inline}>
          {/*
            Reading text, not a control (D2): it grows to its cap like the line under it, and at the accessibility sizes takes
            two lines rather than one word. Capped at 1.3 it read smaller than its own preview ("Crashing…" over a 1.3× title).
          */}
          <Text numberOfLines={twoLines ? 2 : 1} maxFontSizeMultiplier={MAX_FONT_SCALE.bodyStrong} style={[font('bodyStrong', bold), styles.ink, styles.shrink]}>
            {title}
          </Text>
          {muted ? <Icon name="bell-off" size={ICON.inline} color={COLOR.textSecondary} /> : null}
        </View>
        <Line line={line} unread={unread} lines={largeText ? 2 : 1} />
      </View>
      <View style={styles.rowEnd}>
        <TimeTag time={time} ink={unread} />
        <View style={styles.dotSlot}>
          {unread ? (
            <Animated.View entering={reduceMotion ? undefined : dotIn} exiting={reduceMotion ? undefined : FadeOut.duration(DURATION.quick)}>
              {/* The world's light, as Notifications draws it (D28): white is for counts. */}
              <PresenceDot kind="unread" color={sel.glyph} testID={testID && `${testID}-dot`} />
            </Animated.View>
          ) : null}
        </View>
      </View>
    </Pressable>
  )
}

/**
 * A row's time, a tag beside its control (it stops at the control cap): a word in the sans ("Yesterday", "Tue", "now",
 * "Oct"), a run with digits in Geist Mono ("10h", "4"), so one column never sets "Yesterday" in mono beside a sans "7h"
 * and no space takes a mono cell (RC audit C17, C16).
 */
export function TimeTag({ time, ink = false }: { time: string; ink?: boolean }) {
  const bold = useBoldText()
  return (
    // A time with digits is Geist Mono, its spaces in the brand face (`MonoRun`, DS-09: "1:12 PM" never reads
    // double-spaced); a word ("Yesterday") is the sans.
    <Text maxFontSizeMultiplier={CONTROL_FONT_CAP} style={[/\d/.test(time) ? monoCaption(bold) : font('caption', bold), ink ? styles.ink : styles.tertiary]}>
      {/\d/.test(time) ? <MonoRun text={time} /> : time}
    </Text>
  )
}

/** #29: the unread pill leaves as a fade over `quick`; Reduce Motion: it is simply gone. */
const leaves = (reduceMotion: boolean) => (reduceMotion ? undefined : FadeOut.duration(DURATION.quick))

/**
 * DS #28: the unread dot appears 0.8 → 1 with a fade over quick: never from nothing (the stock zoom starts at scale 0). Under Reduce
 * Motion it is simply there.
 */
export const dotIn = () => {
  'worklet'
  return {
    initialValues: { opacity: 0, transform: [{ scale: 0.8 }] },
    animations: {
      opacity: withTiming(1, { duration: DURATION.quick }),
      transform: [{ scale: withTiming(1, { duration: DURATION.quick, easing: Easing.bezier(...EASING.snapOut) }) }],
    },
  }
}

/** How a row is read: "{title}, {line}, {time}, unread". */
export function rowLabel(title: string, line: RowLine, time: string, unread: boolean, muted = false) {
  const said = line.kind === 'failed' ? 'Not sent, tap to retry' : line.kind === 'draft' ? `Draft, ${line.text}` : line.text
  return [title, muted ? 'muted' : null, said, time, unread ? 'unread' : null].filter(Boolean).join(', ')
}

/** A row's second line: one line, or two at the accessibility sizes (`lines`), at the reading cap; it never clips. */
function Line({ line, unread, lines }: { line: RowLine; unread: boolean; lines: number }) {
  const bold = useBoldText()
  if (line.kind === 'chip') {
    return (
      <View style={[styles.chip, line.warn && styles.chipWarn]}>
        <Icon name={line.icon} size={ICON.inline} />
        <Text numberOfLines={1} maxFontSizeMultiplier={CONTROL_FONT_CAP} style={[font('caption', bold), styles.ink]}>
          {line.text}
        </Text>
      </View>
    )
  }
  if (line.kind === 'failed') {
    // Never colour alone: the circle-alert says it too (R3-D5 5.8).
    return (
      <View style={styles.inline}>
        <Icon name="circle-alert" size={ICON.inline} color={COLOR.destructive} />
        <Text numberOfLines={lines} maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.ink]}>
          Not sent · Tap to retry
        </Text>
      </View>
    )
  }
  if (line.kind === 'draft') {
    return (
      <Text numberOfLines={lines} maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.secondary]}>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={font('meta', bold, FONT_FAMILY.brand[500])}>Draft · </Text>
        {line.text}
      </Text>
    )
  }
  return (
    <Text
      numberOfLines={lines}
      maxFontSizeMultiplier={MAX_FONT_SCALE.meta}
      style={[font('meta', bold, unread ? FONT_FAMILY.brand[500] : undefined), unread ? styles.ink : styles.secondary]}
    >
      {line.text}
    </Text>
  )
}

function RowAvatar({ face }: { face: RowFace }) {
  switch (face.kind) {
    case 'person':
      return <Avatar size={ROW_AVATAR} {...personFace({ named: face.named, name: face.name, photo: face.photo })} />
    case 'room':
      return face.cover ? (
        <Image source={{ uri: face.cover }} recyclingKey={face.cover} contentFit="cover" accessible={false} style={styles.squareFace} />
      ) : (
        <View style={[styles.squareFace, styles.centre]}>
          <Icon name="users" size={ICON.control} color={COLOR.textSecondary} />
        </View>
      )
    case 'crew':
      return face.seed ? (
        <View style={styles.squareFace}>
          <CrewEmblem seed={face.seed} size={ROW_AVATAR} />
        </View>
      ) : (
        <View style={[styles.squareFace, styles.centre]}>
          <Icon name="users" size={ICON.control} color={COLOR.textSecondary} />
        </View>
      )
    case 'pair':
      return <PairEmblem seeds={face.seeds} ring={COLOR.ink} />
    case 'glyph':
      return (
        <View style={[styles.squareFace, styles.centre, styles.glyphFace]}>
          <Icon name={face.icon} size={ICON.control} color={SELECTION.rose.glyph} />
        </View>
      )
  }
}

/** A Blend's two sides: yours top left, theirs bottom right, cut out by a 2 pt ring of what's behind. */
function PairEmblem({ seeds, ring }: { seeds: [string | null, string | null]; ring: string }) {
  const one = (seed: string | null, style: object) => (
    <View style={[styles.pairTile, style]}>
      {seed ? <CrewEmblem seed={seed} size={PAIR} /> : <Icon name="users" size={ICON.inline} color={COLOR.textSecondary} />}
    </View>
  )
  return (
    <View style={styles.pair}>
      {one(seeds[0], styles.pairTop)}
      {one(seeds[1], [styles.pairBottom, { borderColor: ring }])}
    </View>
  )
}

/** Loading (Flow 5 #01): four rows at the real geometry — round, square, round, round. Still. */
export function BanterSkeleton() {
  return (
    <View accessible testID="banter-skeleton" accessibilityLabel="Loading your chats">
      {[true, false, true, true].map((round, i) => (
        <View key={i} style={styles.row}>
          <View style={[styles.block, { width: ROW_AVATAR, height: ROW_AVATAR, borderRadius: round ? RADIUS.capsule : SQUARE_RADIUS }]} />
          <View style={styles.skeletonLines}>
            <View style={[styles.block, styles.lineShort]} />
            <View style={[styles.block, styles.lineLong]} />
          </View>
        </View>
      ))}
    </View>
  )
}
const LINE_SHORT = 140
const LINE_LONG = 220


const styles = StyleSheet.create({
  header: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    paddingLeft: SPACE.gutter,
    paddingRight: SPACE.lg,
    paddingBottom: BAR_BOTTOM,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  grow: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  ink: { color: COLOR.textPrimary },
  secondary: { color: COLOR.textSecondary },
  tertiary: { color: COLOR.textTertiary },
  pressed: { opacity: OPACITY.pressed },
  inline: { flexDirection: 'row', alignItems: 'center', gap: SPACE.xs },
  centre: { alignItems: 'center', justifyContent: 'center' },
  // A floor, not a height: at AX the title takes two lines and the foot grows the card (TG-03).
  hero: { minHeight: HERO_HEIGHT, borderRadius: RADIUS.sheet, overflow: 'hidden', backgroundColor: COLOR.ink, justifyContent: 'flex-end' },
  heroScrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '80%' },
  heroTop: { position: 'absolute', left: SPACE.md, top: SPACE.md, flexDirection: 'row', gap: SPACE.xs },
  heroBadge: { position: 'absolute', right: SPACE.lg, top: SPACE.md },
  // In the flow, under the Live badge's row (its top, the tag, a gap), so a grown title pushes the card down, never under the badge.
  heroFoot: {
    marginTop: SPACE.md + SIZE.tag + SPACE.sm,
    marginHorizontal: SPACE.lg,
    marginBottom: SPACE.md,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: SPACE.md,
  },
  heroCount: { flexDirection: 'row', alignItems: 'baseline', gap: SPACE.xs },
  blend: {
    minHeight: BLEND_HEIGHT,
    borderRadius: RADIUS.sheet,
    backgroundColor: COLOR.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    paddingHorizontal: SPACE.lg,
  },
  request: { borderRadius: RADIUS.sheet, backgroundColor: COLOR.surface, paddingVertical: SPACE.md, paddingHorizontal: SPACE.lg, gap: SPACE.sm },
  requestHead: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  requestWho: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  requestActions: { flexDirection: 'row', gap: SPACE.sm },
  requestConsent: { marginTop: SPACE.md, marginBottom: SPACE.md + SPACE.xxs },
  eyeNote: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.xs },
  row: { minHeight: ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: SPACE.md, backgroundColor: COLOR.ink },
  rowPressed: { backgroundColor: COLOR.surfaceSunken },
  rowText: { flex: 1, minWidth: 0, gap: SPACE.xxs },
  rowEnd: { alignItems: 'flex-end', gap: SPACE.xs },
  dotSlot: { height: SIZE.badge - SPACE.sm, justifyContent: 'center' },
  chip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    height: SPACE.xl,
    paddingHorizontal: SPACE.sm,
    borderRadius: RADIUS.capsule,
    backgroundColor: COLOR.surface,
  },
  chipWarn: { backgroundColor: COLOR.warningTint },
  glyphFace: { backgroundColor: SELECTION.rose.fill },
  squareFace: { width: ROW_AVATAR, height: ROW_AVATAR, borderRadius: SQUARE_RADIUS, overflow: 'hidden', backgroundColor: COLOR.surface },
  pair: { width: ROW_AVATAR, height: ROW_AVATAR },
  pairTile: {
    position: 'absolute',
    width: PAIR,
    height: PAIR,
    borderRadius: SPACE.sm + SPACE.xxs,
    overflow: 'hidden',
    backgroundColor: COLOR.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pairTop: { left: 0, top: 0 },
  pairBottom: { right: 0, bottom: 0, borderWidth: SPACE.xxs },
  block: { backgroundColor: COLOR.surface, borderRadius: RADIUS.thumb },
  skeletonLines: { flex: 1, gap: SPACE.sm },
  lineShort: { width: LINE_SHORT, height: SPACE.lg },
  lineLong: { width: LINE_LONG, height: SPACE.md + SPACE.xxs },
})
