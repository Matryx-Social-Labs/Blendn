import { useState } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated'

import ScalePress from '../motion/ScalePress'
import { Icon } from '../ui/Icon'
import { COLOR, ICON, MATERIAL, PRESS, RADIUS, SIZE, SPACE, SPRING } from '../../lib/design/tokens'
import { H } from '../../lib/haptics'
import { useReducedMotion } from '../../lib/motion'
import { OPACITY } from '../../lib/theme'
import { RollingNumber } from './RollingNumber'
import { type Ground, IC_HAIRLINE, PRESSED_WASH, useGround, useIncreaseContrast } from './shared'

/** The number holds at least two digits' width, so the discs never shift between 9 and 10. */
const NUMBER_MIN_WIDTH = 24
/** `.lstep .stp`: 40 pt discs around a 36 pt number. */
const COMPACT_DISC = 40
const COMPACT_NUMBER = 36
/** A press against a bound pushes the number this far toward that side and lets it back (motion #40). */
const BOUND_NUDGE = SPACE.xs
const NUDGE_SPRING = SPRING.press

type Side = 'minus' | 'plus'

export type StepperProps = {
  /** What is counted, read before the value: "Spaces". */
  label: string
  value: number
  onChange: (next: number) => void
  min?: number
  /** Past ~20 it is a field, not a stepper. */
  max?: number
  /** While posting: 45%, nothing steps. */
  disabled?: boolean
  /** The Lobby compose sheet's `.lstep`: 40 pt discs 4 apart around a 36 pt number, each disc's slop still a 44 target. */
  compact?: boolean
  /** The design gallery only: draws one disc pressed with no finger. */
  previewState?: 'pressed-minus' | 'pressed-plus'
  testID?: string
}

/**
 * A small integer with a floor and a ceiling
 * (guidelines/components/Stepper.html): minus, the number in Geist Mono 20
 * tabular, plus, on 48 pt discs. A disc at its bound dims to 45% and changes
 * nothing; the number never goes red. The digits roll on `M.snap` as it steps, and a
 * press at a bound nudges the number 4 pt toward that side on `M.press` and back
 * (#40); Reduce Motion: the digits swap and nothing nudges.
 *
 * `H.select` per step, none at a bound. iOS presses scale 0.97; Android
 * ripples and squares the disc to 12 dp. One adjustable element for a screen
 * reader ("Spaces, 2"), swiped up and down; the discs are not separate
 * buttons. The number caps at 1.3×; the discs are fixed. Increase Contrast:
 * the 50% hairline on the discs.
 */
/** The discs on their ground: 8% white on glass, a control's raised tier on the solid sheet (D-075), sunken on the page or a card. */
const discFill = (ground: Ground) => (ground === 'glass' ? MATERIAL.fillOnGlass : ground === 'sheet' ? COLOR.surfaceRaised : COLOR.surfaceSunken)

export function Stepper({ label, value, onChange, min = 1, max = 20, disabled = false, compact = false, previewState, testID }: StepperProps) {
  const android = Platform.OS === 'android'
  const contrast = useIncreaseContrast()
  const discColor = discFill(useGround())
  const reduceMotion = useReducedMotion()
  const [down, setDown] = useState<Side | null>(null)
  const nudge = useSharedValue(0)
  const nudged = useAnimatedStyle(() => ({ transform: [{ translateX: nudge.get() }] }))

  const step = (delta: number) => {
    const next = value + delta
    if (disabled) return
    if (next < min || next > max) {
      if (!reduceMotion) nudge.set(withSequence(withSpring(delta * BOUND_NUDGE, NUDGE_SPRING), withSpring(0, NUDGE_SPRING)))
      return
    }
    H.select()
    onChange(next)
  }

  const disc = (side: Side) => {
    const atBound = side === 'minus' ? value <= min : value >= max
    const pressed = down === side || previewState === `pressed-${side}`
    return (
      // Not separate elements for a screen reader: iOS groups them under the adjustable row, Android needs telling.
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={pressed && !android ? styles.pressedIos : null}
      >
        <ScalePress
          testID={testID && `${testID}-${side}`}
          onPress={() => step(side === 'minus' ? -1 : 1)}
          disabled={disabled}
          pressedScale={android ? 1 : PRESS.scale}
          hitSlop={compact ? (SIZE.circleButton - COMPACT_DISC) / 2 : undefined}
          onPressIn={() => android && setDown(side)}
          onPressOut={() => setDown(null)}
          android_ripple={{ color: PRESSED_WASH.android, foreground: true }}
          style={[
            styles.disc,
            compact && styles.discCompact,
            { backgroundColor: discColor },
            android && pressed && { borderRadius: RADIUS.pressedAndroid },
            contrast && IC_HAIRLINE,
            atBound && { opacity: OPACITY.disabled },
          ]}
        >
          {/* Android's live press is the ripple; the wash stands in for it only in the gallery. */}
          {android && previewState === `pressed-${side}` ? <View style={[StyleSheet.absoluteFill, styles.wash]} /> : null}
          <Icon name={side} size={ICON.control} color={COLOR.textPrimary} />
        </ScalePress>
      </View>
    )
  }

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: String(value) }}
      accessibilityState={{ disabled }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => step(nativeEvent.actionName === 'increment' ? 1 : -1)}
      style={[styles.row, compact && styles.rowCompact, disabled && { opacity: OPACITY.disabled }]}
    >
      {disc('minus')}
      <Animated.View style={[styles.number, compact && styles.numberCompact, nudged]}>
        <RollingNumber value={value} role="stepper" testID={testID && `${testID}-number`} />
      </Animated.View>
      {disc('plus')}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
  pressedIos: { transform: [{ scale: PRESS.scale }] },
  disc: {
    width: SIZE.control,
    height: SIZE.control,
    borderRadius: RADIUS.capsule,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCompact: { gap: SPACE.xs },
  discCompact: { width: COMPACT_DISC, height: COMPACT_DISC },
  numberCompact: { width: COMPACT_NUMBER },
  wash: { backgroundColor: PRESSED_WASH.android },
  number: { minWidth: NUMBER_MIN_WIDTH, alignItems: 'center' },
})
