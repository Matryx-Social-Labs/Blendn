# App Store and Google Play listing text

Ready to paste. Written for seo task 08 (Jira SCRUM-1258). Ops pastes it into App Store Connect and Play Console when it submits (`docs/STORE-SUBMISSION.md`, ops task 10). Nobody pastes it before then.

- **Source of truth:** the launch facts block (`~/.blendn-qa/launch/lanes/seo/FACTS.md`).
- **Limits:** Apple's product-page and App Store Connect reference pages and Google's store-listing best practices, read 2026-11-25.
- **Each field** sits in its own fenced block. Its count runs on this file, so the count always matches the text that gets pasted.
- **Count from the repo root:**
  - characters are `[...s].length`;
  - Apple counts keywords in **bytes**, commas included, so the keyword field also prints `Buffer.byteLength`.
- **If you edit a field,** re-run its count and the word check at the end of this file.

## App Store (iOS)

**Localisation.** App Store Connect has no English (India) localisation; its English options are Australia, Canada, U.K. and U.S. Paste this into the app's primary English localisation, which the India storefront falls back to. Two cautions:
- **English (U.K.):** if the primary localisation is not English (U.K.), paste the same text into English (U.K.) too. It may be the India storefront's first English slot (from memory, not checked).
- **English (Canada):** leave it empty for 1.0, so it falls back to the primary text. No Canadian city is live yet, and Toronto keywords would bring installs that land on "Coming soon to Toronto". Add it when a Canadian city opens (Fable advisor pick, 2026-11-25).

**Name** (limit 30)

```text ios-name
Blend’n: Meet People at Events
```

```
$ node -e 'const s=require("fs").readFileSync("docs/STORE-LISTING.md","utf8").match(/```text ios-name\n([\s\S]*?)\n```/)[1];console.log([...s].length,"/ 30")'
30 / 30
```

**Subtitle** (limit 30; repeats no word from the name)

```text ios-subtitle
Talk to the room you’re in
```

```
$ node -e 'const s=require("fs").readFileSync("docs/STORE-LISTING.md","utf8").match(/```text ios-subtitle\n([\s\S]*?)\n```/)[1];console.log([...s].length,"/ 30")'
26 / 30
```

**Keywords** (limit 100 bytes)

Rules for this field:
- Commas, no spaces.
- No word from the name or subtitle. "events" is in the name, which the research memo's draft missed.
- No competitor names, so no "meetup".
- `blendn` is there for people who type the brand without the apostrophe.
- No `chat`, which would push a reviewer toward reading the app as App Review 1.2's "anonymous chat".

```text ios-keywords
nightlife,party,bengaluru,bangalore,blendn,friends,club,pub,gig,concert,social,night,bar,festival
```

```
$ node -e 'const s=require("fs").readFileSync("docs/STORE-LISTING.md","utf8").match(/```text ios-keywords\n([\s\S]*?)\n```/)[1];console.log([...s].length,"chars",Buffer.byteLength(s),"/ 100 bytes",/\s/.test(s)?"HAS SPACES":"no spaces")'
97 chars 97 / 100 bytes no spaces
```

**Promotional text** (limit 170). You can change it without a new review, so update it as cities open.

```text ios-promo
Starting in Bengaluru: check in at tonight’s events, talk to the room, and wave at the people you’d like to meet.
```

```
$ node -e 'const s=require("fs").readFileSync("docs/STORE-LISTING.md","utf8").match(/```text ios-promo\n([\s\S]*?)\n```/)[1];console.log([...s].length,"/ 170")'
113 / 170
```

**Description** (limit 4,000): paste [the iOS description](#description-ios). Not the Play one.

| Field | Value |
|---|---|
| Support URL | `https://www.blendn.app/help` |
| Marketing URL | `https://www.blendn.app` |
| Privacy policy URL | `https://www.blendn.app/privacy` |
| Primary category | Social Networking |
| Secondary category | none |
| Price | Free, with no in-app purchases attached to 1.0 |
| Seller / developer | See [Developer name](#developer-name) |

All three URLs returned 200 on 2026-11-25, and each page's `<title>` is its own page: "Help center", "Privacy policy" and the home page. An unknown path on www.blendn.app also returns 200, so the titles are the real check.

## Google Play

**App name** (limit 30). It's the iOS name. "Free" is not allowed in a Play title.

```text play-title
Blend’n: Meet People at Events
```

```
$ node -e 'const s=require("fs").readFileSync("docs/STORE-LISTING.md","utf8").match(/```text play-title\n([\s\S]*?)\n```/)[1];console.log([...s].length,"/ 30")'
30 / 30
```

**Short description** (limit 80). Play indexes it, so it names the kinds of night where the site's headline says "the event". Google doesn't allow "free" in this field.

```text play-short
Meet the people at the gig, club night, party or pub quiz you’re already at.
```

```
$ node -e 'const s=require("fs").readFileSync("docs/STORE-LISTING.md","utf8").match(/```text play-short\n([\s\S]*?)\n```/)[1];console.log([...s].length,"/ 80")'
76 / 80
```

**Full description** (limit 4,000). Paste this one, not the iOS description. Play indexes the full description and has no keyword field, so this copy names the kinds of night in plain words. It is [the iOS description](#description-ios) with two changes:
1. A paragraph after the first two lines: Bengaluru (Bangalore) and the kinds of night.
2. No closing `Starting in Bengaluru.`, because that paragraph says it.

Each term appears once or twice; no stuffing. Its claims trace to the same sources as the iOS description (the table under it).

```text play-description
Meet the people at the event you’re already at.
Check in when you arrive, see who else is in the room, and say hi when you’re both ready. Free, for adults 18 and over.

Blend’n is starting in Bengaluru (Bangalore). Whatever the night is, a pub quiz, a gig or concert, a club night, a party or a festival, every event on Blend’n has its own room.

Find What’s On
The Pulse is a live map of the city tonight, with the places that have something on lit up. Tap “I’m going” on an event and it waits for you in Going.

Check In When You Get There
Check in at the event and its room opens to you. The room is for people checked in at the event.

Talk to the Room
In the room you go by a nickname the app gives you, like Cosmic Panda. Ask how long the queue is, save someone a seat, find the afters.

Wave. Talk If They Wave Back.
Wave at someone. If they wave back, you can talk one to one, still under your nicknames. You choose if and when to show who you are.

Bring Your Crew
Make a crew with your friends and see which of them are in the room with you.

Report and Block
Report or block anyone from their profile, and reports go to our team. Room messages are checked automatically as they are sent.

Hosting an event or running a venue? Blend’n for organizers is at organizers.blendn.app.
Questions: support@blendn.app
```

```
$ node -e 'const s=require("fs").readFileSync("docs/STORE-LISTING.md","utf8").match(/```text play-description\n([\s\S]*?)\n```/)[1];console.log([...s].length,"/ 4000")'
1318 / 4000
```

```
$ node -e 'const b=Object.fromEntries([...require("fs").readFileSync("docs/STORE-LISTING.md","utf8").matchAll(/```text ([\w-]+)\n([\s\S]*?)\n```/g)].map(m=>[m[1],m[2]])),p=b["play-description"].split("\n");console.log(p[3].startsWith("Blend’n is starting")&&[...p.slice(0,2),...p.slice(4)].join("\n").replace("\nHosting","\nStarting in Bengaluru.\nHosting")===b.description?"same as the iOS description apart from the two changes":"DIFFERS")'
same as the iOS description apart from the two changes
```

The search terms the iOS keyword field carries, counted as whole words, case-insensitive (Play short, then Play full):

```
$ node -e 'const b=Object.fromEntries([...require("fs").readFileSync("docs/STORE-LISTING.md","utf8").matchAll(/```text ([\w-]+)\n([\s\S]*?)\n```/g)].map(m=>[m[1],m[2]]));for(const w of ["nightlife","party","club","pub","gig","concert","festival","Bangalore","Bengaluru"]){const n=k=>(b[k].match(new RegExp("\\b"+w+"\\b","gi"))||[]).length;console.log(w,n("play-short"),n("play-description"))}'
nightlife 0 0
party 1 1
club 1 1
pub 1 1
gig 1 1
concert 0 1
festival 0 1
Bangalore 0 1
Bengaluru 0 1
```

| Term | Play short | Play full | Note |
|---|---|---|---|
| nightlife | 0 | 0 | Left out: it would need a new claim |
| party | 1 | 1 | |
| club | 1 | 1 | "club night" |
| pub | 1 | 1 | "pub quiz" |
| gig | 1 | 1 | |
| concert | 0 | 1 | |
| festival | 0 | 1 | |
| Bangalore | 0 | 1 | |
| Bengaluru | 0 | 1 | Was also 1 in the old shared copy, via the dropped closing line |

**Other Play fields**

| Field | Value |
|---|---|
| App category | Social |
| Contact email | `support@blendn.app` |
| Website | `https://www.blendn.app` |
| Privacy policy | `https://www.blendn.app/privacy` |
| Account deletion URL | `https://www.blendn.app/delete-account` (Data safety is ops task 10's) |
| Developer name | See [Developer name](#developer-name) |

## Description (iOS)

This is the iOS description; Apple does not index it for search. Play has [its own copy](#google-play) with one paragraph more. The first two lines are the hero on www.blendn.app.

```text description
Meet the people at the event you’re already at.
Check in when you arrive, see who else is in the room, and say hi when you’re both ready. Free, for adults 18 and over.

Find What’s On
The Pulse is a live map of the city tonight, with the places that have something on lit up. Tap “I’m going” on an event and it waits for you in Going.

Check In When You Get There
Check in at the event and its room opens to you. The room is for people checked in at the event.

Talk to the Room
In the room you go by a nickname the app gives you, like Cosmic Panda. Ask how long the queue is, save someone a seat, find the afters.

Wave. Talk If They Wave Back.
Wave at someone. If they wave back, you can talk one to one, still under your nicknames. You choose if and when to show who you are.

Bring Your Crew
Make a crew with your friends and see which of them are in the room with you.

Report and Block
Report or block anyone from their profile, and reports go to our team. Room messages are checked automatically as they are sent.

Starting in Bengaluru.
Hosting an event or running a venue? Blend’n for organizers is at organizers.blendn.app.
Questions: support@blendn.app
```

```
$ node -e 'const s=require("fs").readFileSync("docs/STORE-LISTING.md","utf8").match(/```text description\n([\s\S]*?)\n```/)[1];console.log([...s].length,"/ 4000")'
1163 / 4000
```

**Where each claim comes from.**
- Client paths are on `origin/dev`.
- Admin paths are in the launch snapshot, which the facts block says matches `origin/dev` for these files.

| Line | Source |
|---|---|
| Headline, sub-line, "Free, for adults 18 and over" | FACTS.md facts 1, 2, 4 and 6 |
| The Pulse, a live map; "I’m going"; Going | `app/(tabs)/events.tsx`, `components/home/HomeMap.tsx`, `lib/eventFacts.ts:126`, `app/(tabs)/going.tsx` |
| Check in, then the room opens; the room is for checked-in people | `lib/checkIn.ts:101` (`submitCheckIn`), admin `app/api/mobile/events/[eventId]/chat/route.ts:134` |
| A nickname the app gives you, like Cosmic Panda | admin `lib/anonymous-names.ts:8`, `lib/board.ts:73` ("a pseudonym, never a name") |
| Wave; talk one to one if they wave back; choose when to show who you are | `lib/waves.ts:102`, `app/user/[id].tsx:796`, `lib/roomState.ts:36-40` (`revealed`) |
| Crew; which friends are in the room with you | `app/crews/new.tsx`, `lib/crews.ts:247` (`myCrews`, "Your crews here now") |
| Report or block from a profile; reports reach the team | `app/user/[id].tsx:773` ("Report or block"), `app/blocked-users.tsx` |
| Room messages checked automatically as they are sent | admin `chat/route.ts:39-46` (`moderateMessage`, `preSaveCheck`). Not "before others see them": admin `lib/moderation/degraded-room.ts:57-60` (the big-room hold starts after the 1 s race, so a line is readable for up to about a second), `degraded-room.ts:73` (`verdictForBigRoom`: on a timed-out check a room that is not big proceeds and delivers), `lib/moderation/actions.ts:176-179` (delivered either way when the model is unavailable; only the keyword, spam and contact-info checks cannot fail open). Same wording as the organizer site (seo 03) |
| Starting in Bengaluru | FACTS.md fact 5 |
| Play only: "Blend’n is starting in Bengaluru (Bangalore)" | FACTS.md fact 5 |
| Play only: "every event on Blend’n has its own room" | Same sources as the check-in row: `lib/checkIn.ts:101` (`submitCheckIn`), admin `app/api/mobile/events/[eventId]/chat/route.ts:134`. One room per event, for both event kinds (`event`, `venue_day`): admin `lib/check-in-core.ts:584-605` (`createRoom`, unique `chat_groups.event_id`), `prisma/schema.prisma:2760-2763`, made on first open at `chat/route.ts:146-167`. Draft and deleted events have none and are not public |
| organizers.blendn.app | 200 on 2026-11-25, `<title>` "Blend'n for organizers – …"; the organizer site, which links no price (seo tasks 03, 04) |

**Left out on purpose:**
- **Dating as a reason to be there.** Removed for 1.0 (register D-002); the app no longer offers it (client/09).
- **Photos in DMs.** Off at 1.0 (register D-024): the app sends none (client/10).
- **Canada.** No Canadian city is live.
- **Everything in "Do not do"** in the seo lane README.

## Developer name

| | |
|---|---|
| Developer name, both stores | **Matryx Social Labs Private Limited**: *pending owner confirmation* |

- **Why this name.** It's what `admin/lib/company.ts:11-12` and the three websites use. The owner has not yet confirmed one legal name everywhere (`~/.blendn-qa/launch/OWNER.md`, "One legal name").
- **Apple:** the seller name comes from the Apple Developer account's organisation (D-U-N-S) record, not from this file. Check that it reads the same.
- **Play:** the developer name is set in Play Console.

**The deletion page today.** `https://www.blendn.app/delete-account` (BlendnLanding `origin/main` `d2b423e`, `src/content/delete-account.md:4`) reads:

> - **Developer:** Matrix Social Labs (legally Matryx Social Labs Private Limited)

It names both forms. The listing's exact string is on the page, but in brackets after the brand. Play's rule is that the deletion page names the developer as listed. If the owner keeps this name, the page can lead with it; that's a one-line change for seo task 02's follow-up.

## Screenshots

Made for seo task 09 (Jira SCRUM-1259). Ops uploads them when it submits; nobody uploads them before then.

- **Where the files are:** not in git. They are on the ops Mac in `~/.blendn-qa/launch/lanes/seo/screenshots/out/` and are deleted once ops has uploaded them.
- **Order:** the same on both stores. The first three carry the message: find tonight, check in, the room.
- **Shot 5 is held, not uploaded:** the app's card says "Anonymous" (SCRUM-1577). Re-shoot it after that ticket. Until then ops uploads six per store, in this order: 01, 02, 03, 04, 06, 07. The two shot-5 files are in `out/held-not-for-upload/`.
- **What is in them:** the real app (client `dev` at `b6f35e75`, with no Plus and no Dating) on the iOS simulator and the Android emulator, against staging, on 2026-11-29.
  - **The events are made up for the shots:** three events with invented titles and places in Indiranagar, deleted afterwards. Their covers are the gradient art from www.blendn.app.
  - **The people are QA accounts.** Each appears under the nickname and creature the app gives it.
  - **Nothing real:** no real person, no third-party event and nothing from the pilot.
- **How each image is built:** the caption sits above the screen as captured. The background is the site's ink (`#0D0C0C`) and the caption is in Brockmann. There is no device frame.
- **Sizes:**

| Store | Images | Size (px) | Format |
|---|---|---|---|
| App Store, 6.9" iPhone | 6 to upload (7 made; shot 5 held) | 1320 x 2868 | PNG, RGB, no alpha |
| Google Play, phone | 6 to upload (7 made; shot 5 held) | 1080 x 1920 | PNG, RGB |
| Google Play feature graphic | 1 | 1024 x 500 | PNG, RGB |

**Captions**, one per image in order, then the feature graphic's line. Caption 5 stays here for the re-shoot:

```text screenshot-captions
Find tonight’s gigs, club nights and pub quizzes
Check in when you arrive, and the room opens
Talk to the room, under a nickname
Every gig, party and festival gets its own room
Wave. If they wave back, say hi
Bring your crew and see which crews are here
Report or block anyone from their profile
Meet the people at the event you’re already at.
```

| # | App Store file / Play file | What the screen shows | Listing line it rests on |
|---|---|---|---|
| 1 | `appstore-01-pulse.png` / `play-01-pulse.png` | The Pulse: the map with the three events lit, and Happening now with their cards | "The Pulse is a live map of the city tonight" |
| 2 | `appstore-02-checkin.png` / `play-02-checkin.png` | An event page before check-in: cover, title, time, place, "6 here now", the Hold to Blend’n control | "Check in at the event and its room opens to you" |
| 3 | `appstore-03-room.png` / `play-03-room.png` | The room's chat: nicknames and creatures, one long line, your own line | "In the room you go by a nickname the app gives you" |
| 4 | `appstore-04-event.png` / `play-04-event.png` | The event page after check-in: "The room is open", the host, the description | Play: "every event on Blend’n has its own room" |
| 5 | `appstore-05-wave.png` / `play-05-wave.png`: **held, not uploaded:** the app's card says 'Anonymous' (SCRUM-1577); re-shoot after that ticket | A person's card from the room: "You both waved", Say hi | "Wave at someone. If they wave back, you can talk one to one" |
| 6 | `appstore-06-crews.png` / `play-06-crews.png` | Crews here: two crews by name, count and tags, each with Wave | "Bring Your Crew" |
| 7 | `appstore-07-report-block.png` / `play-07-report-block.png` | The Report or block sheet on a person's card | "Report or block anyone from their profile" |
| F | `play-feature-graphic.png` | The white Blend’n lockup and one line | The first line of the description |

**The checks each image passed:**
- **Size and format:** read with `sips`.
- **Content:** every image was read. It shows only the made-up events, nicknames and creatures. It shows no real name, no QA account's name and no third party's event or logo. The status bar reads 9:41.

## Word check

This runs over every field block in this file, the screenshot captions included. Each pattern must print 0:
- banned words (substrings, so "safety" counts as "safe");
- "anonymous", because App Review 1.2 rejects "random or anonymous chat";
- prices and in-app purchase words;
- competitor names.

```
$ node -e 'const t=[...require("fs").readFileSync("docs/STORE-LISTING.md","utf8").matchAll(/```text [\w-]+\n([\s\S]*?)\n```/g)].map(m=>m[1]).join("\n");for(const w of ["dating","match","meet strangers","stranger","verified","safe","age-checked","anonymous","blend’n+","blend'"'"'n+","plus","night pass","₹"," rs.","inr","$","price","purchase","subscription","premium","fizz","timeleft","partiful","bumble","meetup","hinge","tinder"])console.log(w,t.toLowerCase().split(w).length-1)'
dating 0
match 0
meet strangers 0
stranger 0
verified 0
safe 0
age-checked 0
anonymous 0
blend’n+ 0
blend'n+ 0
plus 0
night pass 0
₹ 0
 rs. 0
inr 0
$ 0
price 0
purchase 0
subscription 0
premium 0
fizz 0
timeleft 0
partiful 0
bumble 0
meetup 0
hinge 0
tinder 0
```

## Not here

- **The one custom product page, for the door QR:** seo task 19.
- **In-app events:** none at launch. Apple allows only 10 published at a time, each reviewed.
- **App Review notes, age rating, App Privacy and Data safety:** ops task 10.
