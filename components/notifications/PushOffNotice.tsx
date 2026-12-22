import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'

import { COLOR, ICON, MATERIAL, MAX_FONT_SCALE, SIZE, SPACE, TYPE } from '../../lib/design/tokens'
import { Button } from '../ds/Button'
import { CONTROL_FONT_CAP, font, useAnnounced, useBoldText, useIncreaseContrast, useMinMeasure } from '../ds/shared'
import { Icon } from '../ui/Icon'

/**
 * Pushes cannot reach this phone, and the way to fix it (mock-ups 06 and 08): a row of the page between two lines, not a card.
 * It arrives unasked, so it is announced, after the screen's own title. Past 1.3× Turn on goes under the sentence, and the bell hangs from its first line.
 */
export function PushOffNotice({ text, onTurnOn, busy = false, testID }: { text: string; onTurnOn: () => void; busy?: boolean; testID: string }) {
  const bold = useBoldText()
  const contrast = useIncreaseContrast()
  const { fontScale } = useWindowDimensions()
  const measure = useMinMeasure('meta')
  const under = fontScale > CONTROL_FONT_CAP
  useAnnounced(text, { queue: true })
  return (
    <View testID={testID} style={[styles.row, under && styles.top, contrast && styles.contrast]}>
      <View testID={`${testID}-glyph`} style={[styles.glyph, under && { height: TYPE.meta.lineHeight * Math.min(fontScale, MAX_FONT_SCALE.meta) }]}>
        <Icon name="bell-off" size={ICON.control} color={COLOR.textSecondary} />
      </View>
      <View style={styles.body}>
        <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.text, measure]}>
          {text}
        </Text>
        <View testID={`${testID}-slot`} style={under && styles.under}>
          <Button kind="primary" size="pill" icon="bell" label="Turn on" loading={busy} onPress={onTurnOn} testID={`${testID}-action`} />
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  // The metrics of a flat settings row, which it stands above on 08; both lines are inside the 64.
  row: {
    minHeight: SIZE.rowTall,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    paddingVertical: SPACE.sm,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLOR.divider,
  },
  contrast: { borderColor: MATERIAL.hairlineIncreaseContrast },
  top: { alignItems: 'flex-start' },
  glyph: { marginHorizontal: SPACE.xxs, justifyContent: 'center' },
  body: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACE.md },
  text: { flexGrow: 1, flexShrink: 1, color: COLOR.textSecondary },
  under: { flexBasis: '100%' },
})
