import { useCallback, useEffect, useRef } from 'react'

import { getNetworkState, subscribeNetworkState } from './networkStatus'
import { useLatest } from './useLatest'

/** R3-D5 5.8: an offline send waits this long for the connection, then is "Not sent". */
export const WAIT_FOR_CONNECTION_MS = 2 * 60 * 1000

/** Offline right now: a send waits rather than fails. */
export const isOffline = () => getNetworkState() === 'offline'

type Timers = Map<string, ReturnType<typeof setTimeout>>

const expireAfter = (timers: Timers, id: string, ms: number, latest: { readonly current: { expire: (id: string) => void } }) => {
  timers.set(
    id,
    setTimeout(() => {
      timers.delete(id)
      latest.current.expire(id)
    }, ms)
  )
}

/**
 * Sends made offline (R3-D5 5.8): the bubble says "Waiting for connection"
 * (a clock, never a spinner), sends itself when the connection is back, and
 * becomes "Not sent · Tap to retry" after two minutes.
 *
 * `hold(id)` starts a send's two minutes; `waiting()` is what is still held
 * when the connection returns, and `resend` sends it; `expire(id)` marks one
 * failed.
 *
 * Leaving the chat stops both the listening and the timers, so a chat opened
 * again picks up what it still holds: past its two minutes (`heldSince`) it is
 * "Not sent", else it goes now if there is a connection, or waits out the rest.
 */
export function useWaitingSends<M>({
  waiting,
  heldSince,
  resend,
  expire,
}: {
  waiting: () => M[]
  /** A held send's id, and when it was made (ISO). */
  heldSince: (message: M) => { id: string; at: string }
  resend: (message: M) => void
  expire: (id: string) => void
}) {
  const timers = useRef<Timers>(new Map())
  const latest = useLatest({ waiting, heldSince, resend, expire })

  useEffect(() => {
    const held = timers.current
    // Held since an earlier visit to this chat.
    latest.current.waiting().forEach((m) => {
      const { id, at } = latest.current.heldSince(m)
      // A clock moved back since never makes it wait longer than the two minutes.
      const left = Math.min(WAIT_FOR_CONNECTION_MS, WAIT_FOR_CONNECTION_MS - (Date.now() - Date.parse(at)))
      if (!(left > 0)) latest.current.expire(id)
      else if (isOffline()) expireAfter(held, id, left, latest)
      else latest.current.resend(m)
    })
    const unsubscribe = subscribeNetworkState((net) => {
      if (net !== 'online') return
      held.forEach((t) => clearTimeout(t))
      held.clear()
      latest.current.waiting().forEach((m) => latest.current.resend(m))
    })
    return () => {
      unsubscribe()
      held.forEach((t) => clearTimeout(t))
      held.clear()
    }
  }, [latest])

  return useCallback(
    (id: string) => expireAfter(timers.current, id, WAIT_FOR_CONNECTION_MS, latest),
    [latest]
  )
}
