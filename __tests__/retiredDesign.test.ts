/**
 * Superseded looks are deleted, not kept as fallbacks (owner, 2026-11-17: "remove them completely if something is
 * deprecated so that the app fails and shows us to fix it"). The deletions themselves make any leftover caller fail
 * typecheck; this pins that none of them is brought back under a new import or a copied string:
 *
 * - the pre-creature anonymous avatar (`lib/pseudonymAvatar`: an emoji on a gradient disc) — a face is `personFace` /
 *   `<Avatar>` / `<Creature>`, and the seed hashes live in `lib/creatureSeed`;
 * - Avatar's crew square (a two-colour plate under a `users` icon) — a crew is its `<CrewEmblem>`;
 * - Liquid Ember's palette, scales and fonts (`EMBER`, `TYPE`, `EMBER_FONTS`, Plus Jakarta Sans, Manrope) — the design
 *   system is `lib/design/tokens`, Satoshi and Geist Mono; `lib/theme` keeps only `tint` and `OPACITY`;
 * - the pre-token motion names (`MOTION_DURATION` and friends) — `DURATION`, `EASING`, `STAGGER`, `SPRING`;
 * - `@deprecated` exports left lying around: delete them, or record them in the ROADMAP with an owner and a date.
 * - Satoshi above 500 (D-070: the mock-ups set 400 and 500 only) — Bold (700) is loaded for Bold Text alone, stepped to in
 *   `components/ds/shared.ts` (BOLDER); Black (900) is not loaded at all;
 * - the floating tab bar's settle (`lib/tabBarSettle`: the capsule that shrank as a list scrolled) — the bar is docked;
 * - the primary button's rose glow (`HeroGlow`, `MATERIAL.glowHero`) — D-070 draws no shadow under a button;
 * - the glass sheet (D-075): `components/ds/Sheet.tsx` draws one solid sheet on both platforms, never a `Material`, and
 *   no glass surface is drawn with the sheet material: `Material`'s `sheet` role is that same solid sheet on every tier,
 *   and the sheet's glass and blur tints are gone;
 * - the mono uppercase `label` role, by ratchet: the files below may still use it, the list only shrinks, and each screen
 *   task moves its own to `sectionLabel` with sentence-case strings. The last task deletes the role.
 *
 * Each rule is shown to fire on a sample first, so a pattern that stopped matching cannot pass silently.
 */
import fs from 'fs'
import path from 'path'

const ROOT = path.join(__dirname, '..')
const DIRS = ['app', 'components', 'lib']

function sources(dir: string): string[] {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(dir, e.name)
    if (e.isDirectory()) return sources(rel)
    return /\.(ts|tsx)$/.test(e.name) ? [rel] : []
  })
}

const FILES = DIRS.flatMap(sources).map((file) => ({ file, text: fs.readFileSync(path.join(ROOT, file), 'utf8') }))

const RULES: readonly { name: string; pattern: RegExp; sample: string; except?: readonly string[] }[] = [
  {
    name: 'the pre-creature avatar (lib/pseudonymAvatar)',
    pattern: /from ['"][^'"]*pseudonymAvatar['"]|\b(pseudonymAvatar|avatarStack)\(/,
    sample: "import { pseudonymAvatar } from '../lib/pseudonymAvatar'",
  },
  {
    name: 'Avatar’s crew square (a crew is its CrewEmblem)',
    pattern: /<Avatar\b[^>]*?\bkind=["'{]+crew\b/,
    sample: '<Avatar size={40}\n  kind="crew" plate={P} />',
  },
  {
    name: 'Liquid Ember’s fonts (Plus Jakarta Sans, Manrope)',
    pattern: /\b(Manrope|PlusJakartaSans)_\d{3}|@expo-google-fonts\/(manrope|plus-jakarta-sans)/,
    sample: "fontFamily: 'PlusJakartaSans_700Bold'",
  },
  {
    name: 'Liquid Ember’s palette and scales from lib/theme',
    pattern: /\bimport \{[^}]*\b(EMBER|EMBER_RADIUS|EMBER_FONTS|TYPE|SPACE|GUTTER|CONTROL|ICON|SWITCH_COLORS|MAX_FONT_SCALE)\b[^}]*\} from ['"][./]*(lib\/)?theme['"]/,
    sample: "import { EMBER, tint } from '../../lib/theme'",
  },
  {
    name: 'the pre-token motion names',
    pattern: /\bMOTION_(DURATION|EASING|STAGGER|SPRING)\b/,
    sample: 'withTiming(1, { duration: MOTION_DURATION.fast })',
  },
  {
    name: 'an @deprecated export (delete it, or put it in the ROADMAP with an owner and a date)',
    pattern: /@deprecated\b/,
    sample: '/** @deprecated use DURATION */',
  },
  {
    name: 'Satoshi above 500 outside Bold Text (D-070)',
    pattern: /FONT_FAMILY\.brand\[(700|900)\]|Satoshi_(700Bold|900Black)/,
    sample: 'title: { fontFamily: FONT_FAMILY.brand[700] }',
    except: ['components/ds/shared.ts', 'lib/fonts.ts', 'lib/design/tokens.ts'],
  },
  {
    name: 'Bold Text forced on (`font(role, true)`): a 700 at rest under another name (D-070)',
    pattern: /\bfont\('[A-Za-z]+', true\b/,
    sample: "style={font('caption', true)}",
  },
  {
    name: 'the floating tab bar’s settle (lib/tabBarSettle)',
    pattern: /tabBarSettle|\b(tabBarShape|tabBarGeometry|TAB_BAR_SETTLE|TAB_BAR_PROGRESS|expandTabBar)\b/,
    sample: "import { tabBarShape } from '../../lib/tabBarSettle'",
  },
  {
    name: 'the primary’s rose glow (HeroGlow)',
    pattern: /\bHeroGlow\b|\bglowHero\b/,
    sample: '<HeroGlow radius={28} disabled={false} />',
  },
]

/** The files that still draw the retired mono uppercase `label` role. Remove a file once it moves to `sectionLabel`; never add one. */
const LABEL_RATCHET: readonly string[] = [
  'app/(tabs)/going.tsx',
  'app/about.tsx',
  'app/chat-info/[id].tsx',
  'app/preview/ds-disc.tsx',
  'app/preview/ds-p0.tsx',
  'app/preview/ds-p1.tsx',
  'app/preview/ds-p2.tsx',
  'app/preview/ds-p3.tsx',
  'app/preview/ds-p4.tsx',
  'app/preview/ds-p5.tsx',
  'app/preview/profile.tsx',
  'app/support.tsx',
  'components/board/FromTheLobby.tsx',
  'components/chat/ChatParts.tsx',
  'components/ds/AmenityTile.tsx',
  'components/ds/BroadcastNotice.tsx',
  'components/ds/Disc.tsx',
  'components/ds/EventCard.tsx',
  'components/ds/MomentMatch.tsx',
  'components/ds/MomentReady.tsx',
  'components/ds/MomentRecap.tsx',
  'components/ds/OfferCard.tsx',
  'components/ds/ReactionBar.tsx',
  'components/ds/ShareSheet.tsx',
  'components/ds/TextField.tsx',
  'components/ds/UnreadDivider.tsx',
  'components/ds/VenuePass.tsx',
  'components/offer/OfferSections.tsx',
  'components/places/PlacesHeader.tsx',
  'components/profile/MemoryTile.tsx',
  'components/profile/ProfileSections.tsx',
  'components/pulse/CityPicker.tsx',
  'components/pulse/NearbyRow.tsx',
  'components/pulse/SetList.tsx',
  'components/venue/VenueSections.tsx',
  'lib/scarcity.ts',
]
const LABEL = /\bTYPE\.label\b|font\('label'|MAX_FONT_SCALE\.label\b/

describe('retired looks stay deleted', () => {
  it.each(RULES)('$name: the rule fires on its sample', ({ pattern, sample }) => {
    expect(pattern.test(sample)).toBe(true)
  })

  it.each(RULES)('$name: no source in app/, components/ or lib/ uses it', ({ pattern, except = [] }) => {
    expect(FILES.filter(({ file, text }) => !except.includes(file) && pattern.test(text)).map(({ file }) => file)).toEqual([])
  })

  it('the deleted files stay deleted', () => {
    expect(fs.existsSync(path.join(ROOT, 'lib/pseudonymAvatar.ts'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'lib/tabBarSettle.ts'))).toBe(false)
  })

  it('the `label` role: the rule fires on its sample', () => {
    expect(LABEL.test("style={font('label', bold)}")).toBe(true)
  })

  it('the `label` role: no file outside the ratchet uses it, and the ratchet lists no file that stopped', () => {
    const using = FILES.filter(({ text }) => LABEL.test(text)).map(({ file }) => file).filter((f) => f !== 'lib/design/tokens.ts')
    expect(using.filter((f) => !LABEL_RATCHET.includes(f))).toEqual([])
    expect(LABEL_RATCHET.filter((f) => !using.includes(f))).toEqual([])
  })

  it('the Sheet draws no glass (D-075: one solid sheet, its fill in one style and one token)', () => {
    const GLASS = /\bMaterial\b|useMaterialTier|fillOnGlass|['"]glass['"]/
    // The rule fires on what it retires.
    expect(GLASS.test('<Material role="sheet" style={styles.sheet}>')).toBe(true)
    expect(GLASS.test("<GroundProvider value={android ? 'surface' : 'glass'}>")).toBe(true)
    const sheet = fs.readFileSync(path.join(ROOT, 'components/ds/Sheet.tsx'), 'utf8')
    expect(sheet.match(GLASS)).toBeNull()
  })

  it('no floating panel draws the sheet or toast material as glass (D-075, decided per advisor)', () => {
    const PANEL_GLASS = /glass-?tint-?(sheet|toast)|blur-?tint-?sheet|solid-?sheet|material-toast-floor/i
    // The rule fires on what it retires.
    expect(PANEL_GLASS.test('sheet: MATERIAL.glassTintSheet,')).toBe(true)
    expect(PANEL_GLASS.test('"blur-tint-sheet": "rgba(13,12,12,0.94)",')).toBe(true)
    expect(PANEL_GLASS.test('sheet: MATERIAL.solidSheet,')).toBe(true)
    expect(PANEL_GLASS.test('toast: MATERIAL.glassTintToast,')).toBe(true)
    expect(PANEL_GLASS.test('<View testID="material-toast-floor" />')).toBe(true)
    const hits = [...DIRS.flatMap(sources), 'design/tokens.json'].filter((f) => PANEL_GLASS.test(fs.readFileSync(path.join(ROOT, f), 'utf8')))
    expect(hits).toEqual([])
  })

  it('nothing on the solid sheet reaches for glass or branches its fill on the platform (D-075: one sheet, its ground given once)', () => {
    // The fills tuned to the two old sheets: sunken on Android's #242121, 8% white on iOS glass. On #171515 both are wrong.
    const SPLIT = /surfaceSunken\s*:\s*MATERIAL\.fillOnGlass|fillOnGlass\s*:\s*COLOR\.surfaceSunken|\binSheet\b|\bSHEET_FILL\b/
    expect(SPLIT.test("Platform.OS === 'android' ? COLOR.surfaceSunken : MATERIAL.fillOnGlass")).toBe(true)
    expect(SPLIT.test('backgroundColor: ios ? MATERIAL.fillOnGlass : COLOR.surfaceSunken')).toBe(true)
    expect(SPLIT.test('<SearchField value="" inSheet />')).toBe(true)
    expect(FILES.filter(({ text }) => SPLIT.test(text)).map(({ file }) => file)).toEqual([])

    // A file that draws the sheet (a Sheet, or the sheet material) asks for no glass fill: its ground says what to draw.
    const DRAWS_SHEET = /<Sheet\b|<Material\b[^>]*\brole="sheet"/
    const GLASS_FILL = /\bonGlass\b|fillOnGlass/i
    expect(GLASS_FILL.test('backgroundColor: chipFillOnGlass,')).toBe(true)
    expect(GLASS_FILL.test('<Button kind="secondary" onGlass label="Cancel" />')).toBe(true)
    expect(GLASS_FILL.test('backgroundColor: MATERIAL.fillOnGlass,')).toBe(true)
    // The parts drawn inside a sheet without drawing one themselves. Not here: Stepper and IconButton read the ground
    // (glass keeps its 8% wash), LensBlocks' opener rows only on the profile page, and the 8% badge pill sits on the card.
    const INSIDE = [
      'components/board/ComposePhoto.tsx',
      'components/crews/MakeSteps.tsx',
      'components/crews/RowsCard.tsx',
      'components/ds/CrewCard.tsx',
      'components/ds/PersonCard.tsx',
      'components/ds/SearchField.tsx',
    ]
    const onSheet = FILES.filter(({ file, text }) => (DRAWS_SHEET.test(text) || INSIDE.includes(file)) && !file.startsWith('app/preview/'))
    expect(onSheet.length).toBeGreaterThan(10)
    expect(onSheet.filter(({ text }) => GLASS_FILL.test(text)).map(({ file }) => file)).toEqual([])

    // The ground is given once, by the Sheet itself.
    const sheet = fs.readFileSync(path.join(ROOT, 'components/ds/Sheet.tsx'), 'utf8')
    expect(sheet).toMatch(/<GroundProvider value="sheet">/)
    expect(sheet).not.toMatch(/<GroundProvider value="surface">/)
  })

  it('the email sheet and the reaction bar are drawn on the sheet material (D-075, decided per advisor)', () => {
    const ON_SHEET = /<Material\b[^>]*\brole="sheet"/
    expect(ON_SHEET.test('<Material role="sheet" pointerEvents="none" />')).toBe(true)
    expect(ON_SHEET.test('<Material role="bar" pointerEvents="none" />')).toBe(false)
    for (const f of ['components/onboarding/EmailSheet.tsx', 'components/ds/ReactionBar.tsx']) {
      const src = fs.readFileSync(path.join(ROOT, f), 'utf8')
      expect([f, ON_SHEET.test(src)]).toEqual([f, true])
      expect([f, /<Material\b[^>]*\brole="(bar|control|toast|media)"/.test(src)]).toEqual([f, false])
    }
  })

  it('lib/theme holds only tint and OPACITY', () => {
    expect(Object.keys(require('../lib/theme')).sort()).toEqual(['OPACITY', 'tint'])
  })

  it('the old font packages are not dependencies', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
    expect(deps.filter((d) => /manrope|plus-jakarta/.test(d))).toEqual([])
  })

  it('an Avatar never draws an icon as a face', () => {
    const avatar = fs.readFileSync(path.join(ROOT, 'components/ds/Avatar.tsx'), 'utf8')
    expect(/<Icon\b/.test('<Icon name="users" />')).toBe(true)
    expect(avatar).not.toMatch(/<Icon\b/)
  })
})
