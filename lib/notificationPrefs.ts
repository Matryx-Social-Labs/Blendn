import { apiClient, type ApiResponse } from './apiClient'
import type { IconName } from '../components/ui/Icon'

/**
 * What a person can switch off, by kind (Flow 9 · 9.6): the same words here and in the phone's settings.
 *
 * The server keeps them: `GET /api/mobile/me/notification-preferences` answers `{ matches, crew, night, waves }`,
 * booleans (plus `mutedRooms`), and `PUT` takes any of them and answers all four. A build whose GET lacks one of the
 * first three gets `parsePrefs` null, and the screen shows no per-kind row (a switch that cannot be saved would be a
 * lie); a server older than `waves` (SCRUM-1527) gives the three, and no Waves row. Offers are the server's too
 * (`/me/offers`) and always shown. A DM, a room reply, an event's change and a report's outcome have no switch here by
 * design.
 *
 * A switch stops the push only: the bell still fills (the row is written regardless). Except Waves: switched off, the
 * server writes no `wave` bell row either.
 */
export const PREF_ROWS = [
  // Wave replaced Like and match (SCRUM-1042): the row says "Waves"; the server's key and the Android channel id stay `matches`.
  { key: 'matches', title: 'Waves and friends', hint: 'Someone waves back, a friend request, a reveal', icon: 'hand', channel: 'matches' },
  // A one-way wave (D-060, 00p-2 pick A). No channel of its own: Android files it under `matches`, so it is the account's switch on both platforms.
  { key: 'waves', title: 'Waves', hint: 'Someone in the room waves at you', icon: 'hand', channel: null },
  { key: 'crew', title: 'Your crew', hint: 'Crewmates arriving, a crew invite, a Mix', icon: 'users', channel: 'crew' },
  { key: 'night', title: 'After the night', hint: 'Rate the night, your recap', icon: 'moon', channel: 'after-the-night' },
] as const satisfies readonly { key: string; title: string; hint: string; icon: IconName; channel: string | null }[]

export type PrefKey = (typeof PREF_ROWS)[number]['key']
/** `waves` is absent where the server predates it: no Waves row then. */
export type NotificationPrefs = Readonly<Record<Exclude<PrefKey, 'waves'>, boolean> & { waves?: boolean }>

/** The first three, as booleans, or nothing: half an answer is no answer. `waves` when the server sends it. */
export function parsePrefs(raw: unknown): NotificationPrefs | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { matches, crew, night, waves } = raw as Record<string, unknown>
  if (typeof matches !== 'boolean' || typeof crew !== 'boolean' || typeof night !== 'boolean') return null
  return typeof waves === 'boolean' ? { matches, crew, night, waves } : { matches, crew, night }
}

/** The same fact, as the push settings sentence says it. */
export const PREFS_FOOT = 'These stop the push only; the bell still fills.'
/** Said only while the Waves row is there. */
export const WAVES_FOOT = 'Turning Waves off also stops its bell row.'

export const notificationPrefsApi = {
  get(): Promise<ApiResponse<unknown>> {
    return apiClient.queuedRequest('/api/mobile/me/notification-preferences')
  },
  set(patch: Partial<Record<PrefKey, boolean>>): Promise<ApiResponse<unknown>> {
    return apiClient.queuedRequest('/api/mobile/me/notification-preferences', { method: 'PUT', body: JSON.stringify(patch) }, true, 2)
  },
}
