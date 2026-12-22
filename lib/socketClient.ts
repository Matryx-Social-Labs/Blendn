/**
 * Socket.io Client for Real-time Features
 * Handles event check-ins, chat messages, and other real-time updates
 */

import { io, Socket } from "socket.io-client"
import { AppState, AppStateStatus } from "react-native"
import { apiClient, TokenStorage } from "./apiClient"
import { markDomainsDirty } from "./liveSyncState"
import { Logger } from "./logger"
import { hostOf } from "./urlHost"
import { Sentry } from "./sentry"
import { endedByOf, type SessionEndReason } from "./sessionEnd"
import { buildAuthPayload } from "./socketAuth"

// Socket server URL
const SOCKET_URL = process.env.EXPO_PUBLIC_API_BASE_URL || "http://localhost:3000"

// Event types from server
export interface ServerToClientEvents {
  /**
   * A check-in happened. Carries no name, deliberately.
   *
   * `event:{id}` is joinable by anyone who opened the event, and it used to
   * carry `{ real userId, pseudonym }` -- so anyone could sit in every public
   * room and harvest the pseudonym-to-account mapping. The counter is all this
   * room ever needed; the roster moved to `event:room:checkin`.
   */
  "event:checkin": (data: {
    eventId: string
    userId: string
    checkInTime: string
    /**
     * How many are inside after this check-in, counted by the server.
     *
     * Optional because an older server does not send it: a client that keeps
     * its own ±1 drifts on every missed event, so the server's number wins
     * whenever it arrives and the ±1 is only the fallback.
     */
    hereCount?: number
  }) => void
  /** Who arrived, by pseudonym. Only delivered to people who have checked in. */
  "event:room:checkin": (data: {
    eventId: string
    userId: string
    userName: string
    /** `userName` is their name, not the pseudonym (admin SCRUM-1067). Absent from an older server. */
    revealed?: boolean
    userImage?: string
    checkInTime: string
    /** See `event:checkin`. */
    hereCount?: number
  }) => void
  "event:checkout": (data: {
    eventId: string
    userId: string
    checkOutTime: string
    /** See `event:checkin`. */
    hereCount?: number
  }) => void
  "event:interestUpdate": (data: {
    eventId: string
    interested: boolean
    interestCount: number
    userId: string
  }) => void
  /** After every RSVP and withdrawal (admin #1005): the going count, nothing about who. */
  "event:rsvpUpdate": (data: { eventId: string; rsvpCount: number }) => void
  "chat:message": (data: {
    chatGroupId: string
    message: {
      id: string
      content: string
      type: string
      // A sponsored send keeps `type` for its media kind; this is the marker.
      kind?: 'sponsored'
      userId: string
      userName: string
      userImage?: string
      createdAt: string
      parentId?: string
      /** On a poll: the poll to read and vote on. */
      pollId?: string
      /** A system line's own, as the history has it (admin #1029): a crew chat's `crew_waved` names who waved. */
      metadata?: unknown
    }
  }) => void
  "chat:typing": (data: {
    chatGroupId: string
    userId: string
    userName: string
    isTyping: boolean
  }) => void
  /*
   * A tally, never a list of who.
   *
   * This declared `userId`, `emoji` and `action` — the shape the server sent
   * until it stopped, because naming the reactor to every member of a
   * pseudonymous room is the one thing `CHAT.md` says the room must never do.
   * The server now emits a whole tally and the client replaces its copy with
   * it; there is nobody to accumulate.
   *
   * The stale type was worse than useless. It compiled, so the room's handler
   * read three fields that are now `undefined`, matched neither branch, and
   * re-rendered every message on every reaction while displaying none of them
   * — and it invited the next person to render exactly the identity the server
   * had just withdrawn.
   *
   * No `mine` here, deliberately: one broadcast reaches every member, so it
   * cannot say whether *you* reacted. The REST read carries that.
   */
  "chat:reaction": (data: {
    chatGroupId: string
    messageId: string
    tally: { emoji: string; count: number }[]
  }) => void
  // Private messaging
  "private:message": (data: {
    conversationId: string
    message: {
      id: string
      conversationId: string
      senderId: string
      sender: { id: string; name: string | null; image: string | null }
      text: string | null
      mediaUrl: string | null
      mediaType: string | null
      isRead: boolean
      createdAt: string
    }
  }) => void
  "private:typing": (data: {
    conversationId: string
    userId: string
    userName: string
    isTyping: boolean
  }) => void
  "private:read": (data: {
    conversationId: string
    messageIds: string[]
    readBy: string
  }) => void
  /** These messages reached the other person's app: ✓✓ delivered (SCRUM-408). */
  "private:delivered": (data: { conversationId: string; messageIds: string[] }) => void
  /**
   * The other person revealed in this conversation (blendn-admin `feat/reveal-socket`, RC drive D3). Names nothing: the DM
   * re-reads the conversation, which is what says who can see whom.
   */
  "private:revealed": (data: { conversationId: string }) => void
  // Moderation events
  /** `moderation` + `userId` arrive on a moderation hide, so the sender can keep a placeholder. */
  "chat:messageDeleted": (data: { chatGroupId: string; messageId: string; moderation?: boolean; userId?: string }) => void
  "chat:memberBanned": (data: { chatGroupId: string; userId: string; banned: boolean }) => void
  /**
   * A host, staff or the room's filter muted or unmuted a member. `mutedBy` (`host`, `auto`, `staff`) rides only your own
   * copy of your mute; `reason` is the server's log line ("Muted by admin"), never shown to a guest.
   */
  "chat:memberMuted": (data: { chatGroupId: string; userId: string; muted: boolean; reason?: string; mutedBy?: string }) => void
  /** Somebody left the room themselves. `userId` is the room's handle for them. */
  "chat:memberLeft": (data: { chatGroupId: string; userId: string }) => void
  /**
   * A like turned mutual — sent to both people's `user:{id}` rooms.
   *
   * The liker already learns this from the like response; this is for the
   * *other* person, whose earlier like was the first half and who would
   * otherwise find out only from a push. `name` is how the other person
   * appears to you (their pseudonym unless they revealed).
   */
  "room:match": (data: {
    eventId: string
    otherUserId: string
    conversationId: string
    name: string
  }) => void
  /** Somebody in the room waved at you. `fromName` is how they appear to you. */
  "room:wave": (data: { eventId: string; fromUserId: string; fromName: string }) => void
  /** A crew here waved at you (admin #1007): the crew only, never who tapped. */
  "room:crew_wave": (data: { eventId: string; fromCrewId: string; fromName: string }) => void
  /** The event was cancelled: everyone checked in has been checked out (blendn-admin `emitEventCancelled`, to `event:{id}` and `event:room:{id}`). */
  "event:cancelled": (data: { eventId: string }) => void
  /** Who is here among your friends changed (blendn-admin `notifyFriendsHere`): content-free, so the phone re-reads Friends here. */
  "room:friends": (data: { eventId: string }) => void
  /** A row landed in your notifications bell (blendn-admin `announceToBell`). The kind only. */
  "notification:new": (data: { kind: string }) => void
  /**
   * Your Go Live at a place ended, and the server took your sockets out of its
   * rooms (blendn-admin/docs/SOCKET_EVENTS.md). `eventId` is the venue day;
   * `reason` is `expired`, `event_started`, `switched_event`, `manual` or
   * `left_area`.
   */
  "live:ended": (data: { eventId: string; reason: string }) => void
  /** Your board post was taken down (blendn-admin lib/board-takedown.ts): to the author alone, never the post's words. */
  "board:postRemoved": (data: { eventId: string; postId: string }) => void
  /** `reasonCode`: why, when `code` must stay what older builds read (CHECK_IN_REQUIRED, D-064). */
  error: (data: { message: string; code?: string; reasonCode?: string }) => void
  connected: (data: { userId: string }) => void
}

interface ClientToServerEvents {
  "join:event": (eventId: string) => void
  "join:event:room": (eventId: string) => void
  "leave:event:room": (eventId: string) => void
  "leave:event": (eventId: string) => void
  "join:chat": (chatGroupId: string) => void
  "leave:chat": (chatGroupId: string) => void
  "join:conversation": (conversationId: string) => void
  "leave:conversation": (conversationId: string) => void
  "chat:startTyping": (chatGroupId: string) => void
  "chat:stopTyping": (chatGroupId: string) => void
  "private:startTyping": (conversationId: string) => void
  "private:stopTyping": (conversationId: string) => void
  "private:markRead": (conversationId: string, messageIds: string[]) => void
  "private:delivered": (conversationId: string, messageIds: string[]) => void
  ping: () => void
}

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>

type SocketState = "connected" | "connecting" | "reconnecting" | "disconnected"

interface SocketConnectionStatus {
  state: SocketState
  connected: boolean
  reconnectAttempts: number
  lastConnectedAt: number | null
  lastError: string | null
  /**
   * The handshake was refused because the account is no longer one (Flow 15 #21): `deleted` says so on the banner,
   * `suspended` and `staff` are the session's to end (the landing's screens). From the server's `error.data.code`
   * (`ACCOUNT_DELETED`, `ACCOUNT_SUSPENDED`, `ACCOUNT_STAFF`); null while the server sends none, which is today.
   */
  endedBy: SessionEndReason | null
}

// Subscription callback types
type EventCheckInCallback = (data: ServerToClientEvents["event:checkin"] extends (data: infer D) => void ? D : never) => void
type EventRoomCheckInCallback = (data: ServerToClientEvents["event:room:checkin"] extends (data: infer D) => void ? D : never) => void
type EventCheckOutCallback = (data: ServerToClientEvents["event:checkout"] extends (data: infer D) => void ? D : never) => void
type EventInterestCallback = (data: ServerToClientEvents["event:interestUpdate"] extends (data: infer D) => void ? D : never) => void
type EventRsvpCallback = (data: ServerToClientEvents["event:rsvpUpdate"] extends (data: infer D) => void ? D : never) => void
type ChatMessageCallback = (data: ServerToClientEvents["chat:message"] extends (data: infer D) => void ? D : never) => void
type ChatTypingCallback = (data: ServerToClientEvents["chat:typing"] extends (data: infer D) => void ? D : never) => void
type ChatReactionCallback = (data: ServerToClientEvents["chat:reaction"] extends (data: infer D) => void ? D : never) => void
type ChatMessageDeletedCallback = (data: ServerToClientEvents["chat:messageDeleted"] extends (data: infer D) => void ? D : never) => void
type ChatMemberBannedCallback = (data: ServerToClientEvents["chat:memberBanned"] extends (data: infer D) => void ? D : never) => void
type ChatMemberLeftCallback = (data: ServerToClientEvents["chat:memberLeft"] extends (data: infer D) => void ? D : never) => void
type ChatMemberMutedCallback = (data: ServerToClientEvents["chat:memberMuted"] extends (data: infer D) => void ? D : never) => void
type PrivateMessageCallback = (data: ServerToClientEvents["private:message"] extends (data: infer D) => void ? D : never) => void
type PrivateTypingCallback = (data: ServerToClientEvents["private:typing"] extends (data: infer D) => void ? D : never) => void
type PrivateReadCallback = (data: ServerToClientEvents["private:read"] extends (data: infer D) => void ? D : never) => void
type PrivateRevealedCallback = (data: ServerToClientEvents["private:revealed"] extends (data: infer D) => void ? D : never) => void
type RoomMatchCallback = (data: ServerToClientEvents["room:match"] extends (data: infer D) => void ? D : never) => void
type RoomCrewWaveCallback = ServerToClientEvents["room:crew_wave"]
type RoomWaveCallback = (data: ServerToClientEvents["room:wave"] extends (data: infer D) => void ? D : never) => void
type EventCancelledCallback = (data: ServerToClientEvents["event:cancelled"] extends (data: infer D) => void ? D : never) => void
type RoomFriendsCallback = (data: ServerToClientEvents["room:friends"] extends (data: infer D) => void ? D : never) => void
type BellCallback = (data: ServerToClientEvents["notification:new"] extends (data: infer D) => void ? D : never) => void
type LiveEndedCallback = (data: ServerToClientEvents["live:ended"] extends (data: infer D) => void ? D : never) => void

// Connection state
let socket: TypedSocket | null = null
let isConnecting = false
let reconnectAttempts = 0
/*
 * Unlimited, deliberately.
 *
 * This was 5. socket.io counts failed attempts and, on reaching the cap, sets
 * `skipReconnect` — which is **permanent for the life of the socket**, not a
 * pause. Nothing listened for `reconnect_failed`, so five failures during a lift
 * ride, a tunnel or a token expiry killed realtime for the rest of the session
 * with no path back except the user finding the Retry button.
 *
 * A cap only makes sense where giving up is correct. For a socket whose whole
 * job is "tell me what is happening in this room right now", it never is: the
 * user is standing in the venue and the answer is always to keep trying.
 * `reconnectionDelayMax` already bounds how hard we try, so unlimited attempts
 * cost a poll every ten seconds rather than a busy loop.
 */
const MAX_RECONNECT_ATTEMPTS = Infinity
const RECONNECT_DELAY_BASE = 1000
let connectionStatus: SocketConnectionStatus = {
  state: "disconnected",
  connected: false,
  reconnectAttempts: 0,
  lastConnectedAt: null,
  lastError: null,
  endedBy: null,
}
const connectionStatusSubscribers = new Set<(status: SocketConnectionStatus) => void>()

function emitConnectionStatus(patch: Partial<SocketConnectionStatus>): void {
  connectionStatus = { ...connectionStatus, ...patch }
  connectionStatusSubscribers.forEach((cb) => {
    try {
      cb(connectionStatus)
    } catch (error) {
      Sentry.captureException(error, { tags: { context: "socket-status-subscriber" } })
    }
  })
}

export function getConnectionStatus(): SocketConnectionStatus {
  return connectionStatus
}

export function subscribeConnectionStatus(
  callback: (status: SocketConnectionStatus) => void
): () => void {
  connectionStatusSubscribers.add(callback)
  callback(connectionStatus)
  return () => {
    connectionStatusSubscribers.delete(callback)
  }
}

// Subscriptions
const eventCheckInSubscriptions = new Map<string, Set<EventCheckInCallback>>()
const eventRoomCheckInSubscriptions = new Map<string, Set<EventRoomCheckInCallback>>()
const eventCheckOutSubscriptions = new Map<string, Set<EventCheckOutCallback>>()
const eventCancelledSubscriptions = new Map<string, Set<EventCancelledCallback>>()
const eventInterestSubscriptions = new Map<string, Set<EventInterestCallback>>()
const eventRsvpSubscriptions = new Map<string, Set<EventRsvpCallback>>()
const chatMessageSubscriptions = new Map<string, Set<ChatMessageCallback>>()
const chatTypingSubscriptions = new Map<string, Set<ChatTypingCallback>>()
const chatReactionSubscriptions = new Map<string, Set<ChatReactionCallback>>()
/*
 * One map per event, matching every other subscription in this file.
 *
 * These used to share a single `chatModerationSubscriptions` map, so both
 * handlers fired on both events and each was cast to whichever callback type
 * the emitting branch assumed. A "message deleted" subscriber was invoked with
 * a memberBanned payload and vice versa.
 *
 * It was benign only by accident: `handleDeleted` filters on `data.messageId`,
 * which is `undefined` on a ban and matches nothing, and `handleBanned` guards
 * on `data.banned`, which is `undefined` on a delete. Either handler gaining a
 * less careful guard, or either payload gaining the other's field, turns it
 * into a real one — a user shown "you have been removed from this chat"
 * because somebody's message was deleted.
 */
const chatMessageDeletedSubscriptions = new Map<string, Set<ChatMessageDeletedCallback>>()
const chatMemberBannedSubscriptions = new Map<string, Set<ChatMemberBannedCallback>>()
const chatMemberLeftSubscriptions = new Map<string, Set<ChatMemberLeftCallback>>()
const chatMemberMutedSubscriptions = new Map<string, Set<ChatMemberMutedCallback>>()
/** One subscriber to a conversation: a callback per event kind, each getting only its own payload. */
export interface ConversationHandlers {
  onMessage?: PrivateMessageCallback
  onTyping?: PrivateTypingCallback
  onRead?: PrivateReadCallback
  onRevealed?: PrivateRevealedCallback
}
const conversationSubscriptions = new Map<string, Set<ConversationHandlers>>()
const userSubscriptions = new Map<string, Set<PrivateMessageCallback>>()
/*
 * Sets, not maps keyed by id: both arrive on your own `user:{id}` room, which
 * the server joins on connect, so there is nothing to key a join on.
 */
const roomMatchSubscriptions = new Set<RoomMatchCallback>()
const roomWaveSubscriptions = new Set<RoomWaveCallback>()
const roomCrewWaveSubscriptions = new Set<RoomCrewWaveCallback>()
const roomFriendsSubscriptions = new Set<RoomFriendsCallback>()
const bellSubscriptions = new Set<BellCallback>()
const liveEndedSubscriptions = new Set<LiveEndedCallback>()
const boardPostRemovedSubscriptions = new Set<(data: { eventId: string; postId: string }) => void>()
type DeliveredCallback = (data: { conversationId: string; messageIds: string[] }) => void
const deliveredSubscriptions = new Set<DeliveredCallback>()
/** Who this socket signed in as (from `connected`), so an ack is never for your own message. */
let myUserId: string | null = null

// App state listener
let appStateSubscription: { remove: () => void } | null = null

/**
 * The server refused the token itself: it has run out, or it is from before the phones were signed out (admin
 * `lib/socket-server.ts`). An account state carries a code, and is `endedByOf`'s to read.
 */
function isTokenRefusal(error: Error & { data?: { code?: unknown } }): boolean {
  return !error.data?.code && (error.message === "Invalid or expired token" || error.message === "Authentication required")
}

/**
 * Initialize the socket connection
 */
/**
 * `renewed` marks the one connection made after a refused token was renewed.
 *
 * `force` builds a fresh socket even when the current one says it is
 * connected — for a phone back from the background, where it may be lying.
 */
export async function connect(opts: { force?: boolean; renewed?: boolean } = {}): Promise<boolean> {
  if (socket?.connected && !opts.force) {
    Logger.debug("socket", "Already connected")
    emitConnectionStatus({
      state: "connected",
      connected: true,
      lastError: null,
    })
    return true
  }

  if (isConnecting) {
    Logger.debug("socket", "Connection already in progress")
    emitConnectionStatus({
      state: reconnectAttempts > 0 ? "reconnecting" : "connecting",
      connected: false,
    })
    return false
  }

  isConnecting = true
  emitConnectionStatus({
    state: reconnectAttempts > 0 ? "reconnecting" : "connecting",
    connected: false,
    reconnectAttempts,
  })

  try {
    const accessToken = await TokenStorage.getAccessToken()

    if (!accessToken) {
      Logger.warn("socket", "No access token available, cannot connect")
      isConnecting = false
      emitConnectionStatus({
        state: "disconnected",
        connected: false,
        lastError: "No access token",
      })
      return false
    }

    Logger.info("socket", `Connecting to socket server at: ${SOCKET_URL}`)

    /*
     * Retire the socket this one replaces.
     *
     * This runs whenever the current socket is not connected — every return
     * from the background, before it has finished reconnecting. socket.io opens
     * a second connection for a namespace that is already open, and the old
     * socket, with unlimited reconnection attempts, came back beside the new
     * one. Each server event then arrived once per socket: one friend request
     * read 3 on the bell, driven on the owner's iPhone 2026-09-28. Listeners
     * first, so its own disconnect handler does not report a drop.
     */
    if (socket) {
      socket.removeAllListeners()
      socket.io.removeAllListeners()
      socket.disconnect()
    }

    socket = io(SOCKET_URL, {
      /*
       * A callback, and one that refreshes.
       *
       * This was `auth: { token: accessToken }` — a plain object captured once.
       * socket.io replays it verbatim on every reconnection attempt, and the
       * access token lives 15 minutes, so after a quarter of an hour idle every
       * retry failed the handshake with the same dead credential. Realtime only
       * came back if the user hit Retry, because only a fresh connect re-read
       * storage.
       *
       * Note that a callback alone would not have fixed it:
       * `TokenStorage.getAccessToken()` is a bare storage read with no
       * expiry awareness, so re-reading serves the same expired token.
       * `buildAuthPayload` refreshes first. See lib/socketAuth.ts.
       */
      auth: (cb: (data: { token: string | null }) => void) => {
        buildAuthPayload({
          getToken: () => TokenStorage.getAccessToken(),
          refresh: () => apiClient.refreshSession(),
        })
          .then(cb)
          // buildAuthPayload does not reject, but socket.io does not await this
          // callback either — an escaped rejection here would be unhandled.
          .catch(() => cb({ token: accessToken }))
      },
      /*
       * WebSocket first, HTTP long-polling as a fallback.
       *
       * This was `["websocket"]` alone, which gives a single point of failure:
       * one failed upgrade and the client has no realtime at all, ever. That is
       * the wrong trade for a product used in venues -- conference and club
       * wifi, captive portals and some mobile carriers block or mangle
       * WebSocket while leaving ordinary HTTP alone, and chat going permanently
       * dead is far worse than chat running over polling.
       *
       * `tryAllTransports` is required, not optional. engine.io-client leaves it
       * `undefined` (falsy) by default, and its fallback is gated on it
       * (`socket.js:512`) -- so listing a second transport without this flag
       * changes nothing at all: the first failure is still terminal.
       */
      transports: ["websocket", "polling"],
      tryAllTransports: true,
      reconnection: true,
      reconnectionAttempts: MAX_RECONNECT_ATTEMPTS,
      reconnectionDelay: RECONNECT_DELAY_BASE,
      reconnectionDelayMax: 10000,
      timeout: 20000,
    })

    // Set up event handlers
    setupSocketHandlers(socket)

    const dialled = socket
    // One renewal until the server lets a connection in: refused again, the app waits for the next connect() (SCRUM-1679).
    let mayRenew = !opts.renewed

    // Wait for connection
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        Logger.warn("socket", "Connection timeout")
        isConnecting = false
        emitConnectionStatus({
          state: "disconnected",
          connected: false,
          lastError: "Connection timeout",
        })
        resolve(false)
      }, 20000)

      socket!.on("connect", () => {
        clearTimeout(timeout)
        Logger.info("socket", "Connected successfully")
        mayRenew = true
        isConnecting = false
        reconnectAttempts = 0
        emitConnectionStatus({
          state: "connected",
          connected: true,
          reconnectAttempts: 0,
          lastConnectedAt: Date.now(),
          lastError: null,
          endedBy: null,
        })
        resolve(true)
      })

      socket!.on("connect_error", (error) => {
        clearTimeout(timeout)
        /*
         * `error.message` alone is not diagnosable. A transport failure and a
         * rejected token are the same shape to the caller, and "websocket
         * error" says nothing about which transport was in play, what the
         * underlying cause was, or which host was even being dialled -- all of
         * which cost real time to establish by hand. engine.io attaches a
         * `description` (the underlying event or HTTP status) and `context`.
         */
        const detail = error as Error & { description?: unknown; context?: unknown; type?: unknown }
        // A transport that could not reach the server ("xhr poll error", "websocket error") is the network, and the manager
        // retries it: a warning (a breadcrumb). A refusal from the server's middleware is still an error. BLENDN-1C, W, 2G.
        const log = detail.type === "TransportError" ? Logger.warn : Logger.error
        log("socket", "Connection error", {
          error: detail.message,
          description:
            detail.description instanceof Error
              ? detail.description.message
              : detail.description,
          transport: socket?.io?.engine?.transport?.name,
          host: hostOf(SOCKET_URL),
        })
        isConnecting = false
        emitConnectionStatus({
          state: "disconnected",
          connected: false,
          lastError: error.message || "Connection error",
          endedBy: endedByOf(error),
        })
        resolve(false)
        // socket.io does not try again after a refusal, so without this chat stayed down until the next return to the app.
        if (mayRenew && isTokenRefusal(error)) {
          void apiClient.refreshSession().then((renewed) => {
            // Signed out, or dialled again, while the renewal was out: that connection is not this one's to replace.
            if (renewed && socket === dialled) void connect({ renewed: true })
          })
        }
      })
    })
  } catch (error) {
    Logger.error("socket", "Failed to connect", { error })
    isConnecting = false
    emitConnectionStatus({
      state: "disconnected",
      connected: false,
      lastError: error instanceof Error ? error.message : "Failed to connect",
    })
    return false
  }
}

/**
 * Disconnect from the socket server
 */
export function disconnect(): void {
  cancelJoinRetry()
  if (socket) {
    Logger.info("socket", "Disconnecting...")
    socket.disconnect()
    socket = null
  }

  emitConnectionStatus({
    state: "disconnected",
    connected: false,
  })

  // Clear subscriptions
  eventCheckInSubscriptions.clear()
  eventRoomCheckInSubscriptions.clear()
  eventCheckOutSubscriptions.clear()
  eventCancelledSubscriptions.clear()
  eventInterestSubscriptions.clear()
  eventRsvpSubscriptions.clear()
  chatMessageSubscriptions.clear()
  chatTypingSubscriptions.clear()
  chatReactionSubscriptions.clear()
  chatMessageDeletedSubscriptions.clear()
  chatMemberBannedSubscriptions.clear()
  chatMemberLeftSubscriptions.clear()
  chatMemberMutedSubscriptions.clear()
  conversationSubscriptions.clear()
  userSubscriptions.clear()
  roomMatchSubscriptions.clear()
  roomWaveSubscriptions.clear()
  roomCrewWaveSubscriptions.clear()
  roomFriendsSubscriptions.clear()
}

/**
 * Rejoin all rooms that have active subscriptions.
 * Called after every (re)connect so server-side room membership is restored.
 */
function rejoinAllRooms(): void {
  if (!socket?.connected) return

  const eventIds = new Set<string>([
    ...eventCheckInSubscriptions.keys(),
    ...eventCheckOutSubscriptions.keys(),
    ...eventCancelledSubscriptions.keys(),
    ...eventInterestSubscriptions.keys(),
    ...eventRsvpSubscriptions.keys(),
  ])
  eventIds.forEach((id) => socket?.emit("join:event", id))
  // The roster room is a separate join: it requires a check-in, where the room
  // above only requires having opened the event.
  eventRoomCheckInSubscriptions.forEach((_, id) => socket?.emit("join:event:room", id))
  const chatIds = new Set<string>([
    ...chatMessageSubscriptions.keys(),
    ...chatTypingSubscriptions.keys(),
    ...chatReactionSubscriptions.keys(),
  ])
  chatIds.forEach((id) => socket?.emit("join:chat", id))
  conversationSubscriptions.forEach((_, id) => socket?.emit("join:conversation", id))

  const roomCount = eventIds.size + chatIds.size + conversationSubscriptions.size
  if (roomCount > 0) {
    Logger.info("socket", `Rejoined ${roomCount} rooms after connect`)
  }
}

/*
 * A join the server could not check (`error { code: "SERVER_ERROR" }`, admin
 * SCRUM-1402) is asked again; the server does not retry, and the socket stayed out
 * of the room until its next reconnect (SCRUM-1425). One timer for all rooms, so a
 * burst of failures is one round of joins; full jitter, so a room of guests is not in step.
 */
const JOIN_RETRY_BASE_MS = 2000
const JOIN_RETRY_MAX_MS = 30000
const JOIN_RETRY_MAX_ATTEMPTS = 5
let joinRetryTimer: ReturnType<typeof setTimeout> | null = null
let joinRetryAttempts = 0

function scheduleJoinRetry(): void {
  if (joinRetryTimer) return
  if (joinRetryAttempts >= JOIN_RETRY_MAX_ATTEMPTS) {
    Logger.warn("socket", "Join retries used up; rooms rejoin on the next reconnect")
    return
  }
  const windowMs = Math.min(JOIN_RETRY_MAX_MS, JOIN_RETRY_BASE_MS * 2 ** joinRetryAttempts)
  // ponytail: the budget is per connection (reset on connect only, joins have no ack); forgive it
  // after a quiet period if a long-lived socket is seen to run out across separate bursts.
  joinRetryAttempts++
  joinRetryTimer = setTimeout(() => {
    joinRetryTimer = null
    rejoinAllRooms()
  }, Math.random() * windowMs)
}

function cancelJoinRetry(): void {
  if (joinRetryTimer) clearTimeout(joinRetryTimer)
  joinRetryTimer = null
}

/**
 * Set up socket event handlers
 */
function setupSocketHandlers(sock: TypedSocket): void {
  // Rejoin all subscribed rooms on every (re)connect
  sock.on("connect", () => {
    Logger.info("socket", "Socket (re)connected, rejoining rooms")
    cancelJoinRetry()
    joinRetryAttempts = 0
    rejoinAllRooms()
  })

  sock.on("connected", (data) => {
    Logger.info("socket", "Authenticated", { userId: data.userId })
    myUserId = data.userId
  })

  sock.on("error", (data) => {
    // A room refused for want of a check-in (D-064) is the product working: no error, and never asked again.
    if (data.reasonCode === "CHECK_IN_REQUIRED") return Logger.info("socket", "Room needs a check-in", { code: data.code, reasonCode: data.reasonCode })
    Logger.error("socket", "Server error", { message: data.message, code: data.code })
    // Only a join the server could not check; FORBIDDEN is a refusal and is never asked again.
    if (data.code === "SERVER_ERROR") scheduleJoinRetry()
  })

  sock.on("disconnect", (reason) => {
    Logger.warn("socket", "Disconnected", { reason })
    cancelJoinRetry()
    emitConnectionStatus({
      state: "disconnected",
      connected: false,
      lastError: reason || "Disconnected",
    })

    // Attempt to reconnect if not intentional
    if (reason === "io server disconnect") {
      // Server disconnected us, try to reconnect with new token
      handleReconnect()
    }
  })

  /*
   * The listener whose absence made the retry cap permanent.
   *
   * socket.io fires this once it has exhausted `reconnectionAttempts` and set
   * `skipReconnect`, after which the manager never tries again on its own. With
   * the cap now Infinity this should be unreachable — which is exactly why it is
   * worth having: if it ever fires, something has reintroduced a finite cap, and
   * a silent permanent disconnect is the hardest failure in this file to
   * diagnose from a user report ("it just stopped updating").
   */
  sock.io.on("reconnect_failed", () => {
    Logger.error("socket", "Reconnection gave up permanently — this should be unreachable")
    Sentry.captureMessage("socket reconnect_failed despite unlimited attempts")
    emitConnectionStatus({
      state: "disconnected",
      connected: false,
      lastError: "Reconnection gave up",
    })
    // Do not leave it dead. Once skipReconnect is set, a fresh socket is the
    // only way back — `connect()` tears the old one down and builds one.
    void connect()
  })

  sock.io.on("reconnect", (attempt: number) => {
    Logger.info("socket", "Reconnected", { attempt })
    reconnectAttempts = 0
  })

  // Event updates. A check-in or check-out changes who is in the room, so the
  // room's cached matches go before the dirty mark starts its sync (SCRUM-502).
  sock.on("event:checkin", (data) => {
    apiClient.forgetEventMatches(data.eventId)
    markDomainsDirty(["events", "match"])
    const callbacks = eventCheckInSubscriptions.get(data.eventId)
    callbacks?.forEach((cb) => cb(data))
  })

  sock.on("event:room:checkin", (data) => {
    apiClient.forgetEventMatches(data.eventId)
    markDomainsDirty(["events", "match"])
    const callbacks = eventRoomCheckInSubscriptions.get(data.eventId)
    callbacks?.forEach((cb) => cb(data))
  })

  sock.on("event:checkout", (data) => {
    apiClient.forgetEventMatches(data.eventId)
    markDomainsDirty(["events", "match"])
    const callbacks = eventCheckOutSubscriptions.get(data.eventId)
    callbacks?.forEach((cb) => cb(data))
    void ifItWasMe(data)
  })

  sock.on("event:cancelled", (data) => {
    // Everyone inside was checked out: what the app knows of the room and of "am I in" is stale.
    apiClient.forgetEventMatches(data.eventId)
    apiClient.forgetActiveCheckins()
    markDomainsDirty(["events", "match", "chat"])
    eventCancelledSubscriptions.get(data.eventId)?.forEach((cb) => cb(data))
  })

  sock.on("event:interestUpdate", (data) => {
    markDomainsDirty(["events", "match"])
    const callbacks = eventInterestSubscriptions.get(data.eventId)
    callbacks?.forEach((cb) => cb(data))
  })

  sock.on("event:rsvpUpdate", (data) => {
    markDomainsDirty(["events"])
    eventRsvpSubscriptions.get(data.eventId)?.forEach((cb) => cb(data))
  })

  // Chat updates
  sock.on("chat:message", (data) => {
    markDomainsDirty(["chat"])
    chatMessageSubscriptions.get(data.chatGroupId)?.forEach((cb) => cb(data))
  })

  sock.on("chat:typing", (data) => {
    chatTypingSubscriptions.get(data.chatGroupId)?.forEach((cb) => cb(data))
  })

  sock.on("chat:reaction", (data) => {
    chatReactionSubscriptions.get(data.chatGroupId)?.forEach((cb) => cb(data))
  })

  sock.on("chat:messageDeleted", (data) => {
    chatMessageDeletedSubscriptions.get(data.chatGroupId)?.forEach((cb) => cb(data))
  })

  sock.on("chat:memberLeft", (data) => {
    chatMemberLeftSubscriptions.get(data.chatGroupId)?.forEach((cb) => cb(data))
  })

  sock.on("chat:memberBanned", (data) => {
    chatMemberBannedSubscriptions.get(data.chatGroupId)?.forEach((cb) => cb(data))
  })

  sock.on("chat:memberMuted", (data) => {
    chatMemberMutedSubscriptions.get(data.chatGroupId)?.forEach((cb) => cb(data))
  })

  // Private messaging updates
  sock.on("private:message", (data) => {
    markDomainsDirty(["chat", "match"])
    /*
     * The app has it: tell the sender ✓✓ (SCRUM-408). Here rather than in a
     * screen, because a message delivered to the Banter or to a screen that
     * never opened the thread is still delivered.
     */
    const incoming = data.message as { id?: string; senderId?: string } | undefined
    if (incoming?.id && myUserId && incoming.senderId !== myUserId) {
      sock.emit("private:delivered", data.conversationId, [incoming.id])
    }
    // Notify conversation subscribers
    const callbacks = conversationSubscriptions.get(data.conversationId)
    callbacks?.forEach((h) => h.onMessage?.(data))

    // Also notify user-level subscribers (for chat list updates)
    userSubscriptions.forEach((userCallbacks) => {
      userCallbacks.forEach((cb) => cb(data))
    })
  })

  sock.on("room:match", (data) => {
    // A new conversation exists and the roster's like state changed.
    markDomainsDirty(["chat", "match"])
    roomMatchSubscriptions.forEach((cb) => cb(data))
  })

  sock.on("room:wave", (data) => {
    roomWaveSubscriptions.forEach((cb) => cb(data))
  })

  sock.on("room:crew_wave", (data) => {
    roomCrewWaveSubscriptions.forEach((cb) => cb(data))
  })

  sock.on("room:friends", (data) => {
    roomFriendsSubscriptions.forEach((cb) => cb(data))
  })

  sock.on("notification:new", (data) => {
    bellSubscriptions.forEach((cb) => cb(data))
  })

  /*
   * A Go Live ended. The venue's room leaves the Banter's list on the server,
   * so the cached list goes and the Banter re-reads (it syncs on `chat`); the
   * active check-ins and the room's roster go with it.
   */
  sock.on("live:ended", (data) => {
    apiClient.forgetChatGroups()
    apiClient.forgetActiveCheckins()
    apiClient.forgetEventMatches(data.eventId)
    markDomainsDirty(["chat", "events", "match"])
    liveEndedSubscriptions.forEach((cb) => cb(data))
  })

  /* Your own board post was taken down: the Board re-reads and says so. Nothing else about it is sent. */
  sock.on("board:postRemoved", (data) => {
    boardPostRemovedSubscriptions.forEach((cb) => cb(data))
  })

  sock.on("private:typing", (data) => {
    const callbacks = conversationSubscriptions.get(data.conversationId)
    callbacks?.forEach((h) => h.onTyping?.(data))
  })

  sock.on("private:read", (data) => {
    const callbacks = conversationSubscriptions.get(data.conversationId)
    callbacks?.forEach((h) => h.onRead?.(data))
  })

  sock.on("private:delivered", (data) => {
    deliveredSubscriptions.forEach((cb) => cb(data))
  })

  /* Keyed by the payload, so it reaches the open DM whichever room the server sends it to (the conversation's, or yours). */
  sock.on("private:revealed", (data) => {
    if (typeof data?.conversationId !== "string") return
    conversationSubscriptions.get(data.conversationId)?.forEach((h) => h.onRevealed?.(data))
  })
}

/**
 * Handle reconnection with exponential backoff
 */
async function handleReconnect(): Promise<void> {
  reconnectAttempts++
  const delay = RECONNECT_DELAY_BASE * Math.pow(2, reconnectAttempts - 1)

  Logger.info("socket", `Reconnecting in ${delay}ms (attempt ${reconnectAttempts})`)
  emitConnectionStatus({
    state: "reconnecting",
    connected: false,
    reconnectAttempts,
  })

  await new Promise((resolve) => setTimeout(resolve, delay))

  // Get fresh token and reconnect
  await connect()
}

// === Event Subscriptions ===

/**
 * Subscribe to event updates (check-ins, check-outs, interest)
 */
function subscribeToEventMap<TCallback>(
  eventId: string,
  callback: TCallback,
  targetMap: Map<string, Set<TCallback>>
): () => void {
  if (!socket?.connected) {
    // connect() is async; room will be joined by the connect handler via rejoinAllRooms()
    connect()
  } else {
    socket.emit("join:event", eventId)
  }

  // Add to subscriptions
  if (!targetMap.has(eventId)) {
    targetMap.set(eventId, new Set())
  }
  targetMap.get(eventId)!.add(callback)

  // Return unsubscribe function
  return () => {
    const callbacks = targetMap.get(eventId)
    if (callbacks) {
      callbacks.delete(callback)
      if (callbacks.size === 0) {
        targetMap.delete(eventId)
        const hasAnyEventSubs = eventCheckInSubscriptions.has(eventId)
          || eventCheckOutSubscriptions.has(eventId)
          || eventCancelledSubscriptions.has(eventId)
          || eventInterestSubscriptions.has(eventId)
          || eventRsvpSubscriptions.has(eventId)
        if (!hasAnyEventSubs) {
          socket?.emit("leave:event", eventId)
        }
      }
    }
  }
}

/**
 * Subscribe only to event check-in updates.
 */
export function subscribeToEventCheckIn(
  eventId: string,
  callback: EventCheckInCallback
): () => void {
  return subscribeToEventMap(eventId, callback, eventCheckInSubscriptions)
}

/**
 * Subscribe to the roster room: who arrived, by pseudonym.
 *
 * A separate room from `subscribeToEventCheckIn` because it carries identity.
 * `event:{id}` is joinable by anyone who opened the event, so it used to hand
 * `{ real userId, pseudonym }` to every stranger watching -- the cross-event
 * correlation the pseudonyms exist to prevent. The server refuses this join
 * until you have checked in, which is the same answer
 * `GET /events/:id/checkins` has always given.
 *
 * A refused join is not an error to surface. Somebody browsing an event they
 * have not checked into simply never receives roster traffic, which is correct.
 */
export function subscribeToEventRoomCheckIn(
  eventId: string,
  callback: EventRoomCheckInCallback
): () => void {
  if (!socket?.connected) {
    connect()
  } else {
    socket.emit("join:event:room", eventId)
  }

  if (!eventRoomCheckInSubscriptions.has(eventId)) {
    eventRoomCheckInSubscriptions.set(eventId, new Set())
  }
  eventRoomCheckInSubscriptions.get(eventId)!.add(callback)

  return () => {
    const callbacks = eventRoomCheckInSubscriptions.get(eventId)
    if (!callbacks) return
    callbacks.delete(callback)
    if (callbacks.size === 0) {
      eventRoomCheckInSubscriptions.delete(eventId)
      socket?.emit("leave:event:room", eventId)
    }
  }
}

/** The event was cancelled while you are in its room. One emit to the room, never one per person. */
export function subscribeToEventCancelled(eventId: string, callback: EventCancelledCallback): () => void {
  return subscribeToEventMap(eventId, callback, eventCancelledSubscriptions)
}

/**
 * Subscribe only to event check-out updates.
 */
export function subscribeToEventCheckOut(
  eventId: string,
  callback: EventCheckOutCallback
): () => void {
  return subscribeToEventMap(eventId, callback, eventCheckOutSubscriptions)
}

/**
 * Subscribe only to event interest updates.
 */
export function subscribeToEventInterest(
  eventId: string,
  callback: EventInterestCallback
): () => void {
  return subscribeToEventMap(eventId, callback, eventInterestSubscriptions)
}

/** The going count, live, after every RSVP and withdrawal (`event:rsvpUpdate`, SCRUM-1115). */
export function subscribeToEventRsvp(eventId: string, callback: EventRsvpCallback): () => void {
  return subscribeToEventMap(eventId, callback, eventRsvpSubscriptions)
}

// === Chat Subscriptions ===

function subscribeToChatMap<T>(
  chatGroupId: string,
  callback: T,
  targetMap: Map<string, Set<T>>
): () => void {
  if (!socket?.connected) {
    connect()
  } else {
    socket.emit("join:chat", chatGroupId)
  }

  if (!targetMap.has(chatGroupId)) {
    targetMap.set(chatGroupId, new Set())
  }
  targetMap.get(chatGroupId)!.add(callback)

  return () => {
    const callbacks = targetMap.get(chatGroupId)
    if (callbacks) {
      callbacks.delete(callback)
      if (callbacks.size === 0) {
        targetMap.delete(chatGroupId)
        const hasAny = chatMessageSubscriptions.has(chatGroupId)
          || chatTypingSubscriptions.has(chatGroupId)
          || chatReactionSubscriptions.has(chatGroupId)
        if (!hasAny) {
          socket?.emit("leave:chat", chatGroupId)
        }
      }
    }
  }
}

/**
 * Subscribe to chat messages for a specific chat group.
 */
export function subscribeToChatMessage(
  chatGroupId: string,
  callback: ChatMessageCallback
): () => void {
  return subscribeToChatMap(chatGroupId, callback, chatMessageSubscriptions)
}

/**
 * Ask the server to put this socket back in a chat room it refused earlier.
 *
 * `join:chat` is sent when a screen subscribes and again on every reconnect.
 * A member who had left was refused that join, and rejoining over HTTP does
 * not reconnect, so without this the room stayed silent until the next
 * reconnect: no new messages, typing or reactions.
 */
export function rejoinChatSocket(chatGroupId: string): void {
  if (!socket?.connected) {
    connect()
    return
  }
  socket.emit("join:chat", chatGroupId)
}

/**
 * Subscribe to typing indicators for a specific chat group.
 */
export function subscribeToChatTyping(
  chatGroupId: string,
  callback: ChatTypingCallback
): () => void {
  return subscribeToChatMap(chatGroupId, callback, chatTypingSubscriptions)
}

/**
 * Subscribe to reaction events for a specific chat group.
 */
export function subscribeToChatReaction(
  chatGroupId: string,
  callback: ChatReactionCallback
): () => void {
  return subscribeToChatMap(chatGroupId, callback, chatReactionSubscriptions)
}


/**
 * Subscribe to chat moderation events (message deleted, member banned)
 */
function subscribeIn<C>(
  map: Map<string, Set<C>>,
  chatGroupId: string,
  callback: C
): () => void {
  if (!map.has(chatGroupId)) map.set(chatGroupId, new Set())
  map.get(chatGroupId)!.add(callback)

  return () => {
    const callbacks = map.get(chatGroupId)
    if (!callbacks) return
    callbacks.delete(callback)
    if (callbacks.size === 0) map.delete(chatGroupId)
  }
}

/** A message was removed, by its author or by a moderator. */
export function subscribeToChatMessageDeleted(
  chatGroupId: string,
  callback: ChatMessageDeletedCallback
): () => void {
  return subscribeIn(chatMessageDeletedSubscriptions, chatGroupId, callback)
}

/** Somebody left this room themselves — a roster drops them. */
export function subscribeToChatMemberLeft(
  chatGroupId: string,
  callback: ChatMemberLeftCallback
): () => void {
  return subscribeIn(chatMemberLeftSubscriptions, chatGroupId, callback)
}

/** A member was muted or unmuted in this room: the composer flips in place (Flow 5 R2-D2). */
export function subscribeToChatMemberMuted(
  chatGroupId: string,
  callback: ChatMemberMutedCallback
): () => void {
  return subscribeIn(chatMemberMutedSubscriptions, chatGroupId, callback)
}

/** A member was banned from, or unbanned in, this room. */
export function subscribeToChatMemberBanned(
  chatGroupId: string,
  callback: ChatMemberBannedCallback
): () => void {
  return subscribeIn(chatMemberBannedSubscriptions, chatGroupId, callback)
}

/**
 * Start typing indicator
 */
export function startTyping(chatGroupId: string): void {
  socket?.emit("chat:startTyping", chatGroupId)
}

/**
 * Stop typing indicator
 */
export function stopTyping(chatGroupId: string): void {
  socket?.emit("chat:stopTyping", chatGroupId)
}

// === Private Conversation Subscriptions ===

/**
 * Subscribe to private conversation updates (messages, typing, read receipts).
 *
 * One callback per event kind, and each is called only for its own event. This
 * was a single callback set that every event was fanned out to, so `handleRead`
 * ran `data.messageIds.includes` on a message payload and threw, unmounting the
 * DM screen the moment the other person's first message arrived (simulator,
 * 2026-09-12). Each handler now receives only the payload it is typed for.
 */
export function subscribeToConversation(conversationId: string, handlers: ConversationHandlers): () => void {
  if (!socket?.connected) {
    // connect() is async; room will be joined by the connect handler via rejoinAllRooms()
    connect()
  } else {
    socket.emit("join:conversation", conversationId)
  }

  // Add to subscriptions
  if (!conversationSubscriptions.has(conversationId)) {
    conversationSubscriptions.set(conversationId, new Set())
  }
  conversationSubscriptions.get(conversationId)!.add(handlers)

  // Return unsubscribe function
  return () => {
    const callbacks = conversationSubscriptions.get(conversationId)
    if (callbacks) {
      callbacks.delete(handlers)
      if (callbacks.size === 0) {
        conversationSubscriptions.delete(conversationId)
        socket?.emit("leave:conversation", conversationId)
      }
    }
  }
}

/**
 * Start typing indicator for private conversation
 */
export function startPrivateTyping(conversationId: string): void {
  socket?.emit("private:startTyping", conversationId)
}

/**
 * Stop typing indicator for private conversation
 */
export function stopPrivateTyping(conversationId: string): void {
  socket?.emit("private:stopTyping", conversationId)
}

/**
 * Mark messages as read in private conversation
 */
export function markPrivateMessagesRead(conversationId: string, messageIds: string[]): void {
  socket?.emit("private:markRead", conversationId, messageIds)
}

// === User-level Subscriptions ===

/**
 * Subscribe to user-level notifications (private messages when not in conversation)
 */
export function subscribeToUserNotifications(
  userId: string,
  callback: PrivateMessageCallback
): () => void {
  if (!socket?.connected) {
    connect()
  }

  // User room is automatically joined server-side on connection, no need to emit join
  // Add to subscriptions
  if (!userSubscriptions.has(userId)) {
    userSubscriptions.set(userId, new Set())
  }
  userSubscriptions.get(userId)!.add(callback)

  // Return unsubscribe function
  return () => {
    const callbacks = userSubscriptions.get(userId)
    if (callbacks) {
      callbacks.delete(callback)
      if (callbacks.size === 0) {
        userSubscriptions.delete(userId)
      }
    }
  }
}

/**
 * A like of yours turned mutual, from the other side.
 *
 * User-level like `subscribeToUserNotifications`: the server delivers it to
 * `user:{id}`, joined on connect, so there is no room to join here.
 */
export function subscribeToRoomMatch(callback: RoomMatchCallback): () => void {
  if (!socket?.connected) connect()
  roomMatchSubscriptions.add(callback)
  return () => {
    roomMatchSubscriptions.delete(callback)
  }
}

/** Somebody in your room waved at you. Same delivery as `subscribeToRoomMatch`. */
export function subscribeToRoomWave(callback: RoomWaveCallback): () => void {
  if (!socket?.connected) connect()
  roomWaveSubscriptions.add(callback)
  return () => {
    roomWaveSubscriptions.delete(callback)
  }
}

/** A crew's wave at you. Same delivery as `subscribeToRoomWave`. */
export function subscribeToRoomCrewWave(callback: RoomCrewWaveCallback): () => void {
  if (!socket?.connected) connect()
  roomCrewWaveSubscriptions.add(callback)
  return () => {
    roomCrewWaveSubscriptions.delete(callback)
  }
}

/** Friends here changed in a room you are in. Same delivery as `subscribeToRoomMatch`; the payload names no one. */
export function subscribeToRoomFriends(callback: RoomFriendsCallback): () => void {
  if (!socket?.connected) connect()
  roomFriendsSubscriptions.add(callback)
  return () => {
    roomFriendsSubscriptions.delete(callback)
  }
}

/** Your messages reached their app: ✓✓ delivered (SCRUM-408). */
export function subscribeToDelivered(callback: DeliveredCallback): () => void {
  deliveredSubscriptions.add(callback)
  return () => {
    deliveredSubscriptions.delete(callback)
  }
}

/** Your Go Live ended. Same delivery as `subscribeToRoomMatch`: your `user:{id}` room. */
export function subscribeToLiveEnded(callback: LiveEndedCallback): () => void {
  if (!socket?.connected) connect()
  liveEndedSubscriptions.add(callback)
  return () => {
    liveEndedSubscriptions.delete(callback)
  }
}

/** Your board post was taken down. Same delivery as `subscribeToLiveEnded`: your `user:{id}` room. */
export function subscribeToBoardPostRemoved(callback: (data: { eventId: string; postId: string }) => void): () => void {
  if (!socket?.connected) connect()
  boardPostRemovedSubscriptions.add(callback)
  return () => {
    boardPostRemovedSubscriptions.delete(callback)
  }
}

/** A row landed in your bell. Same delivery as `subscribeToRoomMatch`. */
export function subscribeToBell(callback: BellCallback): () => void {
  if (!socket?.connected) connect()
  bellSubscriptions.add(callback)
  return () => {
    bellSubscriptions.delete(callback)
  }
}

// === App State Management ===

/**
 * Initialize socket with app state management
 */
export function initSocketWithAppState(): void {
  if (appStateSubscription) return

  appStateSubscription = AppState.addEventListener("change", handleAppStateChange)

  // Connect if app is active
  if (AppState.currentState === "active") {
    connect()
  }
}

/**
 * Handle app state changes
 */
/**
 * Longer than this in the background, and the socket is not trusted.
 *
 * iOS suspends a backgrounded app, and its socket still says "connected" when
 * the app returns, on a connection the server may have dropped. Nothing
 * notices until the ping times out (about 85 s), and until then no message
 * arrives and no banner says why (SCRUM-407). A fresh socket goes connecting →
 * connected, which is what makes every screen's `useLiveSync` catch up on what
 * it missed. Under this, a glance at another app keeps the socket it has.
 */
const FRESH_SOCKET_AFTER_MS = 15_000
let backgroundedAt: number | null = null

export async function handleAppStateChange(state: AppStateStatus): Promise<void> {
  Logger.debug("socket", `App state changed to: ${state}`)

  if (state === "background") {
    backgroundedAt ??= Date.now()
    return
  }
  if (state !== "active") return

  const away = backgroundedAt === null ? 0 : Date.now() - backgroundedAt
  backgroundedAt = null
  // Room rejoining is handled by the connect handler in setupSocketHandlers.
  if (!socket?.connected) {
    await connect()
  } else if (away > FRESH_SOCKET_AFTER_MS) {
    await connect({ force: true })
  }
}

/**
 * Cleanup socket and app state listener
 */
export function cleanup(): void {
  disconnect()

  if (appStateSubscription) {
    appStateSubscription.remove()
    appStateSubscription = null
  }
}

// Export types for consumers
export type {
  SocketConnectionStatus,
  EventCheckInCallback,
  EventRoomCheckInCallback,
  EventCheckOutCallback,
  EventInterestCallback,
  EventRsvpCallback,
  ChatMessageCallback,
  ChatTypingCallback,
  ChatReactionCallback,
  ChatMessageDeletedCallback,
  ChatMemberBannedCallback,
  ChatMemberLeftCallback,
  ChatMemberMutedCallback,
  PrivateMessageCallback,
  PrivateTypingCallback,
  PrivateReadCallback,
  RoomMatchCallback,
  RoomWaveCallback,
}

/**
 * Your own check-out, heard on the socket. The server sends your own id
 * unhandled to you (`emitAsSeenBy`), so a check-out this device did not make
 * — the sweeper's, another device's — is recognisable, and everything that
 * shows "am I in" (the Banter's Live now, the centre button, the Room) hears
 * it now rather than on its next 30 s poll.
 */
export async function ifItWasMe(data: { eventId: string; userId: string }): Promise<void> {
  try {
    const me = await TokenStorage.getUser()
    if (!me?.id || data.userId !== me.id) return
    // Loaded here, not at the top: `./checkIn` pulls in storage this module (and its tests) must not load.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { checkInChanged } = require("./checkIn") as typeof import("./checkIn")
    checkInChanged(data.eventId)
  } catch (e) {
    Logger.warn("socket", "checkout self-check failed", { error: e })
  }
}
