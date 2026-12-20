/*
 * <SearchField> (D-070, mock 28 `.bl-pl-search`): 48 pt, radius 16, a solid surface fill with no edge at rest, 16 in,
 * 12 between, body 16/400 with a tertiary placeholder and glyph; the 2 pt ring while active, the spinner while results
 * load, × that clears and keeps focus, surfaceSunken in an Android sheet, silent throughout.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import React from 'react'
import { AccessibilityInfo, Platform, StyleSheet, TextInput } from 'react-native'

import { SearchField } from '../components/ds/SearchField'
import { GroundProvider } from '../components/ds/shared'
import { COLOR, MATERIAL, RADIUS, SIZE, TYPE } from '../lib/design/tokens'
import { H } from '../lib/haptics'
import { OPACITY } from '../lib/theme'

const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style)
const input = () => screen.getByTestId('s-input')
const on = (os: 'ios' | 'android') => Object.defineProperty(Platform, 'OS', { value: os, configurable: true })

beforeEach(() => on('ios'))

const draw = (props: Partial<React.ComponentProps<typeof SearchField>> = {}) =>
  render(<SearchField value="" onChangeText={jest.fn()} placeholder="Search events…" testID="s" {...props} />)

/** Focus (D-070, decided per advisor): mock 22's 1 pt 16% edge. */
const FOCUS_EDGE = { borderWidth: 1, borderColor: COLOR.hairlineStrong }

describe('<SearchField>', () => {
  it('mock 28: 48 tall, radius 16, the surface fill and no edge at rest, 16 in, 12 between, body 16/400, tertiary placeholder', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(false)
    await draw()
    await act(async () => {})
    expect(flat('s')).toMatchObject({ height: SIZE.control, borderRadius: RADIUS.button, backgroundColor: COLOR.surface, paddingHorizontal: 16, gap: 12 })
    expect(screen.queryByTestId('s-border', { includeHiddenElements: true })).toBeNull()
    expect(StyleSheet.flatten(input().props.style)).toMatchObject({ fontSize: TYPE.body.fontSize, fontFamily: TYPE.body.fontFamily })
    expect(input().props.placeholderTextColor).toBe(COLOR.textTertiary)
    expect(JSON.stringify(screen.toJSON())).toContain(COLOR.textTertiary)
    // Negative control: not the old 8% capsule with a 38% hairline.
    expect(flat('s').borderRadius).not.toBe(RADIUS.capsule)
    expect(flat('s').backgroundColor).not.toBe(MATERIAL.fillOnGlass)
    expect(input().props.placeholderTextColor).not.toBe(COLOR.textPlaceholder)
  })

  it('holds at most 100 characters, the server’s bound on a search (admin #751)', async () => {
    await draw()
    expect(input().props.maxLength).toBe(100)
  })

  it('is a search field named by its scope', async () => {
    await draw()
    expect(input().props.accessibilityRole).toBe('search')
    expect(input().props.accessibilityLabel).toBe('Search events')
  })

  it('focus or a value takes the 16% edge (mock 22), not the white ring', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(false)
    await draw()
    await act(async () => {})
    await fireEvent(input(), 'focus')
    expect(flat('s-border')).toMatchObject({ borderWidth: 1, borderColor: COLOR.hairlineStrong })
    await fireEvent(input(), 'blur')
    // Back at rest: no edge at all (mock 28).
    expect(screen.queryByTestId('s-border', { includeHiddenElements: true })).toBeNull()
    await draw({ value: 'jazz' })
    expect(flat('s-border')).toMatchObject(FOCUS_EDGE)
  })

  it('previewState focused draws the ring with no keyboard', async () => {
    await draw({ previewState: 'focused' })
    expect(flat('s-border')).toMatchObject({ borderWidth: 1, borderColor: COLOR.hairlineStrong })
  })

  it('busy: the glass glyph becomes the spinner', async () => {
    await draw({ value: 'jazz', busy: true })
    expect(screen.getByTestId('s-spinner', { includeHiddenElements: true })).toBeTruthy()
  })

  it('× clears, keeps focus, and is silent', async () => {
    const select = jest.spyOn(H, 'select').mockImplementation(() => {})
    const focus = jest.spyOn(TextInput.prototype, 'focus')
    const onChangeText = jest.fn()
    await draw({ value: 'jazz', onChangeText })
    await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }))
    expect(onChangeText).toHaveBeenCalledWith('')
    expect(focus).toHaveBeenCalled()
    expect(select).not.toHaveBeenCalled()
  })

  it('no × with nothing to clear', async () => {
    await draw()
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull()
  })

  it('in a sheet: the surface on both platforms, on the one solid #171515 sheet (D-075)', async () => {
    for (const os of ['ios', 'android'] as const) {
      on(os)
      await render(<GroundProvider value="sheet"><SearchField value="" onChangeText={jest.fn()} placeholder="Search cities" testID="s" /></GroundProvider>)
      expect(flat('s').backgroundColor).toBe(COLOR.surface)
      // Negative control: the sunken tone Android's #242121 sheet once took is 1.02:1 on #171515.
      expect(flat('s').backgroundColor).not.toBe(COLOR.surfaceSunken)
    }
  })

  it('announces the result count once results settle, not while busy', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    await draw({ value: 'jazz', busy: true, resultsLabel: '12 events' })
    expect(announce).not.toHaveBeenCalled()
    await screen.rerender(<SearchField value="jazz" onChangeText={jest.fn()} placeholder="Search events…" resultsLabel="12 events" />)
    expect(announce).toHaveBeenCalledWith('12 events')
  })

  it('disabled: 45%, not editable', async () => {
    await draw({ disabled: true })
    expect(flat('s').opacity).toBe(OPACITY.disabled)
    expect(input().props.editable).toBe(false)
  })

  it('caps the value at 1.3× inside 48 pt', async () => {
    await draw()
    expect(input().props.maxFontSizeMultiplier).toBe(1.3)
  })

  it('Increase Contrast: the hairline at 50%, the placeholder textSecondary', async () => {
    jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await draw()
    await act(async () => {})
    expect(flat('s-border').borderColor).toBe(MATERIAL.hairlineIncreaseContrast)
    expect(input().props.placeholderTextColor).toBe(COLOR.textSecondary)
  })
})
