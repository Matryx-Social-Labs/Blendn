import type { ReactNode } from 'react'
import { useSyncExternalStore } from 'react'

import type { ButtonKind } from '../components/ds/Button'
import type { Hue } from '../components/ds/shared'
import type { IconName } from '../components/ui/Icon'

/**
 * One bottom sheet for the whole app, opened from anywhere.
 *
 * ## Why not `Alert.alert`
 *
 * The safety flows were built on `Alert.alert` with four to seven buttons.
 * Android draws at most three and drops the rest without a word, so "Block and
 * report", "Hate speech" and "Other" simply did not exist on half the phones —
 * the report reasons most likely to be needed were the ones cut. This is an
 * one sheet, which draws every option on both platforms.
 *
 * ## Why a store, not a hook
 *
 * `showUserSafetyActions(name, id)` is called from a profile, a friend, the
 * Room's person card and a DM header, none of which render a sheet of their
 * own — they just want one to appear. A module-level store keeps that call
 * shape: the functions in `lib/safetyUtils.ts` stay plain functions, and
 * `components/SheetHost.tsx` (mounted once in `app/_layout.tsx`) draws
 * whatever is here.
 *
 * ## Why one sheet, and steps replace it
 *
 * A flow is several steps — pick an action, confirm it, pick a reason. Each
 * step replaces the sheet's content in place rather than closing one `Modal`
 * and opening another: iOS will not present a modal while the last one is
 * still animating away, so a chained second sheet can silently never appear.
 */

/** What a step that does something reports back. */
export type SheetOutcome =
  /** Done: the sheet closes and `toast` says what happened. */
  | { ok: true; toast?: string }
  /** Failed: the sheet stays, says why, and the button becomes "Try again". */
  | { ok: false; error: string }

export type SheetAction = {
  label: string
  /**
   * `primary`: the affirmative, lit in the sheet's `hue`. `strong`: the DS's white button, for a frame that draws one
   * ("Clear all", "Open Settings"): it is never tinted by the hue. `tertiary`: a quiet text action beside the sheet's
   * real choices ("What's kept"), drawn as Cancel is. `danger`: the irreversible act outlined in red, not filled, on a sheet
   * that also offers a way back (Delete account).
   */
  variant?: 'primary' | 'secondary' | 'tertiary' | 'destructive' | 'danger'
  /** A row's glyph, in a `rows` sheet (the DM's options). */
  icon?: IconName
  /** In a `rows` sheet, a line under the label that says the consequence ("They won’t be told"). */
  detail?: string
  /** In a `rows` sheet, whether the row draws a chevron; default: when it opens another step. A menu the board draws without one says false. */
  chevron?: boolean
  /** In a `rows` sheet, this row stands on its own after a gap, with no hairline: leaving the room (audit B-1). */
  apart?: boolean
  /** A state, not an action ("Requested"): the row is drawn quiet and does nothing. */
  disabled?: boolean
  /** What a screen reader says of a row whose visible words are shorter ("Requested" is "Friend request sent"). */
  accessibilityLabel?: string
  /**
   * The haptic this action plays on press-in when the frame names one that its kind does not carry: `H.primary` on a
   * Sign out the sheet draws as the white affirmative, `H.destructive` on a Delete that only leads to its confirm.
   * Omitted: the kind's own (a destructive button plays `H.destructive`, a step that only leads on plays none).
   */
  pressHaptic?: () => void
} & (
  | { cancel: true }
  /** Another step, drawn in place of this one. */
  | { next: () => Sheet }
  /** Runs, with the button showing progress until it settles. */
  | { run: () => Promise<SheetOutcome> }
  /** Something instant — copy, reply — after which the sheet closes. */
  | { then: () => void }
)

/**
 * The world the sheet is asked from (foundations C): the host is mounted app-level, outside every screen's
 * `HueProvider`, so a caller names its screen's hue and the sheet's affirmative lights in it. Omitted: ember.
 */
type InWorld = { hue?: Hue }

export type ActionSheet = InWorld & {
  kind: 'actions'
  title: string
  message?: string
  /** The glyph well above the title (the design's sheets: Not sent, Leave, Mute). */
  icon?: IconName
  /**
   * Who the sheet is about, as its header: their face and their name on one line (Flow 7 5-A), in place of a title that ran a
   * long name over three lines. `title` stays the sheet's name for a screen reader.
   */
  person?: { name: string; photo: string | null }
  /** A picture above the title, in place of the icon: the push ask's lock screen (`lib/pushAsk`). */
  art?: ReactNode
  /**
   * `rows`: every action but Cancel as a 48 pt list row (a chevron when it
   * opens another step), the way the design draws an options or mute sheet.
   * Default: buttons.
   */
  layout?: 'buttons' | 'rows'
  /** Drawn above the actions — the message menu's emoji row. */
  content?: ReactNode
  actions: SheetAction[]
  /**
   * Called when the sheet goes away without an action being chosen: Cancel,
   * the backdrop, the drag, Android back. A caller awaiting a choice needs
   * this, or a sheet swiped away leaves its promise pending for ever.
   */
  onDismiss?: () => void
}

export type ReasonSheet = InWorld & {
  kind: 'reasons'
  title: string
  message?: string
  /** Who is reported, for the "Something else" note's line: "{about} isn’t told who sent this." */
  about?: string
  reasons: { value: string; label: string }[]
  submitLabel: string
  /** Every report endpoint takes an optional description; this is it. */
  run: (reason: string, note?: string) => Promise<SheetOutcome>
}

export type Sheet = ActionSheet | ReasonSheet

type State = { sheet: Sheet | null; key: number }

let state: State = { sheet: null, key: 0 }
const listeners = new Set<() => void>()

const emit = () => listeners.forEach((listener) => listener())

/** Whether a sheet is on screen: a caller that would replace it (an unprompted ask) must not. */
export const isSheetOpen = (): boolean => state.sheet !== null

/**
 * Open a sheet, or replace the one that is open. A replaced sheet went unanswered, so it is told (`onDismiss`), as if
 * it had been swiped away: a caller awaiting its choice would otherwise wait for ever (motion audit M33, a like held
 * by a choose-a-crew sheet that something else replaced).
 */
export function showSheet(sheet: Sheet): void {
  const replaced = state.sheet
  stepSheet(sheet)
  if (replaced?.kind === 'actions' && replaced !== sheet) replaced.onDismiss?.()
}

/** The next step of the open sheet's own flow (an action's `next`): the flow goes on, so nothing is dismissed. */
export function stepSheet(sheet: Sheet): void {
  state = { sheet, key: state.key + 1 }
  emit()
}

export function closeSheet(): void {
  if (!state.sheet) return
  state = { sheet: null, key: state.key }
  emit()
}

/** Close without a choice: tells the sheet's `onDismiss`, then closes. */
export function dismissSheet(): void {
  const sheet = state.sheet
  closeSheet()
  if (sheet?.kind === 'actions') sheet.onDismiss?.()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const snapshot = () => state

/** Whether a sheet is on screen, as a hook: what must not be drawn under one (a coach mark) waits for it. */
export const useSheetOpen = (): boolean => useSyncExternalStore(subscribe, isSheetOpen, isSheetOpen)

/** For `SheetHost` only. `key` changes with every step, so step state resets. */
export function useSheet(): State {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

/** The kind a tray button draws as in the DS Sheet: its own, else the one its variant stands for (nothing named is the secondary). */
export const trayKind = (b: { kind?: ButtonKind; variant?: 'primary' | 'secondary' | 'destructive' }): ButtonKind =>
  b.kind ?? (b.variant === 'primary' ? 'primary' : b.variant === 'destructive' ? 'destructive' : 'secondary')
