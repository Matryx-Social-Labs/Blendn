import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { Easing, interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'

import { COLOR, EASING, SPRING } from '../../lib/design/tokens'
import { H } from '../../lib/haptics'
import { motionTokens, useReducedMotion } from '../../lib/motion'
import { OPACITY } from '../../lib/theme'
import { focusRing, IC_HAIRLINE, minTarget, useIncreaseContrast } from './shared'

/*
 * One switch on both platforms (mock 07, D-070): a 52 × 32 track, a 24 pt thumb 4 pt in, growing to 28 (2 in) under the
 * finger so its centre stays 16 from either end.
 */
const TRACK = { width: 52, height: 32 } as const
const THUMB = { rest: 24, pressed: 28, insetRest: 4, insetPressed: 2 } as const

/** The thumb's size and its left edge at each end of the track. */
function geometry(pressed: boolean) {
  const size = pressed ? THUMB.pressed : THUMB.rest
  const inset = pressed ? THUMB.insetPressed : THUMB.insetRest
  return { size, x0: inset, x1: TRACK.width - size - inset }
}

const NEVER = ReduceMotion.Never
const COLOUR_EASE = Easing.bezier(...EASING.standard)

export type ToggleProps = {
  value: boolean
  /** Without it the toggle is drawn, not operated: its row (a `SettingsRow`) is the control. */
  onValueChange?: (next: boolean) => void
  /** The row's title: "Event updates". Not needed inside a `SettingsRow`, which is the element. */
  accessibilityLabel?: string
  disabled?: boolean
  /** The finger is down (a `SettingsRow` passes its own press). */
  pressed?: boolean
  /** The design gallery only: draws a transient state with no finger or keyboard. */
  previewState?: 'pressed' | 'focused'
  testID?: string
}

/**
 * The switch (mock 07, D-070: the mock-up wins): on is the light fill under an ink thumb, off is the #3D3838 track under a
 * #B3AEAD thumb, the same on both platforms and in every hue.
 *
 * The thumb travels on `M.snap` and the colours cross-fade; Reduce Motion
 * jumps the thumb and keeps the cross-fade. `H.toggle` as it changes (§10.2,
 * a custom switch). Fixed-size: text never scales it. Increase Contrast
 * outlines the off track at 50% (`IC_HAIRLINE`); the light on track needs no edge.
 *
 * It lives in a `SettingsRow`, which is the one element a screen reader
 * hears; on its own it is a switch named by `accessibilityLabel`.
 *
 * ponytail: the pressed thumb changes size by re-render, not by spring.
 */
export function Toggle({ value, onValueChange, accessibilityLabel, disabled = false, pressed: held = false, previewState, testID }: ToggleProps) {
  const reduceMotion = useReducedMotion()
  const contrast = useIncreaseContrast()
  const [down, setDown] = useState(false)
  const [focused, setFocused] = useState(false)
  const pressed = held || down || previewState === 'pressed'
  const g = geometry(pressed)

  const pos = useSharedValue(value ? 1 : 0)
  const tone = useSharedValue(value ? 1 : 0)
  // The last value asked for, not the thumb mid-flight: a flip back before the first frame still lands.
  const target = useRef(value)
  useEffect(() => {
    if (target.current === value) return
    target.current = value
    const to = value ? 1 : 0
    pos.set(reduceMotion ? to : withSpring(to, { ...SPRING.snap, reduceMotion: NEVER }))
    tone.set(withTiming(to, { duration: motionTokens(reduceMotion).duration.quick, easing: COLOUR_EASE, reduceMotion: NEVER }))
  }, [value, reduceMotion, pos, tone])

  const { x0, x1 } = g
  const thumbStyle = useAnimatedStyle(() => ({ left: x0 + (x1 - x0) * pos.get() }))
  const thumbTone = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(tone.get(), [0, 1], [COLOR.textSecondary, COLOR.ink]) }))
  const toneStyle = useAnimatedStyle(() => ({ opacity: tone.get() }))

  const { width, height } = TRACK
  const round = height / 2
  const slop = Math.ceil((minTarget() - height) / 2)

  return (
    <View style={{ width, height }}>
      <Pressable
        testID={testID}
        onPress={() => {
          if (!onValueChange) return
          H.toggle(!value)
          onValueChange(!value)
        }}
        disabled={disabled}
        // Without a handler it is drawn by its row, which is the one element and the one focus.
        focusable={!!onValueChange}
        hitSlop={{ top: slop, bottom: slop, left: 0, right: 0 }}
        onPressIn={() => setDown(true)}
        onPressOut={() => setDown(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityRole="switch"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ checked: value, disabled }}
        style={[{ width, height }, disabled && { opacity: OPACITY.disabled }]}
      >
        <View
          testID={testID && `${testID}-track`}
          style={[{ width, height, borderRadius: round, backgroundColor: COLOR.switchOffTrack }, contrast && IC_HAIRLINE]}
        />
        <Animated.View
          testID={testID && `${testID}-on`}
          style={[StyleSheet.absoluteFill, { borderRadius: round, backgroundColor: COLOR.lightFill }, toneStyle]}
        />
        <Animated.View
          testID={testID && `${testID}-thumb`}
          style={[
            styles.thumb,
            { width: g.size, height: g.size, top: (height - g.size) / 2, borderRadius: g.size / 2 },
            thumbStyle,
            thumbTone,
          ]}
        />
      </Pressable>
      {focused || previewState === 'focused'
        ? focusRing(round).map((ring, i) => (
            <View key={i} testID={i ? undefined : testID && `${testID}-focus`} pointerEvents="none" style={ring} />
          ))
        : null}
    </View>
  )
}

const styles = StyleSheet.create({
  thumb: { position: 'absolute' },
})
