import AsyncStorage from '@react-native-async-storage/async-storage'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'

import { Logger } from './logger'

/**
 * A submitted age under 18 holds both age entries on this phone for a day: sign-up's Age and onboarding's birthday
 * (SCRUM-1462, D-027b). Without it a child reads the refusal and types another year.
 *
 * Only the time of the refusal is kept: no age, no date, no account, and nothing is sent. Nothing here throws. A store
 * that fails holds nobody, and the server refuses an age under 18 by itself.
 */
const KEY = 'blendn.under-age.refused-at'
export const UNDER_AGE_LOCK_MS = 24 * 60 * 60 * 1000

export async function lockUnderAge(now = Date.now()): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, String(now))
  } catch (error) {
    Logger.warn('auth', 'Could not record the under-age refusal', { error })
  }
}

export async function isUnderAgeLocked(now = Date.now()): Promise<boolean> {
  try {
    const refusedAt = Number(await AsyncStorage.getItem(KEY))
    if (!refusedAt) return false
    if (refusedAt > now) {
      // The clock was set back. The day starts again from here, or a wrong clock could hold somebody for a year.
      await lockUnderAge(now)
      return true
    }
    return now - refusedAt < UNDER_AGE_LOCK_MS
  } catch (error) {
    Logger.warn('auth', 'Could not read the under-age refusal', { error })
    return false
  }
}

/** Whether the age entries are held, and the call that holds them. */
export function useUnderAgeLock(): { locked: boolean; lock: () => void } {
  const [locked, setLocked] = useState(false)
  const refusals = useRef(0)
  useEffect(() => {
    const read = () => {
      const asked = refusals.current
      // A refusal while this was reading is newer than what it read.
      void isUnderAgeLocked().then((held) => {
        if (asked === refusals.current) setLocked(held)
      })
    }
    read()
    // A page left open past the day opens when the app comes back to it.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') read()
    })
    return () => sub.remove()
  }, [])
  const lock = useCallback(() => {
    refusals.current += 1
    setLocked(true)
    void lockUnderAge()
  }, [])
  return { locked, lock }
}
