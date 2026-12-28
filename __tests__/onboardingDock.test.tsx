/*
 * The docked primary registers its height for the Android snackbar, less the inset the toast adds itself: at rest the dock
 * holds the home-indicator inset, over the keyboard it holds none.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import React from 'react'
import { StyleSheet, Text } from 'react-native'

import { Dock } from '../components/ds/Dock'
import { ToastDockContext } from '../components/toastDock'

let mockBottom = 34
beforeEach(() => {
  mockBottom = 34
})
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: mockBottom, left: 0, right: 0 }) }))

// Any glass or blur says so: a bare dock draws neither (control: the same dock with its bar).
jest.mock('expo-glass-effect', () => {
  const { View: V } = jest.requireActual('react-native')
  return { GlassView: ({ children, ...props }: { children?: React.ReactNode }) => <V {...props}><V testID="glass" />{children}</V>, isGlassEffectAPIAvailable: () => true, isLiquidGlassAvailable: () => true }
})
jest.mock('expo-blur', () => {
  const { View: V } = jest.requireActual('react-native')
  return { BlurView: ({ children, ...props }: { children?: React.ReactNode }) => <V {...props}><V testID="glass" />{children}</V> }
})

const HEIGHT = 200
const draw = async (keyboardUp: boolean) => {
  const register = jest.fn(() => () => {})
  await render(
    <ToastDockContext.Provider value={register}>
      <Dock keyboardUp={keyboardUp} testID="dock">
        <Text>Continue</Text>
      </Dock>
    </ToastDockContext.Provider>
  )
  await act(async () => {
    fireEvent(screen.getByTestId('dock'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: HEIGHT } } })
  })
  return register
}

it('at rest the snackbar stands above the dock less the inset the toast adds', async () => {
  const register = await draw(false)
  expect(register).toHaveBeenLastCalledWith(expect.any(String), HEIGHT - 34)
})

it('with the keyboard up the dock holds no inset, so the whole height is registered', async () => {
  const register = await draw(true)
  expect(register).toHaveBeenLastCalledWith(expect.any(String), HEIGHT)
})

/* 01b item 11: mock-ups 01, 10, 15, 22 to 27 and 32 draw the primary on the page, 40 from the bottom of a phone with a 34 inset. */
describe('the dock with no backing', () => {
  const foot = async (props: Partial<React.ComponentProps<typeof Dock>>) => {
    await render(
      <Dock testID="dock" keyboardUp={false} {...props}>
        <Text>Continue</Text>
      </Dock>
    )
    return StyleSheet.flatten(screen.getByTestId('dock').props.style)
  }

  it.each([
    ['a home indicator (34)', 34, 40],
    ['Android’s gesture bar (24)', 24, 30],
    ['Android’s three buttons (48)', 48, 54],
    ['no inset at all', 0, 24],
  ])('%s: the inset and 6, never under 24', async (_name, inset, expected) => {
    mockBottom = inset
    expect((await foot({ glass: false })).paddingBottom).toBe(expected)
  })

  it('over the keyboard it keeps the 12 every dock keeps', async () => {
    expect((await foot({ glass: false, keyboardUp: true })).paddingBottom).toBe(12)
  })

  it('draws no fill and no corner of its own', async () => {
    const style = await foot({ glass: false })
    expect(style.backgroundColor).toBeUndefined()
    expect(style.borderTopLeftRadius).toBeUndefined()
    expect(screen.queryByTestId('glass')).toBeNull()
  })

  it('control: a dock with its bar keeps the inset and 16, and draws its glass', async () => {
    expect((await foot({})).paddingBottom).toBe(50)
    expect(screen.getAllByTestId('glass').length).toBeGreaterThan(0)
  })
})
