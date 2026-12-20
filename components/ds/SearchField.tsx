import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { AccessibilityInfo, Platform, Pressable, StyleSheet, TextInput, type TextInputProps } from 'react-native'

import { Icon } from '../ui/Icon'
import { COLOR, ICON, RADIUS, SIZE, SPACE } from '../../lib/design/tokens'
import { SEARCH_MAX } from '../../lib/searchTerm'
import { OPACITY } from '../../lib/theme'
import { Spinner } from './Loader'
import { FieldBorder } from './TextField'
import { CONTROL_FONT_CAP, font, minTarget, useBoldText, useIncreaseContrast } from './shared'

export type SearchFieldProps = Omit<TextInputProps, 'style' | 'editable' | 'placeholderTextColor' | 'accessibilityLabel' | 'accessibilityRole'> & {
  value: string
  onChangeText: (text: string) => void
  /** Scoped by the screen: "Search events…", "Search cities". Also its name, without the ellipsis. */
  placeholder: string
  /** Results are being fetched: the glass glyph becomes the spinner. */
  busy?: boolean
  /** "12 events": announced once when results settle (`busy` off), never while typing. */
  resultsLabel?: string
  /** Inside a sheet: Android's solid sheet is the surface itself, so the field sinks to surfaceSunken there. */
  inSheet?: boolean
  disabled?: boolean
  /** The design gallery only: draws focus with no keyboard. */
  previewState?: 'focused'
  /** The text input itself, for a screen that must blur it (the Pulse's, when Android's Back closes the keyboard). */
  inputRef?: Ref<TextInput>
  testID?: string
}

/**
 * The search field (D-070, mock 28 `.bl-pl-search`): 48 pt, radius 16, the solid surface with no edge at rest, the glass
 * glyph and placeholder tertiary. Focus, typing and a value take the 2 pt white ring; while results load the glass glyph
 * becomes the spinner; × clears and keeps focus.
 *
 * Silent: clearing and results arriving play nothing. The value caps at 1.3×
 * inside 48 pt. Increase Contrast: a 50% hairline at rest and the placeholder at
 * textSecondary.
 */
export function SearchField({
  value,
  onChangeText,
  placeholder,
  busy = false,
  resultsLabel,
  inSheet = false,
  disabled = false,
  previewState,
  inputRef,
  testID,
  onFocus,
  onBlur,
  ...rest
}: SearchFieldProps) {
  const bold = useBoldText()
  const contrast = useIncreaseContrast()
  const input = useRef<TextInput>(null)
  const [focused, setFocused] = useState(false)
  // The caller's ref, when it asked for one, is the input itself.
  useImperativeHandle(inputRef as Ref<TextInput | null>, () => input.current as TextInput)
  const active = focused || previewState === 'focused' || value.length > 0

  useEffect(() => {
    if (!busy && resultsLabel) AccessibilityInfo.announceForAccessibility(resultsLabel)
  }, [busy, resultsLabel])

  const clearSlop = (minTarget() - ICON.control) / 2
  const fill = inSheet && Platform.OS === 'android' ? COLOR.surfaceSunken : COLOR.surface

  return (
    // The whole capsule is the target: a tap beside the text focuses it.
    <Pressable
      testID={testID}
      accessible={false} importantForAccessibility="no"
      onPress={() => input.current?.focus()}
      disabled={disabled}
      style={[styles.field, { backgroundColor: fill }, disabled && { opacity: OPACITY.disabled }]}
    >
      {busy ? (
        <Spinner testID={testID && `${testID}-spinner`} size={20} />
      ) : (
        <Icon name="search" size={ICON.control} color={active ? COLOR.textPrimary : COLOR.textTertiary} />
      )}
      <TextInput
        // A search is at most 100 characters (the server's bound, admin #751); a caller may ask for less.
        maxLength={SEARCH_MAX}
        {...rest}
        ref={input}
        testID={testID && `${testID}-input`}
        value={value}
        onChangeText={onChangeText}
        onFocus={(e) => {
          setFocused(true)
          onFocus?.(e)
        }}
        onBlur={(e) => {
          setFocused(false)
          onBlur?.(e)
        }}
        placeholder={placeholder}
        editable={!disabled}
        returnKeyType={rest.returnKeyType ?? 'search'}
        placeholderTextColor={contrast ? COLOR.textSecondary : COLOR.textTertiary}
        selectionColor={COLOR.textPrimary}
        cursorColor={COLOR.textPrimary}
        maxFontSizeMultiplier={CONTROL_FONT_CAP}
        accessibilityRole="search"
        accessibilityLabel={placeholder.replace(/…$/, '')}
        accessibilityState={{ disabled, busy }}
        style={[font('body', bold), styles.input]}
      />
      {value ? (
        <Pressable
          onPress={() => {
            onChangeText('')
            input.current?.focus()
          }}
          disabled={disabled}
          hitSlop={clearSlop}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <Icon name="x" size={ICON.control} color={COLOR.textSecondary} />
        </Pressable>
      ) : null}
      {/* No edge at rest (mock 28); the ring while active, and the 50% hairline under Increase Contrast. */}
      {active || contrast ? <FieldBorder testID={testID && `${testID}-border`} focused={active} error={false} contrast={contrast} radius={RADIUS.button} /> : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  field: {
    height: SIZE.control,
    borderRadius: RADIUS.button,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    paddingHorizontal: SPACE.lg,
  },
  input: { flex: 1, alignSelf: 'stretch', textAlignVertical: 'center', color: COLOR.textPrimary, padding: 0 },
})
