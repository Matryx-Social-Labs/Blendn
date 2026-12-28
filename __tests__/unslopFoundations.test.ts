/*
 * The redesign's shared values (D-070: the mock-up wins), measured from the 37 `unslop-*` mock-ups in
 * design/stageshow/examples. ~/.blendn-qa/launch/work/unslop-spec/SPEC.md has the table these come from; each value here
 * appears on two or more mock-ups. Every check runs against the generator's output for the committed JSON, and again
 * against a copy with that value put back to the old look, so a check that stopped looking cannot pass.
 */
import fs from 'fs'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { build, SOURCE } = require('../scripts/generate-design-tokens')

type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
type Tokens = ReturnType<typeof build>

const json = (): Json => JSON.parse(fs.readFileSync(SOURCE, 'utf8'))

/** Each check returns what is wrong, so a failure names the value. */
const CHECKS: readonly { name: string; check: (t: Tokens) => unknown[]; breakIt: (j: Json) => void }[] = [
  {
    name: 'type: Satoshi at 400 and 500 only, in every role (no 700 or 900 heading)',
    check: (t) =>
      Object.entries(t.TYPE as Record<string, { fontFamily: string }>)
        .filter(([, r]) => r.fontFamily.startsWith('Satoshi') && !/_(400Regular|500Medium)$/.test(r.fontFamily))
        .map(([k]) => k),
    breakIt: (j) => (j.type.roles.title.weight = 700),
  },
  {
    name: 'type: the mock-ups’ sizes and line heights',
    check: (t) => {
      const want: Record<string, [number, number]> = {
        display: [32, 40],
        title: [28, 36],
        heading: [20, 28],
        button: [17, 23],
        body: [16, 24],
        bodyStrong: [16, 24],
        rowTitle: [16, 24],
        control: [15, 20],
        sectionLabel: [14, 20],
        meta: [14, 20],
        note: [13, 20],
        caption: [12, 16],
        lede: [17, 26],
        stateTitle: [32, 38],
      }
      return Object.entries(want).filter(([k, [s, l]]) => t.TYPE[k]?.fontSize !== s || t.TYPE[k]?.lineHeight !== l).map(([k]) => k)
    },
    breakIt: (j) => (j.type.roles.body.size = 17),
  },
  {
    name: 'type: letter-spacing is a fixed -0.225 at every size, as the mock-ups draw it (D-090); three roles keep their own',
    check: (t) => {
      // The kit sets -0.015em on a 15 px frame (kit/phone.css), and CSS hands down the computed -0.225 px, not the em.
      // Never 0: React Native passes it to iOS as a kern of 0, which turns pair kerning off. A role with none omits the key.
      const want: Record<string, [size: number, letterSpacing: number, unslopMockups: string]> = {
        moment: [44, -0.225, 'no mock-up draws 44: by the rule'],
        display: [32, -0.225, '03, 22, 32'],
        title: [28, -0.225, '07, 08, 20'],
        tab: [28, -0.225, '02, 05'],
        entry: [24, -0.225, '27'],
        heading: [20, -0.225, '02, 09, 11'],
        button: [17, -0.225, '01, 02, 10'],
        lede: [17, -0.225, '11, 13, 17'],
        body: [16, -0.225, '15, 19, 22'],
        bodyStrong: [16, -0.225, '07, 08, 20'],
        rowTitle: [16, -0.225, '07, 08, 10'],
        control: [15, -0.225, '06, 15, 28'],
        meta: [14, -0.225, '07, 08, 19'],
        sectionLabel: [14, -0.225, '07, 08, 10'],
        note: [13, -0.225, '06, 08, 20'],
        caption: [12, -0.225, '01, 03, 31'],
        // Their own.
        stateTitle: [32, -0.32, '13 to 18: -0.01em in their own CSS'],
        label: [12, 0.6, 'no mock-up draws it: kept'],
        numericDisplay: [40, -1, 'no mock-up draws it: kept'],
      }
      const got = t.TYPE as Record<string, { fontSize: number; letterSpacing: number }>
      return [...new Set([...Object.keys(want), ...Object.keys(got)])].filter(
        (k) => got[k]?.letterSpacing === 0 || got[k]?.fontSize !== want[k]?.[0] || got[k]?.letterSpacing !== want[k]?.[1]
      )
    },
    breakIt: (j) => (j.type.roles.body.tracking = 0),
  },
  {
    name: 'type: the section label is Satoshi 14/20 500, sentence case',
    check: (t) => (t.TYPE.sectionLabel?.fontFamily === 'Satoshi_500Medium' && !('textTransform' in t.TYPE.sectionLabel) ? [] : ['sectionLabel']),
    breakIt: (j) => (j.type.roles['section-label'].transform = 'uppercase'),
  },
  {
    name: 'fonts: Satoshi Black is not loaded; Bold (700) stays for Bold Text',
    check: (t) => [
      ...('900' in t.FONT_FAMILY.brand ? ['brand 900 still loaded'] : []),
      ...(t.FONT_FAMILY.brand[700] === 'Satoshi_700Bold' ? [] : ['brand 700 missing for Bold Text']),
    ],
    breakIt: (j) => {
      j.type.weights.black = 900
      j.type.roles.moment.weight = 900
    },
  },
  {
    name: 'radius: 16 for the 52 pt button, cards and tabs; 12 for smaller controls and tiles',
    check: (t) =>
      Object.entries({ button: 16, card: 16, tab: 16, control: 12, tile: 12, mediaInCard: 12, sheet: 24 }).filter(([k, v]) => t.RADIUS[k] !== v).map(([k]) => k),
    breakIt: (j) => (j.radius.button = 28),
  },
  {
    name: 'size: primary 52, rows and tabs 56, the docked tab bar 62 above the safe area, its fade 40',
    check: (t) => Object.entries({ primary: 52, row: 56, tab: 56, tabBar: 62, tabBarFade: 40, circleButton: 44 }).filter(([k, v]) => t.SIZE[k] !== v).map(([k]) => k),
    breakIt: (j) => (j.size.primary = 56),
  },
  {
    name: 'colour: the light fill, the switch track, row dividers, the sheet and its scrim',
    check: (t) =>
      Object.entries({
        lightFill: '#F4F1F0',
        switchOffTrack: '#3D3838',
        divider: 'rgba(255,255,255,0.08)',
        surfaceSheet: '#171515',
        backdrop: 'rgba(0,0,0,0.64)',
      }).filter(([k, v]) => t.COLOR[k] !== v).map(([k]) => k),
    breakIt: (j) => (j.color.backdrop = 'rgba(0,0,0,0.60)'),
  },
  {
    name: 'gradient: the fill runs at 100° with its middle stop at 55%',
    check: (t) => (t.GRADIENT.fill.angle === 100 && t.GRADIENT.fill.locations.join() === '0,0.55,1' ? [] : [t.GRADIENT.fill]),
    breakIt: (j) => (j.color['gradient-fill'] = 'linear-gradient(135deg,#D83F0F 0%,#BB556B 50%,#925DA9 100%)'),
  },
  {
    name: 'retired: the floating tab bar’s capsule, inset, compact size and Android gap, the `group` role, the hero glow',
    check: (t) => [
      ...['tabBar'].filter((k) => k in t.RADIUS).map((k) => `RADIUS.${k}`),
      ...['tabBarInset', 'tabBarBottomGapAndroid'].filter((k) => k in t.SPACE).map((k) => `SPACE.${k}`),
      ...['tabBarCompact'].filter((k) => k in t.SIZE).map((k) => `SIZE.${k}`),
      ...['tabCapsule'].filter((k) => k in t.COLOR).map((k) => `COLOR.${k}`),
      ...['group'].filter((k) => k in t.TYPE).map((k) => `TYPE.${k}`),
      ...['glowHero'].filter((k) => k in t.MATERIAL).map((k) => `MATERIAL.${k}`),
    ],
    breakIt: (j) => (j.size['tab-bar-compact'] = 52),
  },
]

describe('the redesign’s shared values', () => {
  it.each(CHECKS)('$name', ({ check }) => {
    expect(check(build(json()))).toEqual([])
  })

  it.each(CHECKS)('$name: fails on the old value (negative control)', ({ check, breakIt }) => {
    const broken = json()
    breakIt(broken)
    expect(check(build(broken))).not.toEqual([])
  })
})
