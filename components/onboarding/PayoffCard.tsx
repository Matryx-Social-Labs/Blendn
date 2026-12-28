import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'

import { Title } from '../ds/Title'
import { font, useBoldText } from '../ds/shared'
import { OptimizedImage } from '../OptimizedImage'
import { COLOR, RADIUS, SPACE } from '../../lib/design/tokens'

/**
 * The payoff's card (mock-up 27): the person as a card, their photo and first name. Without a photo, their initial, large:
 * never a creature (owner: no creature glyphs on onboarding), never a placeholder name.
 *
 * It takes the height the words and the dock leave, and never less than `PICTURE_MIN` over the name: under that the page scrolls.
 */

const PICTURE_MIN = 232
/** The one letter, drawn as the picture. */
const INITIAL = 128
const INITIAL_LINE = 160

export function PayoffCard({ first, photo }: { first?: string; photo?: string }) {
  const bold = useBoldText()
  // The photo is asked for at the card's width, as a square: the card is about as tall as it is wide.
  const width = useWindowDimensions().width - SPACE.gutter * 2
  return (
    <View testID="ready-card" accessible accessibilityLabel={first ? `Your card: ${first}` : 'Your card'} style={styles.card}>
      <View style={styles.picture} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {photo ? (
          <View testID="ready-card-photo" style={StyleSheet.absoluteFill}>
            <OptimizedImage source={photo} style={StyleSheet.absoluteFill} width={width} height={width} contentFit="cover" />
          </View>
        ) : first ? (
          // A picture, not words to read: it keeps its size as text grows (the cap alone still grows the line on Android).
          <Text testID="ready-initial" allowFontScaling={false} maxFontSizeMultiplier={1} style={[font('display', bold), styles.initial]}>
            {Array.from(first)[0]}
          </Text>
        ) : null}
      </View>
      {first ? (
        <View style={styles.body}>
          <Title variant="entry" numberOfLines={2} style={styles.name}>
            {first}
          </Title>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLOR.hairline,
    overflow: 'hidden',
    backgroundColor: COLOR.surface,
  },
  picture: { flexGrow: 1, minHeight: PICTURE_MIN, alignItems: 'center', justifyContent: 'center' },
  // design-exception: the letter is the card's picture (mock-up 27), not a text role
  initial: { fontSize: INITIAL, lineHeight: INITIAL_LINE, color: COLOR.textSecondary },
  body: { borderTopWidth: 1, borderTopColor: COLOR.hairline, paddingVertical: SPACE.lg, paddingHorizontal: SPACE.lg + SPACE.xs },
  name: { color: COLOR.textPrimary },
})
