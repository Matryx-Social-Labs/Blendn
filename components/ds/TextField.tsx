import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native'

import { Icon } from '../ui/Icon'
import { COLOR, FONT_FAMILY, ICON, MATERIAL, MAX_FONT_SCALE, RADIUS, SIZE, SPACE } from '../../lib/design/tokens'
import { OPACITY } from '../../lib/theme'
import { monoCaption } from './MonoFamily'
import { CONTROL_FONT_CAP, font, minTarget, useBoldText, useIncreaseContrast, useLargeText } from './shared'

/*
 * One field everywhere (ROUND3 B4, the R3 ruling; D-070, mocks 15 and 09): the solid surface field and its multi-line
 * sibling. Never on glass. The pieces below are shared with <DateField>.
 */

/** TextArea's counter turns amber in the last 40 characters. */
const COUNTER_WARN_AT = 40
const AREA_MIN_HEIGHT = 160

/** Characters as a person (and Postgres `char_length`) counts them: an emoji is one. */
const count = (value: string) => [...value].length

/** One ref callback that keeps the field's own ref and hands the node to the caller's. */
function joinRefs(own: { current: TextInput | null }, theirs?: Ref<TextInput>) {
  return (node: TextInput | null) => {
    own.current = node
    if (typeof theirs === 'function') theirs(node)
    else if (theirs) (theirs as { current: TextInput | null }).current = node
  }
}

/**
 * How a form draws its labels. `mono` is the DS default (Geist Mono, uppercase). `sentence` is the profile editors' (mock 09
 * `.bl-field > span`, D-070): the label as written, the `meta` role (14/20, 400), so a form about a person does not SHOUT
 * ("WHAT ARE YOU OPEN TO?").
 */
export const FieldLabelCase = createContext<'mono' | 'sentence'>('mono')

/** The label above a field: Geist Mono, uppercase, textSecondary (white under Increase Contrast), 4 pt in like the field's text (`inputs.js textField`). In sentence case (`FieldLabelCase`) it is flush with the field. */
export function FieldLabel({ text, bold, contrast }: { text: string; bold: boolean; contrast: boolean }) {
  const sentence = useContext(FieldLabelCase) === 'sentence'
  // A field's name grows to its role's cap (MAX_FONT_SCALE.label): uncapped, EMAIL drew at 3.1x over a 1.3x input (RC drive 2 D-8).
  return (
    <Text
      maxFontSizeMultiplier={MAX_FONT_SCALE.label}
      style={[sentence ? font('meta', bold) : font('label', bold), styles.label, sentence && styles.flush, { color: contrast ? COLOR.textPrimary : COLOR.textSecondary }]}
    >
      {text}
    </Text>
  )
}

/**
 * A field's label and its counter (DS-07), one header for TextArea, ChipSet and the photo grid. Side by side, they keep a
 * gap, the label shrinks and wraps, and the row wraps before the counter is pushed off the edge; at the accessibility
 * sizes the counter goes under the label, at its end ("A LINE ABOUT THE CREW 0/14" clipped at AX XXXL, RC drive 5 D-3;
 * "LANGUAGES YOU SPEAK0 of 5", D-M6; "PHOTOS1 of 6", D-M7). A string label is drawn as the FieldLabel; a node as given
 * (it brings its own `flexShrink`).
 *
 * Counters: "n of max" for things picked, "n/max" for characters.
 */
export function FieldHeader({ label, counter, testID }: { label?: ReactNode; counter?: ReactNode; testID?: string }) {
  const bold = useBoldText()
  const contrast = useIncreaseContrast()
  const large = useLargeText()
  return (
    <View testID={testID} style={[styles.labelRow, large ? styles.stacked : styles.spread]}>
      {typeof label === 'string' ? <FieldLabel text={label} bold={bold} contrast={contrast} /> : (label ?? <View />)}
      {/* Stacked, the label keeps the start like every other field's and only the counter goes to the end (rc7 D6). */}
      {large && counter ? <View style={styles.counterEnd}>{counter}</View> : counter}
    </View>
  )
}

/**
 * The one error sentence, with its glyph, and the hint, under the field. An
 * error is assertive (§14): spoken as it arrives, queued behind another when
 * a form refuses several at once (iOS), a live region on Android.
 */
export function FieldNotes({ error, hint, bold }: { error?: string; hint?: string; bold: boolean }) {
  useEffect(() => {
    if (error && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibilityWithOptions(error, { queue: true })
  }, [error])
  return (
    <>
      {error ? (
        <View style={styles.note}>
          <Icon name="circle-alert" size={ICON.inline} color={COLOR.destructive} />
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} accessibilityLiveRegion="assertive" style={[font('meta', bold), styles.noteText, { color: COLOR.destructive }]}>
            {error}
          </Text>
        </View>
      ) : null}
      {hint ? <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.hint]}>{hint}</Text> : null}
    </>
  )
}

/**
 * The field's edge, drawn over it so a focus change never moves the text: a 1 pt
 * 10% hairline at rest (mocks 15, 09; 50% under Increase Contrast), a 2 pt white ring while
 * focused, destructive while in error, until the value changes.
 */
/**
 * A field's edge (D-070, decided per advisor): 10% at rest, mock 22's 16% at focus with the orange caret (`FIELD_CARET`).
 * The error keeps its own colour. Increase Contrast: 50% at rest and the 2 pt white ring at focus, so focus still stands out.
 */
export function FieldBorder({ focused, error, contrast, radius, testID }: { focused: boolean; error: boolean; contrast: boolean; radius: number; testID?: string }) {
  const ring = focused && (contrast || error)
  const color = error ? COLOR.destructive : focused ? (contrast ? COLOR.focusRing : COLOR.hairlineStrong) : contrast ? MATERIAL.hairlineIncreaseContrast : COLOR.hairline
  return (
    <View
      testID={testID}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: ring ? SPACE.xxs : 1, borderColor: color }]}
    />
  )
}

/** The caret and the selection handles (mock 22 `.bl-ob1-input i`): the brand orange. */
export const FIELD_CARET = { selectionColor: COLOR.brandOrange, cursorColor: COLOR.brandOrange } as const

/**
 * The field's named sizes (D-070, decided per advisor): one size cannot match the mock-ups within ±1 pt. `compact`: mock 09
 * (edit profile), 52 pt, the value 16/400. `regular`: mock 15 (new crew), 56 pt, 17/400. `large`: mock 22 (your name), 64 pt,
 * 24/500, 20 in.
 */
export type FieldSize = 'compact' | 'regular' | 'large'
const FIELD_SIZE = {
  compact: { height: SIZE.inputCompact, role: 'body', pad: SPACE.lg },
  regular: { height: SIZE.input, role: 'lede', pad: SPACE.lg },
  large: { height: SIZE.inputLarge, role: 'entry', pad: SPACE.lg + SPACE.xs },
} as const

/** Focus as the TextInput reports it, chained to the caller's own handlers. */
function useFocus({ onFocus, onBlur }: Pick<TextInputProps, 'onFocus' | 'onBlur'>) {
  const [focused, setFocused] = useState(false)
  return {
    focused,
    onFocus: ((e) => {
      setFocused(true)
      onFocus?.(e)
    }) as TextInputProps['onFocus'],
    onBlur: ((e) => {
      setFocused(false)
      onBlur?.(e)
    }) as TextInputProps['onBlur'],
  }
}

type FieldProps = Omit<
  TextInputProps,
  'style' | 'editable' | 'secureTextEntry' | 'placeholderTextColor' | 'maxLength' | 'multiline' | 'accessibilityLabel' | 'accessibilityHint'
> & {
  value: string
  onChangeText: (text: string) => void
  /** Geist Mono, above the field. Also its name for a screen reader (else the placeholder). */
  label?: string
  /** One sentence. The ring stays until the value changes; `H.error` is the submit button's (its `refused`), once. */
  error?: string
  hint?: string
  disabled?: boolean
  /** A counter (`n/max`). Never enforced by truncation: the Save button refuses instead. */
  limit?: number
  /** The design gallery only: draws focus with no keyboard. */
  previewState?: 'focused'
  /** The text input itself, for a form that moves focus from one field to the next. */
  inputRef?: Ref<TextInput>
  testID?: string
}

/** What a screen reader hears after the label and value: the error, the count, the hint. */
const spokenHint = (error?: string, value?: string, limit?: number, hint?: string, measure: (v: string) => number = count) =>
  [error, limit ? `${measure(value ?? '')} of ${limit} characters` : undefined, hint].filter(Boolean).join('. ') || undefined

/**
 * The text field (D-070, mock 15 `.bl-field`): 56 pt, radius 16, the surface under a 1 pt hairline, 16 in, the value at
 * 17/400 (the `lede` role) and a tertiary Satoshi counter; the label above in Geist Mono, one error sentence below. `secure` draws dots in Geist Mono with an eye that is its own 44 pt
 * button ("Show password").
 *
 * No haptic on focus or typing. No pressed state on either platform: a field
 * focuses, it isn't pressed. The value caps at 1.3× inside the fixed height;
 * the label, hint and error scale freely. Increase Contrast lifts the border
 * to 50% and the label to white; Reduce Transparency changes nothing (it is
 * solid); there is no motion to reduce (the #20 shake is the submit button's).
 */
export function TextField({
  label,
  value,
  onChangeText,
  error,
  hint,
  disabled = false,
  limit,
  measure = count,
  secure = false,
  defaultRevealed = false,
  labelAside,
  size = 'regular',
  previewState,
  inputRef,
  testID,
  onFocus,
  onBlur,
  ...rest
}: FieldProps & {
  /** The field's height and value type (`FieldSize`); `regular` by default. */
  size?: FieldSize
  /** How the limit counts, when the server's rule is not characters: `(v) => v.length` for a zod `max()` (UTF-16 units). */
  measure?: (value: string) => number
  /** A password: dots, and the eye. */
  secure?: boolean
  /** Start with the password shown (the eye "on"). */
  defaultRevealed?: boolean
  /** An action at the end of the label row, the field's own (Flow 1c: "Forgot password?" on Password). */
  labelAside?: ReactNode
}) {
  const bold = useBoldText()
  const contrast = useIncreaseContrast()
  const focus = useFocus({ onFocus, onBlur })
  const input = useRef<TextInput>(null)
  const [revealed, setRevealed] = useState(defaultRevealed)
  /*
   * A masked field is Geist Mono whether or not it holds anything, and draws its placeholder itself, in Satoshi (r7 H3).
   * The native field used to switch family with the value (Mono for dots, Satoshi empty) and draw the placeholder in
   * whatever font it was left with: after iOS's Strong Password sheet filled it and was dismissed, that was Courier.
   * Now nothing about the native field changes as the sheet fills and empties it, and it draws no placeholder at all.
   */
  const masked = secure && !revealed
  const ownPlaceholder = secure && !value && rest.placeholder ? rest.placeholder : null
  const atRest = !secure && !!value && !focus.focused && previewState !== 'focused'
  const [counterWidth, setCounterWidth] = useState(0)
  // The overlay stops where the input does: before the counter and its gap.
  const box = FIELD_SIZE[size]
  const restRight = box.pad + (limit !== undefined ? counterWidth + SPACE.md : 0)
  const eye = minTarget()

  return (
    // Off because of what it was given: the box is dimmed, the sentence that says so is not.
    <View testID={testID} style={[styles.field, disabled && !error && { opacity: OPACITY.disabled }]}>
      {label && labelAside ? (
        // An action at the row's end (Flow 1c: "Forgot password?"): FieldHeader's spread, stacked at the accessibility sizes.
        <FieldHeader label={label} counter={labelAside} testID={testID && `${testID}-label-row`} />
      ) : label ? (
        <View testID={testID && `${testID}-label-row`} style={styles.labelRow}><FieldLabel text={label} bold={bold} contrast={contrast} /></View>
      ) : null}
      {/* The whole capsule is the target: a tap on its padding focuses the text. */}
      <Pressable
        testID={testID && `${testID}-box`}
        accessible={false} importantForAccessibility="no"
        onPress={() => input.current?.focus()}
        disabled={disabled}
        style={[styles.box, { height: box.height, paddingHorizontal: box.pad }, secure && { paddingRight: eye + SPACE.sm }, label && size === 'compact' ? styles.nearLabel : null, disabled && error ? { opacity: OPACITY.disabled } : null]}
      >
        <TextInput
          {...rest}
          placeholder={secure ? undefined : rest.placeholder}
          ref={joinRefs(input, inputRef)}
          testID={testID && `${testID}-input`}
          value={value}
          onChangeText={onChangeText}
          onFocus={focus.onFocus}
          onBlur={focus.onBlur}
          editable={!disabled}
          secureTextEntry={masked}
          placeholderTextColor={COLOR.textTertiary}
          {...FIELD_CARET}
          maxFontSizeMultiplier={CONTROL_FONT_CAP}
          accessibilityLabel={label ?? rest.placeholder}
          accessibilityHint={spokenHint(error, value, limit, hint, measure)}
          accessibilityState={{ disabled }}
          style={[masked ? font(box.role, bold, FONT_FAMILY.mono[500]) : font(box.role, bold), styles.input, styles.line, Platform.OS === 'ios' && styles.naturalLine, masked && styles.dots, atRest && styles.under]}
        />
        {atRest ? (
          // At rest a long value ends in an ellipsis (Me + settings A 03: the job title was cut at a word); focused, the input draws it.
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.placeholder, { paddingLeft: box.pad, right: restRight }]}>
            <Text
              testID={testID && `${testID}-rest`}
              accessibilityElementsHidden
              importantForAccessibility="no"
              numberOfLines={1}
              ellipsizeMode="tail"
              maxFontSizeMultiplier={CONTROL_FONT_CAP}
              style={[font(box.role, bold), { color: COLOR.textPrimary }]}
            >
              {value}
            </Text>
          </View>
        ) : null}
        {ownPlaceholder ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.placeholder, { paddingLeft: box.pad, paddingRight: eye + SPACE.sm }]}>
            <Text
              accessibilityElementsHidden
              importantForAccessibility="no"
              numberOfLines={1}
              maxFontSizeMultiplier={CONTROL_FONT_CAP}
              style={[font(box.role, bold), { color: COLOR.textTertiary }]}
            >
              {ownPlaceholder}
            </Text>
          </View>
        ) : null}
        {limit !== undefined ? (
          <Text
            accessibilityElementsHidden
            importantForAccessibility="no"
            onLayout={(e) => setCounterWidth(e.nativeEvent.layout.width)}
            style={[font('note', bold), styles.tabular, { color: error ? COLOR.destructive : COLOR.textTertiary }]}
            maxFontSizeMultiplier={CONTROL_FONT_CAP}
          >
            {`${measure(value)}/${limit}`}
          </Text>
        ) : null}
        {secure ? (
          <Pressable
            onPress={() => setRevealed((r) => !r)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            style={[styles.eye, { width: eye, height: eye, top: (box.height - eye) / 2, right: (box.height - eye) / 2 }]}
          >
            <Icon name={revealed ? 'eye-off' : 'eye'} size={ICON.control} color={COLOR.textSecondary} />
          </Pressable>
        ) : null}
        <FieldBorder
          testID={testID && `${testID}-border`}
          focused={focus.focused || previewState === 'focused'}
          error={!!error}
          contrast={contrast}
          radius={RADIUS.button}
        />
      </Pressable>
      <FieldNotes error={error} hint={hint} bold={bold} />
    </View>
  )
}

/**
 * The multi-line sibling (guidelines/components/TextArea.html): radius 24, a
 * 160 pt minimum (`minHeight` for a one-liner such as a crew's line), and the
 * counter in the label row in Geist Mono, amber in the last 40 characters.
 * Nothing buzzes near the cap; the amber is the signal. It grows with its
 * text, so its text stops at the body role's cap and wraps (no one-line control cap).
 */
export function TextArea({
  label,
  value,
  onChangeText,
  error,
  hint,
  disabled = false,
  limit,
  measure = count,
  minHeight = AREA_MIN_HEIGHT,
  previewState,
  inputRef,
  testID,
  onFocus,
  onBlur,
  ...rest
}: FieldProps & {
  minHeight?: number
  /** How the limit counts, when the server's rule is not characters: `(v) => v.length` for a zod `max()` (UTF-16 units). */
  measure?: (value: string) => number
}) {
  const bold = useBoldText()
  const contrast = useIncreaseContrast()
  const focus = useFocus({ onFocus, onBlur })
  const input = useRef<TextInput>(null)
  const near = limit !== undefined && limit - measure(value) < COUNTER_WARN_AT
  const over = limit !== undefined && measure(value) > limit

  let counter: ReactNode = null
  if (limit !== undefined) {
    counter = (
      <Text accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={CONTROL_FONT_CAP} style={[monoCaption(bold), { color: over ? COLOR.destructive : near ? COLOR.warning : COLOR.textTertiary }]}>
        {`${measure(value)}/${limit}`}
      </Text>
    )
  }

  return (
    <View testID={testID} style={[styles.field, disabled && { opacity: OPACITY.disabled }]}>
      {label || counter ? <FieldHeader label={label} counter={counter} testID={testID && `${testID}-label-row`} /> : null}
      <Pressable testID={testID && `${testID}-box`} accessible={false} importantForAccessibility="no" onPress={() => input.current?.focus()} disabled={disabled} style={[styles.area, { minHeight }]}>
        <TextInput
          {...rest}
          ref={joinRefs(input, inputRef)}
          testID={testID && `${testID}-input`}
          multiline
          value={value}
          onChangeText={onChangeText}
          onFocus={focus.onFocus}
          onBlur={focus.onBlur}
          editable={!disabled}
          placeholderTextColor={COLOR.textTertiary}
          {...FIELD_CARET}
          textAlignVertical="top"
          // Reading text in a box that grows with it: the body role's cap, not the one-line control cap (RC drive 3 D-B).
          maxFontSizeMultiplier={MAX_FONT_SCALE.body}
          accessibilityLabel={label ?? rest.placeholder}
          accessibilityHint={spokenHint(error, value, limit, hint, measure)}
          accessibilityState={{ disabled }}
          style={[font('body', bold), styles.input, styles.grow]}
        />
        <FieldBorder
          testID={testID && `${testID}-border`}
          focused={focus.focused || previewState === 'focused'}
          error={!!error}
          contrast={contrast}
          radius={RADIUS.sheet}
        />
      </Pressable>
      <FieldNotes error={error} hint={hint} bold={bold} />
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: SPACE.sm },
  label: { paddingLeft: SPACE.xs, flexShrink: 1 },
  // Mocks 09, 22, 24: a sentence-case label starts where its field starts.
  flush: { paddingLeft: 0 },
  /** The counter under the label, at its end, as the field's own counter sits. */
  stacked: { gap: SPACE.xxs },
  counterEnd: { alignSelf: 'flex-end' },
  labelRow: { paddingRight: SPACE.xs },
  spread: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: SPACE.sm },
  box: {
    height: SIZE.input,
    borderRadius: RADIUS.button,
    backgroundColor: COLOR.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    paddingHorizontal: SPACE.lg,
  },
  // Mock 09: a compact field's label sits 4 over it, not the field's 8 (22 and 24 draw 8). The notes under it keep the 8.
  nearLabel: { marginTop: SPACE.xs - SPACE.sm },
  tabular: { fontVariant: ['tabular-nums'] },
  input: { color: COLOR.textPrimary, padding: 0 },
  line: { flex: 1 },
  /** iOS: React Native centres text in its line height only for `<Text>`; here it pushed the value 5 pt down and cut its tails (01b item 28). */
  naturalLine: { lineHeight: undefined },
  /** Grows from its content (basis auto) past the minimum; `flex: 1` would pin it at the minimum. */
  grow: { flexGrow: 1 },
  dots: { letterSpacing: SPACE.xxs },
  /** The input's own text under the at-rest overlay: still there to select and to read, never drawn twice. */
  under: { color: 'transparent' },
  /** A masked field's own placeholder, where the native one would sit: the box's left padding, centred in its height. */
  placeholder: { justifyContent: 'center', paddingLeft: SPACE.lg },
  eye: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  area: {
    borderRadius: RADIUS.sheet,
    backgroundColor: COLOR.surface,
    paddingVertical: SPACE.lg,
    paddingHorizontal: SPACE.xl,
  },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.sm, paddingLeft: SPACE.xs },
  noteText: { flex: 1 },
  hint: { color: COLOR.textTertiary, paddingLeft: SPACE.xs },
})
