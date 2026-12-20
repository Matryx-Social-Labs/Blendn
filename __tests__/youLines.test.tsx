/*
 * The two lines about you on the map (pulse-map 06): approximate ("Approximate · Use precise", the way to precise) and
 * stale ("Last seen here 25 min ago · updating", over the grey dot).
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, StyleSheet } from 'react-native'
import { makeMutable } from 'react-native-reanimated'

type Props = Record<string, unknown> & { id?: string; children?: React.ReactNode }
jest.mock('@maplibre/maplibre-react-native', () => {
  const { View } = require('react-native')
  return {
    Marker: ({ id, children, lngLat, anchor, offset }: Props) => (
      <View testID={`marker-${id}`} lngLat={lngLat} anchor={anchor} offset={offset}>
        {children}
      </View>
    ),
  }
})

/* eslint-disable import/first */
import { ApproximateLine, StaleCallout } from '../components/home/YouLines'
import { FONT_FAMILY } from '../lib/design/tokens'
/* eslint-enable import/first */

const drawer = { half: 420, full: 120 }

describe('ApproximateLine', () => {
  it('under Bold Text, Use precise steps up with the line beside it, never lighter than it', async () => {
    jest.spyOn(AccessibilityInfo, 'isBoldTextEnabled').mockResolvedValue(true)
    await render(<ApproximateLine visible drawerTop={makeMutable(drawer.half)} drawer={drawer} onPress={jest.fn()} />)
    await waitFor(() => expect(StyleSheet.flatten(screen.getByText('Use precise').props.style).fontFamily).toBe(FONT_FAMILY.brand[700]))
    jest.restoreAllMocks()
  })

  it('says the location is approximate and its tap is the way to precise', async () => {
    const onPress = jest.fn()
    await render(<ApproximateLine visible drawerTop={makeMutable(drawer.half)} drawer={drawer} onPress={onPress} />)
    expect(screen.getByText(/Approximate ·/)).toBeTruthy()
    expect(screen.getByText('Use precise')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Your location is approximate. Use precise' }))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('cannot be tapped or read while the drawer covers the map', async () => {
    await render(<ApproximateLine visible={false} drawerTop={makeMutable(drawer.full)} drawer={drawer} onPress={jest.fn()} />)
    expect(screen.queryByRole('button', { name: 'Your location is approximate. Use precise' })).toBeNull()
  })
})

describe('StaleCallout', () => {
  it('stands over the grey dot with its words', async () => {
    await render(<StaleCallout at={[77.6, 12.97]} text="Last seen here 25 min ago · updating" />)
    expect(screen.getByTestId('marker-you-stale').props.lngLat).toEqual([77.6, 12.97])
    expect(screen.getByText('Last seen here 25 min ago · updating')).toBeTruthy()
  })
})

describe('StaleCallout below', () => {
  it('hangs under the dot instead of over it when told to (an edge marker is over it)', async () => {
    await render(<StaleCallout at={[77.6, 12.97]} text="Last seen here 25 min ago · updating" below />)
    const marker = screen.getByTestId('marker-you-stale')
    expect(marker.props.anchor).toBe('top')
    expect(marker.props.offset[1]).toBeGreaterThan(0)
  })

  it('is over the dot by default (pulse-map 06)', async () => {
    await render(<StaleCallout at={[77.6, 12.97]} text="Last seen here 25 min ago · updating" />)
    const marker = screen.getByTestId('marker-you-stale')
    expect(marker.props.anchor).toBe('bottom')
    expect(marker.props.offset[1]).toBeLessThan(0)
  })
})
