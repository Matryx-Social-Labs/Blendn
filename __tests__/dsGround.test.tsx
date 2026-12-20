/*
 * The ground a control sits on (prompt 13 §0): the resting chip fill and the segmented track follow it, so no call site
 * passes a fill.
 */
import { render, screen } from '@testing-library/react-native'
import React from 'react'
import { Text } from 'react-native'

import { Sheet } from '../components/ds/Sheet'
import { chipRest, trackFill, useGround } from '../components/ds/shared'
import { Material } from '../components/ui/Material'
import { COLOR } from '../lib/design/tokens'

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)

describe('chipRest', () => {
  it('is the surface on ink, the sunken surface on a card, the glass fill on glass', () => {
    expect(chipRest('ink')).toBe(COLOR.surface)
    expect(chipRest('surface')).toBe(COLOR.surfaceSunken)
    expect(chipRest('glass')).toBe(COLOR.chipFillOnGlass)
  })

  it('the solid #171515 sheet (D-075) takes the surface: sunken there is 1.02:1 and vanishes', () => {
    expect(chipRest('sheet')).toBe(COLOR.surface)
    // Negative control: what a "surface" ground gave the sheet before it had a ground of its own.
    expect(chipRest('sheet')).not.toBe(COLOR.surfaceSunken)
  })
})

describe('trackFill', () => {
  it('is solid on every ground: never glass', () => {
    expect(trackFill('ink')).toBe(COLOR.surface)
    expect(trackFill('glass')).toBe(COLOR.surface)
    expect(trackFill('surface')).toBe(COLOR.surfaceSunken)
    expect(trackFill('sheet')).toBe(COLOR.surface)
  })
})

/** Prints the ground its children are given. */
function Probe() {
  return <Text testID="ground">{useGround()}</Text>
}

describe('the sheet gives its ground once (D-075: one solid sheet on both platforms)', () => {
  it('a Sheet’s children sit on the sheet ground, not a surface card’s', async () => {
    await render(
      <Sheet visible onClose={jest.fn()} title="t" testID="s">
        <Probe />
      </Sheet>
    )
    expect(screen.getByTestId('ground', { includeHiddenElements: true }).props.children).toBe('sheet')
  })

  it.each(['sheet', 'toast'] as const)('the %s material’s children sit on the sheet ground', async (role) => {
    await render(
      <Material role={role}>
        <Probe />
      </Material>
    )
    expect(screen.getByTestId('ground').props.children).toBe('sheet')
  })

  it('a glass role passes the ground through untouched (control: it is not every Material)', async () => {
    await render(
      <Material role="bar">
        <Probe />
      </Material>
    )
    expect(screen.getByTestId('ground').props.children).toBe('ink')
  })
})
