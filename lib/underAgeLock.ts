export const UNDER_AGE_LOCK_MS = 24 * 60 * 60 * 1000
export async function lockUnderAge(_now = Date.now()): Promise<void> {}
export async function isUnderAgeLocked(_now = Date.now()): Promise<boolean> {
  return false
}
export function useUnderAgeLock(): { locked: boolean; lock: () => void } {
  return { locked: false, lock: () => {} }
}
