import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { FlatList, type NativeScrollEvent, type NativeSyntheticEvent, RefreshControl, StyleSheet, Text, View } from 'react-native'
import Animated, { Easing, FadeIn, FadeOut, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { BannerPresence } from '../components/motion/BannerPresence'
import { Spinner } from '../components/ds/Loader'
import { NotificationRow, type NotificationAction } from '../components/ds/NotificationRow'
import { SectionHeader } from '../components/ds/SectionHeader'
import { font, HueProvider, useBoldText } from '../components/ds/shared'
import { StateScreen } from '../components/ds/StateScreen'
import { TopBar } from '../components/ds/TopBar'
import { useSkeletonCrossfade } from '../components/motion/useSkeletonCrossfade'
import { CollapsingRow } from '../components/notifications/CollapsingRow'
import { LandingHighlight } from '../components/notifications/LandingHighlight'
import { NewPill } from '../components/ds/NewPill'
import { NotificationsSkeleton } from '../components/notifications/NotificationsSkeleton'
import { PushOffNotice } from '../components/notifications/PushOffNotice'
import { SolidBarFade } from '../components/ui/GradientFill'
import { Icon, type IconName } from '../components/ui/Icon'
import { OfflineBanner, useOffline } from '../components/OfflineBanner'
import { OverflowMenu } from '../components/crews/OverflowMenu'
import { PullIndicator } from '../components/pulse/PullIndicator'
import { COLOR, DURATION, EASING, ICON, RISE, SPACE, MAX_FONT_SCALE } from '../lib/design/tokens'
import { H } from '../lib/haptics'
import { Logger } from '../lib/logger'
import { claimBannerHost } from '../lib/inAppBanners'
import { useReducedMotion } from '../lib/motion'
import { buildEntries, entryIndexOf, rowHolds, type NotificationEntry } from '../lib/notificationEntries'
import { findLandingRow, type FeedRow } from '../lib/notificationRows'
import { navigateFromNotificationData } from '../lib/notifications'
import { showSheet } from '../lib/sheet'
import { useNotificationFeed } from '../lib/useNotificationFeed'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { usePushPreference } from '../lib/usePushPreference'
import { useTopBarOverlay } from '../lib/useTopBarState'

/** What the screen says when it has nothing to show, and when it could not read (Flow 9 · 9.2 frames 02, 03). */
const EMPTY_BODY = 'Friend requests, crew invites, waves back and event changes land here. Messages are in Banter.'
/** The server clears every row, requests too, but answers none of them: they stay open where they live. */
const CLEAR_OVER_REQUESTS = 'This clears every notification here. Requests waiting on you stay open in Friends and Crews until you answer them. Nothing is sent to anyone.'
const EMPTY_AFTER_CLEAR = 'Friend requests and crew invites you haven’t answered are still open in Friends and Crews.'
const FOOTNOTE = 'That’s everything we keep: read notifications for 30 days, unread for 90.'
/** After Clear all, the foot says what happened (Flow 9 A · 3), not the retention footnote, which read as the reason the list is short. */
const CLEARED_LINE = 'Cleared. Requests waiting on you stay until you answer them.'
const PUSH_OFF_TEXT = 'Push is off. These still land here, but your phone won’t tell you'
const DONE_TEXT: Record<string, string> = { friend_request: 'You’re friends now' }
/** A glyph tile turns over with the answer: the request's `user-plus` becomes `user-check` (the tile pops, `Glyph`). */
const DONE_GLYPH: Record<string, IconName> = { friend_request: 'user-check' }

/** The page fades into its foot (mock-up 06). */
const PAGE_FADE = 64
/** Scrolled past this, a row that lands above is announced by the pill rather than pushed under the finger. */
const SCROLLED_PAST = 120
/** Motion #50: the target is scrolled to a third of the screen. */
const LANDING_POSITION = 1 / 3
/** The list waits for its rows to be measured before it scrolls to a landing. */
const LANDING_SETTLE_MS = 120

/** Motion #47: the empty state fades over `quick` and drops 8 pt as the first item comes in. */
const emptyOut = () => {
  'worklet'
  const t = { duration: DURATION.quick, easing: Easing.bezier(...EASING.exit) }
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
    animations: { opacity: withTiming(0, t), transform: [{ translateY: withTiming(RISE.list, t) }] },
  }
}
const EMPTY_OUT_REDUCED = FadeOut.duration(DURATION.quick).easing(Easing.bezier(...EASING.exit))
/** A row that lands while the screen is open fades in on `base` (the first page never does). */
const ARRIVE = FadeIn.duration(DURATION.base).easing(Easing.bezier(...EASING.entrance))

type LandingParams = { type?: string; requestId?: string; crewId?: string; eventId?: string; conversationId?: string; at?: string }

function NotificationsScreenContent() {
  const bold = useBoldText()
  const insets = useSafeAreaInsets()
  const bar = useTopBarOverlay({ large: true })
  const reduceMotion = useReducedMotion()
  const params = useLocalSearchParams<LandingParams>()
  const list = useRef<FlatList<NotificationEntry>>(null)
  const [menu, setMenu] = useState(false)
  const [allWaiting, setAllWaiting] = useState(false)
  const [pill, setPill] = useState(false)
  const scrolledPast = useRef(false)
  const [landing, setLanding] = useState<{ id: string; run: string } | null>(null)
  // Which landing has been done: a push tapped while this screen is open sets new params (`at` makes a repeat tap new).
  const landed = useRef<string | null>(null)

  const feed = useNotificationFeed({
    onArrive: () => {
      if (scrolledPast.current) setPill(true)
    },
  })
  const push = usePushPreference()
  const offline = useOffline()
  const onRefresh = () => void feed.refresh()
  // iOS pulls with the monogram (motion #18) and plays H.threshold as it arms; Android keeps the platform's control.
  const pull = usePullToRefresh({ refreshing: feed.refreshing, onRefresh })
  const arrive = useSkeletonCrossfade(feed.load === 'loading')

  // The banner host: nothing pops over this screen, the row is inserted instead (Flow 9 · 9.4). Leaving it settles the New rows.
  const settle = useRef(feed.settle)
  useEffect(() => {
    settle.current = feed.settle
  })
  const reloadPushIfStale = push.reloadIfStale
  useFocusEffect(reloadPushIfStale)
  useFocusEffect(
    useCallback(() => {
      const release = claimBannerHost('notifications')
      return () => {
        release()
        settle.current()
      }
    }, [])
  )

  /** See all N: every row read, and the next page of the lists when N runs past them (SCRUM-1062). */
  const seeAllWaiting = () => {
    setAllWaiting(true)
    feed.moreWaiting()
  }

  /*
   * Landing from a push or a link: the row it names, among what the screen draws. Waiting on you is the shared lists (SCRUM-1062),
   * so a request with no row in the feed (cleared, older than its first page) is found there; a folded row by any it holds.
   */
  const landingId = useMemo(() => {
    const { type, requestId, crewId, eventId, conversationId } = params
    const { waiting, fresh, earlier } = feed.groups
    const id = findLandingRow([...waiting.map((r) => r.item), ...feed.items], { type, requestId, crewId, eventId, conversationId })?.id
    return id ? ([...waiting, ...fresh, ...earlier].find((r) => rowHolds(r, id))?.id ?? null) : null
  }, [params, feed.items, feed.groups])
  // A landed request is first in Waiting on you for this visit, from behind See all too (Flow 9 A · 2); the rest keep their order.
  const entries = useMemo(
    () => buildEntries(feed.groups, { allWaiting, hasMore: feed.hasMore, waitingTotal: feed.waitingTotal, lift: landingId, cleared: feed.cleared }),
    [feed.groups, allWaiting, feed.hasMore, feed.waitingTotal, landingId, feed.cleared]
  )
  // Offline over nothing would claim to show what you had (Android stacked three messages): the banner only over rows.
  const offlineShown = offline && entries.length > 0
  // The page is one state, empty or failed, and it has its own foot. A failed read over requests from the shared lists is said above them.
  const atFoot = feed.load !== 'loading' && !entries.length
  // Failed is the one thing the screen says: no banner above it.
  const pushOffShown = push.off && feed.load === 'ready'
  const volatile = useMemo(
    () => ({ fresh: feed.fresh, requests: feed.requestState, landing: landing?.run, live: feed.liveIds }),
    [feed.fresh, feed.requestState, landing?.run, feed.liveIds]
  )

  // Scroll to a third of the screen, then the highlight (motion #50). Once, and only for a row it can find.
  useEffect(() => {
    const run = `${landingId}:${params.at ?? ''}`
    if (feed.load !== 'ready' || !landingId || landed.current === run) return
    const index = entryIndexOf(entries, landingId)
    if (index < 0) return
    const timer = setTimeout(() => {
      // Once: a re-render before this fires cancels and reschedules it, so it is marked as it runs.
      landed.current = run
      setLanding({ id: landingId, run })
      try {
        list.current?.scrollToIndex({ index, viewPosition: LANDING_POSITION, animated: !reduceMotion })
      } catch (error) {
        // The row is highlighted wherever it is; a list that cannot scroll there is not worth more than a log line.
        Logger.warn('notifications', 'landing:scroll failed', { error: error as never })
      }
    }, LANDING_SETTLE_MS)
    return () => clearTimeout(timer)
  }, [feed.load, landingId, params.at, entries, reduceMotion])

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    bar.scrollProps.onScroll(e)
    pull.scrollProps.onScroll(e)
    const past = e.nativeEvent.contentOffset.y > SCROLLED_PAST
    scrolledPast.current = past
    if (!past) setPill(false)
  }
  const toTop = () => {
    list.current?.scrollToOffset({ offset: 0, animated: !reduceMotion })
    setPill(false)
  }

  const open = (row: FeedRow) => {
    feed.touch(row.id)
    navigateFromNotificationData(row.item.data ?? undefined)
  }
  const actionsOf = (row: FeedRow): NotificationAction[] =>
    row.actions.map((a) => ({ label: a.label, kind: a.kind, icon: a.icon, onPress: () => void feed.answer(row, a.key) }))

  const confirmClear = () => {
    const waiting = feed.groups.waiting.length > 0
    showSheet({
      kind: 'actions',
      hue: 'rose',
      icon: 'trash-2',
      title: 'Clear all notifications?',
      message: feed.clearKeepsRequests
        ? 'Requests waiting on you stay. Everything else leaves this list; nothing is sent to anyone.'
        : waiting
          ? CLEAR_OVER_REQUESTS
          : 'This clears the list. Nothing is sent to anyone.',
      actions: [
        { label: 'Clear all', variant: 'secondary', then: () => void feed.clear() },
        { label: 'Cancel', cancel: true },
      ],
    })
  }

  const menuItems = [
    { icon: 'settings' as const, label: 'Notification settings', onPress: () => router.push('/notification-settings') },
    ...(feed.items.length ? [{ icon: 'trash-2' as const, label: 'Clear all', onPress: confirmClear }] : []),
  ]

  // A crew joined on its consent screen says where you are now (board 05, A · 1).
  const joinedText = (row: FeedRow) => {
    const name = feed.joined.get(row.id)
    return name ? `You’re in ${name}` : undefined
  }
  const visualOf = (row: FeedRow, requestState: string | undefined) => {
    const answered = requestState === 'done' ? DONE_GLYPH[row.item.kind] : undefined
    return answered && row.visual.type === 'glyph' ? { ...row.visual, icon: answered } : row.visual
  }
  const rowOf = (row: FeedRow) => (
    <View style={styles.inset}>
      <NotificationRow
        testID={`notification-${row.id}`}
        visual={visualOf(row, feed.requestState[row.id])}
        title={row.title}
        context={row.context}
        fresh={feed.fresh.has(row.id)}
        actions={row.actions.length ? actionsOf(row) : undefined}
        state={feed.requestState[row.id]}
        doneText={joinedText(row) ?? DONE_TEXT[row.item.kind]}
        onPress={() => open(row)}
        chevron={row.chevron}
      />
      <LandingHighlight key={landing?.id === row.id ? landing.run : 'rest'} active={landing?.id === row.id} onDone={() => setLanding(null)} testID={`landing-${row.id}`} />
    </View>
  )

  const renderEntry = ({ item: entry }: { item: NotificationEntry }) => {
    if (entry.type === 'waiting') {
      return (
        <CollapsingRow>
          <View style={[styles.label, styles.labelOver]}>
            <SectionHeader
              variant="label"
              title="Waiting on you"
              count={entry.total}
              action={entry.total > entry.rows.length ? { label: `See all ${entry.total}`, onPress: seeAllWaiting } : undefined}
              testID="notifications-waiting"
            />
          </View>
          <View testID="notifications-waiting-card">
            {entry.rows.map((row) => (
              <CollapsingRow key={row.id}>{rowOf(row)}</CollapsingRow>
            ))}
          </View>
        </CollapsingRow>
      )
    }
    if (entry.type === 'header') {
      return (
        <View style={styles.label}>
          <SectionHeader variant="label" title={entry.title} testID={`notifications-${entry.title.toLowerCase()}`} />
        </View>
      )
    }
    if (entry.type === 'row') {
      return (
        <Animated.View entering={feed.liveIds.has(entry.row.id) ? ARRIVE : undefined}>
          {rowOf(entry.row)}
        </Animated.View>
      )
    }
    return entry.more ? (
      <View style={styles.more}>
        <Spinner size={20} />
      </View>
    ) : entry.cleared ? (
      <View style={styles.cleared} testID="notifications-cleared">
        <Icon name="check-check" size={ICON.inline} color={COLOR.textSecondary} />
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE.body} style={[font('body', bold), styles.clearedText]}>{CLEARED_LINE}</Text>
      </View>
    ) : (
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.footnote]}>{FOOTNOTE}</Text>
    )
  }

  const banners = (
    <View style={styles.banners}>
      {offlineShown ? <OfflineBanner text="Offline. Showing what you had." testID="notifications-offline" /> : null}
      {pushOffShown ? (
        <BannerPresence>
          <PushOffNotice text={PUSH_OFF_TEXT} onTurnOn={() => void push.turnOn()} busy={push.saving} testID="notifications-push-off" />
        </BannerPresence>
      ) : null}
    </View>
  )

  let state: ReactNode = null
  if (feed.load === 'failed') {
    state = (
      <StateScreen
        icon="bell-off"
        title="Couldn’t load notifications"
        body="Check your connection and try again."
        // The screen's one hero (Flow 9 A · 3, button direction C).
        actions={[{ label: 'Try again', kind: 'primary', onPress: () => void feed.retry(), pressHaptic: H.primary, testID: 'notifications-retry' }]}
        variant={atFoot ? 'screen' : 'inline'}
        inList
        fitActions
        testID="notifications-failed"
      />
    )
  } else if (atFoot) {
    state = (
      <Animated.View exiting={reduceMotion ? EMPTY_OUT_REDUCED : emptyOut} style={styles.grow}>
        <StateScreen
          icon="bell"
          title="Quiet for now"
          body={feed.clearedOpenRequests ? EMPTY_AFTER_CLEAR : EMPTY_BODY}
          // One way on (Flow 9 A · 3): the settings the copy implies, neutral.
          actions={[{ label: 'Notification settings', icon: 'settings', kind: 'secondary', onPress: () => router.push('/notification-settings') }]}
          variant="screen"
          inList
          testID="notifications-empty"
        />
      </Animated.View>
    )
  }

  const chrome = (
    <>
      {atFoot ? null : <SolidBarFade testID="notifications-fade" color={COLOR.ink} pointerEvents="none" style={styles.fade} />}
      {pull.native ? null : (
        <View pointerEvents="none" style={{ position: 'absolute', top: bar.indicatorTop, left: 0, right: 0 }}>
          <PullIndicator progress={pull.progress} />
        </View>
      )}
      {pill ? <NewPill label="New" accessibilityLabel="New notifications, go to the top" top={bar.indicatorTop + SPACE.md} onPress={toTop} testID="notifications-new-pill" /> : null}
      <View style={bar.barPin} onLayout={bar.onBarLayout} pointerEvents="box-none">
        <TopBar
          large
          title="Notifications"
          state={bar.state}
          onBack={() => router.back()}
          actions={[{ label: 'More', icon: 'ellipsis', onPress: () => setMenu(true) }]}
          testID="notifications-top"
        />
      </View>
      <OverflowMenu visible={menu} items={menuItems} onClose={() => setMenu(false)} testID="notifications-menu" />
    </>
  )

  if (feed.load === 'loading') {
    return (
      <View style={styles.container}>
        <View style={{ paddingTop: bar.contentTop }}>
          {banners}
          <NotificationsSkeleton />
        </View>
        {chrome}
      </View>
    )
  }

  return (
    <View style={styles.container}>
      {/* The list crossfades in over its skeleton only if one was drawn (a wait under 300 ms shows none). */}
      <Animated.View entering={arrive} style={styles.container}>
        <FlatList
          ref={list}
          testID="notifications-list"
          data={entries}
          // The cells read state the entries do not carry: what is new, what is being answered, where it landed.
          extraData={volatile}
          keyExtractor={(e) => e.key}
          renderItem={renderEntry}
          ListHeaderComponent={
            <>
              {banners}
              {state ? <View testID="notifications-state" style={atFoot ? styles.atFoot : styles.overRows}>{state}</View> : null}
            </>
          }
          ListHeaderComponentStyle={atFoot ? styles.grow : undefined}
          contentContainerStyle={[styles.content, { paddingTop: bar.contentTop, paddingBottom: atFoot ? 0 : Math.max(PAGE_FADE, insets.bottom) + SPACE.lg }]}
          scrollIndicatorInsets={{ top: bar.indicatorTop }}
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={bar.scrollProps.scrollEventThrottle}
          onScrollEndDrag={pull.scrollProps.onScrollEndDrag}
          contentInset={{ top: pull.holdInset }}
          // A row that lands above while scrolled down does not move what is under the finger; at the top the list shows it.
          maintainVisibleContentPosition={{ minIndexForVisible: 0, autoscrollToTopThreshold: SPACE.sm }}
          onEndReached={() => {
            void feed.loadMore()
            if (allWaiting) feed.moreWaiting()
          }}
          onEndReachedThreshold={0.5}
          onScrollToIndexFailed={({ index, averageItemLength }) => {
            list.current?.scrollToOffset({ offset: index * averageItemLength, animated: false })
            setTimeout(() => list.current?.scrollToIndex({ index, viewPosition: LANDING_POSITION, animated: !reduceMotion }), LANDING_SETTLE_MS)
          }}
          refreshControl={
            pull.native ? (
              <RefreshControl refreshing={feed.refreshing} onRefresh={onRefresh} tintColor={COLOR.textSecondary} progressViewOffset={bar.indicatorTop} />
            ) : undefined
          }
        />
      </Animated.View>
      {chrome}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLOR.ink },
  content: { flexGrow: 1 },
  // Rows, labels and the banners sit on the app's one gutter, like every other list (r7 M3: 16 here made it the widest screen).
  inset: { paddingHorizontal: SPACE.gutter },
  // Mock-up 06's labels: 16 above and nothing below, where the shared label's are 24 and 8.
  label: { paddingHorizontal: SPACE.gutter, marginTop: SPACE.lg - SPACE.xl, marginBottom: -SPACE.sm },
  // Over the first row, into whose top padding See all's touch area reaches.
  labelOver: { zIndex: 1 },
  banners: { paddingHorizontal: SPACE.gutter, gap: SPACE.sm },
  atFoot: { flexGrow: 1, paddingHorizontal: SPACE.gutter },
  overRows: { paddingHorizontal: SPACE.gutter, paddingBottom: SPACE.xxxl },
  grow: { flexGrow: 1 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: PAGE_FADE },
  more: { alignItems: 'center', paddingTop: SPACE.sm, paddingBottom: SPACE.lg },
  // The page's last words start at the gutter, as mock-ups 07 and 08 write theirs.
  cleared: { gap: SPACE.sm, paddingTop: SPACE.xl, paddingHorizontal: SPACE.gutter },
  clearedText: { color: COLOR.textSecondary },
  footnote: { color: COLOR.textTertiary, paddingHorizontal: SPACE.gutter, paddingTop: SPACE.md },
})

/** Rose world: mostly people (friend requests, matches, crew invites, reveals). Mock-up 06 draws its rows in greys with one orange dot, so the hue is left to an answer's ✓ and an event's plate. */
export default function NotificationsScreen() {
  return (
    <HueProvider value="rose">
      <NotificationsScreenContent />
    </HueProvider>
  )
}
