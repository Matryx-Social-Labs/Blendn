import { StyleSheet, View } from 'react-native'

import { useIncreaseContrast } from '../ds/shared'
import { COLOR, MATERIAL, RADIUS, SPACE } from '../../lib/design/tokens'

/**
 * Five segments for five questions (mock-ups 22 to 26): the ones reached are white, the rest a 10% line. Said, not printed:
 * a screen reader hears "Step 2 of 5". No numeric value: both platforms read one as a percentage ("25 percent").
 * Increase Contrast draws the rest at its 50% line.
 */
export function SegmentedProgress({ current, total, testID }: { current: number; total: number; testID?: string }) {
  const rest = useIncreaseContrast() ? MATERIAL.hairlineIncreaseContrast : COLOR.hairline
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${current} of ${total}`}
      style={styles.row}
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          testID={testID && `${testID}-segment-${i}`}
          style={[styles.segment, { backgroundColor: i < current ? COLOR.textPrimary : rest }]}
        />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: SPACE.xs },
  segment: { flex: 1, height: SPACE.xs, borderRadius: RADIUS.capsule },
})
