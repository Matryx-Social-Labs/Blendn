# Screen coverage: the mock-ups vs the app (2026-12-20)

Hemanth's `examples/unslop-NN-*` are mock-ups only. This file maps each one to the app screen it redesigns, and lists the app screens that have no mock-up yet.

"Built in the app" means the screen's current look already shipped from the November redesign. The PR numbers are client PRs, and each screen's audit is in the design export (`audits/redesign-2026-11/built/`). An unslop mock-up of a built screen is a proposal to change a shipped design, not a gap.

## 1. Mock-ups and the screen each one redesigns (37)

| Mock-up | App route | In the app today |
|---|---|---|
| 01 sign-in | `sign-in` | Built #487 |
| 02 pulse | `(tabs)/events` | Built #485, map #582 #589 #597 #599 |
| 03 going | `(tabs)/going` | Built #494, lifecycle #608 |
| 04 banter | `(tabs)/chat` | Built #468, Rooms #596, crews #605 |
| 05 me | `(tabs)/profile` | Built #585 |
| 06 notifications | `notifications` | Built #581 (Flow 9 A) |
| 07 settings | `settings` | Built #584 |
| 08 notification-settings | `notification-settings` | Built (Flow 9 A), #654 |
| 09 edit-profile | `edit-profile` | Built #585 |
| 10 edit-about-you | `edit-about-you` | Built #586, #594 |
| 11 friends | `friends/index` | Built (Flow 7 A), #603 |
| 12 friends-add | `friends/add` | Built (Flow 7 A) |
| 13 friend-requests | `friends/requests` | Built (Flow 7 A) |
| 14 crews | `crews/index` | Built (crews) |
| 15 crews-new | `crews/new` | Built (crews) |
| 16 message-requests | `message-requests` | Built #468, requests placement A |
| 17 muted-rooms | `muted-rooms` | Built #588 |
| 18 blocked-users | `blocked-users` | Built #584, #594 |
| 19 about | `about` | Kept as is |
| 20 support | `support` | Built #588 |
| 21 tips | `tips` | Built #588 |
| 22 onboarding-1-name | `onboarding/basics` | Built #477–479 |
| 23 onboarding-2-intent | `onboarding/preferences` | Built #477–479 |
| 24 onboarding-3-interests | `onboarding/details` | Built #477–479 |
| 25 onboarding-4-photo | `onboarding/media` | Built #477–479 |
| 26 onboarding-5-location | `onboarding/location` | Built #477–479 |
| 27 onboarding-6-ready | `onboarding/ready` | Built #477–479 |
| 28 places | the Pulse's Places pane (not a route) | Built |
| 29 venue | `venue/[id]` | Built #493 |
| 30 event | `event/[id]` | Built #492 |
| 31 event-details | `event/[id]` (lower half, cancelled state) | Built #492 |
| 32 rate-the-night | `rate/[eventId]` | Built #502 |
| 33 chat-thread | `private-chat/[conversationId]` (assumed) | Built #604 (swap names) |
| 34 chat-menu | the private chat's ⋯ sheet (assumed) | Built |
| 35 preview-nickname | "See as others do", anonymous (assumed) | Built #603 |
| 36 preview-shown | "See as others do", named (assumed) | Built #603 |
| 37 filters | the Pulse's filter sheet (not a route) | Built |

"Assumed" means the mapping is read from the mock-up's content. Please correct it if wrong.

## 2. App screens with no mock-up yet (please add these)

| App route | What it is | In the app today |
|---|---|---|
| `room` | The room: People and Chat tabs, the live count | Built #517 #522 |
| `chat/[id]` | The room's chat | Built #525 |
| `room/friends-here` | Friends in the room | Options only, never redesigned |
| `chat-info/[id]` | Room info | Built #608 |
| `user/[id]` | A person's page and the person sheet | Built #528 #603 |
| `friends/[userId]` | A friend's page | Built (Flow 7 A) |
| `board/[eventId]` | The Lobby | Built #504 |
| `event-preferences/[eventId]` | How you appear at an event (nickname or name) | Built #505 |
| `offer/[id]` | A venue offer pass | Built #501 #511 |
| `crews/[crewId]` | A crew's page | Built (crews) |
| `crews/invite/[crewId]` | Crew invite | Built (crews) |
| `waves/[eventId]` | Waves at an event | Functional only, never redesigned |
| `shared-events/[id]` | "You've both been to" | Functional only, never redesigned |
| `f/[token]` | Friend invite link | Options only, never redesigned |
| `c/[token]` | Crew invite link | Functional only (#651), never redesigned |
| `index`, `forgot-password` | Landing and password reset | Built #484 #487 |

## 3. Never redesigned by anyone (the real gaps)

`room/friends-here`, `waves/[eventId]`, `shared-events/[id]`, `f/[token]`, `c/[token]`. These work, but they have neither a shipped redesign nor a mock-up.

## 4. Decided: the mock-up wins (owner, 2026-12-20; D-070)

- **Replacing shipped screens:** the owner ruled that the mock-ups are built, and that on every screen a mock-up covers, the mock-up wins over the November design it replaces. There is no screen-by-screen pick. Each screen is built within ±1 pt of its mock-up, from the app's tokens and shared parts, and keeps every state, `testID` and accessibility label the screen had, drawn in the mock-up's language.
- **Screens with no mock-up (section 2):** they take the shared rules and shared parts and nothing bespoke; the Room keeps its November design (D-072).
- **Order:** the shared rules land first, in one PR (tokens and shared components); then one app PR per screen, each with CI, a drive on iOS and Android, and an audit.
- **Still open:** the four assumed mappings (33–36). Hemanth, please confirm or correct them.
