import { StyleSheet, View } from 'react-native'

import { SkeletonBlock } from '../Skeleton'
import { RADIUS, SPACE, TYPE } from '../../lib/design/tokens'

/** Six rows where the real ones land (mock-up 06): 80 tall, a 48 pt picture, a title's line at 72% and a context's at 40%. */
const ROWS = 6
const ROW_HEIGHT = 80
const PICTURE = 48
const TITLE_LINE = 16
const CONTEXT_LINE = 12

/** Notifications while they load (Flow 9 · 9.2 frame 01): static, announced once as loading. */
export function NotificationsSkeleton() {
  return (
    <View accessible accessibilityLabel="Loading notifications" accessibilityState={{ busy: true }} testID="notifications-skeleton" style={styles.list}>
      {Array.from({ length: ROWS }, (_, i) => (
        <View key={i} testID="notifications-skeleton-row" style={styles.row}>
          <SkeletonBlock width={PICTURE} height={PICTURE} borderRadius={RADIUS.tile} />
          <View style={styles.lines}>
            <SkeletonBlock width="72%" height={TITLE_LINE} borderRadius={RADIUS.thumb} />
            <SkeletonBlock width="40%" height={CONTEXT_LINE} borderRadius={RADIUS.thumb - SPACE.xxs} />
          </View>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  // Under the first section's label: its line and the 16 above it.
  list: { paddingTop: SPACE.lg + TYPE.sectionLabel.lineHeight, paddingHorizontal: SPACE.gutter },
  row: { minHeight: ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: SPACE.lg },
  lines: { flex: 1, gap: SPACE.sm },
})
