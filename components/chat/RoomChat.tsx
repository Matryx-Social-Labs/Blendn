import { router, useLocalSearchParams } from 'expo-router'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, FlatList, Platform, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type ViewToken } from 'react-native'
import Animated from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { FromTheLobby } from '../board/FromTheLobby'
import { useBlendRoom } from '../crews/BlendRoom'
import { ChatHeader, chatFeedFrame, chatHeaderBottom, OpensLine, SubtitleText } from './ChatHeader'
import { KeyboardFrame } from './KeyboardFrame'
import { CountLine, FeedSkeleton, HEADER_FACE, JustMutedLine, LoadOlder, NewestChip, ReactionFlight, RoomCover, type Flight } from './ChatParts'
import { useSkeletonCrossfade } from '../motion/useSkeletonCrossfade'
import { CrewEmblem } from '../ds/CrewEmblem'
import { RoomGuidelinesBanner } from './RoomGuidelinesBanner'
import { RoomMessageRow, RoomOutside, senderOf, type Outside, type RowHandlers } from './RoomFeed'
import { SenderCard, type Sender } from './SenderCard'
import { ChatBubble } from '../ds/ChatBubble'
import type { Rect } from '../ds/chatShared'
import { Composer } from '../ds/Composer'
import { LongPressMenu, placeLongPress, type MenuItem } from '../ds/ContextMenu'
import { Grain } from '../ds/Grain'
import { HueProvider } from '../ds/shared'
import { REACTION_CELL, reactionBarWidth } from '../ds/ReactionBar'
import { StateScreen } from '../ds/StateScreen'
import { TypingIndicator } from '../ds/TypingIndicator'
import { DayPill } from '../ds/UnreadDivider'
import RealtimeStatusBanner from '../RealtimeStatusBanner'
import { useToast } from '../Toast'
import { useToastInset } from '../toastDock'
import { apiClient, type ChatReaction } from '../../lib/apiClient'
import { BOARD_ENABLED } from '../../lib/board'
import { LINKS_LINE, refusalPlace, runPlace } from '../../lib/chatFeed'
import { emitChatListUpdate } from '../../lib/chatListUpdates'
import { failedOf, keepFailed, roomThread, useThreadDraft } from '../../lib/chatOutbox'
import { CHAT_REACTIONS } from '../../lib/chatReactions'
import { contactWarning } from '../../lib/contactWarning'
import { copyText, linkSheet, notSentSheet } from '../../lib/chatSheets'
import { idParam, nameParam } from '../../lib/routeParams'
import { subscribeCheckInChanged } from '../../lib/checkIn'
import { notOpenYetAt, opensInSpoken } from '../../lib/preEventRoom'
import { useOpensAt, usePreEventRoom } from '../../lib/usePreEventRoom'
import { newClientId } from '../../lib/clientId'
import { useCrewsBlockedNow, waveBackFromChat, withoutBlockedCrews, type WaveBackOutcome } from '../../lib/crewWaveBack'
import { openBlend } from '../crews/CrewsView'
import { BLEND_CLOSED_LINE, defaultRoomName, roomClosedLine, roomKindParam, UNKNOWN_ROOM_NAME } from '../../lib/crews'
import { crewsApi } from '../../lib/crewsApi'
import { COLOR, SIZE, SPACE } from '../../lib/design/tokens'
import { H } from '../../lib/haptics'
import { useKeyboardShown } from '../../lib/keyboard'
import { markDomainsDirty } from '../../lib/liveSyncState'
import { Logger } from '../../lib/logger'
import { insertInOrder } from '../../lib/insertInOrder'
import { mergeNewestPage } from '../../lib/mergeNewestPage'
import { messageMenu, type MessageMenu } from '../../lib/messageMenu'
import { useActiveThread } from '../../lib/notifications'
import { ScreenProfiler } from '../../lib/perf'
import { roomRefusalState } from '../../lib/placeRoom'
import { printable } from '../../lib/pulseSections'
import { queryCache } from '../../lib/queryCache'
import { toggleReaction, withMine } from '../../lib/reactions'
import { isMuted, markRoomJoined, markRoomLeft, roomSubtitle, useRoomMembership, useRoomMute } from '../../lib/roomMembership'
import { opensRoomCard, roomCardRoute } from '../../lib/roomCard'
import { hangsChips, isSpeech, isTemp, roomMessageFromSocket, roomMessagesFrom, type RoomMessage as Message } from '../../lib/roomMessages'
import { useHereCount, useRoomRow, type RoomRow } from '../../lib/roomRow'
import { blockStep, messageReportStep } from '../../lib/safetyUtils'
import { REMOVED_AFTER_DELIVERY, sendOutcome } from '../../lib/sendOutcome'
import { showSheet } from '../../lib/sheet'
import {
  rejoinChatSocket,
  startTyping,
  stopTyping,
  subscribeToChatMemberBanned,
  subscribeToChatMemberMuted,
  subscribeToChatMessage,
  subscribeToChatMessageDeleted,
  subscribeToChatReaction,
  subscribeToChatTyping,
  subscribeToLiveEnded,
} from '../../lib/socketClient'
import { clockTime } from '../../lib/time'
import { withDaySeparators } from '../../lib/unreadDivider'
import { useAuth } from '../../lib/useAuth'
import { isReadOnlyLock, lockFor, lockFromDoor, muteLock, saidWrite, useComposerLock, type ComposerLock, type MuteState } from '../../lib/useComposerLock'
import { atEndOf, scrollListToEnd, useFollowEnd } from '../../lib/useFollowEnd'
import { useReducedMotion } from '../../lib/motion'
import type { PollRefusal } from '../../lib/chatPoll'
import { useLatest } from '../../lib/useLatest'
import { useOnBlock } from '../../lib/useOnBlock'
import { useLiveSync } from '../../lib/useLiveSync'
import { isOffline, useWaitingSends } from '../../lib/useWaitingSends'
import { userMessage } from '../../lib/userMessage'

type ChatListItem = ({ kind: 'message' } & Message) | { kind: 'separator'; id: string; label: string }
const prevMessage = (i: ChatListItem | undefined) => (i?.kind === 'message' ? i : undefined)

let _tempIdCounter = 0
const MESSAGES_CACHE_TTL = 60 * 1000
/** Read as "at the newest": the reader is within this of the end. */
/** iOS dismisses the keyboard interactively with the drag; Android on the drag (R3-D5 5.3). */
const KEYBOARD_DISMISS = Platform.OS === 'ios' ? 'interactive' : 'on-drag'
const REACTION_INDEX = Object.fromEntries(CHAT_REACTIONS.map((e, i) => [e, i])) as Record<string, number>
/** A row counts as seen once a fifth of it is on screen. */
const VIEWABLE = { itemVisiblePercentThreshold: 20 } as const
const stamp = (m: { created_at: string }) => Date.parse(m.created_at) || 0

/**
 * The event room chat (Flow 5 room frames, R2-D2, R3-0, R3-D5), rendered by its route (`app/chat/[id].tsx`):
 * the chat room id, and what the opener knew about its room, come from the URL.
 *
 * A glass capsule header over the orbs (the room's square cover, its name, a
 * live count); a feed that scrolls under it and under a floating glass
 * composer. Messages run by sender; broadcasts span the column; typing sits at
 * the end. A long-press lifts the bubble with the six reactions and the menu
 * for its kind (`lib/messageMenu.ts`); a swipe right replies; a sender's face
 * or name opens their card. The composer says why it can't post, in the
 * server's words. Crew chats and Blend rooms are this screen too (`kind`).
 */
/** A route's `opensAt` if it is an instant still to come; a countdown is never drawn from anything else. */
const futureInstant = (value: unknown): string | null => {
  const at = typeof value === 'string' ? Date.parse(value) : NaN
  return Number.isFinite(at) && at > Date.now() ? new Date(at).toISOString() : null
}

/**
 * A crew chat's header face: the crew's own emblem, as the Banter row and the Blend draw it (TG-17, RC audit C23), read
 * from the crew (`GET /crews/:id`); the room's square until it answers, or when it does not.
 */
function CrewRoomFace({ crewId }: { crewId: string | null }) {
  const [seed, setSeed] = useState<{ crewId: string; seed: string } | null>(null)
  useEffect(() => {
    if (!crewId) return
    let live = true
    void crewsApi.crew(crewId).then((r) => {
      if (live && r.success && r.data?.emblemSeed) setSeed({ crewId, seed: r.data.emblemSeed })
    })
    return () => {
      live = false
    }
  }, [crewId])
  return seed && seed.crewId === crewId ? <CrewEmblem seed={seed.seed} size={HEADER_FACE} testID="room-crew-emblem" /> : <RoomCover />
}

/** A send only this phone holds: refused ("Not sent") or waiting for a connection. */
const isPendingSend = (m: Message) => !!(m.failed || m.waiting)

function RoomChatInner({ params, embedded }: { params: RoomChatParams; embedded?: RoomChatEmbed }) {
  const chatRoomId = params.id
  const roomId = String(chatRoomId)
  const insets = useSafeAreaInsets()
  const window = useWindowDimensions()
  const keyboardUp = useKeyboardShown()
  // A reply push for this room is not shown over it (`lib/notifications.ts`).
  useActiveThread(`room:${roomId}`)
  /* The opener's knowledge of the room, filled in from the room's row in the Banter's list when it is missing. */
  const roomInfo: Partial<RoomRow> = useRoomRow(chatRoomId ? roomId : null) ?? {}
  /*
   * The server's row wins; the route's names are a first paint, and a route
   * never supplies an image — `blendn://chat/x?eventImage=…` is anybody's link,
   * and drawing it fetched a host the server never named (Flow 5 security review).
   */
  /* A closed room as its history's refusal names it (rc8 #6): neither the opener nor the Banter's list has one. */
  const [told, setTold] = useState<{ kind: string | null; name: string | null } | null>(null)
  const roomName = roomInfo.title || nameParam(params.roomName) || told?.name
  const eventTitle = roomInfo.title || nameParam(params.eventTitle)
  const eventImage = roomInfo.image
  const { user: authUser, loading: authLoading } = useAuth()
  const thread = roomThread(roomId, authUser?.id)
  // A failed send survives leaving the room (SCRUM-633): put back what this phone kept.
  const [messages, setMessages] = useState<Message[]>(() => failedOf<Message>(thread))
  // Read by a refresh to decide whether the older-page cursor moves (lib/mergeNewestPage).
  const messagesRef = useLatest(messages)
  const [newMessage, setNewMessage] = useThreadDraft(thread)
  const [loading, setLoading] = useState(true)
  /* The in-flight guard against a double tap landing before `setNewMessage('')` flushes. */
  const sendInFlightRef = useRef(false)
  const composer = useComposerLock()
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [replyingTo, setReplyingTo] = useState<Message | null>(null)
  const [typingUsers, setTypingUsers] = useState<Map<string, string>>(new Map())
  const [hasMore, setHasMore] = useState(false)
  const [oldestCursor, setOldestCursor] = useState<string | null>(null)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [awayFromEnd, setAwayFromEnd] = useState(false)
  /** "From the Lobby" folds to one line once you scroll the room, and opens again on a tap (SCRUM-1026, H-A). */
  const [lobbyFolded, setLobbyFolded] = useState(false)
  /** Messages that arrived while you were reading back: the chip's count. */
  const [newWhileAway, setNewWhileAway] = useState(0)
  /* History did not load. Drawn only while there is nothing on screen. */
  const [loadError, setLoadError] = useState(false)
  /*
   * Not in the room. `left` is a leave the app knows about (made here, or the
   * server's LEFT_ROOM), kept in `lib/roomMembership.ts` so Room info and the
   * Banter agree; `outOfRoom` is history refused as a non-member.
   */
  const [outOfRoom, setOutOfRoom] = useState(false)
  /* An event's room that needs a check-in at the event (D-064): refused with CHECK_IN_REQUIRED, open once you check in. */
  const [checkInRequired, setCheckInRequired] = useState(false)
  /*
   * The event that refusal names (serving 00p-2b, SCRUM-1560): a room opened by its link knows no event, and See the event
   * needs one. A server older than 00p-2b names none: Back, as before.
   */
  const [refusedEventId, setRefusedEventId] = useState<string | null>(null)
  const needsCheckIn = (refusal: { eventId?: string }) => {
    setCheckInRequired(true)
    const named = idParam(refusal.eventId)
    if (named) setRefusedEventId(named)
  }
  /*
   * An event's room before it opens, to someone entitled (RSVP'd or saved): the server's `opensAt` on its NOT_OPEN_YET
   * refusal (D-7). The opener may hand it over (the Room's chat button) so the countdown is there from the first frame;
   * the server's answer below is what holds it. Never an error, and never shown to someone the server only refused.
   */
  // Only beside the event it is for: the door is asked about that event, and its answer is what holds the countdown.
  const [notOpen, setNotOpen] = useState<string | null>(() => (idParam(params.eventId) ? futureInstant(params.opensAt) : null))
  const [opening, setOpening] = useState(false)
  /* A place's room after your Go Live there ended (`NOT_LIVE`): going live again is the way back. */
  const [notLive, setNotLive] = useState(false)
  const notLiveRef = useLatest(notLive)
  /** Why it ended, when the socket said (`live:ended`): the room's calm state is its own for each (11.5). */
  const [endedReason, setEndedReason] = useState<string | null>(null)
  /** Removed by the organiser (`USER_BANNED`), in the server's sentence (R2-D2 room states #01). */
  const [removedLine, setRemovedLine] = useState<string | null | undefined>(undefined)
  /** An event room that is not there any more (404, R2-D2 room states #02). */
  const [gone, setGone] = useState(false)
  /**
   * A mute that arrived while you were here (`chat:memberMuted`, R2-D2 composer #06): the very lock it set, so the line
   * goes for good once anything else sets the lock (a refusal, a read, an RSVP), and never comes back as "just now".
   */
  const [justMuted, setJustMuted] = useState<(ComposerLock & { state: MuteState }) | null>(null)
  /** The place, from the opener (the place screen) or the room's own row (M4). */
  const openedFromPlace = idParam(params.venueId)
  const venueId = openedFromPlace ?? roomInfo.venueId ?? null
  /* A crew's or a Blend's room (step 9), told by the opener; null for an event's. */
  const roomKind = roomKindParam(params.kind) ?? roomInfo.kind ?? roomKindParam(told?.kind) ?? null
  const eventRoom = roomKind === null
  /** Photos follow the room's kind as the server's own row or refusal told it, never a link's param (anonymity, L2). */
  const photoKind = roomInfo.kind ?? roomKindParam(told?.kind) ?? null
  /*
   * A load that lands after the room's row does is mapped with the kind as of then, not as of the render that started it
   * (SCRUM-895: the history raced the list and stripped a crew's photos). One that landed before is mapped again below.
   */
  const photoKindRef = useLatest(photoKind)
  const mappedPhotoKind = useRef<string | null | undefined>(undefined)
  /*
   * Known to be an event's room: its row names the event, or an event opener said so. A bare link or a push carries no
   * kind, and a closed crew's or Blend's room answers it with the same 404 an event's does: that one is not told it was
   * an event (RC drive 4 D-5).
   */
  const eventKnown = eventRoom && (!!roomInfo.eventId || !!nameParam(params.eventTitle) || told?.kind === 'event')
  /* Back, or — opened from a push with nothing underneath — the Banter. */
  const goBack = embedded?.onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/chat')))
  const crewIdParam = idParam(params.crewId) ?? roomInfo.crewId
  const blendIdParam = idParam(params.blendId) ?? roomInfo.blendId
  const [closedLine, setClosedLine] = useState<string | null>(null)
  const [rejoining, setRejoining] = useState(false)
  const left = useRoomMembership().left.has(roomId)
  const top = embedded ? embedded.top : chatHeaderBottom(insets.top, window.fontScale)
  /* A Blend's sides sit above the feed in this same room, not on a page of their own (Flow 10 · 10.9). */
  const blendRoom = useBlendRoom(roomKind === 'blend' ? (blendIdParam ?? null) : null, top)
  // A Blend not listed to you any more after being listed is closed for you: its clock, or a block across its sides refused your door.
  const outside: Outside | null =
    closedLine !== null
      ? { kind: 'closed', line: closedLine }
      : blendRoom.gone
        ? { kind: 'closed', line: BLEND_CLOSED_LINE }
        : removedLine !== undefined
        ? { kind: 'removed', line: removedLine }
        : gone
          ? { kind: 'gone', event: eventKnown }
          : notLive
            ? { kind: 'not_live', reason: endedReason, venueName: roomInfo.title ?? null, dayEndsAt: roomInfo.dayEndsAt ?? null }
            : checkInRequired
              ? { kind: 'check_in' }
              : notOpen
              ? { kind: 'notopen', opensAt: notOpen }
              : left
              ? { kind: 'left' }
              : outOfRoom
                ? { kind: 'out' }
                : null
  const outsideRef = useLatest(outside)
  /*
   * Read-only for good: a lock no retry gets past, or a room that closed, went or removed you. Nothing is queued or kept
   * as "Not sent · Tap to retry" under it, and what was pending goes (state adjusted in render), here and in the
   * Banter's "Not sent" (RC drive 4 D-6). The last of it is not lost: it is kept as the thread's draft, unless one was
   * being written (review LOW-3), so it is there to copy if the room ever opens again.
   */
  const readOnly = isReadOnlyLock(composer.lock) || outside?.kind === 'closed' || outside?.kind === 'gone' || outside?.kind === 'removed'
  if (readOnly && messages.some(isPendingSend)) {
    const lastUnsent = [...messages].reverse().find(isPendingSend)
    if (lastUnsent && !newMessage.trim()) setNewMessage(lastUnsent.message_text)
    setMessages((prev) => prev.filter((m) => !isPendingSend(m)))
  }
  const muted = isMuted(useRoomMute(chatRoomId ? roomId : null))
  /** In the room now: the Room's number, live (`useHereCount`); a chat leave is not leaving the room. */
  const hereCount = useHereCount(roomInfo)
  /* Before the doors the room is served but not open: its header counts down, its composer says so (Flow 15 #8). */
  const opensIn = usePreEventRoom(eventRoom ? roomInfo.startTime : null)
  /* The server's own opening, when it refused the room as not open yet: the same countdown (D-7). */
  const notOpenIn = useOpensAt(notOpen)
  const countingDown = opensIn ?? notOpenIn
  /* The room opening is said aloud, once, as the countdown ends (iOS: nothing else announces it). */
  const wasClosed = useRef(false)
  useEffect(() => {
    if (wasClosed.current && !countingDown && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility('The room is open')
    wasClosed.current = !!countingDown
  }, [countingDown])
  /** The event this room is, to ask its own door (`GET /events/:id/chat`), which knows when it opens. */
  const roomEventId = eventRoom ? (roomInfo.eventId ?? idParam(params.eventId) ?? refusedEventId) : null
  /*
   * A room muted for you or closed opens read-only (ROOM-05): an event's room asks its own door, which says so by
   * `write.reason`; before, the lock was learnt from a send it refused. There is no organizer lock (SCRUM-893).
   */
  const setComposerLock = composer.setLock
  /** Whether the history read said anything about writing: a server older than SV-5 does not, and the door is asked instead. */
  const historySaidWrite = useRef(false)
  // Older server only: an event's room asks its own door for `write` / `status`, once the history has been read and not
  // for somebody out of the room (that door is `askEventDoor`'s), nor for one it refuses until a check-in (D-064). `limit: 1`:
  // the lock is wanted, not the history.
  const lockReadable = !loading && !outOfRoom && !checkInRequired
  useEffect(() => {
    if (!chatRoomId || !lockReadable || !roomEventId || historySaidWrite.current) return
    let live = true
    void Promise.resolve()
      .then(() => apiClient.getEventChat(roomEventId, { limit: 1 }))
      .then((door) => {
        const next = live && door?.success ? lockFromDoor(door.data) : null
        if (next) setComposerLock(next)
      })
      .catch((error) => Logger.warn('chat', 'Could not read the room’s lock from its event', { error }))
    return () => {
      live = false
    }
  }, [chatRoomId, roomEventId, setComposerLock, lockReadable])
  const { showToast } = useToast()
  // Android: the snackbar over the composer covers the newest row (the withheld placeholder it explains); the feed makes room (rc8 #5).
  const toastInset = useToastInset()

  /* The long-press, a sender's card, your reaction's flight (#36, 5.1, #37). */
  const [menu, setMenu] = useState<{ message: Message; anchor: Rect } | null>(null)
  const [cardFor, setCardFor] = useState<Sender | null>(null)
  const [flight, setFlight] = useState<Flight | null>(null)
  const flightFor = useRef<{ id: string; emoji: string } | null>(null)
  const [landed, setLanded] = useState<{ id: string; emoji: string } | null>(null)
  /** People blocked from here: their messages fade from the feed (R3-D5 5.7). */
  const [blocked, setBlocked] = useState<ReadonlySet<string>>(() => new Set())
  const [dockHeight, setDockHeight] = useState<number>(SIZE.input)

  const flatListRef = useRef<FlatList<ChatListItem>>(null)
  /* Polls whose row has been on screen: a poll is read from the server only once it is seen (a room of thousands). */
  const [viewablePolls, setViewablePolls] = useState<ReadonlySet<string>>(() => new Set())
  // One function for the screen's life: FlatList refuses a changing `onViewableItemsChanged`.
  const [onViewable] = useState(() => ({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const seen = viewableItems.flatMap((v) => (v.item?.kind === 'message' && v.item.message_type === 'poll' ? [v.item.message_id as string] : []))
    if (!seen.length) return
    setViewablePolls((prev) => (seen.every((id) => prev.has(id)) ? prev : new Set([...prev, ...seen])))
  })
  const isAtBottomRef = useRef(true)
  /* Messages that rise as they mount: a live arrival while you were at the bottom. Cleared after a second. */
  const arrivingRef = useRef(new Set<string>())
  const markArriving = (id: string) => {
    arrivingRef.current.add(id)
    setTimeout(() => arrivingRef.current.delete(id), 1000)
  }
  /*
   * Every message id this screen has held. The chip counts a socket message
   * only the first time its id is seen: a redelivery, or one history already
   * brought, is not new (the updater's dedupe can't say so — it runs later).
   */
  const seenIds = useRef(new Set<string>())
  useEffect(() => {
    for (const m of messages) seenIds.current.add(m.message_id)
  }, [messages])
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const typingActiveSentRef = useRef(false)
  const typingCleanupRefs = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const cacheWriteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Per account: the cached page labels its reader's own messages "You" and carries their reactions.
  const messagesCacheKey = chatRoomId && authUser?.id ? `chat_messages_${authUser.id}_${chatRoomId}` : null

  // Reduce Motion: the jump to the newest still lands, without the smooth scroll (audit M9). Through a ref, because the
  // socket handlers keep the `scrollToBottom` of the render that subscribed them, and the setting can change mid-chat.
  const reduceMotion = useLatest(useReducedMotion())
  const scrollToBottom = (animated = true) => scrollListToEnd(flatListRef.current, animated && !reduceMotion.current)
  /* Follows the end as content lays out, until a real drag: the newest stays pinned as the keyboard moves (#34). */
  const follow = useFollowEnd(() => scrollToBottom(false))
  const setMessage = (id: string, change: (m: Message) => Message) =>
    setMessages((prev) => prev.map((m) => (m.message_id === id ? change(m) : m)))

  /* Starts a microtask after it is called, so every write comes from a callback. */
  const loadMessages = (force = false, refreshEvenIfCached = false) =>
    Promise.resolve(authUser)
      .then(async (user) => {
        if (!user) return
        if (!force && messagesCacheKey) {
          const cached = queryCache.get<Message[]>(messagesCacheKey)
          if (cached) {
            setMessages((prev) => mergeNewestPage(prev, cached, (m) => m.message_id, isTemp).items)
            setLoading(false)
            if (!refreshEvenIfCached) return
          }
        }

        const result = await apiClient.getChatMessages(roomId, { limit: 50 })
        // A closed room the link did not name: the server's refusal says what it was, to somebody who was in it (rc8 #6).
        const toldKind = result.success ? null : roomKindParam(result.roomKind)
        if (!result.success && (result.roomKind || result.roomName)) setTold({ kind: result.roomKind ?? null, name: nameParam(result.roomName) ?? null })
        const kind = roomKind ?? toldKind
        // Not while this phone knows you left: a Blend answers a leaver's read with the 403 it gives somebody it took out.
        const closed = !result.success && kind && !left ? roomClosedLine(kind, result.errorCode) : null
        if (closed) return setClosedLine(closed)
        if (!result.success && result.errorCode === 'USER_BANNED') return setRemovedLine(result.error || null)
        if (!result.success && result.errorCode === 'NOT_FOUND' && eventRoom) return setGone(true)
        /* Refused as somebody not in the room: the left state, not "Couldn't load" — Try again would be refused for ever. */
        const refused = result.success ? null : roomRefusalState(result.errorCode, result.reasonCode)
        if (refused) {
          // Whatever the read says now replaces a check-in the server asked for before (a stale one would outrank it).
          if (refused === 'check_in') needsCheckIn(result)
          else setCheckInRequired(false)
          if (refused === 'left') markRoomLeft(roomId)
          else if (refused === 'out') setOutOfRoom(true)
          else if (refused === 'not_live') setNotLive(true)
          return
        }
        if (!result.success || !result.data) return setLoadError(true)
        setLoadError(false)
        // Served: whatever this screen said about the room being closed or gone, it is open.
        setClosedLine(null)
        setOutOfRoom(false)
        setCheckInRequired(false)
        setRemovedLine(undefined)
        setGone(false)
        setNotOpen(null)
        // Live again at the place: the socket was taken out of the room at the end (M3).
        if (notLiveRef.current) rejoinChatSocket(roomId)
        setNotLive(false)
        setEndedReason(null)
        markRoomJoined(roomId)
        // The history read says whether you may write (SV-5), for any room, the Banter's first page or not (ROOM-05).
        historySaidWrite.current = saidWrite(result.data)
        const lockedBy = lockFromDoor(result.data)
        if (lockedBy) composer.setLock(lockedBy)

        const raw = Array.isArray(result.data) ? result.data : (result.data as any)?.messages || (result.data as any)?.data || []
        const pagination = (result.data as any)?.pagination
        mappedPhotoKind.current = photoKindRef.current
        const msgs = roomMessagesFrom(Array.isArray(raw) ? raw : [], user.id, photoKindRef.current)
        /* A refresh keeps the older pages already loaded, and what only this phone holds (lib/mergeNewestPage). */
        const { keptOlder } = mergeNewestPage(messagesRef.current, msgs, (m) => m.message_id, isTemp)
        setMessages((prev) => mergeNewestPage(prev, msgs, (m) => m.message_id, isTemp).items)
        if (!keptOlder) {
          setHasMore(pagination?.hasMore || false)
          setOldestCursor(pagination?.nextCursor || null)
        }
        if (messagesCacheKey) queryCache.set(messagesCacheKey, msgs, MESSAGES_CACHE_TTL)
      })
      .catch((err) => {
        Logger.error('chat', 'Error loading messages', { error: err })
        setLoadError(true)
      })
      .finally(() => setLoading(false))

  const loadOlderMessages = async () => {
    if (loadingOlder || !hasMore || !oldestCursor || !authUser) return
    setLoadingOlder(true)
    try {
      const result = await apiClient.getChatMessages(roomId, { limit: 50, before: oldestCursor })
      if (!result.success || !result.data) return
      const raw = Array.isArray(result.data) ? result.data : (result.data as any)?.messages || []
      const pagination = (result.data as any)?.pagination
      setHasMore(pagination?.hasMore || false)
      setOldestCursor(pagination?.nextCursor || null)
      const older = roomMessagesFrom(Array.isArray(raw) ? raw : [], authUser.id, photoKindRef.current)
      setMessages((prev) => {
        const ids = new Set(prev.map((m) => m.message_id))
        return [...older.filter((m) => !ids.has(m.message_id)), ...prev]
      })
    } catch (err) {
      Logger.error('chat', 'Error loading older messages', { error: err })
    } finally {
      setLoadingOlder(false)
    }
  }

  // The cache stays warm, and this phone's unsent messages stay where the room (and the Banter) can find them.
  useEffect(() => {
    keepFailed(thread, messages.filter((m) => m.failed || m.waiting))
    if (!messagesCacheKey) return
    if (cacheWriteTimerRef.current) clearTimeout(cacheWriteTimerRef.current)
    cacheWriteTimerRef.current = setTimeout(() => {
      queryCache.set(messagesCacheKey, messages.filter((m) => !isTemp(m)), MESSAGES_CACHE_TTL)
    }, 500)
    return () => {
      if (cacheWriteTimerRef.current) clearTimeout(cacheWriteTimerRef.current)
    }
  }, [messages, messagesCacheKey, thread])


  // Follows the signed-in user once the room can load (adjusted in render).
  if (chatRoomId && authUser && !authLoading && currentUser !== authUser) setCurrentUser(authUser)

  useEffect(() => {
    if (chatRoomId && authUser && !authLoading) loadMessages(false, true)
    // loadMessages is redefined every render; only the listed values should trigger a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatRoomId, authUser, authLoading])

  /* The row said it is a crew's after the history was mapped without photos: read it again, now that it may show them. */
  useEffect(() => {
    if (photoKind !== 'crew' || mappedPhotoKind.current === undefined || mappedPhotoKind.current === 'crew') return
    if (chatRoomId && authUser && !authLoading) void loadMessages(true)
    // loadMessages is redefined every render; only the kind should trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photoKind])

  const loadMessagesRef = useLatest(loadMessages)
  const subscribeToMessages = () => {
    if (!chatRoomId) return () => {}
    const unsubscribe = [
      subscribeToChatMessage(roomId, (data) => {
        const incoming = roomMessageFromSocket(data.message, currentUser?.id, photoKind)
        const fresh = !seenIds.current.has(incoming.message_id)
        // At the bottom, somebody else's message rises as it arrives (#13); read back, the list never moves (the chip counts it).
        if (fresh && isAtBottomRef.current && data.message.userId !== currentUser?.id) markArriving(incoming.message_id)
        seenIds.current.add(incoming.message_id)
        setMessages((prev) =>
          prev.some((m) => m.message_id === incoming.message_id)
            ? prev
            : // The quote resolves here: its parent is already in the list.
              insertInOrder(
                prev,
                { ...incoming, replyTo: incoming.reply_to_message_id ? prev.find((m) => m.message_id === incoming.reply_to_message_id) : undefined },
                (m) => m.created_at,
                (m) => m.message_id,
                isTemp
              )
        )
        setTypingUsers((prev) => {
          if (!prev.has(data.message.userId)) return prev
          const next = new Map(prev)
          next.delete(data.message.userId)
          return next
        })
        // Reading back: count it on the chip rather than pulling you down. Incoming plays no haptic.
        if (isAtBottomRef.current) setTimeout(() => scrollToBottom(true), 80)
        else if (fresh && data.message.userId !== currentUser?.id) setNewWhileAway((n) => n + 1)
      }),
      subscribeToChatTyping(roomId, (data) => {
        if (data.userId === currentUser?.id) return
        const timers = typingCleanupRefs.current
        clearTimeout(timers.get(data.userId))
        timers.delete(data.userId)
        const forget = () =>
          setTypingUsers((p) => {
            const n = new Map(p)
            n.delete(data.userId)
            return n
          })
        if (!data.isTyping) return forget()
        setTypingUsers((p) => new Map(p).set(data.userId, data.userName))
        timers.set(
          data.userId,
          setTimeout(() => {
            timers.delete(data.userId)
            forget()
          }, 3000)
        )
      }),
      /* The server sends the whole tally, so this replaces rather than merges: counts, never who. */
      subscribeToChatReaction(roomId, (data) => setMessage(data.messageId, (m) => ({ ...m, reactions: withMine(data.tally, m.reactions) }))),
      /*
       * A moderation removal of your own message becomes the placeholder, and the toast (a live region) tells a screen
       * reader the bubble changed; everyone else's copy simply goes.
       */
      subscribeToChatMessageDeleted(roomId, (data) => {
        const ownRemoval = data.moderation && data.userId && data.userId === currentUser?.id
        setMessages((prev) =>
          ownRemoval
            ? prev.map((m) => (m.message_id === data.messageId ? { ...m, removed: true, message_text: '' } : m))
            : prev.filter((m) => m.message_id !== data.messageId)
        )
        if (ownRemoval) showToast(REMOVED_AFTER_DELIVERY, 'info')
      }),
      // Removed while reading: the room becomes the removed state (R2-D2 #01), never a modal.
      subscribeToChatMemberBanned(roomId, (data) => {
        if (data.userId !== currentUser?.id || !data.banned) return
        // No organiser in a crew's room: its own sentence, the one a later read gives (10-9 · 23).
        const crewLine = roomKind ? roomClosedLine(roomKind, 'USER_BANNED') : null
        if (crewLine) setClosedLine(crewLine)
        else setRemovedLine('The host has removed you from this room.')
      }),
      // A mute arriving live flips the composer in place, with a "Just now" line (R2-D2 #06), worded by `mutedBy`.
      subscribeToChatMemberMuted(roomId, (data) => {
        if (data.userId !== currentUser?.id) return
        const mute = data.muted ? muteLock(data.mutedBy) : null
        composer.setLock(mute)
        setJustMuted(mute)
      }),
    ]
    return () => {
      unsubscribe.forEach((u) => u())
      typingCleanupRefs.current.forEach((t) => clearTimeout(t))
      typingCleanupRefs.current.clear()
    }
  }

  /* Not while outside the room: the server refuses the join. A rejoin subscribes again (`join:chat`). */
  useEffect(() => {
    if (!chatRoomId || !currentUser || outside) return
    return subscribeToMessages()
    // subscribeToMessages is redefined every render; only the listed values should re-subscribe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatRoomId, currentUser, outside === null, photoKind])

  /*
   * One send of one message, first time or retry. The bubble is already on
   * screen; this decides whether it stays as sent, becomes the removed
   * placeholder (moderation), or is marked failed with the reason.
   */
  const deliver = async (optimistic: Message) => {
    try {
      const result = await apiClient.sendChatMessage(roomId, optimistic.message_text, 'text', undefined, optimistic.reply_to_message_id ?? undefined, optimistic.client_id)
      if (!result.success && result.errorCode === 'USER_BANNED') {
        // A crew's or a Blend's room has no organiser: it says the crew's own line (10-8, 10-9).
        const crewLine = roomKind ? roomClosedLine(roomKind, result.errorCode) : null
        return crewLine ? setClosedLine(crewLine) : setRemovedLine(result.error || null)
      }
      // Every answer re-decides the lock: a refusal sets it, a send that got through lifts it.
      const place = result.success ? null : refusalPlace(result.errorCode, result.error)
      if (place !== 'links') composer.apply(result.success ? null : result.errorCode, result.retryAfter, result.error, result.success ? null : result.reasonCode, result.success ? null : result.mutedBy)
      const closed = !result.success && roomKind ? roomClosedLine(roomKind, result.errorCode) : null
      if (closed) setClosedLine(closed)
      const sendRefused = result.success ? null : roomRefusalState(result.errorCode, result.reasonCode)
      if (sendRefused === 'left') markRoomLeft(roomId)
      else if (sendRefused === 'not_live') setNotLive(true)
      else if (sendRefused === 'check_in') needsCheckIn(result)
      const outcome = sendOutcome(result)
      if (outcome.kind === 'failed') {
        // H.error once, on the answer; the bubble stays, marked.
        H.error()
        setMessage(optimistic.message_id, (m) => ({ ...m, failed: true, waiting: false, failedLine: place === 'links' ? LINKS_LINE : undefined }))
        // The lock or the bubble already says why; anything else is the server's sentence.
        if (!place && !closed && !sendRefused && !lockFor(result.errorCode)) showToast(outcome.reason, 'error')
        return
      }
      const newId = result.data?.id
      // Withheld by moderation: the dashed placeholder in its place and a toast, never a modal (Flow 5 #12).
      if (outcome.kind === 'withheld') {
        setMessage(optimistic.message_id, (m) => ({ ...m, message_id: newId ?? m.message_id, removed: true, failed: false }))
        showToast('That message wasn’t delivered.', 'info')
        return
      }
      /* The socket's echo of your own message can land first: then the optimistic copy is the one to drop. */
      if (newId)
        setMessages((prev) =>
          prev.some((m) => m.message_id === newId)
            ? prev.filter((m) => m.message_id !== optimistic.message_id)
            : prev.map((m) => (m.message_id === optimistic.message_id ? { ...m, message_id: newId, failed: false } : m))
        )
      markDomainsDirty(['chat'])
    } catch (error) {
      Logger.warn('chat', 'send failed', { error })
      setMessage(optimistic.message_id, (m) => ({ ...m, failed: true, waiting: false }))
      showToast("Couldn’t send. Try again.", 'error', { haptic: 'error' })
    }
  }

  /* Offline: a send waits, sends itself on reconnect, and is "Not sent" after two minutes (R3-D5 5.8). */
  const holdForConnection = useWaitingSends<Message>({
    waiting: () => messagesRef.current.filter((m) => m.waiting),
    resend: (m) => {
      setMessage(m.message_id, (x) => ({ ...x, waiting: false }))
      void deliver({ ...m, waiting: false })
    },
    expire: (id) => setMessage(id, (m) => (m.waiting ? { ...m, waiting: false, failed: true } : m)),
  })

  const sendMessage = async () => {
    if (readOnly || !newMessage.trim() || !currentUser || sendInFlightRef.current) return
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    stopTyping(roomId)
    sendInFlightRef.current = true
    const messageText = newMessage.trim()
    const offline = isOffline()
    const optimistic: Message = {
      message_id: 'temp-' + ++_tempIdCounter,
      sender_id: currentUser.id,
      sender_name: 'You',
      message_text: messageText,
      message_type: 'text',
      reply_to_message_id: replyingTo ? replyingTo.message_id : null,
      client_id: newClientId(),
      created_at: new Date().toISOString(),
      replyTo: replyingTo || undefined,
      ...(offline ? { waiting: true } : {}),
    }
    setMessages((prev) => [...prev, optimistic])
    setNewMessage('')
    setReplyingTo(null)
    // Your own send brings the end back into view and follows it again.
    follow.noteAtEnd(true)
    setNewWhileAway(0)
    setTimeout(() => scrollToBottom(true), 80)
    if (authUser?.id) queryCache.invalidate(`group_chats_${authUser.id}`)
    emitChatListUpdate({ type: 'group', chatGroupId: roomId, lastMessage: messageText, lastMessageTime: optimistic.created_at, senderName: 'You' })
    if (offline) holdForConnection(optimistic.message_id)
    // `deliver` catches its own failures, so this always runs.
    else await deliver(optimistic)
    sendInFlightRef.current = false
  }

  const retrySend = (message: Message) => {
    if (readOnly) return
    setMessage(message.message_id, (m) => ({ ...m, failed: false, failedLine: undefined }))
    void deliver({ ...message, failed: false, failedLine: undefined })
  }

  /* A reaction lands at once; the server's tally replaces it. Refused, it goes back and says so (#39). */
  const react = async (message: Message, emoji: ChatReaction) => {
    const before = message.reactions
    setMessage(message.message_id, (m) => ({ ...m, reactions: toggleReaction(m.reactions, emoji) }))
    const result = await apiClient.reactToChatMessage(roomId, message.message_id, emoji)
    if (result.success && result.data) {
      const tally = result.data.reactions
      return setMessage(message.message_id, (m) => ({ ...m, reactions: tally }))
    }
    setMessage(message.message_id, (m) => ({ ...m, reactions: before }))
    const reactRefused = roomRefusalState(result.errorCode, result.reasonCode)
    if (reactRefused === 'left') markRoomLeft(roomId)
    else if (reactRefused === 'not_live') setNotLive(true)
    else if (reactRefused === 'check_in') needsCheckIn(result)
    else if (lockFor(result.errorCode, undefined, result.reasonCode)) composer.apply(result.errorCode, undefined, result.error, result.reasonCode, result.mutedBy)
    // A mute is the composer's to say, by `mutedBy`: the server's sentence on an older server blamed the host for a staff mute.
    // Needing a check-in is the room's own state, which replaces the feed: no toast on top of it.
    if (result.errorCode !== 'USER_MUTED' && reactRefused !== 'check_in') showToast(userMessage(result, "Couldn’t add your reaction. Try again."), 'error', { haptic: 'error' })
  }

  /* Back in, or the server's refusal in its own words; a room you were never in is its 404 (check in). */
  const rejoin = async () => {
    if (rejoining || !chatRoomId) return
    setRejoining(true)
    const result = await apiClient.rejoinChatGroup(roomId)
    setRejoining(false)
    if (!result.success) {
      const closed = roomKind ? roomClosedLine(roomKind, result.errorCode) : null
      if (closed) return setClosedLine(closed)
      if (roomRefusalState(result.errorCode, result.reasonCode) === 'check_in') return needsCheckIn(result)
      showToast(result.errorCode === 'NOT_FOUND' ? 'Check in at the event to join its room.' : userMessage(result, "Couldn’t rejoin this room. Try again."), 'error', { haptic: 'error' })
      return
    }
    markRoomJoined(roomId)
    // The socket was refused this room while you were out of it.
    rejoinChatSocket(roomId)
    setOutOfRoom(false)
    setLoading(true)
    showToast("You’re back in the room", 'success')
    void loadMessages(true)
  }

  /*
   * "See the event" (D-064): the event page underneath when it opened this room, else the event in this room's place, so
   * Back never lands on the refused room again.
   */
  const seeEvent = (eventId: string) =>
    params.from === 'event' && router.canGoBack() ? router.back() : router.replace({ pathname: '/event/[id]', params: { id: eventId } } as never)

  /* A Go Live ended: only this room's re-reads, and answers NOT_LIVE (L2). */
  /**
   * Refused as not in the room: an event's room asks its own door once, which joins someone entitled inside the window,
   * says when it opens before it (NOT_OPEN_YET), or refuses as before (an older server's bare 403 included).
   */
  const askedDoor = useRef(false)
  const askEventDoor = async (): Promise<'joined' | 'notopen' | 'out'> => {
    if (!roomEventId) {
      setNotOpen(null)
      return 'out'
    }
    // A door that cannot be read is "not in this room", as before.
    const door = await Promise.resolve()
      .then(() => apiClient.getEventChat(roomEventId))
      .catch(() => null)
    const at = notOpenYetAt(door)
    if (at) {
      setNotOpen(at)
      return 'notopen'
    }
    if (door?.success) {
      setNotOpen(null)
      markRoomJoined(roomId)
      rejoinChatSocket(roomId)
      return 'joined'
    }
    // Not entitled (or an older server): no countdown, whatever a link's `opensAt` said (review LOW).
    setNotOpen(null)
    // The door needs a check-in (D-064): the line, which outranks "not in this room", rather than a Rejoin it refuses.
    if (door && !door.success && roomRefusalState(door.errorCode, door.reasonCode) === 'check_in') setCheckInRequired(true)
    return 'out'
  }
  // Once per open, as soon as the event is known (the row may land after the refusal): a door that joins you is read
  // again; one that says "not yet" is the countdown; anything else leaves "You're not in this room" as it was.
  useEffect(() => {
    if (!outOfRoom || !roomEventId || askedDoor.current) return
    askedDoor.current = true
    void askEventDoor().then((answer) => {
      if (answer === 'out') return
      setOutOfRoom(false)
      if (answer === 'joined') void loadMessagesRef.current(true)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outOfRoom, roomEventId])
  /* "Open the room", once the countdown has ended: the door again, then the room. */
  const openRoom = async () => {
    if (opening) return
    setOpening(true)
    const answer = await askEventDoor()
    setOpening(false)
    if (answer === 'joined') {
      setOutOfRoom(false)
      setLoading(true)
      void loadMessages(true)
    } else if (answer === 'out') {
      setNotOpen(null)
      setOutOfRoom(true)
    }
  }
  /*
   * A block made anywhere (Room info's card, a profile) takes that person out of what this feed already holds: the
   * loaded pages are dropped (only what this phone has not sent yet stays) and the newest page is read again, which
   * the server now filters. Their cursor starts over with it.
   */
  useOnBlock(() => {
    if (!chatRoomId || outsideRef.current) return
    messagesRef.current = messagesRef.current.filter(isTemp)
    setMessages(messagesRef.current)
    setHasMore(false)
    setOldestCursor(null)
    if (messagesCacheKey) queryCache.invalidate(messagesCacheKey)
    void loadMessagesRef.current(true)
  })
  /* Removed, then restored (SCRUM-949): the subscription above is off while outside, so an unban has its own. */
  const restoredUserId = currentUser?.id
  useEffect(() => {
    if (outside?.kind !== 'removed' || !restoredUserId) return
    return subscribeToChatMemberBanned(roomId, (data) => {
      if (data.userId === restoredUserId && !data.banned) void loadMessagesRef.current(true)
    })
  }, [outside?.kind, roomId, restoredUserId, loadMessagesRef])
  const roomEventIdRef = useLatest(roomInfo.eventId ?? null)
  useEffect(
    () =>
      subscribeToLiveEnded((data) => {
        const mine = roomEventIdRef.current
        if (mine && mine !== data.eventId) return
        setEndedReason(data.reason)
        void loadMessagesRef.current(true)
      }),
    [loadMessagesRef, roomEventIdRef]
  )
  // Not live here: going live again (anywhere in the app) is the way back in (M3). Needing a check-in: checking in is (D-064).
  const waitingForCheckIn = notLive || checkInRequired
  useEffect(() => {
    if (!waitingForCheckIn) return
    return subscribeCheckInChanged(() => void loadMessagesRef.current(true))
  }, [waitingForCheckIn, loadMessagesRef])

  /* Opened from the place, the place is underneath; from the Banter or a link, the place is opened (M4). */
  const goLiveAgain = () => {
    if (openedFromPlace || !venueId) router.back()
    else router.push(`/venue/${venueId}` as never)
  }

  // The server leaves out a crew blocked before this read; a block made since, while this chat is open, is this.
  const blockedCrews = useCrewsBlockedNow()
  const visible = useMemo(
    () => withoutBlockedCrews(messages.filter((m) => !blocked.has(m.sender_id)), blockedCrews),
    [messages, blocked, blockedCrews]
  )
  const chatItems: ChatListItem[] = useMemo(() => withDaySeparators(visible, (m) => m.created_at), [visible])
  /* The skeleton is the list's empty slot, so the first messages fade in as cells; later ones arrive as they do (the hook's window). */
  const arrive = useSkeletonCrossfade(loading && !chatItems.length)

  const socketStatus = useLiveSync({
    enabled: !!chatRoomId && !!currentUser && !outside,
    onSync: () => loadMessages(false, true),
    domains: ['chat'],
    // The socket handlers above apply every message, removal, reaction, mute and removal-from-room; a `chat` mark is any room's message (SCRUM-1173).
    syncOnDirty: false,
    syncOnReconnect: true,
    disconnectedIntervalMs: 15000,
  })

  const myId = currentUser?.id
  /* Muted, locked, closed: the server refuses reactions too, so the bar does not offer them. */
  const refusesWrites = (!!composer.lock && composer.lock.state !== 'ratelimited') || !!opensIn
  /** What a long-press offers for this message (lib/messageMenu.ts, R3-D5 5.2). */
  const planFor = (message: Message): MessageMenu =>
    messageMenu({
      surface: 'room',
      mine: message.sender_id === myId,
      state: message.removed ? 'removed' : message.failed ? 'failed' : isTemp(message) ? 'sending' : 'sent',
      speech: isSpeech(message),
      refusesWrites,
    })

  /** An event's sender opens the card over the feed; a crew's or a Blend's member opens the room card (a name only, SRV-07, SV-20). */
  const openSender = (sender: Sender) => (opensRoomCard(roomKind) ? router.push(roomCardRoute(sender, roomId) as never) : setCardFor(sender))
  /** After a block, their messages fade out of the feed (R3-D5 5.7). */
  const blockFromFeed = (senderId: string) => setBlocked((prev) => new Set(prev).add(senderId))

  const menuItems = (message: Message): MenuItem[] => {
    const plan = planFor(message)
    if (plan.kind !== 'menu') return []
    const items: Record<string, MenuItem> = {
      person: { icon: 'user', label: message.sender_name, chevron: true, onPress: () => openSender({ id: message.sender_id, name: message.sender_name }) },
      reply: { icon: 'reply', label: 'Reply', onPress: () => setReplyingTo(message) },
      // No haptic and no toast: copying is silent (C20).
      copy: { icon: 'copy', label: 'Copy', onPress: () => copyText(message.message_text) },
      report: { icon: 'flag', label: 'Report…', onPress: () => showSheet(messageReportStep(message.message_id, 'group', { about: message.sender_name })) },
      // The server takes the room's handle for them (R3-D5 5.1); the one confirm plays H.destructive.
      block: { icon: 'ban', label: 'Block…', destructive: true, onPress: () => showSheet(blockStep(message.sender_name, message.sender_id, () => blockFromFeed(message.sender_id))) },
    }
    // A crew's or a Blend's people are Flow 10's reduced sheet, its handles the room's own (SCRUM-623).
    return plan.items.filter((k) => eventRoom || (k !== 'person' && k !== 'block')).map((k) => items[k])
  }

  /* A failed send opens the Not sent sheet; anything else lifts over the dim (#36). The bubble played H.longPress. */
  const openMenu = (message: Message, anchor: Rect) => {
    const plan = planFor(message)
    if (plan.kind === 'none') return
    if (plan.kind === 'menu') return setMenu({ message, anchor })
    showSheet(
      notSentSheet({
        to: 'the room',
        text: message.message_text,
        onRetry: () => retrySend(message),
        onDelete: () => setMessages((prev) => prev.filter((m) => m.message_id !== message.message_id)),
      })
    )
  }

  /** #37: from the emoji in the bar to the chip under the bubble; the chip pops as it lands. */
  const flyReaction = (message: Message, anchor: Rect, emoji: ChatReaction) => {
    if ((message.reactions ?? []).some((r) => r.emoji === emoji && r.mine)) return
    const mine = message.sender_id === myId
    const at = placeLongPress({
      window,
      insets,
      anchor,
      side: mine ? 'right' : 'left',
      bar: { width: reactionBarWidth(), height: SIZE.control },
      menu: { width: 0, height: menuItems(message).length * SIZE.control },
    })
    if (!at.bar) return
    const cell = REACTION_CELL()
    flightFor.current = { id: message.message_id, emoji }
    setLanded(null)
    setFlight({
      key: Date.now(),
      emoji,
      from: { x: at.bar.left + SPACE.xs + (REACTION_INDEX[emoji] ?? 0) * cell + cell / 2, y: at.bar.top + SIZE.control / 2 },
      to: { x: mine ? anchor.x + anchor.width - SPACE.lg : anchor.x + SPACE.lg, y: anchor.y + anchor.height + SPACE.lg },
    })
  }

  /* Stable for the rows' memo: each reads the screen as it is when it fires. */
  /* A vote the room itself refused drives the room's state, as any other refusal of it does. */
  const pollRefusal = (reason: PollRefusal) => {
    if (reason === 'NOT_LIVE') setNotLive(true)
    else if (reason === 'NOT_IN_ROOM') setOutOfRoom(true)
    else composer.setLock({ state: 'closed' })
  }
  /** A `crew_waved` line's Wave back, as this chat's crew (advisor L-A); a Mix it makes opens. */
  const crewWaveBack = async (m: Message): Promise<WaveBackOutcome> => {
    if (!m.crewWave || !crewIdParam) return { kind: 'error', text: 'Couldn’t wave back. Try again.' }
    const outcome = await waveBackFromChat(m.crewWave, crewIdParam)
    if (outcome.kind === 'done' && outcome.blend) openBlend(outcome.blend, defaultRoomName('blend'))
    return outcome
  }
  const handlersRef = useLatest({ openMenu, retrySend, react, pollRefusal, openSender, crewWaveBack })
  const handlers = useMemo<RowHandlers>(
    () => ({
      menu: (m, a) => handlersRef.current.openMenu(m, a),
      retry: (m) => handlersRef.current.retrySend(m),
      react: (m, e) => void handlersRef.current.react(m, e as ChatReaction),
      reply: (m) => setReplyingTo(m),
      sender: (m) => handlersRef.current.openSender({ id: m.sender_id, name: m.sender_name }),
      link: (url) => showSheet(linkSheet(url, 'room')),
      pollRefusal: (reason) => handlersRef.current.pollRefusal(reason),
      crewWaveBack: (m) => handlersRef.current.crewWaveBack(m),
    }),
    [handlersRef]
  )

  /*
   * Where the list is, from every reading: onScroll, and where a drag or a jump came to rest. The rest is the one to
   * trust: onScroll is throttled with no trailing event, so the pill's jump could land at the end unreported and leave
   * the arrow up and the next arrival counted (driven 2026-11-11, Android).
   */
  const noteOffset = (n: NativeScrollEvent) => {
    const atBottom = atEndOf(n)
    isAtBottomRef.current = atBottom
    follow.noteAtEnd(atBottom)
    setAwayFromEnd(!atBottom)
    if (atBottom) setNewWhileAway(0)
  }

  const renderChatItem = ({ item, index }: { item: ChatListItem; index: number }) => {
    if (item.kind === 'separator') return <Animated.View entering={arrive}><DayPill text={item.label} /></Animated.View>
    const place = runPlace(chatItems, index, (i) => (i.kind === 'message' && isSpeech(i) ? i.sender_id : null), (i) => (i.kind === 'message' ? stamp(i) : 0))
    return (
      <Animated.View entering={arrive}>
      <RoomMessageRow
        item={item}
        roomId={roomId}
        namedSenders={roomKind === 'crew'}
        mine={item.sender_id === myId}
        first={place.first}
        last={place.last}
        landed={landed?.id === item.message_id ? landed.emoji : undefined}
        arriving={arrivingRef.current.has(item.message_id)}
        senderTappable={eventRoom || opensRoomCard(roomKind)}
        eventId={eventRoom ? roomInfo.eventId : null}
        pollViewable={viewablePolls.has(item.message_id)}
        afterChips={hangsChips(prevMessage(chatItems[index - 1]))}
        handlers={handlers}
      />
      </Animated.View>
    )
  }

  const onChangeText = (text: string) => {
    setNewMessage(text)
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    if (!text.length) {
      stopTyping(roomId)
      typingActiveSentRef.current = false
      return
    }
    if (!typingActiveSentRef.current) startTyping(roomId)
    typingActiveSentRef.current = true
    typingTimeoutRef.current = setTimeout(() => {
      stopTyping(roomId)
      typingActiveSentRef.current = false
    }, 2000)
  }

  /*
   * Unnamed, the kind's own word, once something has said what the room is; a bare link or a push says nothing, and is
   * not called an event's room until it is known to be one (rc8 #6).
   */
  const name = roomName || (roomKind !== null || eventKnown ? defaultRoomName(roomKind) : UNKNOWN_ROOM_NAME)
  // Most rooms are named for their event: then the line is the live count (dot, Geist Mono), else the event's title.
  // Five and up, as every people count says it (the owner's floor): under that the line is the event's title, or nothing.
  const line = roomSubtitle(name, eventTitle || undefined, printable(hereCount))
  const subtitle = opensIn ? (
    <OpensLine label={opensIn} spoken={opensInSpoken(opensIn)} count={printable(hereCount)} />
  ) : !line ? null : line === eventTitle ? (
    <SubtitleText>{line}</SubtitleText>
  ) : (
    <CountLine count={printable(hereCount) ?? 0} />
  )
  // Advice before sending, never a gate (5.10): the server decides. A crew's room says its own sentence; the rest are anonymous.
  const warning = useMemo(() => contactWarning(newMessage, roomKind === 'crew' ? 'crew' : 'anonymous'), [newMessage, roomKind])
  const dockBottom = keyboardUp ? SPACE.sm : Math.max(insets.bottom, SPACE.lg)
  /* Before the room opens the composer says so without a send being refused first; a refusal's own lock wins. */
  const lock: ComposerLock | null = composer.lock ?? (opensIn ? { state: 'notopen' } : null)
  const menuPlan = menu ? planFor(menu.message) : null

  return (
    <View style={styles.screen}>
      <Grain />
      <KeyboardFrame>
        {outside ? (
          <RoomOutside
            outside={outside}
            roomKind={roomKind}
            rejoining={rejoining}
            onRejoin={() => void rejoin()}
            onGoLive={goLiveAgain}
            onBack={goBack}
            opensIn={notOpenIn}
            opening={opening}
            onOpenRoom={() => void openRoom()}
            onSeeEvent={roomEventId ? () => seeEvent(roomEventId) : undefined}
          />
        ) : (
          <>
            <View style={[styles.fill, embedded ? { marginTop: embedded.top } : chatFeedFrame(insets.top, blendRoom.barSpace, window.fontScale).style]}>
              {/* An event's room once its doors are open (never while it counts down): what you joined in the Lobby, pinned above the stream.
                  The event is the server's own row for this room, never a link's `eventId` (security review, PR 6). */}
              {BOARD_ENABLED && eventRoom && roomInfo.eventId && !countingDown ? (
                <FromTheLobby eventId={roomInfo.eventId} folded={lobbyFolded} onFold={() => setLobbyFolded(true)} onUnfold={() => setLobbyFolded(false)} />
              ) : null}
            <FlatList
              ref={flatListRef}
              testID="room-feed"
              data={loading && !messages.length ? [] : chatItems}
              renderItem={renderChatItem}
              keyExtractor={(item) => (item.kind === 'separator' ? item.id : item.message_id)}
              style={styles.fill}
              contentContainerStyle={[styles.listContent, { paddingTop: chatFeedFrame(insets.top).paddingTop, paddingBottom: dockHeight + dockBottom + SPACE.md + toastInset }]}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={KEYBOARD_DISMISS}
              // Android clips off-screen rows by default; the jump to the newest under Reduce Motion lands before they are re-attached, a blank frame (SCRUM-1040).
              removeClippedSubviews={false}
              maxToRenderPerBatch={12}
              windowSize={10}
              initialNumToRender={25}
              // "Load older" on pull at the top (Flow 5 room annotation); the button below is its accessible twin.
              onStartReached={() => follow.readerAsksOlder() && void loadOlderMessages()}
              // From half a screen short of the top: a fling's last scroll event lands short of it (Android, SCRUM-1321).
              onStartReachedThreshold={0.5}
              ListHeaderComponent={
                <View style={styles.listHead}>
                  {/* Event rooms are anonymous; a crew's people are named, so the notice would not be true there. */}
                  {eventRoom ? <RoomGuidelinesBanner userId={authUser?.id} chatRoomId={chatRoomId ? roomId : undefined} /> : null}
                  {hasMore ? <LoadOlder busy={loadingOlder} onPress={() => void loadOlderMessages()} /> : null}
                </View>
              }
              /* Typing lives at the end of the feed, in the bubble's shape (#14). */
              ListFooterComponent={
                typingUsers.size > 0 ? (
                  <View style={styles.typing}>
                    <TypingIndicator
                      people={Array.from(typingUsers.entries()).map(([id, n]) => senderOf({ sender_name: n || 'Someone', sender_id: id }, roomId, roomKind === 'crew'))}
                      testID="room-typing"
                    />
                  </View>
                ) : null
              }
              ListEmptyComponent={
                loading ? (
                  <FeedSkeleton />
                ) : loadError ? (
                  // Never the empty state: a room that failed to load is not an invitation.
                  <View style={styles.centre}>
                    <StateScreen
                      icon="cloud-off"
                      title="Couldn’t load this chat"
                      body="Check your connection and try again."
                      actions={[
                        {
                          label: 'Try again',
                          onPress: () => {
                            setLoadError(false)
                            setLoading(true)
                            void loadMessages(true)
                          },
                        },
                      ]}
                      testID="room-failed"
                    />
                  </View>
                ) : (
                  <View style={styles.centre}>
                    <StateScreen
                      icon="message-circle"
                      title="Start the room conversation"
                      body="Be the first to post so everyone can join."
                      // Fills the composer for you to send or change: the tap sends nothing.
                      actions={[{ label: 'Write a starter', kind: 'lit', onPress: () => setNewMessage('Hey everyone 👋') }]}
                      testID="room-empty"
                    />
                  </View>
                )
              }
              onViewableItemsChanged={onViewable}
              viewabilityConfig={VIEWABLE}
              onContentSizeChange={follow.onContentSizeChange}
              onScrollBeginDrag={() => {
                follow.onScrollBeginDrag()
                setLobbyFolded(true)
              }}
              // A reader's own gesture decides where it came to rest; its first events near the end must not re-arm the follow.
              onScrollEndDrag={(e) => {
                follow.onScrollEndDrag(atEndOf(e.nativeEvent), e.nativeEvent.velocity?.y)
                noteOffset(e.nativeEvent)
              }}
              onMomentumScrollEnd={(e) => {
                follow.onMomentumScrollEnd(atEndOf(e.nativeEvent))
                noteOffset(e.nativeEvent)
              }}
              onTouchStart={follow.onTouchStart}
              onTouchEnd={() => follow.onTouchEnd(isAtBottomRef.current)}
              onScroll={(e) => noteOffset(e.nativeEvent)}
              scrollEventThrottle={80}
            />
            </View>

            {awayFromEnd && messages.length ? (
              <NewestChip
                count={newWhileAway}
                // F-A: 24 above the composer (`.xnew`, bottom 112 over an 88 pt dock).
                bottom={dockHeight + dockBottom + SPACE.xl}
                onPress={() => {
                  setNewWhileAway(0)
                  // Follow until it gets there: from far up the jump lands short of rows not yet measured (SCRUM-1321).
                  follow.toEnd()
                  scrollToBottom(true)
                }}
              />
            ) : null}

            <View style={[styles.dock, { paddingBottom: dockBottom }]} onLayout={(e) => setDockHeight(e.nativeEvent.layout.height - dockBottom)}>
              {justMuted && lock === justMuted ? <JustMutedLine state={justMuted.state} /> : null}
              <Composer
                testID="room-composer"
                value={newMessage}
                onChangeText={onChangeText}
                onSend={() => void sendMessage()}
                state={lock?.state ?? 'normal'}
                reason={lock?.reason}
                countdown={composer.countdown}
                warning={warning}
                reply={replyingTo ? { name: replyingTo.sender_name, text: replyingTo.message_text } : null}
                onCancelReply={() => setReplyingTo(null)}
                placeholder="Say something to the room"
                onFocus={() => setTimeout(() => scrollToBottom(false), 120)}
              />
            </View>
          </>
        )}
      </KeyboardFrame>

      {/* The Chat tab has the room bar above it instead. */}
      {embedded ? null : (
        <ChatHeader
          testID="room-header"
          title={blendRoom.title ?? name}
          muted={muted}
          leading={blendRoom.leading ?? (roomKind === 'crew' ? <CrewRoomFace crewId={crewIdParam ?? null} /> : <RoomCover uri={eventImage} />)}
          subtitle={outside?.kind === 'notopen' ? (notOpenIn ? <OpensLine label={notOpenIn} spoken={opensInSpoken(notOpenIn)} count={null} /> : null) : outside ? null : (blendRoom.subtitle ?? subtitle)}
          onBack={goBack}
          moreLabel={blendRoom.blend ? 'More' : 'Room info'}
          onMore={() =>
            blendRoom.blend
              ? blendRoom.openMenu()
              : crewIdParam
                ? router.push({ pathname: '/crews/[crewId]', params: { crewId: crewIdParam, fromChat: '1' } })
                : router.push({
                    pathname: '/chat-info/[id]',
                    params: { id: roomId, roomName: roomName || '', eventTitle: eventTitle || '' },
                  } as never)
          }
        />
      )}
      {outside ? null : blendRoom.bar}
      {outside ? null : blendRoom.overlays}
      {outside ? null : <RealtimeStatusBanner status={socketStatus} style={{ ...styles.banner, top: top + blendRoom.barSpace }} />}

      <LongPressMenu
        testID="room-menu"
        visible={!!menu}
        anchor={menu?.anchor ?? null}
        side={menu && menu.message.sender_id === myId ? 'right' : 'left'}
        items={menu ? menuItems(menu.message) : []}
        reactions={
          menu && menuPlan?.kind === 'menu' && menuPlan.reactions
            ? {
                mine: (menu.message.reactions ?? []).filter((r) => r.mine).map((r) => r.emoji),
                onPick: (emoji) => {
                  flyReaction(menu.message, menu.anchor, emoji)
                  void react(menu.message, emoji)
                },
              }
            : undefined
        }
        onClose={() => setMenu(null)}
      >
        {menu ? (
          <ChatBubble
            lifted
            mine={menu.message.sender_id === myId}
            sender={senderOf(menu.message, roomId, roomKind === 'crew')}
            text={menu.message.message_text}
            replyTo={menu.message.replyTo ? { name: menu.message.replyTo.sender_name, text: menu.message.replyTo.message_text } : undefined}
            time={clockTime(menu.message.created_at)}
          />
        ) : null}
      </LongPressMenu>

      <ReactionFlight
        flight={flight}
        onLanded={() => {
          setLanded(flightFor.current)
          setFlight(null)
        }}
      />

      <SenderCard sender={cardFor} eventId={roomInfo.eventId ?? null} eventTitle={eventTitle} chatGroupId={roomId} onClose={() => setCardFor(null)} onBlocked={blockFromFeed} />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLOR.ink },
  fill: { flex: 1 },
  // F-A: the feed runs 16 from each edge (`.xfeed`), so a host card and a run are 361 wide on a 393 phone.
  listContent: { paddingHorizontal: SPACE.lg, flexGrow: 1, justifyContent: 'flex-end' },
  listHead: { gap: SPACE.lg, paddingBottom: SPACE.lg },
  typing: { marginTop: SPACE.lg },
  centre: { flexGrow: 1, justifyContent: 'center' },
  dock: { position: 'absolute', left: SPACE.lg, right: SPACE.lg, bottom: 0 },
  banner: { position: 'absolute', left: SPACE.gutter, right: SPACE.gutter },
})

/** What an opener knows about the room: the route's search params (`chat/[id]`), or the room overlay's. */
export type RoomChatParams = ReturnType<typeof useLocalSearchParams>

/**
 * The chat as the Room's Chat tab (Flow 5 R-A): the room bar above it owns the name, close and Room info, so there is no
 * capsule header. `top` is where the bar ends; `onBack` is the tab's way out of a room it can't show (to People).
 */
export type RoomChatEmbed = { top: number; onBack: () => void }

/*
 * Wrapped so `lib/perf.tsx` can report what this screen costs to render.
 * `ScreenProfiler` is the children untouched in production — see its header.
 * The route (`app/chat/[id].tsx`) checks the id before it renders this.
 */
export function RoomChat({ id, params, embedded }: { id: string; params: RoomChatParams; embedded?: RoomChatEmbed }) {
  // Rose world: a room is people together, as Banter and its DMs are; its sheets inherit it.
  return (
    <HueProvider value="rose">
      <ScreenProfiler id="event-chat">
        {/* Keyed by the room (RC drive 2 D-E): a link from one open room to another never carries this one's draft or state. */}
        <RoomChatInner key={id} params={params} embedded={embedded} />
      </ScreenProfiler>
    </HueProvider>
  )
}
