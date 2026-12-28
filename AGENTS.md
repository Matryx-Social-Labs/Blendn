# AGENTS.md

Guidance for any coding agent (Claude Code, Codex, or other) working in this repository. `CLAUDE.md` just points here.

## Which document owns what

Four files, and they overlap enough to drift, so this is the split. **Do not
copy content between them — link instead.** Everything in this file that was
wrong on 10 September was wrong because it duplicated something rather than
pointing at it.

| | Audience | Owns |
|---|---|---|
| **`AGENTS.md`** (here) | agents | Commands, architecture, conventions. How the code is shaped |
| **`README.md`** | a human arriving | The first ten minutes, and where to go next |
| **[`docs/RELEASING.md`](docs/RELEASING.md)** | anyone building | Setup, credentials, environment variables, EAS, the stores. **The authority** — [Second developer, from zero](docs/RELEASING.md#second-developer-from-zero) |
| **[`ROADMAP.md`](ROADMAP.md)** | everyone | What is being worked on. Nothing ships without it moving |

Per-screen documents in `docs/` — `PULSE.md`, `SCENE.md`, `CHAT.md`,
`PROFILE.md`, `BANTER.md`, `NAVIGATION.md` — each record the Figma frame a
screen was built from, where the build deliberately departs from it, and what is
still an open question. **Read the one for a screen before changing it**; they
exist because the same mistakes were otherwise made twice.

Security findings live in Jira (Epic SCRUM-1126), not in this public repo. A gap that is still open stays out of repo files, code comments, commits and PR text until it is fixed; once fixed, the commit and its test explain it.

## Running the app

```bash
npx expo start --dev-client   # Metro, for a dev-client build already on a device
npm run android                # emulator or USB device
npm run ios                    # simulator
npm run lint                   # ESLint
npm test                       # Jest
./scripts/typecheck.sh         # types
npx --no-install knip --production --check-suppressions   # nothing unused
```

**There is a test suite and it is not optional** (`npx jest --listTests | wc -l`
counts its files). An
earlier version of this file said "no test runner is configured — there are no
unit tests", which was wrong, and an agent that believed it would skip the whole
suite. `npm test` and `./scripts/typecheck.sh` are what EAS runs before any
build; run both before proposing a change.

**CI also fails on dead code.** Its `typecheck + lint` job ends with the knip
command above. It names a file, export, type or package that nothing that ships
uses. A use in a test, in `scripts/` or in `app/preview/` is not a use. Delete
what it names. If knip is wrong, say so in `knip.jsonc`, with the reason. The
leftovers from before the step are in `.knip-suppressions.production.json`, each
with its reason. When you delete one or start to use one, its line goes in the
same pull request: `npx --no-install knip --production --prune-suppressions`
removes it. Whoever removes a line from the list lowers the number in
`__tests__/knipLedger.test.ts` in the same commit.

**It does not see a member of an object.** `offersApi` counts as used as soon as
one of its calls is, so a test in `__tests__/offers.test.ts` keeps
`offersApi.myOffers`. It also does not see an export that only its own file uses,
`scripts/`, or an unused devDependency.

**Simulator vs device is a per-machine fact, not a repo rule.** Some machines
here keep Xcode and the iOS Simulator, some do not. If `xcrun simctl` works, use
it — the Maestro flows in `.maestro/` are driven that way. If it does not,
`npx expo start --dev-client` against a physical device is the alternative.
Neither is "the intended workflow"; both are in use.

The native shell (Google Sign-In, Apple Authentication, Sentry native modules) only needs rebuilding when a native dependency changes or `app.json` plugin config changes:

```bash
eas build --profile development --platform ios          # cloud build, simulator .app (what the Maestro agents build against)
eas build --profile development-device --platform ios    # same, but for a physical device — installs via QR, needs the device UDID registered (`eas device:create`)
eas build --profile production --platform ios            # release build
```

For cross-device/OS QA before a release (devices/OS versions not owned locally): push to `stage`. `.github/workflows/ci.yml` runs typecheck/test/lint on that commit, and if it passes, its `ship` job starts `.eas/workflows/stage-testflight.yml` on the same SHA. That workflow builds and submits to TestFlight and Play internal, free: the existing Apple Developer account covers it, on the EAS free build tier. Install the TestFlight build on any device through the TestFlight app. No local Xcode and no paid device-farm service are needed. When a stage deploy fails, the `ship` check on the commit says which step and which EAS job; see `docs/RELEASING.md`. The EAS free tier allows 15 builds a month per platform, so do not add triggers casually. **That `ship` job is off since 2026-09-28**, behind the repository variable `EAS_CLOUD_SHIP`, because the month's builds are spent: `stage` ships from a Mac with `npm run ship:local` instead. See [Shipping `stage` from a Mac](docs/RELEASING.md#shipping-stage-from-a-mac).

## Concurrent agents / worktrees (cmux)

Multiple agent sessions may run against different worktrees of this repo simultaneously. `npx expo start` binds a fixed Metro port (default 8081). If two worktrees run a dev server at the same time, pass `--port <n>` to avoid a collision, or coordinate so only one worktree runs a dev server at a time.

## Environment

Create a `.env` file in this directory:
```
EXPO_PUBLIC_API_BASE_URL=http://localhost:3000   # blendn-admin server URL
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=...
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=...            # injected into app.json as GIDClientID
```

`EXPO_PUBLIC_API_BASE_URL` is required at startup — `apiClient.ts` throws immediately if it's missing.

## Architecture Overview

> For exhaustive API tables, socket event payloads, and full component listings see `docs/CODEBASE_OVERVIEW.md`.

### Routing (Expo Router, file-based)

```
app/
  index.tsx                         # Splash / intro animation, then the auth guard routes
  _layout.tsx                       # Root layout — auth guard, socket lifecycle, push notifications
  (tabs)/                           # Pulse · Going · [Blend'n] · Banter · Me — see docs/NAVIGATION.md
  onboarding/                       # Onboarding flow, one file per step
  event/[id].tsx                    # The Scene. presentation: 'card', full screen — see docs/SCENE.md
  chat/[id].tsx                     # Group chat screen
  private-chat/[conversationId].tsx # 1-on-1 DM screen
  user/[id].tsx                     # Public user profile
```

**Auth guard logic** lives entirely in `app/_layout.tsx`:
- unauthenticated → `/` (which also shows "Can't reach Blend'n" when a session is stored but the server could not confirm it)
- authenticated + onboarding unfinished → the step it stopped on (`resumeStep` → `ONBOARDING_ROUTES` in `lib/onboarding.ts`; the first step is `/onboarding/basics`)
- authenticated + onboarded → `/(tabs)/events`

Resume reads the unfinished flow's progress from `AsyncStorage` (`lib/onboardingStorage.ts`) and `profiles.onboarded` from the session's user, so the guard makes no network call on launch. Push registration (which asks for permission) starts only once the user is past onboarding, and never asks an account that chose "Maybe later" there (`lib/pushDecline.ts`); the Settings toggle asks.

### API Layer (`lib/`)

| File | Purpose |
|------|---------|
| `apiClient.ts` | Core HTTP client — JWT auth, token refresh, priority request queue, SWR-style response cache |
| `api.ts` | `getEvents` (0-based page in, snake_case events out) and `eventFromApi`, the event mapper. Everything else calls `apiClient` directly |
| `socketClient.ts` | Socket.io client — typed events, room-based subscriptions, reconnect with exponential backoff |
| `useAuth.ts` | Global auth state **singleton** (not React context) + `useAuth()` hook |
| `queryCache.ts` | In-memory TTL cache (max 500 entries; every caller passes its TTL) |

**API response format**: every `apiClient` method returns `{ success: boolean, data?: T, error?: string }`. Never throws — always check `result.success`.

**Token storage keys** (SecureStore, keychain service `blendn.api.auth.v2`, `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`; the old `blendn.api.auth` service is read as a fallback and deleted once the new one is written):
- `blendn_access_token`, `blendn_refresh_token`, `blendn_user`

**Request queue priorities** (lower = higher priority):

| Value | Used for |
|-------|---------|
| 1 | Auth, sending messages |
| 2 | Mutations (check-in, RSVP, announce) |
| 3 | Toggles (favorite, interest) |
| 4 | Batch reads |
| 5 | General queries |

GET requests retry 2× with exponential backoff. Mutations do not retry. On 401, a single token refresh is attempted; tokens are cleared only if the server itself refuses the refresh (a 401 or 403 in its JSON envelope), and kept on any other answer, or none.

### Real-time Data Sync

Two layers work together:

1. **Socket.io** (`lib/socketClient.ts`) — on each socket event, calls `markDomainsDirty(['chat' | 'events' | 'match'])`.
2. **`useLiveSync` hook** (`lib/useLiveSync.ts`) — screens subscribe to dirty domains. When a domain is dirtied while connected, `onSync` fires immediately. When disconnected, falls back to exponential-backoff polling.

Standard usage pattern in screens:
```ts
useLiveSync({
  onSync: fetchData,
  domains: ['events'],           // refetch when socket pushes these
  syncOnFocus: true,             // also refetch on screen focus
  disconnectedIntervalMs: 15000, // poll when offline
})
```

Foreground does not clear the caches: every cached read is stale-while-revalidate, so it paints at once and refreshes behind (see the comment in `app/_layout.tsx`). `apiClient.clearResponseCache()` runs on sign-out.

### Theme System (`lib/theme.ts`)

All styling uses constants from `lib/theme.ts` — **do not use raw hex values,
font sizes or spacing**. Read `docs/DESIGN_SYSTEM.md` before touching UI.

- `TYPE` (9 roles) or `<Text variant>` from `components/ui/Text` for all text —
  never `fontSize`/`fontWeight`. `SPACE` for padding/margin/gap, `GUTTER` (24)
  for screen margins, `ICON` for icon sizes, `CONTROL` for control heights.
- `npm run lint:design [files]` checks this; `__tests__/designTokens.test.ts`
  fails `npm test` on any violation. Escape hatch:
  `// design-exception: <reason>`.
- One accent (orange) per screen, plus the active tab.

**`EMBER` is the palette.** The legacy `APP_*` tokens are deleted, and the
design-token check still bans the names.

- `EMBER` — `bg` (`#0F0E0E`), `surface`, `surfaceSunken`, `surfaceMedia`,
  `textPrimary/Secondary/Tertiary/Placeholder`, `accent` (`#FF906D`), `onGradient`,
  `separator`, `destructive/success/warning`, `scrim/bgClear/backdrop/skeleton`;
  `tint(EMBER.x, alpha)` for status tints
- `TYPE` / `<Text variant>`, `SPACE`, `GUTTER`, `ICON`, `CONTROL`, `EMBER_RADIUS`
- `EMBER_FONTS` — Plus Jakarta Sans for display, Manrope for body.
  **A `fontFamily` naming an unloaded family renders the system font silently**
- Surfaces are flat: no shadows, glows or ad-hoc glass or gradients (the check fails on them)

**The redesign** (`docs/redesign/`, DESIGN-BRIEF §4–§11) has its foundation in
place; screens move to it one at a time, and `EMBER` goes when the last has.

- `lib/design/tokens.ts` — generated from `design/tokens.json` by `npm run tokens`;
  never edit it. `COLOR`, `GRADIENT`, `MATERIAL`, `TYPE` (Satoshi + Geist Mono),
  `SPACE`, `RADIUS`, `SIZE`, `ICON`, `SPRING` (the seven), `DURATION`, `EASING`,
  `REDUCE_MOTION` (its own table — read it through `useMotion()` in `lib/motion.ts`)
- `lib/haptics.ts` — `H.*`, the only way to play a haptic
- `components/ui/Material.tsx` (glass/blur/solid), `GradientFill.tsx` (the two
  brand gradients), `Icon.tsx` (Lucide, outlined) — the only places glass, a
  gradient or a Lucide glyph may come from
- `components/ds/` — the P0 system components (ROUND3 B4): `Button`, `IconButton`,
  `Sheet`, `Toast`, `Banner`/`VisibilityBanner`, `SettingsRow`/`SettingsGroup`,
  `Avatar`, `Loader`/`Spinner`, `StateScreen`/`GlyphWell`. Import each file
  directly (no barrel: it would hide wiring from `noOrphanComponents`). Every
  state is on `/preview/ds-p0`
- `components/ds/` P1, the inputs (ROUND3 B4): `TextField`/`TextArea`,
  `DateField`, `SearchField`, `Chip`/`InterestChip`, `Toggle` (SettingsRow
  draws it), `SegmentedControl`, `RadioCard`, `LookingForCard`, `Stepper`,
  `ProgressBar`, `TabBar` (hosts `Disc`), `TopBar`, and `MonoFamily` (`Badge`,
  `PresenceDot`, `LivePill`, `TimeBadge`, `Price`). Every state is on
  `/preview/ds-p1`
- `components/ds/` P2, events and people (ROUND3 B4): `EventCard` (hero,
  compact, row), `TonightCard`, `VenuePass`/`DoorCode`, `HoldToConfirm` (the
  one hold: 900 ms, `H.tick` ×3, `H.commit`), `AmenityTile`/`AmenityGrid`,
  `MapCard`/`MapPin`/`MapCluster`, `DayHeading`, `SectionHeader`,
  `Facepile`/`FaceMark`, `PersonCard` (every D · 4.1 variant), `MeetNextCard`,
  `GridFace`, `TimeRing`, `RevealBar`, `RollingNumber`. Every state is on
  `/preview/ds-p2`
- `components/ds/` P3, chat and gestures (ROUND3 B4): `ChatBubble`, `Composer`,
  `ReactionBar`/`ReactionPill`, `ContextMenu`/`LongPressMenu`, `SwipeRow`,
  `ImageViewer`, `PollBubble`, `BroadcastNotice`, `SystemNotice`/`SystemLine`,
  `TypingIndicator`, `ReplyPreview`, `UnreadDivider`/`DayPill`, `ReceiptMark`,
  `CoachMark`; the rules they share in `chatShared.ts`, the six reactions in
  `lib/chatReactions.ts`. Every state, and a live room to drive the gestures,
  on `/preview/ds-p3`
- `components/ds/` P4, the rest of R2-D0 (ROUND3 B4): `NotificationRow`/
  `NotificationVisual`, `InAppBanner` (with the wave), `CountTicks`, `CrewCard`/
  `CrewRow`, `CrewStrip`, `LikingAsChip`, `RevealSheet`/`RevealSide`,
  `GoLiveSheet`, `SessionSheet`, `ExpiryPrompt`/`NotLiveNotice`, `OverlapLine`,
  `AchievementBadge`, `TonightSheet`, `PlanCard`/`NightPassRow`/`PlanList`,
  `NeverForSalePanel`, `ManageStatusRow`, `OfferCard`, `ShareSheet`,
  `LinkPreviewCard`, `StoryCard`. Built from the flows and their deltas (the
  newest delta's "after" first); every state on `/preview/ds-p4`
- P5, sets and moments: `Orbs` and `Grain` (L0, the only ambient loop),
  `CrewEmblem`, and the five L4 moments `MomentMatch`, `MomentBlend`,
  `MomentReady`, `MomentPour`, `MomentRecap` on one `MomentStage`; each on
  `/preview/ds-p5`. A moment plays its own haptic, so its caller plays none
- Satoshi is gitignored (its licence; this repo is public): copy it in before
  Metro runs — `docs/RELEASING.md`, "Satoshi"

There is no NativeWind or Tailwind: UI is styled with `StyleSheet.create` and the tokens in `lib/theme.ts`.

### Key Components

- `components/screens/EventDetailScreen.tsx` — full event detail rendered inside the `event/[id]` modal sheet
- `components/screens/MatchScreen.tsx` — people discovery UI
- `components/OptimizedImage.tsx` — `expo-image` wrapper with placeholder and fallback
- `components/motion/ScalePress.tsx` — use this for all tappable elements: a scale on `M.press`, on the UI thread, kept under Reduce Motion. No haptic unless you pass one from `lib/haptics.ts` (`haptic={H.primary}`); most taps are silent (DESIGN-BRIEF §10)
- `components/Skeleton.tsx` — loading shimmer placeholder
- `components/Toast.tsx` — global toast system (provider in `_layout.tsx`)
- `components/RealtimeStatusBanner.tsx` — surfaces socket connection state

### Important Patterns

- **Motion is Reanimated 4** (SDK 57 pin). Use `.get()/.set()` on shared values, and `scheduleOnRN` from `react-native-worklets`, not `runOnJS`. For state-driven changes, use a CSS transition written as the `transition` shorthand string (`'color 150ms cubic-bezier(…)'`). `transitionProperty` & co. collide with react-native-web's string-typed style props.
- **Logging**: use `Logger.info/warn/error('module', 'message', data)` from `lib/logger.ts` — never `console.log`.
- **Coach marks** (first-run guidance): `useCoachMark` / `markCoachUsed` from `lib/coachMarks.ts`, never a banner or a hand-rolled AsyncStorage flag. The rules and the inventory are in [`docs/NAVIGATION.md`](docs/NAVIGATION.md#coach-marks).
- **Auth singleton**: `useAuth.ts` stores state in a module-level variable, not React context. All components share one instance; calling `useAuth()` subscribes to updates.
- **Socket lifecycle**: managed in `_layout.tsx` — connects on login via `initSocketWithAppState()`, disconnects on logout, auto-reconnects on foreground. Rooms are automatically rejoined after every reconnect.
- **camelCase vs snake_case**: the REST API returns camelCase. `EventApiItem` in `apiClient.ts` documents both forms for historical compatibility — use camelCase in new code.
