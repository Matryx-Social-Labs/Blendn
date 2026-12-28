/**
 * DS-08 (D-M8): in a 150 pt tile at large text, "Main" (top-left) and the remove × (top-right) met in the top band. Past
 * the roomy font scale, Main moves to the bottom-left, above the "Blurred for others" note when there is one.
 */
import { act, render, screen } from '@testing-library/react-native'
import React from 'react'
import { Dimensions, StyleSheet } from 'react-native'

import { AddFace, PhotoFace } from '../components/profile/PhotoGridTile'
import { COLOR, FONT_FAMILY } from '../lib/design/tokens'

const window = Dimensions.get('window')
const at = (width: number, fontScale: number) => act(async () => Dimensions.set({ window: { ...window, width, fontScale }, screen: { ...window, width, fontScale } }))
afterEach(() => Dimensions.set({ window, screen: window }))
const main = () => StyleSheet.flatten(screen.getByTestId('tile-main', { includeHiddenElements: true }).props.style)
const face = (blurred = false) => (
  <PhotoFace uri="https://cdn/p0.jpg" label="Photo 1 of 3" main blurred={blurred} onRemove={jest.fn()} removeLabel="Remove photo 1" removeDisabled={false} />
)

it('at 360 dp and 1.3 Main sits bottom-left, never in the ×’s corner band', async () => {
  await at(360, 1.3)
  await render(face())
  expect(main().bottom).toBeDefined()
  expect(main().top).toBeUndefined()
  expect(main().left).toBeDefined()
})

it('with the blurred note, Main sits above it', async () => {
  await at(360, 1.3)
  await render(face(true))
  const note = StyleSheet.flatten(screen.getByTestId('tile-blur-note', { includeHiddenElements: true }).props.style)
  expect(main().bottom).toBeGreaterThan(note.bottom as number)
})

it('at the default size it is top-left, as the frame draws it', async () => {
  await at(402, 1)
  await render(face())
  expect(main().top).toBeDefined()
  expect(main().bottom).toBeUndefined()
})

/* Mock-up 09 (D-070): solid pills at 12/500, an × disc with no edge, and empty slots that are plain tiles with a quiet plus. */
describe('the tiles as mock-up 09 draws them', () => {
  const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)
  const words = (text: string) => StyleSheet.flatten(screen.getByText(text, { includeHiddenElements: true }).props.style)

  it('Main is ink on the light fill, and the blurred note a solid pill 8 apart, both at 500', async () => {
    await at(402, 1)
    await render(face(true))
    expect(flat('tile-main')).toMatchObject({ height: 24, left: 8, top: 8, backgroundColor: COLOR.lightFill })
    expect(flat('tile-blur-note')).toMatchObject({ height: 24, left: 8, bottom: 8, gap: 8, backgroundColor: COLOR.surface })
    expect(words('Main')).toMatchObject({ color: COLOR.ink, fontFamily: FONT_FAMILY.brand[500] })
    expect(words('Blurred for others').fontFamily).toBe(FONT_FAMILY.brand[500])
  })

  it('the × is a disc with no edge of its own', async () => {
    await render(face())
    const disc = StyleSheet.flatten(screen.getByLabelText('Remove photo 1').props.style)
    expect(disc).toMatchObject({ width: 28, height: 28, backgroundColor: COLOR.scrim })
    expect(disc.borderWidth).toBeUndefined()
  })

  it('an empty slot is a solid tile, never a dashed outline', async () => {
    await render(<AddFace onPress={jest.fn()} disabled={false} busy={false} label="Add photo" />)
    const slot = StyleSheet.flatten(screen.getByLabelText('Add photo').props.style)
    expect(slot).toMatchObject({ borderRadius: 16, backgroundColor: COLOR.surface })
    expect(slot.borderStyle).toBeUndefined()
    expect(slot.borderWidth).toBeUndefined()
  })
})
