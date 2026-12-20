import type { ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated from 'react-native-reanimated'

import { GradientFill } from '../ui/GradientFill'

/** The positive look's rim: the hold's 1.5 pt gradient (board C, `inset: 1.5px`), shared by Button, IconButton and the hold. */
export const LIT_RIM = 1.5

/**
 * Direction C's positive look (buttons board, owner 2026-11-17): the full gradient as a 1.5 pt rim, and inside it the tinted
 * gradient (`GRADIENT.lit`, the brand stops at 46% over surface). Fills its parent, which clips to its own shape; `inset` is
 * the inner shape's (animated) corner, so the tint follows an Android press squaring the pill off. `children` draw inside
 * the tint (the press pour).
 *
 * The hold's two other tracks are the same two layers in solid colours (board `.hold.far`, `.hold.neutral`): `rim` instead
 * of the gradient rim, `ground` instead of the tint.
 */
export function LitFill({
  radius,
  inset,
  rim,
  ground,
  testID,
  children,
}: {
  radius: number
  inset?: StyleProp<ViewStyle>
  rim?: string
  ground?: string
  testID?: string
  children?: ReactNode
}) {
  return (
    <View testID={testID} pointerEvents="none" style={[StyleSheet.absoluteFill, rim ? { backgroundColor: rim } : null]}>
      {rim ? null : <GradientFill style={StyleSheet.absoluteFill} />}
      <Animated.View testID={testID && `${testID}-inset`} style={[styles.inset, { borderRadius: Math.max(radius - LIT_RIM, 0) }, ground ? { backgroundColor: ground } : null, inset]}>
        {ground ? null : <GradientFill gradient="lit" style={StyleSheet.absoluteFill} />}
        {children}
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  inset: { position: 'absolute', top: LIT_RIM, left: LIT_RIM, right: LIT_RIM, bottom: LIT_RIM, overflow: 'hidden' },
})
