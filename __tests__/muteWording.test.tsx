/*
 * SCRUM-1458: a mute says who muted you only when the server says so. The server sends one word, `mutedBy`
 * (blendn-admin #1175): `host`, `auto` (the room's filter) or `staff`. `host` names the host, `auto` the filter; `staff`,
 * absent (a server before #1175) or a word this build does not know names nobody. The room's three sources of the word
 * (a read, a refusal, your own `chat:memberMuted`) are rendered in flow5Room.test.tsx; here, the line and the long text.
 */
import React from 'react'
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native'
import { render, screen } from '@testing-library/react-native'

jest.mock('expo-glass-effect', () => {
  const { View: V } = jest.requireActual('react-native')
  return { GlassView: (props: object) => <V {...props} />, isGlassEffectAPIAvailable: () => true, isLiquidGlassAvailable: () => true }
})
jest.mock('expo-linear-gradient', () => {
  const { View: V } = jest.requireActual('react-native')
  return { LinearGradient: (props: object) => <V {...props} /> }
})

/* eslint-disable import/first */
import { JustMutedLine } from '../components/chat/ChatParts'
import { Composer } from '../components/ds/Composer'
import { MAX_FONT_SCALE } from '../lib/design/tokens'
import { muteLock, type ComposerLock } from '../lib/useComposerLock'
import { AX_XXXL, atScale, clipped, resetScale, uncapped } from './helpers/ax'
/* eslint-enable import/first */

const composer = (lock: ComposerLock) => <Composer value="" onChangeText={jest.fn()} onSend={jest.fn()} state={lock.state} reason={lock.reason} />

beforeEach(() => {
  Platform.OS = 'ios'
})

it.each([
  ['host', 'Just now · the host muted you'],
  ['auto', 'Just now · the room’s filter muted you'],
  ['staff', 'Just now · you were muted'],
  [undefined, 'Just now · you were muted'],
  ['moderator', 'Just now · you were muted'],
] as const)('mutedBy %p: the line as it lands over the composer, said once on iOS', async (mutedBy, line) => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {})
  await render(<JustMutedLine state={muteLock(mutedBy).state} />)
  expect(screen.getByText(line)).toBeTruthy()
  expect(announce.mock.calls.map((c) => c[0])).toEqual([line])
  announce.mockRestore()
})

describe('the longer wordings wrap, never clip', () => {
  afterEach(resetScale)

  it('the filter’s just-muted line shrinks to its row and wraps at the caption cap', async () => {
    await atScale(AX_XXXL, 320)
    await render(<JustMutedLine state="automuted" />)
    const text = screen.getByText('Just now · the room’s filter muted you')
    expect(text.props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.caption)
    expect(StyleSheet.flatten(text.props.style)).toMatchObject({ flexShrink: 1 })
    expect(text.props.numberOfLines).toBeUndefined()
    expect(clipped(screen.toJSON())).toEqual([])
    expect(uncapped(screen.toJSON())).toEqual([])
  })

  it('the composer’s mute body wraps at the meta cap', async () => {
    await atScale(AX_XXXL, 320)
    await render(
      <View>
        {composer(muteLock('auto'))}
        {composer(muteLock('host'))}
        {composer(muteLock(undefined))}
      </View>
    )
    for (const body of ['You are muted in this room. Your messages have been flagged for policy violations.', 'The host has muted you in this room.', 'You are muted in this room.']) {
      const text = screen.getByText(body)
      expect(text.props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.meta)
      expect(text.props.numberOfLines).toBeUndefined()
    }
    expect(clipped(screen.toJSON())).toEqual([])
    expect(uncapped(screen.toJSON())).toEqual([])
  })
})
