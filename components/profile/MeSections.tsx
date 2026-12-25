import { useRef, useState } from 'react'
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'

import { COLOR, ICON, MAX_FONT_SCALE, RADIUS, SIZE, SPACE } from '../../lib/design/tokens'
import { joinedDate } from '../../lib/meProfile'
import { personFace } from '../../lib/personFace'
import { Avatar } from '../ds/Avatar'
import { Button } from '../ds/Button'
import { Title } from '../ds/Title'
import { CONTROL_FONT_CAP, font, useBoldText, useLargeText } from '../ds/shared'
import ScalePress from '../motion/ScalePress'
import { SkeletonBlock } from '../Skeleton'
import { Icon } from '../ui/Icon'
import type { Rect } from '../ds/chatShared'
import { MEMORY_HEIGHT } from './MemoryTile'

/** Mock-up 05: the round main photo, 88 pt (64 at the accessibility sizes, above the name), and its viewer badge. */
// design-exception: the mock-up's 88 pt photo (64 at large text) and 32 pt badge, between the Avatar steps
export const ME_PHOTO = 88
export const ME_PHOTO_LARGE = 64
const PHOTO_BADGE = 32
const PREVIEW_LABEL = 'See as others do'
/** What a 48 button holds beside its words: its padding, the glyph and the gap after it. */
const ACTION_CHROME = SPACE.lg * 2 + ICON.inline + SPACE.sm
/** The skeleton's blocks, at the final geometry. */
const SKELETON = { name: 28, line: 16, rowLine: 16, row: 64, heading: 28 } as const

/**
 * The top of Me (mock-up 05): your main photo beside your name and age, where you are and since when on one line, then Edit
 * profile and See as others do at half the width each. The name is never cut and never broken inside a word: it wraps to the
 * lines it needs, and a word too wide for the line shrinks (`Title`). At the accessibility sizes the photo sits above the name.
 * The two buttons stack there, and wherever the longer label would not fit its half: on a narrow phone, or with larger text.
 *
 * Edit profile is the screen's one gradient, except while you have no photo: then Add a photo below is.
 * See as others do opens your card as a room reads it (`SeeAsOthersSheet`, the server's own preview).
 */
export function MeIdentity({
  name,
  age,
  location,
  memberSince,
  photo,
  onEdit,
  onPhoto,
  onPreview,
}: {
  name: string
  age?: number | null
  location?: string | null
  memberSince?: string | null
  /** Your main photo; none draws your initial on your disc, and a tap goes to add one. */
  photo?: string | null
  onEdit: () => void
  onPhoto: (from: Rect | null) => void
  /** Opens See as others do. */
  onPreview: () => void
}) {
  const bold = useBoldText()
  const large = useLargeText()
  const joined = joinedDate(memberSince)
  const where = location?.trim()
  const box = useRef<View>(null)
  const [previewLabelWidth, setPreviewLabelWidth] = useState(0)
  const halfWidth = (useWindowDimensions().width - SPACE.gutter * 2 - SPACE.sm) / 2
  const stacked = large || previewLabelWidth + ACTION_CHROME > halfWidth
  const size = large ? ME_PHOTO_LARGE : ME_PHOTO
  const press = () => {
    if (!box.current) return onPhoto(null)
    box.current.measureInWindow((x, y, width, height) => onPhoto({ x, y, width, height }))
  }
  return (
    <View testID="me-identity">
      <View style={large ? styles.stacked : styles.identity}>
        <ScalePress
          testID="me-photo"
          onPress={press}
          haptic={false}
          accessibilityRole="button"
          accessibilityLabel={photo ? 'Your photos' : 'Add a photo'}
          accessibilityHint={photo ? 'Opens your photos' : undefined}
        >
          <View ref={box} collapsable={false}>
            <Avatar testID="me-face" size={size} {...personFace({ named: true, name, photo })} />
            {photo ? (
              <View testID="me-photo-badge" style={styles.photoBadge}>
                <Icon name="images" size={ICON.inline} color={COLOR.textPrimary} />
              </View>
            ) : null}
          </View>
        </ScalePress>
        <View style={styles.text}>
          <Title testID="me-name" accessibilityRole="header" accessibilityLabel={age ? `${name}, ${age}` : name} style={styles.ink}>
            {age ? `${name}, ${age}` : name}
          </Title>
          {where || joined ? (
            <Text testID="me-where" numberOfLines={large ? undefined : 1} maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.muted]}>
              {[where, joined && `Joined ${joined}`].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
        </View>
      </View>
      <View testID="me-actions" style={[styles.actions, stacked && styles.actionsStacked]}>
        <Button kind={photo ? 'primary' : 'secondary'} size="md" icon="pencil" label="Edit profile" pressHaptic={false} onPress={onEdit} testID="me-edit" style={stacked ? undefined : styles.half} />
        <Button kind="secondary" size="md" icon="eye" label={PREVIEW_LABEL} onPress={onPreview} testID="me-preview" style={stacked ? undefined : styles.half} />
        {/* The label as the button sets it, laid out hidden: its width decides whether the pair fits side by side. */}
        {/* In a View that takes no touch: Android gives a tap to a clear Text on top, and this one lies over Edit profile. */}
        <View testID="me-preview-measure-box" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.measure}>
          <Text
            testID="me-preview-measure"
            numberOfLines={1}
            maxFontSizeMultiplier={CONTROL_FONT_CAP}
            onLayout={(e) => setPreviewLabelWidth(e.nativeEvent.layout.width)}
            style={font('control', bold)}
          >
            {PREVIEW_LABEL}
          </Text>
        </View>
      </View>
    </View>
  )
}

/** Me while it loads, at the final geometry (mock-up 05): the photo and lines, the two buttons, the two rows, the first row of nights. */
export function MeSkeleton() {
  return (
    <View accessible testID="me-skeleton" accessibilityLabel="Loading your profile" accessibilityState={{ busy: true }} style={styles.skeleton}>
      <View style={styles.identity}>
        <SkeletonBlock width={ME_PHOTO} height={ME_PHOTO} borderRadius={ME_PHOTO / 2} />
        <View style={styles.skeletonText}>
          <SkeletonBlock width="60%" height={SKELETON.name} borderRadius={RADIUS.thumb} />
          <SkeletonBlock width="80%" height={SKELETON.line} borderRadius={RADIUS.capsule} />
        </View>
      </View>
      <View style={styles.skeletonBlocks}>
        {[0, 1].map((i) => (
          <View key={i} style={styles.half}>
            <SkeletonBlock height={SIZE.control} borderRadius={RADIUS.button} />
          </View>
        ))}
      </View>
      <View style={styles.skeletonRows}>
        {[0, 1].map((i) => (
          <View key={i} style={styles.skeletonRow}>
            <SkeletonBlock width="40%" height={SKELETON.rowLine} borderRadius={RADIUS.capsule} />
          </View>
        ))}
      </View>
      <SkeletonBlock width="40%" height={SKELETON.heading} borderRadius={RADIUS.thumb} />
      <View style={styles.skeletonBlocks}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.half}>
            <SkeletonBlock height={MEMORY_HEIGHT} borderRadius={RADIUS.mediaInCard} />
          </View>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: SPACE.lg },
  stacked: { gap: SPACE.md },
  text: { flex: 1, minWidth: 0 },
  ink: { color: COLOR.textPrimary },
  muted: { color: COLOR.textSecondary, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', gap: SPACE.sm, marginTop: SPACE.lg },
  actionsStacked: { flexDirection: 'column' },
  half: { flex: 1 },
  measure: { position: 'absolute', opacity: 0 },
  photoBadge: {
    position: 'absolute',
    right: -SPACE.xs,
    bottom: -SPACE.xs,
    width: PHOTO_BADGE,
    height: PHOTO_BADGE,
    borderRadius: PHOTO_BADGE / 2,
    backgroundColor: COLOR.surfaceRaised,
    borderWidth: SPACE.xxs,
    borderColor: COLOR.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skeleton: { gap: SPACE.lg },
  skeletonText: { flex: 1, gap: SPACE.sm },
  skeletonBlocks: { flexDirection: 'row', gap: SPACE.sm },
  skeletonRows: { marginTop: -SPACE.sm },
  skeletonRow: { height: SKELETON.row, justifyContent: 'center' },
})
