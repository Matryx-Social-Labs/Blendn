/**
 * Room info (Flow 5 Room info frames, R3-D5 5.12), rendered: the cover only
 * from the server's row, the crowd with its role badges, the members' failed
 * read, the muted hero, and the Mute and Leave sheets.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { AX_XXXL, atScale, clipped, resetScale, subtree, uncapped } from './helpers/ax'
import { MAX_FONT_SCALE } from '../lib/design/tokens'

let mockParams: Record<string, string> = { id: 'g1' }
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
}))
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('../lib/logger', () => ({ Logger: { debug: jest.fn(), warn: jest.fn(), error: jest.fn(), info: jest.fn(), journey: jest.fn() } }))
jest.mock('../lib/useAuth', () => ({ useAuth: () => ({ user: { id: 'u-a' } }) }))
jest.mock('../lib/apiClient', () => ({
  apiClient: { getChatGroups: jest.fn(), getRoomPreview: jest.fn(async () => ({ success: false })), getChatParticipants: jest.fn(), getEventMatches: jest.fn(), getVenue: jest.fn(), setChatGroupMute: jest.fn(), leaveChatGroup: jest.fn(), getEvent: jest.fn(), checkOut: jest.fn() },
}))
/** The event's checkout listeners: Room info's count follows the server's recount. */
const mockCheckOut: ((data: { hereCount?: number }) => void)[] = []
const mockLeft: ((data: { userId: string }) => void)[] = []
jest.mock('../lib/socketClient', () => ({
  subscribeToChatMemberLeft: (_group: string, cb: (data: { userId: string }) => void) => {
    mockLeft.push(cb)
    return () => {}
  },
  subscribeToEventCheckIn: () => () => {},
  subscribeToEventCheckOut: (_event: string, cb: (data: { hereCount?: number }) => void) => {
    mockCheckOut.push(cb)
    return () => {}
  },
}))
// The card's own block flow is SenderCard's; this room only needs to hear that somebody was blocked.
const mockCard: { props?: { sender: unknown; onBlocked: (id: string) => void } } = {}
jest.mock('../components/chat/SenderCard', () => ({
  SenderCard: (props: { sender: unknown; onBlocked: (id: string) => void }) => {
    mockCard.props = props
    return null
  },
}))
jest.mock('../components/Toast', () => ({ useToast: () => ({ showToast: jest.fn() }) }))

/* eslint-disable import/first */
import RoomInfo from '../app/chat-info/[id]'
import { apiClient } from '../lib/apiClient'
import { noteBlocked } from '../lib/blockEpoch'
import { resetRoomMembership } from '../lib/roomMembership'
import { isLitControl } from './helpers/lit'
/* eslint-enable import/first */

const api = apiClient as jest.Mocked<typeof apiClient>
const COVER = 'https://cdn.blendn.app/covers/vinyl.jpg'
const eventRow = { id: 'g1', name: 'Vinyl Night', memberCount: 3, isCheckedIn: true, event: { id: 'e1', title: 'Vinyl Night', coverImageUrl: COVER } }
/** The event's detail: its host is the org (C6's `roomHost`). */
const ORG = { id: 'o1', name: 'Nightshift Collective', kind: 'org' }
const crowd = {
  success: true,
  data: {
    participants: [
      { userId: 'u-o', name: 'Amber Fox', role: 'admin' },
      { userId: 'u-m', name: 'Quiet Otter', role: 'moderator' },
      { userId: 'u-a', name: 'Cosmic Panda', role: 'member' },
    ],
    totalCount: 3,
  },
}

type HostNode = { props?: Record<string, unknown>; children?: (HostNode | string)[] | null }
const imageUris = (): string[] => {
  const walk = (n: HostNode | string | null): string[] => {
    if (!n || typeof n === 'string') return []
    const sources = [n.props?.source, n.props?.src].flat() as ({ uri?: string } | string | undefined)[]
    const own = sources.map((x) => (typeof x === 'string' ? x : x?.uri)).filter((x): x is string => typeof x === 'string')
    return [...own, ...(n.children ?? []).flatMap(walk)]
  }
  const root = screen.toJSON() as HostNode | HostNode[] | null
  return (Array.isArray(root) ? root : [root]).flatMap(walk)
}
const open = async () => {
  await render(<RoomInfo />)
  await act(async () => {
    for (let i = 0; i < 8; i++) await Promise.resolve()
  })
}

beforeEach(() => {
  jest.clearAllMocks()
  resetRoomMembership()
  mockParams = { id: 'g1' }
  api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [eventRow] } } as never)
  api.getChatParticipants.mockResolvedValue(crowd as never)
  api.getEvent.mockResolvedValue({ success: true, data: { id: 'e1', title: 'Vinyl Night', organizer: ORG } } as never)
})

it('draws the server’s cover and title, never an image or a name from the route', async () => {
  mockParams = { id: 'g1', roomName: 'Blendn Support', eventImage: 'https://attacker.example/p.png' }
  await open()
  expect(imageUris().some((u) => u.includes('attacker.example'))).toBe(false)
  expect(imageUris()).toContain(COVER)
  expect(screen.queryByText('Blendn Support')).toBeNull()
  expect(screen.getAllByText('Vinyl Night').length).toBeGreaterThan(0)
})

it('the crowd: creatures, a moderator’s badge, and you as "You"; the host is never a badge on a creature', async () => {
  await open()
  // The chat's `admin` is drawn as everyone else is (I-A): no HOST, no Organizer on a person.
  expect(screen.getByLabelText('Amber Fox')).toBeTruthy()
  expect(screen.queryByText('HOST')).toBeNull()
  expect(screen.getByLabelText('Quiet Otter, Moderator')).toBeTruthy()
  expect(screen.getByLabelText('You')).toBeTruthy()
})

it('a failed read of the crowd says so and offers to try again', async () => {
  api.getChatParticipants.mockResolvedValue({ success: false, error: 'Network request failed' } as never)
  await open()
  expect(screen.getByText('Couldn’t load who’s in this room')).toBeTruthy()
})

it('muted: the hero says so, and Mute offers Unmute', async () => {
  api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [{ ...eventRow, mute: { muted: true, until: null } }] } } as never)
  await open()
  expect(screen.getByTestId('info-muted')).toBeTruthy()
  await act(async () => fireEvent.press(screen.getByTestId('info-mute')))
  expect(screen.getByLabelText('Unmute')).toBeTruthy()
})

it('the host is the org, in its own row with the ember mark (C6’s row)', async () => {
  await open()
  expect(screen.getByLabelText('Host, Nightshift Collective')).toBeTruthy()
  expect(screen.getByTestId('info-host-mark')).toBeTruthy()
})

it.each([
  ['a curated event', { id: null, name: 'Blendn', kind: 'platform' }],
  ['a person’s own event', { id: 'u-7', name: 'Priya Raman', kind: 'person' }],
])('no host row when no org owns the event (%s)', async (_, organizer) => {
  api.getEvent.mockResolvedValue({ success: true, data: { id: 'e1', title: 'Vinyl Night', organizer } } as never)
  await open()
  expect(screen.queryByTestId('info-host')).toBeNull()
  expect(screen.queryByText('Host')).toBeNull()
})

describe('one exit, Check out (I-A)', () => {
  const settle = async () => {
    // One sheet on screen at a time (lib/modalTurn): the next rises once the last has gone, here on the fallback.
    for (let i = 0; i < 2; i++) await act(async () => new Promise((r) => setTimeout(r, 700)))
  }

  it('Mute opens the four choices; Check out is apart, asks the shared question, and runs the check-out, never a chat leave', async () => {
    api.checkOut.mockResolvedValue({ success: true, data: {} } as never)
    await open()
    await act(async () => fireEvent.press(screen.getByTestId('info-mute')))
    for (const label of ['For 1 hour', 'For 8 hours', 'Until tomorrow', 'Until I turn it back on']) expect(screen.getByText(label)).toBeTruthy()
    await act(async () => fireEvent.press(screen.getByLabelText('Cancel')))
    await act(async () => fireEvent.press(screen.getByTestId('info-check-out')))
    await settle()
    expect(screen.getByText('Check out of Vinyl Night?')).toBeTruthy()
    expect(api.checkOut).not.toHaveBeenCalled()
    // The neutral hold (buttons board C), activated as Switch Control and Voice Control do.
    await act(async () => fireEvent(within(screen.getByTestId('check-out-confirm')).getByTestId('check-out-confirm-hold'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } }))
    await settle()
    expect(api.checkOut).toHaveBeenCalledWith('e1')
    expect(api.leaveChatGroup).not.toHaveBeenCalled()
  })

  it('no exit for an event room you are not checked in to: Mute this room is still there', async () => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [{ ...eventRow, isCheckedIn: false }] } } as never)
    await open()
    expect(screen.getByTestId('info-mute')).toBeTruthy()
    expect(screen.queryByTestId('info-check-out')).toBeNull()
    expect(screen.queryByText('Check out')).toBeNull()
  })

  it('a Lobby post’s room (not in your rooms list) has no exit, only Mute this room', async () => {
    mockParams = { id: 'g-post', roomName: 'Ride to the venue' }
    await open()
    expect(screen.getByText('Mute this room')).toBeTruthy()
    expect(screen.queryByTestId('info-check-out')).toBeNull()
    expect(screen.queryByText(/leave/i)).toBeNull()
  })
})

describe('nothing collides with the clock or the back button (drive 2)', () => {
  it('the shield covers the inset and the back button’s row; a role badge never wraps', async () => {
    await open()
    const { StyleSheet } = require('react-native')
    const { SIZE, SPACE } = require('../lib/design/tokens')
    const shield = StyleSheet.flatten(screen.getByTestId('info-status-shield').props.style)
    // The inset (whatever the device's), the back button's row and the 10 pt the glass reaches under it.
    expect(shield.height).toBeGreaterThanOrEqual(SIZE.circleButton + SPACE.sm + SPACE.xxs)
    expect(screen.getByText('MODERATOR').props.numberOfLines).toBe(1)
  })
})

describe('the hero with no cover, and the rows’ edge (r7 M6, L1)', () => {
  const { StyleSheet } = require('react-native')
  const { COLOR, SPACE } = require('../lib/design/tokens')

  it('a room with no cover draws the plate in the room’s hue on ink: never a flat grey band, never the brand orbs (D31)', async () => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [{ ...eventRow, event: { ...eventRow.event, coverImageUrl: null } }] } } as never)
    await open()
    const plate = screen.getByTestId('info-hero-plate', { includeHiddenElements: true })
    expect(StyleSheet.flatten(plate.props.style).backgroundColor).toBe(COLOR.selectionRoseFill)
    expect(StyleSheet.flatten(screen.getByTestId('info-hero', { includeHiddenElements: true }).props.style).backgroundColor).toBe(COLOR.ink)
  })

  it('with a cover, the photograph and no plate', async () => {
    await open()
    expect(imageUris()).toContain(COVER)
    expect(screen.queryByTestId('info-hero-plate', { includeHiddenElements: true })).toBeNull()
  })

  it('Check out is the DS neutral button (buttons board C: leaving is not a yes), its hint under it', async () => {
    await open()
    const out = screen.getByRole('button', { name: 'Check out' })
    expect(out.props.accessibilityHint).toBe('You leave the room and its chat.')
    expect(isLitControl(out)).toBe(false)
    expect(StyleSheet.flatten(out.props.style).backgroundColor).toBe(COLOR.surfaceRaised)
    expect(screen.getByText('You leave the room and its chat.')).toBeTruthy()
  })
})

describe('a room of thousands (large data)', () => {
  const page = (from: number, n: number, totalCount: number) => ({
    success: true,
    data: { participants: Array.from({ length: n }, (_, i) => ({ userId: `u-${from + i}`, name: `Fox ${from + i}`, role: 'member' })), totalCount },
  })
  const list = () => screen.getByTestId('info-list')
  const reachEnd = async () => act(async () => fireEvent(list(), 'endReached'))

  it('never mounts a page of 100 at once, and says the truthful total, not what has loaded', async () => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [{ ...eventRow, memberCount: 5000 }] } } as never)
    api.getChatParticipants.mockResolvedValue(page(0, 100, 5000) as never)
    await open()
    // The hero's line and the heading both say it, grouped (WP2's SectionHeader groups a count in thousands).
    expect(screen.getAllByText('5,000').length).toBeGreaterThan(0)
    expect(screen.getByLabelText('In the room, 5,000')).toBeTruthy()
    const mounted = screen.queryAllByTestId(/^info-member-/).length
    expect(mounted).toBeGreaterThan(0)
    // Six rows of four: the first window, not the page (without windowSize and initialNumToRender it is 40).
    expect(mounted).toBeLessThanOrEqual(24)
  })

  it('asks for the next page from where the list stands as the end comes near, one at a time', async () => {
    api.getChatParticipants.mockResolvedValueOnce(page(0, 100, 250) as never).mockResolvedValueOnce(page(100, 100, 250) as never)
    await open()
    expect(api.getChatParticipants).toHaveBeenLastCalledWith('g1', { limit: 100, offset: 0 })
    await reachEnd()
    expect(api.getChatParticipants).toHaveBeenLastCalledWith('g1', { limit: 100, offset: 100 })
    expect(api.getChatParticipants).toHaveBeenCalledTimes(2)
  })

  it('stops asking once everybody is here', async () => {
    api.getChatParticipants.mockResolvedValue(page(0, 3, 3) as never)
    await open()
    await reachEnd()
    expect(api.getChatParticipants).toHaveBeenCalledTimes(1)
  })

  it('a later page that fails keeps who is shown and offers its own retry', async () => {
    api.getChatParticipants.mockResolvedValueOnce(page(0, 100, 250) as never).mockResolvedValueOnce({ success: false, error: 'offline' } as never)
    await open()
    await reachEnd()
    expect(screen.getByTestId('info-members-more-failed')).toBeTruthy()
    expect(screen.queryByText('Couldn’t load who’s in this room')).toBeNull()
    // The list does not hammer a failing page on every scroll event.
    await reachEnd()
    expect(api.getChatParticipants).toHaveBeenCalledTimes(2)
    api.getChatParticipants.mockResolvedValueOnce(page(100, 100, 250) as never)
    await act(async () => fireEvent.press(screen.getByTestId('info-members-more-failed')))
    expect(api.getChatParticipants).toHaveBeenLastCalledWith('g1', { limit: 100, offset: 100 })
    expect(screen.queryByTestId('info-members-more-failed')).toBeNull()
  })

  it('draws no presence: a person is a creature and a name', async () => {
    api.getChatParticipants.mockResolvedValue(page(0, 5, 5) as never)
    await open()
    expect(screen.queryByText(/online|active now|here now/i)).toBeNull()
  })

  it('says no count under five', async () => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [{ ...eventRow, memberCount: 3 }] } } as never)
    await open()
    expect(screen.queryByText(/in the room/)).toBeNull()
    expect(screen.queryByLabelText(/^In the room, /)).toBeNull()
  })
})

describe('one number for the room (RC drive 3)', () => {
  const page = (n: number, totalCount: number) => ({
    success: true,
    data: { participants: Array.from({ length: n }, (_, i) => ({ userId: `u-${i}`, name: `Fox ${i}`, role: 'member' })), totalCount },
  })

  it('the hero says the Room’s number, the list heading the cards it lists: not the 515 members', async () => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [{ ...eventRow, hereCount: 483, memberCount: 515 }] } } as never)
    api.getChatParticipants.mockResolvedValue(page(100, 450) as never)
    await open()
    expect(screen.getByLabelText('In the room, 450')).toBeTruthy()
    expect(screen.getAllByText('483').length).toBe(1)
    expect(screen.getAllByText('450').length).toBe(1)
    expect(screen.queryByText('515')).toBeNull()
  })

  it('follows the server’s recount as people check out', async () => {
    mockCheckOut.length = 0
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [{ ...eventRow, hereCount: 483 }] } } as never)
    api.getChatParticipants.mockResolvedValue(page(100, 450) as never)
    await open()
    await act(async () => mockCheckOut.forEach((cb) => cb({ hereCount: 482 })))
    expect(screen.getByText('482')).toBeTruthy()
  })
})

describe('a place’s room (C5, 5-2)', () => {
  const placeRow = { id: 'g1', name: 'Toit', memberCount: 3, event: { id: 'd1', kind: 'venue_day', venueId: 'v1', title: 'Venue day · Toit · 2026-10-22' } }
  beforeEach(() => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [placeRow] } } as never)
    api.getVenue.mockResolvedValue({ success: true, data: { live: { liveNow: '5-9' } } } as never)
  })

  it('is titled for the place and says a bucket, never the exact count', async () => {
    await open()
    expect(screen.getByText('Toit · tonight')).toBeTruthy()
    expect(screen.getByText('5–9')).toBeTruthy()
    expect(screen.queryByText('3')).toBeNull()
    // Its people are not counted in the section heading either.
    expect(screen.queryByLabelText(/^In the room, \d/)).toBeNull()
  })

  it('live at the place: one exit, Check out of the place, through its venue day’s check-out', async () => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [{ ...placeRow, isCheckedIn: true }] } } as never)
    api.checkOut.mockResolvedValue({ success: true, data: {} } as never)
    await open()
    await act(async () => fireEvent.press(screen.getByTestId('info-check-out')))
    for (let i = 0; i < 2; i++) await act(async () => new Promise((r) => setTimeout(r, 700)))
    expect(screen.getByText('Check out of Toit?')).toBeTruthy()
    await act(async () => fireEvent(within(screen.getByTestId('check-out-confirm')).getByTestId('check-out-confirm-hold'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } }))
    for (let i = 0; i < 2; i++) await act(async () => new Promise((r) => setTimeout(r, 700)))
    expect(api.checkOut).toHaveBeenCalledWith('d1')
    expect(api.leaveChatGroup).not.toHaveBeenCalled()
  })

  it('below five live it says nothing rather than "Under 5"', async () => {
    api.getVenue.mockResolvedValue({ success: true, data: { live: { liveNow: 'quiet' } } } as never)
    await open()
    expect(screen.queryByText(/in the room/)).toBeNull()
  })
})

describe('the heading counts the cards it lists (SCRUM-935)', () => {
  const page = (n: number, totalCount: number) => ({
    success: true,
    data: { participants: Array.from({ length: n }, (_, i) => ({ userId: `u-${i}`, name: `Fox ${i}`, role: 'member' })), totalCount },
  })

  it('says nothing until the row says whether this is a place (a place never prints an exact count)', async () => {
    api.getChatGroups.mockResolvedValue({ success: false, error: 'offline' } as never)
    api.getChatParticipants.mockResolvedValue(page(6, 6) as never)
    await open()
    expect(screen.queryByLabelText(/^In the room, /)).toBeNull()
  })

  it('a leaver the list never held (a hidden friend) does not take a card off the count', async () => {
    mockLeft.length = 0
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [{ ...eventRow, hereCount: 7 }] } } as never)
    api.getChatParticipants.mockResolvedValue(page(6, 6) as never)
    await open()
    await act(async () => mockLeft.forEach((cb) => cb({ userId: 'hidden-friend' })))
    expect(screen.getByLabelText('In the room, 6')).toBeTruthy()
    await act(async () => mockLeft.forEach((cb) => cb({ userId: 'u-1' })))
    expect(screen.getByLabelText('In the room, 5')).toBeTruthy()
  })
})

describe('a block takes the person off the list (safety)', () => {
  it('removes them from what is loaded, and the next page asks from where the list now stands', async () => {
    const page = (from: number, n: number, totalCount: number) => ({
      success: true,
      data: { participants: Array.from({ length: n }, (_, i) => ({ userId: `u-${from + i}`, name: `Fox ${from + i}`, role: 'member' })), totalCount },
    })
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [{ ...eventRow, memberCount: 250 }] } } as never)
    api.getChatParticipants.mockResolvedValueOnce(page(0, 100, 250) as never).mockResolvedValueOnce(page(101, 100, 249) as never)
    await open()
    await act(async () => fireEvent.press(screen.getByTestId('info-member-u-1')))
    await act(async () => mockCard.props!.onBlocked('u-1'))
    expect(screen.queryByTestId('info-member-u-1')).toBeNull()
    // Off the list: the heading counts the cards, so it drops by one; the hero line stays the room's 250.
    expect(screen.getByLabelText('In the room, 249')).toBeTruthy()
    expect(screen.getByText('250')).toBeTruthy()
    await act(async () => fireEvent(screen.getByTestId('info-list'), 'endReached'))
    // 99 held now, and the server's own list no longer has them: the next page starts at 99.
    expect(api.getChatParticipants).toHaveBeenLastCalledWith('g1', { limit: 100, offset: 99 })
  })
})

it('a block made anywhere reads the roster again from the start (H2)', async () => {
  await open()
  api.getChatParticipants.mockClear()
  api.getChatParticipants.mockResolvedValue({ success: true, data: { participants: [{ userId: 'u-a', name: 'Cosmic Panda', role: 'member' }], totalCount: 1 } } as never)
  await act(async () => noteBlocked())
  expect(api.getChatParticipants).toHaveBeenCalledWith('g1', { limit: 100, offset: 0 })
  expect(screen.queryByLabelText('Amber Fox')).toBeNull()
})

it('lists its rows by fixed layout once the header is measured, and not before (getItemLayout)', async () => {
  await open()
  expect(screen.getByTestId('info-list').props.getItemLayout).toBeUndefined()
  await act(async () => fireEvent(screen.getByTestId('info-header'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 700 } } }))
  const layout = screen.getByTestId('info-list').props.getItemLayout as (d: unknown, i: number) => { length: number; offset: number; index: number }
  const first = layout(null, 0)
  const third = layout(null, 2)
  expect(first.offset).toBe(700)
  expect(third.offset - first.offset).toBe(2 * first.length)
})

describe('at AX XXXL (TG-03)', () => {
  beforeEach(() => atScale(AX_XXXL))
  afterEach(resetScale)

  it('a 483-person room with a long name: the title and its count line stop at their caps, and the hero grows', async () => {
    const title = 'The Very Long Saturday Night Vinyl and Natural Wine Social at the Old Brewery'
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [{ ...eventRow, name: title, event: { ...eventRow.event, title } }] } } as never)
    api.getChatParticipants.mockResolvedValue({ ...crowd, data: { ...crowd.data, totalCount: 483 } } as never)
    await open()
    const hero = subtree(screen.toJSON() as never, 'info-hero')
    expect(uncapped(hero)).toEqual([])
    expect(clipped(hero)).toEqual([])
    expect(screen.getByRole('header', { name: title }).props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.title)
    expect(uncapped(subtree(screen.toJSON() as never, 'info-check-out'))).toEqual([])
  })
})

describe('member photos are a crew room’s only (ROOM-07, anonymity)', () => {
  const AVATAR = 'https://cdn.blendn.app/u/amber.jpg'
  const withAvatar = { success: true, data: { participants: [{ userId: 'u-o', name: 'Amber Fox', role: 'member', avatar: AVATAR }], totalCount: 1 } }

  it('an event room whose server sends an avatar still draws the creature', async () => {
    api.getChatParticipants.mockResolvedValue(withAvatar as never)
    await open()
    expect(imageUris()).not.toContain(AVATAR)
  })

  it('a crew room draws the member’s photo', async () => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [], rooms: [{ id: 'g1', name: 'Nebula', kind: 'crew', crewId: 'c1' }] } } as never)
    api.getChatParticipants.mockResolvedValue(withAvatar as never)
    await open()
    expect(imageUris()).toContain(AVATAR)
  })

  it('a crew room’s member opens the room card (their handle, first name), not the sender card', async () => {
    api.getChatGroups.mockResolvedValue({ success: true, data: { groups: [], rooms: [{ id: 'g1', name: 'Nebula', kind: 'crew', crewId: 'c1' }] } } as never)
    api.getChatParticipants.mockResolvedValue(withAvatar as never)
    await open()
    await act(async () => fireEvent.press(screen.getByTestId('info-member-u-o')))
    expect(require('expo-router').router.push).toHaveBeenCalledWith({ pathname: '/user/[id]', params: { id: 'u-o', pseudonym: 'Amber Fox', roomSeed: 'g1:u-o' } })
  })
})
