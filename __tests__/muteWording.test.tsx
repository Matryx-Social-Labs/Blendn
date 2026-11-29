/*
 * SCRUM-1458: a mute says who muted you only when the server says so. The server sends one word, `mutedBy`
 * (blendn-admin #1175): `host`, `auto` (the room's filter) or `staff`. `host` names the host, `auto` the filter; `staff`,
 * absent (a server before #1175) or a word this build does not know names nobody. The word arrives three ways: a room
 * read's `write.mutedBy`, a refused send's `mutedBy`, and your own copy of `chat:memberMuted`. The just-muted line and
 * the composer both follow it.
 */
import { readFileSync } from 'fs'
import { join } from 'path'
import React from 'react'
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native'
import { render, screen } from '@testing-library/react-native'

type Handler = (...args: unknown[]) => void
class MockSocket {
  connected = false
  handlers = new Map<string, Handler[]>()
  disconnect = jest.fn()
  io = { on: jest.fn(), removeAllListeners: jest.fn(), engine: { transport: { name: 'websocket' } } }
  on(event: string, fn: Handler) {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), fn])
    return this
  }
  removeAllListeners = jest.fn(() => this)
  emit = jest.fn(() => this)
  fire(event: string, ...args: unknown[]) {
    if (event === 'connect') this.connected = true
    for (const fn of this.handlers.get(event) ?? []) fn(...args)
  }
}
const mockSockets: MockSocket[] = []
jest.mock('socket.io-client', () => ({
  io: () => {
    const s = new MockSocket()
    mockSockets.push(s)
    return s
  },
}))
jest.mock('../lib/apiClient', () => ({ apiClient: {}, TokenStorage: { getAccessToken: () => Promise.resolve('token') } }))
jest.mock('../lib/logger', () => ({ Logger: { debug: jest.fn(), warn: jest.fn(), error: jest.fn(), info: jest.fn() } }))
jest.mock('../lib/sentry', () => ({ Sentry: { captureMessage: jest.fn() } }))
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
import { connect, subscribeToChatMemberMuted } from '../lib/socketClient'
import { lockFor, lockFromDoor, muteLock, type ComposerLock } from '../lib/useComposerLock'
import { AX_XXXL, atScale, clipped, resetScale, uncapped } from './helpers/ax'
/* eslint-enable import/first */

/** Each word the server may send (or not), and what the guest is told: the line as it lands, the composer after. */
const CASES = [
  ['host', 'Just now · the host muted you', 'The host has muted you in this room.'],
  ['auto', 'Just now · the room’s filter muted you', 'You are muted in this room. Your messages have been flagged for policy violations.'],
  ['staff', 'Just now · you were muted', 'You are muted in this room.'],
  [undefined, 'Just now · you were muted', 'You are muted in this room.'],
  ['moderator', 'Just now · you were muted', 'You are muted in this room.'],
] as const

/** The three ways the word arrives, each as the composer's lock. */
const SOURCES: Record<string, (mutedBy: string | undefined) => ComposerLock | null> = {
  'a room read (write.mutedBy)': (mutedBy) => lockFromDoor({ status: 'active', write: { allowed: false, reason: 'muted', mutedBy } }),
  // The server words its refusal by the same rule; its sentence for a staff mute on an older server blamed the host.
  'a refused send (403 USER_MUTED)': (mutedBy) => lockFor('USER_MUTED', 'The host has muted you in this room.', undefined, mutedBy),
  'a refused send with reasonCode muted': (mutedBy) => lockFor('USER_MUTED', 'The host has muted you in this room.', 'muted', mutedBy),
}

const composer = (lock: ComposerLock | null) => (
  <Composer value="" onChangeText={jest.fn()} onSend={jest.fn()} state={lock?.state ?? 'normal'} reason={lock?.reason} testID="c" />
)

beforeEach(() => {
  Platform.OS = 'ios'
})

describe.each(CASES)('mutedBy %p', (mutedBy, line, body) => {
  it.each(Object.keys(SOURCES))('%s: the reopened composer says it', async (source) => {
    await render(composer(SOURCES[source](mutedBy)))
    expect(screen.getByLabelText(`Muted. ${body}`)).toBeTruthy()
  })

  it('the line as it lands over the composer, said once on iOS', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {})
    await render(<JustMutedLine state={muteLock(mutedBy).state as never} />)
    expect(screen.getByText(line)).toBeTruthy()
    expect(announce.mock.calls.map((c) => c[0])).toEqual([line])
    announce.mockRestore()
  })
})

describe('your own copy of chat:memberMuted carries the word to the composer', () => {
  it.each(CASES)('mutedBy %p', async (mutedBy, _line, body) => {
    const pending = connect()
    await new Promise((r) => setTimeout(r, 0))
    const s = mockSockets[mockSockets.length - 1]
    s.fire('connect')
    await pending
    const got: ComposerLock[] = []
    const off = subscribeToChatMemberMuted('g1', (data) => got.push(muteLock(data.mutedBy)))
    // The server's `reason` is for logs ("Muted by admin"): never the guest's sentence.
    s.fire('chat:memberMuted', { chatGroupId: 'g1', userId: 'me', muted: true, reason: 'Muted by admin', mutedBy })
    off()
    await render(composer(got[0]))
    expect(screen.getByLabelText(`Muted. ${body}`)).toBeTruthy()
  })
})

describe('the room wires it (components/chat/RoomChat.tsx)', () => {
  const ROOM = readFileSync(join(__dirname, '../components/chat/RoomChat.tsx'), 'utf8')
  it('a live mute locks by the word, never by the server’s log sentence', () => {
    expect(ROOM).toContain('composer.setLock(data.muted ? muteLock(data.mutedBy) : null)')
    expect(ROOM).not.toMatch(/state: 'muted', reason: data\.reason/)
  })
  it('the just-muted line is the lock’s own mute, and a refusal carries the word', () => {
    expect(ROOM).toMatch(/<JustMutedLine state=\{justMuted\} \/>/)
    expect(ROOM).toContain('result.success ? null : result.mutedBy')
  })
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

  it('the composer’s mute body wraps in a flexing column at the meta cap', async () => {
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
