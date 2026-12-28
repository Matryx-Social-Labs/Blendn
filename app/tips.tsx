import { router } from 'expo-router'
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { font, HueProvider, useBoldText } from '../components/ds/shared'
import { drawnSize } from '../components/ds/Title'
import { TopBar } from '../components/ds/TopBar'
import { COACH_TIPS, TIP_NIGHT } from '../lib/coachMarks'
import { COLOR, FONT_FAMILY, MAX_FONT_SCALE, SPACE, TYPE } from '../lib/design/tokens'
import { useTopBarOverlay } from '../lib/useTopBarState'

const INTRO = 'Each tip shows once, the first time it applies. They’re all here to read again.'
/** The rail (mock-up 21): an 8 pt dot per moment, a line from 6 under it to 2 above the next stop, the text 28 in. */
const DOT = SPACE.sm
const LINE_GAP = 6
const TEXT_IN = 28
/** The mock-up sets a moment's name on a 20 line; the role's is 28, so it is drawn 4 higher, and 4 less under it. */
const NAME_LIFT = (TYPE.heading.lineHeight - TYPE.heading.fontSize) / 2

/** "At the door" → "at-the-door", for a stop's testID. */
const slug = (night: string) => night.toLowerCase().replace(/ /g, '-')

/**
 * Settings › Help › Tips (R4-2; mock-up 21): every coach-mark sentence on a rail down the night, one stop per moment (Before
 * you go · At the door · Inside · After), where and when as one quiet line under each. Reading only: nothing here replays a
 * tip, and a tip does nothing when pressed.
 */
function TipsContent() {
  const bold = useBoldText()
  const insets = useSafeAreaInsets()
  const bar = useTopBarOverlay()
  const { fontScale } = useWindowDimensions()
  // The dot's centre is the first line's, at any text size.
  const dotTop = (drawnSize(TYPE.heading.fontSize, fontScale, MAX_FONT_SCALE.heading) * TYPE.heading.lineHeight) / TYPE.heading.fontSize / 2 - NAME_LIFT - DOT / 2
  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: bar.contentTop + SPACE.xxs, paddingBottom: insets.bottom + SPACE.xl }]}
        scrollIndicatorInsets={{ top: bar.indicatorTop }}
        showsVerticalScrollIndicator={false}
        testID="tips-scroll"
        {...bar.scrollProps}
      >
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE.body} style={[font('control', bold, FONT_FAMILY.brand[400]), styles.intro]}>{INTRO}</Text>
        {TIP_NIGHT.map((night, i) => {
          const id = `tips-${slug(night)}`
          return (
            <View key={night} testID={id} style={[styles.stop, i === TIP_NIGHT.length - 1 && styles.last]}>
              <View testID={`${id}-dot`} style={[styles.dot, { top: dotTop }]} />
              <View testID={`${id}-line`} style={[styles.line, { top: dotTop + DOT + LINE_GAP }]} />
              <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE.heading} style={[font('heading', bold), styles.name]}>
                {night}
              </Text>
              {/* Plain text: a tip is read, never pressed, so no glyph and no row to ripple. */}
              <View testID={`${id}-card`} style={styles.tips}>
                {COACH_TIPS.filter((tip) => tip.night === night).map((tip) => (
                  <View key={tip.id}>
                    <Text maxFontSizeMultiplier={MAX_FONT_SCALE.body} style={[font('body', bold), styles.text]}>{tip.text}</Text>
                    <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('note', bold), styles.when]}>{`${tip.screen} · ${tip.when}`}</Text>
                  </View>
                ))}
              </View>
            </View>
          )
        })}
      </ScrollView>
      <View style={bar.barPin} onLayout={bar.onBarLayout} pointerEvents="box-none">
        <TopBar title="Tips" state={bar.state} onBack={() => router.back()} testID="tips-top" />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  content: { paddingHorizontal: SPACE.gutter },
  intro: { color: COLOR.textSecondary, marginBottom: SPACE.xxl },
  stop: { paddingLeft: TEXT_IN, paddingBottom: SPACE.xxl },
  last: { paddingBottom: 0 },
  dot: { position: 'absolute', left: 0, width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: COLOR.textPrimary },
  line: { position: 'absolute', left: (DOT - 1) / 2, bottom: SPACE.xxs, width: 1, backgroundColor: COLOR.hairlineStrong },
  name: { color: COLOR.textPrimary, marginTop: -NAME_LIFT, marginBottom: SPACE.sm - NAME_LIFT },
  tips: { gap: SPACE.lg },
  // design-exception: mock-up 21 sets a tip at 16/22, between `body` (24) and `control` (20)
  text: { color: COLOR.textPrimary, lineHeight: 22 },
  // The note's 20 line where the mock-up has 16: 2 more above and below its letters, taken back from the gaps.
  when: { color: COLOR.textTertiary, marginTop: SPACE.xxs, marginBottom: -SPACE.xxs },
})

/** Violet world: one hue on this screen (`HueProvider`), as Settings. */
export default function TipsScreen() {
  return (
    <HueProvider value="violet">
      <TipsContent />
    </HueProvider>
  )
}
