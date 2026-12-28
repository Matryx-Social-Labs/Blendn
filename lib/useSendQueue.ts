import { useCallback, useEffect, useMemo, useRef } from 'react'

import { outboxSession } from './chatOutbox'

/**
 * A chat's sends, one after another, in the order they were tapped.
 *
 * Both chats refused a second message while the first was still being answered (up to `REQUEST_TIMEOUT_MS`): the DM had
 * already cleared the field, so the message was gone; the room left it there under a Send that did nothing. Now the
 * bubble is drawn at once and its request waits its turn, so two quick messages also arrive in the order they were sent.
 *
 * - `enqueue(job)` runs `job` once every earlier one has finished. A job keeps the thread it was made for: pass a closure
 *   over the message, never one that reads the screen later. One that throws does not stop the rest. One still queued at a
 *   sign-out is dropped: the next account must never send it.
 * - `takeTap()` is true for the first tap on Send and false for a second landing before the cleared field has rendered:
 *   that one still holds the same text.
 */
export function useSendQueue() {
  const tail = useRef<Promise<void>>(Promise.resolve())
  const tapped = useRef(false)
  // Every send renders (the bubble, the emptied field): the next tap is a new message.
  useEffect(() => {
    tapped.current = false
  })

  const takeTap = useCallback(() => {
    if (tapped.current) return false
    tapped.current = true
    return true
  }, [])
  const enqueue = useCallback((job: () => Promise<unknown>) => {
    const session = outboxSession()
    const run = () => (outboxSession() === session ? job() : undefined)
    tail.current = tail.current.then(run).then(
      () => undefined,
      () => undefined
    )
  }, [])

  return useMemo(() => ({ enqueue, takeTap }), [enqueue, takeTap])
}
