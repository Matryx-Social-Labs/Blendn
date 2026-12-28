import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { SectionHeader } from '../ds/SectionHeader'
import { SkeletonBlock, SkeletonLine } from '../Skeleton'
import { RADIUS, SIZE, SPACE } from '../../lib/design/tokens'

/** The bio's box while it loads: `TextArea`'s least height. */
const BIO_BOX = 160
const CHIP_WIDTH = 96
const CHIPS = 3

/** A section of Edit profile (mock-up 09): a 20 pt heading, 8, and what it holds, on the page itself. */
export function FormSection({ title, children, onLayout, testID }: { title: string; children: ReactNode; onLayout?: (y: number) => void; testID?: string }) {
  return (
    <View testID={testID} style={styles.section} onLayout={onLayout ? (e) => onLayout(e.nativeEvent.layout.y) : undefined}>
      <SectionHeader title={title} />
      {children}
    </View>
  )
}

/** A section's fields while the profile loads, at their final geometry: the label's line, 4, the compact box. */
export function FieldsSkeleton({ fields }: { fields: number }) {
  return (
    <View accessible testID="fields-skeleton" accessibilityLabel="Loading your details" accessibilityState={{ busy: true }} style={styles.fields}>
      {Array.from({ length: fields }, (_, i) => (
        <View key={i} style={styles.compactField}>
          <SkeletonLine width="25%" style={styles.label} />
          <SkeletonBlock height={SIZE.inputCompact} borderRadius={RADIUS.button} />
        </View>
      ))}
    </View>
  )
}

export function BioSkeleton() {
  return (
    <View style={styles.fields}>
      <SkeletonLine width="25%" style={styles.label} />
      <SkeletonBlock height={BIO_BOX} borderRadius={RADIUS.sheet} />
    </View>
  )
}

export function ChipsSkeleton() {
  return (
    <View style={styles.chips}>
      {Array.from({ length: CHIPS }, (_, i) => (
        <SkeletonBlock key={i} width={CHIP_WIDTH} height={SIZE.tag} borderRadius={RADIUS.capsule} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: SPACE.sm },
  fields: { gap: SPACE.sm },
  compactField: { gap: SPACE.xs },
  // The 12 pt line in the label's 20.
  label: { marginVertical: SPACE.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm },
})
