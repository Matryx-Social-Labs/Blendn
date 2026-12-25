import { router } from 'expo-router'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

import { apiClient } from '../../lib/apiClient'
import { COLOR, ICON, MAX_FONT_SCALE, RADIUS, SIZE, SPACE, TYPE } from '../../lib/design/tokens'
import { Logger } from '../../lib/logger'
import { mePreviewFrom, type MePreview, type PreviewCard } from '../../lib/mePreview'
import { DURATION, EASING, useReducedMotion } from '../../lib/motion'
import { personFace } from '../../lib/personFace'
import { metaLine } from '../../lib/roomLens'
import { useAuth } from '../../lib/useAuth'
import { Avatar } from '../ds/Avatar'
import { SegmentedControl } from '../ds/SegmentedControl'
import { Sheet, type SheetAction } from '../ds/Sheet'
import { StateScreen } from '../ds/StateScreen'
import { Title } from '../ds/Title'
import { font, IC_HAIRLINE, useBoldText, useIncreaseContrast, useLargeText } from '../ds/shared'
import { SkeletonCircle, SkeletonLine } from '../Skeleton'
import { Icon, type IconName } from '../ui/Icon'
import { SettingsGroup, SettingsRow } from '../ds/SettingsRow'
import { Fact, FactLabel } from './Fact'

const SIDES = ['Nickname', 'Shown'] as const
/** The person sheet's face (`PersonCard`), so the skeleton does not jump when the card lands. */
const FACE = 72

const NICKNAME_NOTE =
  'People in a room see this name until you show who you are, with what you answer there and what you have in common. In bigger rooms they may also see your field of work and a badge. This name is from your last room; each room gives you its own.'
const SHOWN_NOTE =
  'People you show yourself to see this and the rest of your profile. In a room they also see what you answer there and the events you’ve both been to.'
const NO_ROOM_TITLE = 'You get a room name when you check in'
const NO_ROOM_BODY = 'Until you show who you are, people there see that name.'
const SPARSE = 'Your photo, bio, interests and work show here once you add them.'

export interface SeeAsOthersSheetProps {
  visible: boolean
  onClose: () => void
  /** Offered when there is nothing but a name to show. */
  onEdit: () => void
}

/**
 * "See as others do" (mock-ups 35 and 36; SCRUM-1099): you as a person in the room sees you, read-only, before and after you
 * show who you are. Both cards are the server's own (`GET /me/preview`), read afresh at every opening, so
 * an edit made in between shows. What one room adds (an answer, things in common) has no place here and is said in words.
 *
 * Edit profile and your full profile open once this sheet has left the screen: iOS refuses to present over a Modal that is still
 * leaving. One way to a page of yourself: the row on the Shown side; Me is still where you edit (`chatRoom.test.ts`).
 */
export function SeeAsOthersSheet({ visible, onClose, onEdit }: SeeAsOthersSheetProps) {
  const [side, setSide] = useState(0)
  const [preview, setPreview] = useState<MePreview | 'failed' | null>(null)
  // Each opening starts over: Nickname first, and nothing from last time.
  const [was, setWas] = useState(visible)
  if (was !== visible) {
    setWas(visible)
    if (visible) {
      setSide(0)
      setPreview(null)
    }
  }
  const ask = useRef(0)
  const next = useRef<(() => void) | null>(null)
  const { user } = useAuth()

  const load = useCallback(async () => {
    const mine = ++ask.current
    let read: MePreview | null = null
    try {
      const result = await apiClient.getMePreview()
      read = result.success ? mePreviewFrom(result.data) : null
    } catch (error) {
      Logger.warn('profile', 'preview failed', { error })
    }
    if (mine === ask.current) setPreview(read ?? 'failed')
  }, [])

  useEffect(() => {
    if (!visible) return
    void load()
    return () => void ask.current++ // eslint-disable-line react-hooks/exhaustive-deps -- a counter: an answer that lands after a close is dropped
  }, [visible, load])

  const retry = () => {
    setPreview(null)
    void load()
  }
  const leaveFor = (open: () => void) => {
    next.current = open
    onClose()
  }
  const onDismissed = () => {
    const open = next.current
    next.current = null
    open?.()
  }

  const ready = preview !== null && preview !== 'failed' ? preview : null
  const named = ready?.named
  const sparse = !!named && !named.photos.length && !named.bio && !named.occupation && !named.interests.length
  const actions: SheetAction[] = sparse && side === 1 ? [{ label: 'Edit profile', kind: 'primary', pressHaptic: false, icon: 'pencil', onPress: () => leaveFor(onEdit), testID: 'see-as-edit' }] : []

  return (
    <Sheet visible={visible} onClose={onClose} onDismissed={onDismissed} title="See as others do" titleVariant="heading" actions={actions} testID="see-as-others">
      <View testID="see-as-body" style={styles.body}>
        {preview === 'failed' ? (
          <StateScreen
            icon="cloud-off"
            title="Your preview didn’t load"
            body="Check your connection and try again."
            actions={[{ label: 'Try again', onPress: retry }]}
          />
        ) : (
          <>
            <SegmentedControl items={SIDES} selected={side} onChange={setSide} testID="see-as-side" />
            <EasedHeight>
              {!ready ? (
                <PreviewSkeleton />
              ) : side === 1 ? (
                <>
                  <Side card={ready.named} icon="eye" note={sparse ? SPARSE : SHOWN_NOTE} />
                  {user ? (
                    <SettingsGroup look="card">
                      <SettingsRow
                        icon="user"
                        title="See your full profile"
                        trail="chevron"
                        onPress={() => leaveFor(() => router.push({ pathname: '/user/[id]', params: { id: user.id } }))}
                        testID="see-as-full"
                      />
                    </SettingsGroup>
                  ) : null}
                </>
              ) : ready.anonymous ? (
                <Side card={ready.anonymous} icon="eye-off" note={NICKNAME_NOTE} />
              ) : (
                <StateScreen icon="eye-off" litWell title={NO_ROOM_TITLE} body={NO_ROOM_BODY} testID="see-as-no-room" />
              )}
            </EasedHeight>
          </>
        )}
      </View>
    </Sheet>
  )
}

/**
 * As tall as what it holds, reached over 320 ms (mock-ups 35 and 36 move the sheet's top so): the sheet hugs its content, and jumped
 * from one side's height to the other's. Reduce Motion: a cut, the height left to the content.
 */
function EasedHeight({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion()
  const height = useSharedValue<number | null>(null)
  const onLayout = (e: LayoutChangeEvent) => {
    const next = e.nativeEvent.layout.height
    const first = height.get() === null
    height.set(first || reduceMotion ? next : withTiming(next, { duration: DURATION.medium, easing: Easing.bezier(...EASING.sheet) }))
  }
  const held = useAnimatedStyle(() => {
    const now = height.get()
    // `auto`, not a style taken off: Reanimated keeps the last height of one that is.
    return now === null ? {} : { height: reduceMotion ? ('auto' as const) : now }
  })
  return (
    <Animated.View testID="see-as-eased" style={[styles.eased, held]}>
      <View testID="see-as-measure" onLayout={onLayout} style={styles.body}>
        {children}
      </View>
    </Animated.View>
  )
}

/** One side of the sheet (mock-ups 35, 36): who a person in the room sees, then the line about when they see it. */
function Side({ card, icon, note }: { card: PreviewCard; icon: IconName; note: string }) {
  const bold = useBoldText()
  const contrast = useIncreaseContrast()
  const large = useLargeText()
  const meta = metaLine(card.identityVisible, card.age)
  return (
    <>
      <View
        testID="see-as-card-head"
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${card.name}, ${meta.replace(/ · /g, ', ')}`}
        style={[styles.head, large && styles.headStacked]}
      >
        <Avatar size={FACE} blink {...personFace({ named: card.identityVisible, name: card.name, photo: card.photos[0] })} testID="see-as-card-face" />
        <View style={large ? styles.headTextStacked : styles.headText}>
          <Title variant="heading" testID="see-as-card-name" style={styles.ink}>
            {card.name}
          </Title>
          <Text testID="see-as-card-meta" maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), contrast ? styles.ink : styles.quiet]}>
            {meta}
          </Text>
        </View>
      </View>
      {card.bio ? <Fact label="About" value={card.bio} /> : null}
      {card.interests.length > 0 ? (
        <View style={styles.interests}>
          <FactLabel>Interests</FactLabel>
          <View style={styles.tags}>
            {card.interests.map((interest, i) => (
              <View key={interest} testID={`see-as-tag-${i}`} style={[styles.tag, contrast && IC_HAIRLINE]}>
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE.note} style={[font('note', bold), styles.ink]}>
                  {interest}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {card.occupation ? <Fact label="Work" value={card.occupation} /> : null}
      <Note icon={icon} text={note} />
    </>
  )
}

/** One quiet line under a card: the glyph on its first line, which grows with the text up to its cap (as `WhoSees`). */
function Note({ icon, text }: { icon: IconName; text: string }) {
  const bold = useBoldText()
  const line = TYPE.meta.lineHeight * Math.min(useWindowDimensions().fontScale || 1, MAX_FONT_SCALE.meta)
  return (
    <View testID="see-as-note" accessible accessibilityLabel={text} style={styles.note}>
      <View style={[styles.glyph, { height: line }]}>
        <Icon name={icon} size={ICON.control} color={COLOR.textTertiary} />
      </View>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.noteText]}>
        {text}
      </Text>
    </View>
  )
}

function PreviewSkeleton() {
  return (
    <View accessible accessibilityLabel="Loading your preview" accessibilityState={{ busy: true }} style={styles.skeleton}>
      <SkeletonCircle width={FACE} />
      <View style={styles.skeletonText}>
        <SkeletonLine width="60%" />
        <SkeletonLine width="40%" />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { gap: SPACE.lg },
  eased: { overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACE.lg },
  headStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  headText: { flex: 1, minWidth: 0 },
  headTextStacked: { alignSelf: 'stretch' },
  ink: { color: COLOR.textPrimary },
  quiet: { color: COLOR.textSecondary },
  interests: { gap: SPACE.sm },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm },
  tag: {
    minHeight: SIZE.tag,
    maxWidth: '100%',
    justifyContent: 'center',
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.xxs,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    borderColor: COLOR.hairline,
  },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.md },
  // The mock-up's glyph hangs 2 below the line's top.
  glyph: { justifyContent: 'center', marginTop: SPACE.xxs },
  noteText: { flex: 1, color: COLOR.textSecondary },
  skeleton: { flexDirection: 'row', alignItems: 'center', gap: SPACE.lg, height: FACE },
  skeletonText: { flex: 1, gap: SPACE.sm },
})
