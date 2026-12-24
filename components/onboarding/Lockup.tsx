import { Image, View } from 'react-native'

import { assetAspect } from './authForm'

/*
 * The frame the intro animation lands on: the gradient mark and the white wordmark, generated from its last frame so the still
 * and the animation agree. The wordmark is this asset, never live text (Flow 1's `lockup`), and the whole is decorative.
 */
const LOCKUP = require('../../assets/logo/lockup-hero.png')
// Fallback only: the real ratio comes from the bundler, so re-exporting the art cannot distort the layout.
const LOCKUP_ASPECT = assetAspect(LOCKUP, 674 / 202)
/** On the landing, its one place (mock-up 01). */
const HEIGHT = 40
const SIZE = { height: HEIGHT, width: HEIGHT * LOCKUP_ASPECT }

/**
 * The Blend'n lockup, its width from the file. Hidden from a screen reader: the screen's own words say what it is for, and the
 * name is not what somebody needs read to them here.
 */
export function Lockup({ testID }: { testID?: string }) {
  return (
    <View testID={testID} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image testID={testID && `${testID}-image`} source={LOCKUP} resizeMode="contain" style={SIZE} />
    </View>
  )
}
