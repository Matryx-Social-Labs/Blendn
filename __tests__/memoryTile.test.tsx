/*
 * Me › Nights out, a night with no cover (RC drive 3, qa.rc.c): the calendar glyph was centred over the whole tile, so a
 * two-line title brought the day ("THU 22 OCT") up through it. The glyph now sits in the room above the words.
 */
import { render, screen } from '@testing-library/react-native'
import React from 'react'
import { StyleSheet } from 'react-native'

import { MemoryTile, MEMORY_HEIGHT } from '../components/profile/MemoryTile'
import { CONTROL_FONT_CAP } from '../components/ds/shared'
import { FONT_FAMILY, ICON, SPACE, TYPE } from '../lib/design/tokens'

jest.mock('../lib/apiClient', () => ({ apiClient: {} }))
jest.mock('expo-linear-gradient', () => {
  const { View } = jest.requireActual('react-native')
  return { LinearGradient: (props: object) => <View {...props} /> }
})

const hidden = { includeHiddenElements: true }
const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, hidden).props.style)
const tile = (imageUrl: string | null) => (
  <MemoryTile title="QA Scale night 1 at the Hall, a long name" imageUrl={imageUrl} when="Thu 22 Oct" onPress={jest.fn()} testID="m" />
)

describe('a Nights out tile with no cover', () => {
  it('puts the glyph in the flow above the words, never over them', async () => {
    await render(tile(null))
    const blank = flat('m-blank')
    expect(blank.position).not.toBe('absolute')
    expect(blank.flex).toBe(1)
    const words = flat('m-words')
    expect(words.position).not.toBe('absolute')
    // Before the words in the tile's column: above them.
    const order = JSON.stringify(screen.toJSON())
    expect(order.indexOf('"m-blank"')).toBeLessThan(order.indexOf('"m-words"'))
  })

  it('the words at their tallest (both at the control cap, the day and the title on two lines each) leave room for the glyph, at any text size', async () => {
    await render(tile(null))
    const day = screen.getByText('Thu 22 Oct')
    expect(day.props.maxFontSizeMultiplier).toBe(CONTROL_FONT_CAP)
    // At the largest text the day takes a second line rather than "SUN 29…" (task 01's hold).
    expect(day.props.numberOfLines).toBe(2)
    expect(screen.getByText('QA Scale night 1 at the Hall, a long name').props.maxFontSizeMultiplier).toBe(CONTROL_FONT_CAP)
    expect(screen.getByText('QA Scale night 1 at the Hall, a long name').props.numberOfLines).toBe(2)
    const words = flat('m-words')
    const tallest = (2 * TYPE.caption.lineHeight + 2 * TYPE.meta.lineHeight) * CONTROL_FONT_CAP + (words.gap as number) + (words.paddingBottom as number)
    expect(tallest + ICON.nav + SPACE.sm).toBeLessThanOrEqual(MEMORY_HEIGHT)
  })

  it('is mock-up 05’s tile: 141 tall, the day in Geist Mono capitals 12/16, the title 14/20 at 500, 12 in', async () => {
    await render(tile('https://example.com/a.jpg'))
    expect(MEMORY_HEIGHT).toBe(141)
    expect(StyleSheet.flatten(screen.getByText('Thu 22 Oct').props.style)).toMatchObject({ fontFamily: FONT_FAMILY.mono[500], fontSize: 12, lineHeight: 16, textTransform: 'uppercase' })
    expect(StyleSheet.flatten(screen.getByText('QA Scale night 1 at the Hall, a long name').props.style)).toMatchObject({ fontFamily: FONT_FAMILY.brand[500], fontSize: 14, lineHeight: 20 })
    expect(flat('m-words')).toMatchObject({ paddingHorizontal: 12, paddingBottom: 12 })
  })

  it('a tile with a cover has no glyph', async () => {
    await render(tile('https://example.com/a.jpg'))
    expect(screen.queryByTestId('m-blank', hidden)).toBeNull()
  })
})
