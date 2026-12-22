import { StyleSheet, Text, View } from 'react-native'

import { COLOR, FONT_FAMILY, MAX_FONT_SCALE, SPACE } from '../../lib/design/tokens'
import { font, useBoldText } from '../ds/shared'

// design-exception: 15/22 at 400, the mock-ups' text about a person (35, 36: `.bp-about`); `control` is 15/20
const VALUE = { lineHeight: 22 }

/** The quiet word over a fact: 12/16 in `textTertiary`, sentence case (mock-up 36). */
export function FactLabel({ children }: { children: string }) {
  const bold = useBoldText()
  return (
    <Text maxFontSizeMultiplier={MAX_FONT_SCALE.caption} style={[font('caption', bold), styles.label]}>
      {children}
    </Text>
  )
}

/** One fact about a person, the label over the value (mock-up 36): About and Work on See as others do, Work and Education on Me. Read as one. */
export function Fact({ label, value }: { label: string; value: string }) {
  const bold = useBoldText()
  return (
    <View accessible accessibilityLabel={`${label}, ${value}`} style={styles.fact}>
      <FactLabel>{label}</FactLabel>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE.body} style={[font('control', bold, FONT_FAMILY.brand[400]), VALUE, styles.value]}>
        {value}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  fact: { gap: SPACE.xs },
  label: { color: COLOR.textTertiary },
  value: { color: COLOR.textPrimary },
})
