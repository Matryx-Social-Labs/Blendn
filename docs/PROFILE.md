# The profile

Two screens, one set of pieces.

| | route | frame |
|---|---|---|
| somebody else's | `app/user/[id].tsx` | `1141:5163` |
| your own | `app/(tabs)/profile.tsx` | `1141:5633` |

**Components:** `components/profile/ProfileSections.tsx`.
**Harness:** `exp+blendn:///preview/profile`.

---

## The Me tab does not render `ProfileSections` directly, on purpose

This section used to say the own-profile half was built and never wired —
`app/(tabs)/profile.tsx` drawing its own hero in `APP_COLORS` while
`ProfileSections.tsx` sat finished a directory away. That has since been
resolved, but not by making the Me tab import `ProfileSections` the way
`app/user/[id].tsx` does.

Instead `app/(tabs)/profile.tsx` is its own page, drawn to mock-up 05 (D-070):
your photo, name and the line under it, **See as others do** and **Edit
profile**, friends and crews as rows, what is left to finish, your nights out,
then your own facts. The second row of nights is cut short as the mock-up draws
it, and shown whole at large text, where the cut would hide the words at a
tile's foot. The page takes the small pieces it shares with somebody else's
profile (`ProfileSection`, `ProfileBio`, `ProfileInterests`) and not the page.
Add friends and Settings are the two circles in its bar.

### See as others do (`components/profile/SeeAsOthersSheet.tsx`, mock-ups 35 and 36)

One sheet with two sides: by nickname, and once you have shown who you are. The
server builds both cards (`GET /me/preview`) and `lib/mePreview.ts` passes both
through `withheldUnlessVisible`, the rule a stranger's profile is drawn by
(`lib/profileIdentity.ts`, below), so the sheet shows nothing a room would
withhold. Each side draws a card and not the whole page, so the line under it
says what else a person sees, and what a room adds (D-088).
Its height eases over 320 ms between the sides, and is a cut under
Reduce Motion.

`__tests__/noOrphanComponents.test.ts` still does its job here — it exists
because this app has had the "component built, nothing imports it" mistake
happen four times before, and this is not a fifth: `ProfileSections.tsx` has
its intended importer, reached through a navigation hop rather than a direct
render.

---

## Where everything lives

| surface | job |
|---|---|
| **Me tab** | **See as others do**, **Edit profile**, friends, crews, nights out; **Add friends** and **Settings** in the bar |
| `/user/<own id>` | the attendee screen in its `'self'` mode, opened by **See your full profile** on the sheet's Shown side (D-088) and by a link to your own profile |
| **Edit profile** (mock-up 09) | photos, name, age, where you are, job title, bio, **the matching fields**, education, phone, goals |
| **Shown when you share one** (`app/edit-about-you.tsx`, mock-up 10) | languages, home region, sign, this or that, and what your card shows; it saves on its own |
| **Settings** | Privacy · Notifications · Safety · Help · About · Account, then Danger zone |

### There used to be two editors and three doors

`edit-profile` owned your photos, bio and details. **`about-you` owned every
field the matching engine reads** — intent, work field and, until dating went (D-002), gender, orientation and
`interested_in` — and was reachable only from Settings → Discovery → "You and
matching", three taps deep under a heading that did not name it.

Three ways in, too: a row on the Me tab, a row at the top of Settings, and a
card above that row whose *outer* press went back to the Me tab while a nested
one inside went to the editor.

Now: `components/profile/MatchingFields.tsx` is one block that both onboarding
and the editor render, so the two cannot drift into asking differently.

**It opened blank, and that was a client bug rather than an API limit.**
`about-you` read only name and age, so every chip was unselected however you had
answered — "networking" looked the same as "nothing chosen". The fields were
always in the payload for your own profile: the route spreads
`selfProfileFields`, the whole row minus `date_of_birth`. Its "withheld from
everyone" rule governs the **public** branch; self is the exception it is
written against. They simply were not typed or read.

**Saving sends only what moved.** A blanket send would write
`intent_default: []` for anyone who opened the screen and saved without touching
the chips, which silently switches their matching off. A stored `dating` is dropped on read (D-002), so it is never
sent back; gender, orientation and interested-in are neither asked, read nor written.

---

## Settings, reorganised

Six sections, each named after what is under it:

**Privacy** (online status, read receipts, location) · **Notifications** (push) ·
**Safety** (blocked users, safety tips, guidelines) · **Help** (help centre,
Contact support) · **About** (About Blend'n, terms, privacy policy) ·
**Account** (sign out) — then **Danger zone**, alone at the bottom behind a 40pt
gap, holding Delete account.

Sign out asks first, in an `ActionTray`. The push switch also reads the phone's
permission: when the OS has blocked notifications it shows off, with a hint, and
turning it on explains and offers Open Settings rather than saving a preference
nothing can deliver on. Contact support drafts an email to the address in
`lib/support.ts` with the app version, the phone and the account id.

What that replaced: an "Account" section containing **no account settings** —
Blocked users, Sign out, Delete account — with the two destructive rows adjacent
and both red, at the top of the screen where the thumb lands. Blocked users sat
there while "Safety" held two links to a web page. "Discovery" mixed a
navigation row with three toggles. "Notifications" was a header over one switch.
Terms and Privacy were filed under "Support".

**Sign out is no longer red.** Reserving that colour for the single irreversible
row is what makes it mean anything, and a test pins that exactly one row carries
it.

---

## Two differences from the attendee view

Both follow from it being you. (A third difference used to be listed here —
"the top bar carries Settings" — but Settings now lives one level up, on the
Me tab itself, never on this screen in either mode. See the section above.)

1. **Nothing is gated.** `blurred` is never set and every photo is yours, so
   there is no reveal state to render.
2. **There is nobody to Connect to.** The docked tray (`ProfileDock`: Like /
   Connect / Message) is simply omitted in `'self'` mode rather than swapped for
   a dedicated own-profile CTA component. (An earlier draft of this doc named
   that component `ProfileOwnCta`; it was never built — the omission is the
   whole story.) The only reason to look at your own profile from here is to
   change what other people see, and that action — **Edit profile** — lives
   on the Me tab that got you here, not on this screen.

---

## The hero, the bar and the tray (Flow 6, on the design system)

The hero is `width × 1.3` (`ProfileHeroStage`, DS `user` / `friend`), not the old
`751/390`: on a 390 pt phone the old one was 751 tall and pushed Like / Connect /
Message off the first screen (audit U-H3). The name, the line under it and the first
section are now above the fold.

- **The bar** (`ProfileBar`, DS #30): glass circles at rest (`media` over a hero
  photo); the bar's glass is always mounted behind them and comes up over the first 8 pt, and
  between 24 and 56 pt the page's own heading hands over to a 17 pt centred title.
  It is first in the screen's tree, over the scroll view by `zIndex`, so a screen
  reader starts at Back (U-M15). Me uses the same bar with Add friends and Settings as
  its circles and no Back.
- **The stretch** (DS #32): pulled past the top on iOS the hero scales from its bottom
  edge, up to 1.15 (kept under Reduce Motion: it is direct manipulation). Android
  stretches the whole page with the system overscroll instead.
- **The tray** (`ProfileDock`): Like and Connect, or Message, docked at
  `insets.bottom + 16` (on Android the inset is the navigation bar) over an ink fade, and
  staying put while the page scrolls. A request someone sent you takes the tray's
  place: who, their note verbatim, Decline and Accept (R4.1 6.2).
- **The viewer** (`PhotoViewer`): the DS ImageViewer's chrome with paging; it travels
  from the tapped photo (DS #33) and fades under Reduce Motion.

## The CTA is black, and that is deliberate

`1141:5734` is `bg-black` where every other card on the screen is `#141313` or
`#211F1F`. It is the one place the page goes **darker than its own background**,
and that inversion is what makes it read as the end of the scroll rather than
one more section. The 80pt vertical padding does the same job and is kept for
the same reason.

The frame sets "Circle" in gradient-filled text. React Native cannot fill glyphs
with a gradient without masking the whole line — a native view, and it breaks
text selection — so it takes the gradient's warm end as a flat colour, which is
what `EMBER.accent` is.

---

## What the frame draws that nothing backs

Each of these needs a decision, and in two cases a schema change, before it can
be built. None was invented to fill the space.

1. **`@blendn_julia`** — there is no username or handle anywhere in the product.
   Profiles are keyed by id and displayed by name.
2. **The `PRO` badge** — there is no subscription or tier. Nothing distinguishes
   one account from another this way.
3. **`CIRCLE PRESENCE`** — three event cards with image, date, city and blurb.
   `stats.eventsAttended` is a **count** and there is no endpoint that returns
   the list. `getEvents` has no "attended" filter. This needs an API before it
   needs a component.
4. **The interests cloud has one gradient-filled chip** (`1141:5684`,
   "Atmospheric UI") among five outlined ones. Nothing in the data says which
   interest is special, and `ProfileInterests` already uses that treatment for
   **shared** interests on somebody else's profile — where it means something.
   On your own profile there is nobody to share with.

---

## Open asks for the designer

1. **`CIRCLE PRESENCE` is the big one** — see 3 above. It is the most
   substantial thing on the frame and the only one that needs backend work, so
   it should be decided before it is drawn again.
2. **Does a handle exist as a product idea, or is it set dressing?** If it is
   real it belongs in onboarding, not just on this screen.
3. **Is `PRO` a plan?** If so it is a much larger decision than a badge.
4. **The gradient chip needs a meaning or should be dropped** — see 4 above.

---

## Identity is the server's `identityVisible`, and fails closed

`app/user/[id].tsx` used to infer "revealed" from a photo, a bio or an
occupation having arrived. It now reads `identityVisible` from `GET /users/:id`
and nothing else (`lib/profileIdentity.ts`): anything but `true` drops photos,
bio, occupation and education at the boundary, even if the payload carried
them, and the title is the room's pseudonym — never the server's flat
"Attendee", which it no longer shows anywhere.

### Opening a profile from a room: pass `pseudonym` and `roomSeed`

The route takes two optional params besides `id` and `eventId`:

| param | what | example |
|---|---|---|
| `pseudonym` | the person's name **in this room**, as the room shows it | `Cosmic Panda` |
| `roomSeed` | the mark's fallback seed, used only if the pseudonym is a placeholder | `${chatGroupId}:${handle}` |

Room info's member list passes both. **The Room grid (`components/blendn/`)
should too** — in `BlendnScreen.tsx`'s `openProfile`, add
`pseudonym: p.name` and `` roomSeed: `${eventId}:${p.id}` `` to the params — so the
profile it opens is titled and drawn the way the card was. Without them the
page says "Someone" and draws a neutral mark.
