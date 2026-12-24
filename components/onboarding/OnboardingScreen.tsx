import { ReactNode, type Ref } from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { KeyboardPage } from './KeyboardPage'
import { SegmentedProgress } from './SegmentedProgress'
import { Button } from '../ds/Button'
import { IconButton } from '../ds/IconButton'
import { font, useBoldText } from '../ds/shared'
import { FieldLabelCase } from '../ds/TextField'
import { barTop } from '../../lib/barGeometry'
import { COLOR, MAX_FONT_SCALE, SIZE, SPACE } from '../../lib/design/tokens'
import { H } from '../../lib/haptics'
import { useKeyboardShown } from '../../lib/keyboard'
import { ONBOARDING_STEPS, stepIndex, type OnboardingStep } from '../../lib/onboarding'

/**
 * The frame every onboarding screen sits in (mock-ups 22 to 27, D-070).
 *
 * Every step shares a header, a scrolling middle and a pinned dock, and the only things that differ are the headline, the
 * fields and the label on the button. Written once here rather than per screen: the parts that are easy to get subtly
 * different across files (the safe-area maths, the keyboard behaviour, the progress arithmetic) are exactly the parts
 * nobody notices are inconsistent until a device shows it.
 *
 * Flat ink: a bare back, five segments under it (said as "Step n of 5"), one question per screen, and the gradient primary
 * with a grey text button under it, on the page itself.
 */

interface Props {
  /** Drives the progress bar. */
  step: OnboardingStep
  title: string
  /** For a step that asks its next question in place: where it sends a screen reader (`useFocusWhen`). */
  titleRef?: Ref<Text>
  /** Above the question: the payoff's own card. It takes the height the words and the dock leave. */
  hero?: ReactNode
  /** A short line over the primary that stays in reach while the body scrolls: details' "3 picked". */
  dockCaption?: string
  subtitle?: string
  /**
   * The form body. The payoff has none: its card is the `hero`.
   *
   * The page follows the focused field by itself (`KeyboardPage`): a text field needs nothing spread onto it.
   */
  children?: ReactNode
  /** The body is a picture that takes the page down to the dock (the photo step's place, the map); it still scrolls if it must. */
  fill?: boolean

  ctaLabel: string
  onContinue: () => void
  ctaDisabled?: boolean
  /**
   * A press on the primary while it is off: the screen says why (a sentence under the field) rather than leave a dead button.
   * A disabled button takes no press, so the press is taken by the wrapper around it.
   */
  onCtaDisabledPress?: () => void
  /** The primary refused (motion #20): its shake and the one `H.error`. */
  ctaRefused?: boolean
  /** The error sentence the body ends with: the page brings it clear of the dock (`KeyboardPage`). */
  refusal?: string
  ctaBusy?: boolean

  /** Under the primary: "Maybe later", "Skip". */
  secondaryLabel?: string
  onSecondary?: () => void

  onBack?: () => void

  /** A quiet way out in the header's top-right, kept out of the primary column (step 1's "Not you?", Flow 2). */
  headerAction?: { label: string; accessibilityLabel: string; onPress: () => void }
}

/** The questions, without the payoff. */
const QUESTIONS = ONBOARDING_STEPS.length - 1

/** The back's glyph sits on the gutter: its 44 (48) box starts this far outside it. */
const BACK_OUTSET = SPACE.md

export function OnboardingScreen({
  step,
  title,
  titleRef,
  hero,
  dockCaption,
  subtitle,
  children,
  fill = false,
  ctaLabel,
  onContinue,
  ctaDisabled,
  onCtaDisabledPress,
  ctaRefused,
  refusal,
  ctaBusy,
  secondaryLabel,
  onSecondary,
  onBack,
  headerAction,
}: Props) {
  const insets = useSafeAreaInsets()
  const bold = useBoldText()
  const keyboardUp = useKeyboardShown()
  const android = Platform.OS === 'android'
  const circle = android ? SIZE.circleButtonAndroid : SIZE.circleButton

  return (
    <View style={styles.root}>
      <View testID="onboarding-header" style={[styles.header, { paddingTop: barTop(insets.top) }]}>
        <View style={[styles.headerRow, { height: circle }]}>
          {onBack ? (
            <View testID="onboarding-back-place" style={styles.back}>
              <IconButton tier="bare" icon={android ? 'arrow-left' : 'chevron-left'} accessibilityLabel="Back" onPress={onBack} testID="onboarding-back" />
            </View>
          ) : null}
          {headerAction ? (
            <View testID="onboarding-header-action-place" style={styles.headerAction}>
              <Button
                label={headerAction.label}
                accessibilityLabel={headerAction.accessibilityLabel}
                kind="tertiary"
                size="raised"
                muted
                onPress={headerAction.onPress}
                testID="onboarding-header-action"
              />
            </View>
          ) : null}
        </View>
      </View>

      {/* The payoff answers nothing, so it draws no segments. */}
      {step !== 'ready' ? (
        <View style={styles.progress}>
          <SegmentedProgress current={stepIndex(step) + 1} total={QUESTIONS} testID="onboarding-progress" />
        </View>
      ) : null}

      <KeyboardPage
        refusal={refusal}
        scrollProps={{
          testID: 'onboarding-scroll',
          contentContainerStyle: [styles.scrollContent, hero ? styles.underHeader : null, hero || fill ? styles.filled : null],
          // A screen with nothing to scroll must not rubber-band: it reads as the screen being broken.
          alwaysBounceVertical: false,
        }}
        dockProps={{ glass: false, keyboardUp, testID: 'onboarding-dock' }}
        dock={
          <>
            {dockCaption ? (
              <Text testID="onboarding-dock-caption" maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.caption]}>
                {dockCaption}
              </Text>
            ) : null}
            {/* A disabled primary takes no press: the wrapper does, so a tap on it can say why it is off. */}
            <Pressable accessible={false} importantForAccessibility="no" disabled={!ctaDisabled || !onCtaDisabledPress} onPress={onCtaDisabledPress} testID="onboarding-primary-frame">
              <Button label={ctaLabel} kind="primary" pressHaptic={H.primary} onPress={onContinue} disabled={ctaDisabled} refused={ctaRefused} loading={ctaBusy} testID="onboarding-primary" />
            </Pressable>
            {/* The way out stays with the button. Off while the primary saves: a Skip during a save navigated twice. */}
            {secondaryLabel && onSecondary ? (
              <Button label={secondaryLabel} kind="tertiary" size="raised" muted onPress={onSecondary} disabled={ctaBusy} testID="onboarding-secondary" />
            ) : null}
          </>
        }
      >
        {hero}
        <View testID="onboarding-headline" style={[styles.headline, hero ? styles.underHero : null]}>
          {/* The display cap is what keeps the longest headline word on one line ("journe / y", "prefer / ences": RC drive 5). */}
          <Text ref={titleRef} testID="onboarding-title" maxFontSizeMultiplier={MAX_FONT_SCALE.display} style={[font('display', bold), styles.title]} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE.body} style={[font('body', bold), styles.subtitle]}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {children ? (
          <FieldLabelCase.Provider value="sentence">
            <View testID="onboarding-body" style={[styles.body, fill && styles.grow]}>
              {children}
            </View>
          </FieldLabelCase.Provider>
        ) : null}
      </KeyboardPage>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLOR.ink },
  header: { paddingHorizontal: SPACE.gutter },
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  back: { marginLeft: -BACK_OUTSET },
  // The button pads its label by 16: taken back, so the label ends on the gutter.
  headerAction: { marginLeft: 'auto', marginRight: -SPACE.lg },
  progress: { paddingHorizontal: SPACE.gutter, paddingTop: SPACE.sm },
  scrollContent: { paddingHorizontal: SPACE.gutter, paddingTop: SPACE.xxl, paddingBottom: SPACE.xxl },
  underHeader: { paddingTop: SPACE.lg },
  filled: { flexGrow: 1, paddingBottom: 0 },
  grow: { flexGrow: 1 },
  headline: { gap: SPACE.md },
  underHero: { marginTop: SPACE.xxl },
  title: { color: COLOR.textPrimary },
  subtitle: { color: COLOR.textSecondary },
  body: { marginTop: SPACE.xl, gap: SPACE.xl },
  // With the dock's own 8, 12 over the primary.
  caption: { color: COLOR.textSecondary, textAlign: 'center', marginBottom: SPACE.xs },
})
