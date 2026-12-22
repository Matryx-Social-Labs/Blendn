/*
 * <IconButton> (guidelines/components/IconButton.html): the 44 pt / 48 dp
 * circle on the control or media tier, silent for navigation, H.select when it
 * toggles, never faded as a whole (it is glass), and the accessibility matrix.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native'
import * as Reanimated from 'react-native-reanimated'

import { IconButton } from '../components/ds/IconButton'
import { GroundProvider, HueProvider } from '../components/ds/shared'
import { COLOR, MATERIAL, RADIUS, SIZE } from '../lib/design/tokens'
import { H } from '../lib/haptics'
import { OPACITY } from '../lib/theme'
import { isLitControl } from './helpers/lit'

jest.mock('react-native-reanimated', () => ({ ...jest.requireActual('react-native-reanimated'), __esModule: true, useReducedMotion: jest.fn(() => false) }))
jest.mock('expo-glass-effect', () => {
  const { View } = jest.requireActual('react-native')
  return {
    GlassView: (props: object) => <View {...props} testID="glass" />,
    isGlassEffectAPIAvailable: jest.fn(() => true),
    isLiquidGlassAvailable: jest.fn(() => true),
  }
})
jest.mock('expo-blur', () => {
  const { View } = jest.requireActual('react-native')
  return { BlurView: (props: object) => <View testID="blur" {...props} /> }
})
jest.mock('expo-linear-gradient', () => {
  const { View } = jest.requireActual('react-native')
  return { LinearGradient: (props: object) => <View testID="highlight" {...props} /> }
})

const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style)
const on = (os: 'ios' | 'android') => Object.defineProperty(Platform, 'OS', { value: os, configurable: true })

let select: jest.SpyInstance
beforeEach(() => {
  on('ios')
  select = jest.spyOn(H, 'select').mockImplementation(() => {})
})

const draw = (props: Partial<React.ComponentProps<typeof IconButton>> = {}) =>
  render(<IconButton icon="chevron-left" accessibilityLabel="Back" onPress={jest.fn()} testID="i" {...props} />)

describe('<IconButton>', () => {
  // D-070 (mock-ups 11–21, `bl-header`): the circle has no fill, only the 0.10 hairline.
  it('is a 44 pt circle on iOS with no fill, only the hairline ring, a button named by its action', async () => {
    await draw()
    expect(flat('i')).toMatchObject({ width: SIZE.circleButton, height: SIZE.circleButton, borderRadius: RADIUS.circleButton })
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy()
    expect(screen.queryByTestId('glass')).toBeNull()
    expect(flat('i-ring')).toMatchObject({ borderWidth: 1, borderColor: COLOR.hairline, borderRadius: RADIUS.circleButton })
    expect(flat('i-ring').backgroundColor).toBeUndefined()
  })

  it('is a 48 dp circle on Android, the same ring', async () => {
    on('android')
    await draw()
    expect(flat('i')).toMatchObject({ width: SIZE.circleButtonAndroid, borderRadius: RADIUS.circleButtonAndroid })
    expect(screen.queryByTestId('blur')).toBeNull()
    expect(flat('i-ring')).toMatchObject({ borderWidth: 1, borderColor: COLOR.hairline })
  })

  it('Increase Contrast draws the 50% hairline instead of the ring, never both', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await draw()
    await act(async () => {})
    expect(screen.getByTestId('i-contrast')).toBeTruthy()
    expect(screen.queryByTestId('i-ring')).toBeNull()
  })

  it('bare (header mode B): the glyph alone in a 40 pt box, no ring and no glass, its target kept at 44 by slop', async () => {
    await draw({ tier: 'bare', size: 'sm' })
    expect(flat('i')).toMatchObject({ width: SIZE.circleButtonSm, height: SIZE.circleButtonSm })
    expect(screen.queryByTestId('i-ring')).toBeNull()
    expect(screen.queryByTestId('glass')).toBeNull()
    expect(screen.getByTestId('i').props.hitSlop).toEqual({ top: 2, bottom: 2, left: 2, right: 2 })
  })

  it('uses clear glass over a photo (the media tier)', async () => {
    await draw({ tier: 'media' })
    expect(screen.getByTestId('glass').props.glassEffectStyle).toBe('clear')
  })

  it('plays nothing for navigation', async () => {
    const onPress = jest.fn()
    await draw({ onPress })
    await fireEvent.press(screen.getByTestId('i'))
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(select).not.toHaveBeenCalled()
  })

  it('plays H.select when it toggles a selection, and says it is selected', async () => {
    await draw({ icon: 'bookmark', accessibilityLabel: 'Saved', selected: true })
    expect(screen.getByTestId('i').props.accessibilityState).toMatchObject({ selected: true })
    await fireEvent.press(screen.getByTestId('i'))
    expect(select).toHaveBeenCalledTimes(1)
  })

  it('selected is lit as every positive is (buttons board C): the tinted disc inside the gradient rim, a white glyph, in any hue', async () => {
    await render(
      <HueProvider value="rose">
        <IconButton icon="hand" accessibilityLabel="Wave" selected onPress={jest.fn()} testID="i" />
      </HueProvider>
    )
    expect(isLitControl(screen.getByTestId('i'))).toBe(true)
    expect(flat('i-selected-inset')).toMatchObject({ top: 1.5, left: 1.5, right: 1.5, bottom: 1.5 })
    // The glyph is white, and nothing is drawn in the hue (the old disc was its fill, its glyph tone).
    expect(JSON.stringify(screen.getByTestId('i-glyph').children)).toContain(`"stroke":"${COLOR.textPrimary}"`)
    expect(JSON.stringify(screen.toJSON())).not.toContain(COLOR.selectionRoseFill)
    expect(JSON.stringify(screen.toJSON())).not.toContain(COLOR.selectionRoseGlyph)
    // Control: unselected it is glass, not lit.
    await render(<IconButton icon="hand" accessibilityLabel="Wave" selected={false} onPress={jest.fn()} testID="i" />)
    expect(isLitControl(screen.getByTestId('i'))).toBe(false)
  })

  it('over a photo (media) the selected disc stays white with an ink glyph (§4.7): a hue on a photo is not legible', async () => {
    await draw({ icon: 'heart', accessibilityLabel: 'Saved', selected: true, tier: 'media' })
    expect(flat('i-selected').backgroundColor).toBe(COLOR.selectionFill)
  })

  it('with a label it is a pill (going-lifecycle S1, Save): the glyph then the word, as tall as its circles, glass at rest', async () => {
    await draw({ icon: 'bookmark', label: 'Save', accessibilityLabel: 'Save', selected: false, tier: 'media' })
    expect(flat('i')).toMatchObject({ height: SIZE.circleButton, borderRadius: RADIUS.capsule })
    expect(flat('i').width).toBeUndefined()
    expect(screen.getByText('Save')).toBeTruthy()
    // Mock-ups 30 and 31 draw this one's glyph at 18: Button's 16 at `md` (01b item 16) is not its size.
    expect(screen.root!.queryAll((n) => n.type === 'RNSVGSvgView').map((n) => n.props.bbWidth)).toEqual([18])
    expect(screen.getByTestId('glass')).toBeTruthy()
    expect(isLitControl(screen.getByTestId('i'))).toBe(false)
  })

  it('a selected pill is the lit rim even over a photo (a state, direction C), with the glyph filled; never the white disc', async () => {
    await draw({ icon: 'bookmark', label: 'Saved', accessibilityLabel: 'Saved', selected: true, tier: 'media' })
    expect(isLitControl(screen.getByTestId('i'))).toBe(true)
    expect(screen.getByRole('button', { name: 'Saved' }).props.accessibilityState).toMatchObject({ selected: true })
    expect(screen.root!.queryAll((n) => n.props.fill === COLOR.textPrimary && n.props.stroke !== undefined).length).toBeGreaterThan(0)
  })

  it('disabled dims the glyph, never the glass (§5.2 rule 6), and does not press', async () => {
    const onPress = jest.fn()
    await draw({ disabled: true, onPress })
    expect(flat('i').opacity).toBeUndefined()
    expect(flat('i-glyph').opacity).toBe(OPACITY.disabled)
    expect(screen.getByTestId('i').props.accessibilityState).toMatchObject({ disabled: true })
    await fireEvent.press(screen.getByTestId('i'))
    expect(onPress).not.toHaveBeenCalled()
  })

  it('Android press squares the corner off to 12 dp; iOS keeps the circle', async () => {
    on('android')
    await draw()
    await fireEvent(screen.getByTestId('i'), 'pressIn')
    expect(flat('i').borderRadius).toBe(RADIUS.pressedAndroid)
    await fireEvent(screen.getByTestId('i'), 'pressOut')
    expect(flat('i').borderRadius).toBe(RADIUS.circleButtonAndroid)
  })

  it('focused draws the ring', async () => {
    await draw({ previewState: 'focused' })
    expect(screen.getByTestId('i-focus')).toBeTruthy()
  })

  it('Increase Contrast adds the 50% hairline', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await draw()
    await act(async () => {})
    expect(flat('i-contrast').borderColor).toBe(MATERIAL.hairlineIncreaseContrast)
  })
})

describe('the pop (DS #15)', () => {
  const reduceMotion = Reanimated.useReducedMotion as jest.Mock
  const toggle = (selected: boolean) => (
    <IconButton icon="heart" accessibilityLabel="Like" selected={selected} onPress={jest.fn()} testID="i" />
  )

  it('a toggle pops its glyph once when it is switched on, with H.select once', async () => {
    reduceMotion.mockReturnValue(false)
    const spring = jest.spyOn(Reanimated, 'withSpring')
    await render(toggle(false))
    await fireEvent.press(screen.getByTestId('i'))
    await screen.rerender(toggle(true))
    expect(select).toHaveBeenCalledTimes(1)
    expect(spring).toHaveBeenCalledTimes(1)
    spring.mockRestore()
  })

  it('switched off, or mounted on, it plays nothing; and Reduce Motion plays nothing', async () => {
    const spring = jest.spyOn(Reanimated, 'withSpring')
    reduceMotion.mockReturnValue(false)
    await render(toggle(true))
    await screen.rerender(toggle(false))
    expect(spring).not.toHaveBeenCalled()
    reduceMotion.mockReturnValue(true)
    await screen.rerender(toggle(true))
    expect(spring).not.toHaveBeenCalled()
    spring.mockRestore()
  })

  it('a button that is not a toggle never animates', async () => {
    const spring = jest.spyOn(Reanimated, 'withSpring')
    await render(<IconButton icon="heart" accessibilityLabel="Like" testID="i" />)
    expect(spring).not.toHaveBeenCalled()
    spring.mockRestore()
  })
})

describe('on a surface card (C20: the request card’s "…" showed no disc on iOS: control glass over an opaque card)', () => {
  const hidden = { includeHiddenElements: true }

  it.each(['ios', 'android'] as const)('%s: a solid disc in the card’s chip tone, not glass', async (os) => {
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true })
    try {
      await render(
        <GroundProvider value="surface">
          <IconButton icon="ellipsis" accessibilityLabel="More" onPress={jest.fn()} testID="i" />
        </GroundProvider>
      )
      expect(StyleSheet.flatten(screen.getByTestId('i-disc', hidden).props.style).backgroundColor).toBe(COLOR.surfaceSunken)
      expect(screen.queryByTestId('glass', hidden)).toBeNull()
    } finally {
      Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true })
    }
  })

  it.each(['ios', 'android'] as const)('%s: on the solid sheet (D-075) the disc is a raised control, not the sunken tone that vanishes there', async (os) => {
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true })
    try {
      await render(
        <GroundProvider value="sheet">
          <IconButton icon="ellipsis" accessibilityLabel="More" onPress={jest.fn()} testID="i" />
        </GroundProvider>
      )
      const disc = StyleSheet.flatten(screen.getByTestId('i-disc', hidden).props.style).backgroundColor
      // A control on the sheet is raised (mocks 34, 36, 37), so it still shows inside a #242121 block.
      expect(disc).toBe(COLOR.surfaceRaised)
      expect(disc).not.toBe(COLOR.surfaceSunken)
      expect(disc).not.toBe(COLOR.surface)
      expect(screen.queryByTestId('glass', hidden)).toBeNull()
    } finally {
      Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true })
    }
  })

  it('on the page it is the hairline ring; selected on a card it is lit, as before', async () => {
    // Increase Contrast off: an earlier test turned it on, and the answer is cached until this query settles.
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(false)
    await render(<IconButton icon="ellipsis" accessibilityLabel="More" onPress={jest.fn()} testID="i" />)
    expect(screen.queryByTestId('i-disc', hidden)).toBeNull()
    expect(await screen.findByTestId('i-ring', hidden)).toBeTruthy()
    await render(
      <GroundProvider value="surface">
        <IconButton icon="bookmark" accessibilityLabel="Saved" selected onPress={jest.fn()} testID="i" />
      </GroundProvider>
    )
    expect(screen.getByTestId('i-selected', hidden)).toBeTruthy()
    expect(screen.queryByTestId('i-disc', hidden)).toBeNull()
  })
})
