/*
 * <Icon> and <GradientFill>: the only ways to draw a glyph or a brand gradient
 * in the redesign, both reading the tokens.
 */
import { fireEvent, render, screen } from '@testing-library/react-native'
import fs from 'fs'
import path from 'path'
import React from 'react'

import { GradientFill, gradientPoints } from '../components/ui/GradientFill'
import { Icon, type IconName } from '../components/ui/Icon'
import { GRADIENT, ICON } from '../lib/design/tokens'

jest.mock('expo-linear-gradient', () => {
  const { View } = jest.requireActual('react-native')
  return { LinearGradient: (props: object) => <View {...props} testID="gradient" /> }
})

const source = fs.readFileSync(path.join(__dirname, '../components/ui/Icon.tsx'), 'utf8')
const NAMES = [...source.matchAll(/^ {2}'?([a-z0-9-]+)'?: \w+,$/gm)].map((m) => m[1]) as IconName[]

describe('<Icon>', () => {
  it('maps every name in the inventory to a Lucide glyph that renders', async () => {
    // One map entry per imported glyph, plus the frames' aliases for a glyph under two names: a key the scrape misses is a key nobody tested.
    const ALIASES = ['trash-2']
    expect(NAMES).toHaveLength([...source.matchAll(/^import \w+(?:, \{ __iconData as \w+ \})? from 'lucide-react-native\/icons\//gm)].length + ALIASES.length)
    for (const name of NAMES) {
      await render(<Icon name={name} />)
    }
  })

  const svg = () => (screen.toJSON() as { props: Record<string, unknown> }).props

  it('is outlined, never filled', async () => {
    await render(<Icon name="heart" />)
    expect(svg()).toMatchObject({ fill: 'none', width: ICON.nav, strokeWidth: ICON.stroke })
  })

  it('draws a 1.5 stroke at 24 that scales with the size, 2.25 when active', async () => {
    await render(<Icon name="heart" size={ICON.control} active />)
    // The stroke is in the 24-unit viewBox, so it scales with the size.
    expect(svg()).toMatchObject({ width: ICON.control, vbWidth: ICON.nav, strokeWidth: ICON.strokeActive })
    // Which is what the tokens' per-size strokes say: 1.5 at 24 is 1.25 at 20 and 1 at 16.
    expect((ICON.stroke * ICON.control) / ICON.nav).toBe(ICON.strokeAt20)
    expect((ICON.stroke * ICON.inline) / ICON.nav).toBe(ICON.strokeAt16)
  })

  // SCRUM-1057 A: an armed hold's glyph is stroked in the brand gradient, through the one gradient helper (BrandGradient).
  it('gradient: the stroke is a brand gradient across the 24-unit box, its own id; without it, the colour (control)', async () => {
    await render(<Icon name="heart" gradient="fill" />)
    const json = JSON.stringify(screen.toJSON())
    const ref = /"stroke":"url\(#(\w+)\)"/.exec(json)?.[1]
    expect(ref).toBeTruthy()
    expect(json).toContain(`"name":"${ref}"`)
    expect(json).toContain('"x2":24')
    expect((json.match(/"gradient":\[[^\]]*\]/)?.[0].split(',') ?? []).length).toBe(GRADIENT.fill.colors.length * 2)
    await render(<Icon name="heart" color="#B3AEAD" />)
    expect(svg().stroke).toBe('#B3AEAD')
  })

  it('imports each glyph on its own, never the package root (Metro does not tree-shake)', () => {
    expect(source).not.toMatch(/^import (?!type).* from 'lucide-react-native'$/m)
  })
})

describe('<GradientFill>', () => {
  it('draws the brand gradient from the tokens, 135°: corner to corner on the square it draws before it is measured', async () => {
    await render(<GradientFill gradient="brand" />)
    const { start, end, colors, locations } = screen.getByTestId('gradient').props
    expect({ colors, locations }).toEqual({ colors: GRADIENT.brand.colors, locations: GRADIENT.brand.locations })
    expect([start.x, start.y, end.x, end.y].map((v: number) => Number(v.toFixed(6)))).toEqual([0, 0, 1, 1])
  })

  it('draws the fill at 100° across the size it is laid out at, as CSS does (the 354 × 52 primary button)', async () => {
    await render(<GradientFill />)
    await fireEvent(screen.getByTestId('gradient'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 354, height: 52 } } })
    const { start, end, locations } = screen.getByTestId('gradient').props
    expect(locations).toEqual([0, 0.55, 1])
    expect(start.x).toBeCloseTo(0.0025, 3)
    expect(start.y).toBeCloseTo(-0.0972, 3)
    expect(end.x).toBeCloseTo(0.9975, 3)
    expect(end.y).toBeCloseTo(1.0972, 3)
  })

  it('is the white-text gradient by default', async () => {
    await render(<GradientFill />)
    expect(screen.getByTestId('gradient').props.colors).toEqual(GRADIENT.fill.colors)
  })
})

describe('gradientPoints: a CSS linear-gradient angle as start and end points', () => {
  it('runs 135° corner to corner on a square, and 90° edge to edge', () => {
    const round = (p: { start: { x: number; y: number }; end: { x: number; y: number } }) =>
      [p.start.x, p.start.y, p.end.x, p.end.y].map((v) => Number(v.toFixed(6)) + 0)
    expect(round(gradientPoints(135, 1, 1))).toEqual([0, 0, 1, 1])
    expect(round(gradientPoints(90, 300, 40))).toEqual([0, 0.5, 1, 0.5])
    expect(round(gradientPoints(180, 300, 40))).toEqual([0.5, 0, 0.5, 1])
  })

  it('does not run corner to corner at 100° on a wide box (negative control: the old fixed points would)', () => {
    const p = gradientPoints(100, 354, 52)
    expect(p.start).not.toEqual({ x: 0, y: 0 })
    expect(p.start.y).toBeLessThan(0)
    expect(p.end.y).toBeGreaterThan(1)
  })
})
