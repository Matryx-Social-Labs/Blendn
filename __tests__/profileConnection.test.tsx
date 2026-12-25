/**
 * The profile's Connect / Requested / Message, against a mocked API (SCRUM-371).
 *
 * Opened from a room, the route id is an `rh_` handle. The conversation and
 * request lists carry real ids, so matching the handle against them finds
 * nothing: an existing conversation drew "Connect", and Connect then 409'd.
 * The server now says where you stand in `connection`; these pin that the
 * screen takes its word, and still reads the lists when an older server sends
 * none.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'

let mockParams: { id: string; eventId?: string; pseudonym?: string; roomSeed?: string } = { id: 'rh_ben', eventId: 'e1' }
const mockUser = { id: 'u_me' }

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useLocalSearchParams: () => mockParams,
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('../lib/useAuth', () => ({ useAuth: () => ({ user: mockUser }) }))
jest.mock('../lib/apiClient', () => ({
  apiClient: {
    getPublicProfile: jest.fn(),
    getProfile: jest.fn(),
    getWorkFields: jest.fn(),
    getConversations: jest.fn(),
    getSharedEvents: jest.fn(() => Promise.resolve({ success: true, data: { events: [], pagination: { limit: 5, hasMore: false, nextCursor: null, totalCount: 0 } } })),
    getMessageRequests: jest.fn(),
    createMessageRequest: jest.fn(),
    respondToMessageRequest: jest.fn(),
  },
}))
jest.mock('../lib/safetyUtils', () => ({ showUserSafetyActions: jest.fn() }))
const mockShowToast = jest.fn()
jest.mock('../components/Toast', () => ({ useToast: () => ({ showToast: mockShowToast }) }))
jest.mock('../components/profile/PhotoViewer', () => ({ PhotoViewer: () => null }))
jest.mock('../components/Skeleton', () => ({ SkeletonBlock: () => null, SkeletonLine: () => null }))
// Open, it is one button that sends "hi" — enough to drive what the screen does with the answer.
jest.mock('../components/grid/ConnectSheet', () => ({
  ConnectSheet: (p: { visible: boolean; error?: string; onSend: (m: string) => void }) => {
    const React = require('react')
    const { Pressable, Text, View } = require('react-native')
    return p.visible
      ? React.createElement(
          View,
          null,
          React.createElement(Pressable, { onPress: () => p.onSend('hi') }, React.createElement(Text, null, 'Send request')),
          p.error ? React.createElement(Text, null, p.error) : null
        )
      : null
  },
}))
jest.mock('../components/ds/MomentMatch', () => ({
  MomentMatch: (p: { name: string; onSayHi: () => void }) => {
    const React = require('react')
    const { Pressable, Text } = require('react-native')
    return React.createElement(Pressable, { onPress: p.onSayHi }, React.createElement(Text, null, `You and ${p.name} matched`))
  },
}))
jest.mock('../components/profile/ProfileHeroStage', () => {
  const React = require('react')
  const { Text } = require('react-native')
  return {
    heroHeightFor: (w: number) => Math.round(w * 1.3),
    ProfileHeroStage: (p: { name: string; age?: number | null; subtitle?: string | null }) =>
      React.createElement(React.Fragment, null, React.createElement(Text, null, p.age ? `${p.name}, ${p.age}` : p.name), p.subtitle ? React.createElement(Text, { testID: 'hero-subtitle' }, p.subtitle) : null),
  }
})
jest.mock('../components/profile/ProfileSections', () => {
  const React = require('react')
  const { Text, View } = require('react-native')
  const stub = (label: string) => (p: { title?: string }) => React.createElement(Text, null, p.title ?? label)
  // The real `ProfileBody` (the one body both profile pages draw, D26) over the stubbed pieces is not possible across a module
  // boundary, so the real module is kept and only its leaf pieces below stand in where a test reads them.
  return {
    ...jest.requireActual('../components/profile/ProfileSections'),
    SECTION_GAP: 28,
    ProfileSection: (p: { title: string; children: unknown }) => React.createElement(View, null, React.createElement(Text, null, p.title), p.children),
    ProfileBio: stub('bio'),
    ProfileDetail: stub('detail'),
    ProfileGallery: stub('gallery'),
    ProfileInterests: stub('interests'),
  }
})

import { router } from 'expo-router'
import { apiClient } from '../lib/apiClient'
import { showUserSafetyActions } from '../lib/safetyUtils'
import UserProfile, { SELF_PREVIEW, stillAnonymous } from '../app/user/[id]'
import { PROFILE_EMPTY } from '../components/profile/ProfileSections'
import { COLOR, MAX_FONT_SCALE } from '../lib/design/tokens'
import { isLitControl } from './helpers/lit'

/** Message as a request (C7: "Connect" retired): the dock's label is Message either way; only the ask says what it sends. */
const ASK = /^Message .+\. Sends a request and shows them your name and photo$/


const api = apiClient as jest.Mocked<typeof apiClient>
const BEN = { id: 'rh_ben', name: 'Ben', photos: ['https://cdn/ben.jpg'], bio: 'Hi', identityVisible: true }

beforeEach(() => {
  jest.clearAllMocks()
  api.getPublicProfile.mockReset()
  api.getProfile.mockReset()
  mockParams = { id: 'rh_ben', eventId: 'e1' }
  api.getConversations.mockResolvedValue({ success: true, data: [] })
  api.getMessageRequests.mockResolvedValue({ success: true, data: { requests: [] } } as never)
})

describe('with the server’s `connection`', () => {
  it('opens the conversation it names, for a room handle the lists cannot match', async () => {
    api.getPublicProfile.mockResolvedValue({
      success: true,
      data: { ...BEN, connection: { conversationId: 'conv-9', request: null } },
    })
    await render(<UserProfile />)

    fireEvent.press(await screen.findByText('Message'))

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/private-chat/[conversationId]',
      params: { conversationId: 'conv-9', otherUserName: 'Ben', otherUserId: 'rh_ben' },
    })
    expect(api.getConversations).not.toHaveBeenCalled()
    expect(api.getMessageRequests).not.toHaveBeenCalled()
  })

  it('shows Requested for a request you sent', async () => {
    api.getPublicProfile.mockResolvedValue({
      success: true,
      data: { ...BEN, connection: { conversationId: null, request: 'sent' } },
    })
    await render(<UserProfile />)

    expect(await screen.findByText('Requested')).toBeTruthy()
    expect(screen.getByText('Request sent. You can chat once they accept.')).toBeTruthy()
    expect(api.getMessageRequests).not.toHaveBeenCalled()
  })

  it('shows Requested for a request they sent, as the lists always did', async () => {
    api.getPublicProfile.mockResolvedValue({
      success: true,
      data: { ...BEN, connection: { conversationId: null, request: 'received' } },
    })
    await render(<UserProfile />)

    expect(await screen.findByText('Requested')).toBeTruthy()
  })

  it('offers Message as a request when it says there is nothing, without second-guessing it from the lists', async () => {
    api.getPublicProfile.mockResolvedValue({
      success: true,
      data: { ...BEN, connection: { conversationId: null, request: null } },
    })
    await render(<UserProfile />)

    expect(await screen.findByLabelText(ASK)).toBeTruthy()
    // No line under it: the request sheet says what sending costs (C7).
    expect(screen.queryByText('You can message each other.')).toBeNull()
    expect(api.getConversations).not.toHaveBeenCalled()
  })
})

describe('without it — an older server, or somebody still anonymous to you', () => {
  it('falls back to the conversation list', async () => {
    mockParams = { id: 'u_ben' }
    api.getPublicProfile.mockResolvedValue({ success: true, data: { ...BEN, id: 'u_ben' } })
    api.getConversations.mockResolvedValue({
      success: true,
      data: [{ id: 'conv-1', otherUser: { id: 'u_ben', name: 'Ben' } }],
    })
    await render(<UserProfile />)

    fireEvent.press(await screen.findByText('Message'))

    expect(api.getConversations).toHaveBeenCalled()
    expect(router.push).toHaveBeenCalledWith(
      expect.objectContaining({ params: expect.objectContaining({ conversationId: 'conv-1' }) })
    )
  })

  it('falls back to the request list', async () => {
    mockParams = { id: 'u_ben' }
    api.getPublicProfile.mockResolvedValue({ success: true, data: { ...BEN, id: 'u_ben' } })
    api.getMessageRequests.mockResolvedValue({
      success: true,
      data: { requests: [{ senderId: 'u_me', recipientId: 'u_ben', status: 'pending' }] },
    } as never)
    await render(<UserProfile />)

    expect(await screen.findByText('Requested')).toBeTruthy()
  })

  it('offers Message as a request when neither list has them', async () => {
    api.getPublicProfile.mockResolvedValue({ success: true, data: BEN })
    await render(<UserProfile />)

    expect(await screen.findByLabelText(ASK)).toBeTruthy()
    expect(api.getConversations).toHaveBeenCalled()
    expect(api.getMessageRequests).toHaveBeenCalled()
  })
})

describe('Message, as a request', () => {
  const NOTHING = { ...BEN, connection: { conversationId: null, request: null } }

  it('says Requested once the request is sent', async () => {
    api.getPublicProfile.mockResolvedValue({ success: true, data: NOTHING })
    api.createMessageRequest.mockResolvedValue({ success: true, data: {} } as never)
    await render(<UserProfile />)

    fireEvent.press(await screen.findByLabelText(ASK))
    fireEvent.press(await screen.findByText('Send request'))

    expect(await screen.findByText('Requested')).toBeTruthy()
  })

  it('does not promise a request that failed to send', async () => {
    api.getPublicProfile.mockResolvedValue({ success: true, data: NOTHING })
    api.createMessageRequest.mockResolvedValue({ success: false, error: 'No internet connection.' })
    await render(<UserProfile />)

    fireEvent.press(await screen.findByLabelText(ASK))
    fireEvent.press(await screen.findByText('Send request'))

    // In the sheet, under the note — a toast sat dimmed behind the sheet's scrim (drive 2026-10-27).
    expect(await screen.findByText("Your request didn’t send. Try again.")).toBeTruthy()
    expect(mockShowToast).not.toHaveBeenCalled()
    expect(screen.getByLabelText(ASK)).toBeTruthy()
    expect(screen.queryByText('Requested')).toBeNull()
    // The sheet stays open, with the message in it.
    expect(screen.getByText('Send request')).toBeTruthy()
  })

  it('says Requested when the server says one already exists', async () => {
    api.getPublicProfile.mockResolvedValue({ success: true, data: NOTHING })
    api.createMessageRequest.mockResolvedValue({ success: false, error: 'exists', errorCode: 'CONFLICT' })
    await render(<UserProfile />)

    fireEvent.press(await screen.findByLabelText(ASK))
    fireEvent.press(await screen.findByText('Send request'))

    expect(await screen.findByText('Requested')).toBeTruthy()
    expect(mockShowToast).not.toHaveBeenCalled()
  })

  /*
   * The room card as the server now sends it for somebody still anonymous to
   * you (admin #498): their pseudonym in that room, no `connection`. The lists
   * carry real ids, so a request you already sent cannot be matched to the
   * handle: Connect is offered, and the 409 is what says "Requested".
   */
  it('for somebody still anonymous, a request the lists cannot match turns Requested on the 409', async () => {
    mockParams = { id: 'rh_ben', eventId: 'e1', pseudonym: 'Slow Kite', roomSeed: 'e1:rh_ben' }
    api.getPublicProfile.mockResolvedValue({
      success: true,
      data: { id: 'rh_ben', name: 'Slow Kite', age: 27, identityVisible: false, isOwnProfile: false },
    })
    api.getMessageRequests.mockResolvedValue({
      success: true,
      data: { requests: [{ senderId: 'u_me', recipientId: 'u_ben', status: 'pending' }] },
    } as never)
    api.createMessageRequest.mockResolvedValue({ success: false, error: 'exists', errorCode: 'CONFLICT' })
    await render(<UserProfile />)

    expect(await screen.findByText('Slow Kite')).toBeTruthy()
    fireEvent.press(await screen.findByLabelText(ASK))
    fireEvent.press(await screen.findByText('Send request'))

    expect(await screen.findByText('Requested')).toBeTruthy()
    expect(api.createMessageRequest).toHaveBeenCalledWith('rh_ben', 'hi')
    expect(mockShowToast).not.toHaveBeenCalled()
  })
})

describe('no Like (Wave replaced it, SCRUM-1042)', () => {
  it('a profile with an event but no room card offers Message as a request and no Like; Wave lives on the room page (profileLensPage)', async () => {
    api.getPublicProfile.mockResolvedValue({ success: true, data: { ...BEN, connection: { conversationId: null, request: null } } })
    await render(<UserProfile />)
    expect(await screen.findByLabelText(ASK)).toBeTruthy()
    expect(screen.queryByText('Like')).toBeNull()
  })
})

describe('when the profile does not load', () => {
  it('says it did not load, with Try again and a way back, rather than "not found"', async () => {
    api.getPublicProfile.mockResolvedValueOnce({ success: false, error: 'No internet connection.' })
    api.getProfile.mockResolvedValueOnce({ success: false, error: 'No internet connection.' })
    await render(<UserProfile />)

    expect(await screen.findByText('This profile didn’t load')).toBeTruthy()
    api.getPublicProfile.mockResolvedValueOnce({ success: true, data: { ...BEN, connection: { conversationId: null, request: null } } })
    fireEvent.press(screen.getByText('Try again'))
    expect(await screen.findByLabelText(ASK)).toBeTruthy()
  })

  it('keeps a way back, since the top bar over the hero never drew', async () => {
    api.getPublicProfile.mockResolvedValue({ success: false, error: 'No internet connection.' })
    api.getProfile.mockResolvedValue({ success: false, error: 'No internet connection.' })
    await render(<UserProfile />)

    fireEvent.press(await screen.findByLabelText('Back'))
    expect(router.back).toHaveBeenCalled()
  })

  it('says so plainly when the server has no such profile', async () => {
    api.getPublicProfile.mockResolvedValue({ success: false, error: 'User not found', errorCode: 'NOT_FOUND' })
    api.getProfile.mockResolvedValue({ success: false, error: 'User not found', errorCode: 'NOT_FOUND' })
    await render(<UserProfile />)

    expect(await screen.findByText('This profile isn’t available.')).toBeTruthy()
    expect(screen.queryByText('Try again')).toBeNull()
  })
})

describe('identity fails closed (the server’s `identityVisible`, nothing else)', () => {
  it('shows no photo, bio or name when the flag is absent, even if the fields arrived', async () => {
    // An older route, or a server bug: the fields are present, the flag is not.
    mockParams = { id: 'rh_ben', eventId: 'e1', pseudonym: 'Cosmic Panda', roomSeed: 'g1:rh_ben' }
    api.getPublicProfile.mockResolvedValue({
      success: true,
      data: { id: 'rh_ben', name: 'Ben', photos: ['https://cdn/ben.jpg'], bio: 'Hi', occupation: 'Chef' },
    })
    await render(<UserProfile />)

    // Titled by the room's pseudonym, never by the name that leaked through.
    expect(await screen.findByText('Cosmic Panda')).toBeTruthy()
    expect(screen.queryByText('Ben')).toBeNull()
    // Nothing of theirs is drawn: the note says why, in the pseudonym's name.
    expect(screen.queryByText('bio')).toBeNull()
    expect(screen.queryByText('detail')).toBeNull()
    expect(screen.queryByText('gallery')).toBeNull()
    expect(screen.getByText(stillAnonymous('Cosmic Panda'))).toBeTruthy()
  })

  it('treats identityVisible: false the same, and never titles anybody "Attendee"', async () => {
    api.getPublicProfile.mockResolvedValue({
      success: true,
      data: { id: 'rh_ben', name: 'Attendee', identityVisible: false, connection: undefined },
    })
    await render(<UserProfile />)

    expect(await screen.findByText('Someone')).toBeTruthy()
    expect(screen.queryByText('Attendee')).toBeNull()
  })

  it('does not hand "Attendee" to the thread as their name', async () => {
    mockParams = { id: 'u_ben' }
    api.getPublicProfile.mockResolvedValue({ success: true, data: { id: 'u_ben', name: 'Attendee', identityVisible: false } })
    api.getConversations.mockResolvedValue({
      success: true,
      data: [{ id: 'conv-1', otherUser: { id: 'u_ben', name: 'Attendee' } }],
    })
    await render(<UserProfile />)

    fireEvent.press(await screen.findByText('Message'))
    const params = (router.push as jest.Mock).mock.calls[0][0].params
    expect(params.conversationId).toBe('conv-1')
    expect(params.otherUserName).toBeUndefined()
  })

  it('shows identity when the server says so', async () => {
    api.getPublicProfile.mockResolvedValue({ success: true, data: { ...BEN, age: 29, connection: { conversationId: null, request: null } } })
    await render(<UserProfile />)

    expect(await screen.findByText('Ben, 29')).toBeTruthy()
    expect(screen.getByText('Hi')).toBeTruthy()
  })
})

it('leaves the profile after blocking from it', async () => {
  api.getPublicProfile.mockResolvedValue({ success: true, data: { ...BEN, connection: { conversationId: null, request: null } } })
  await render(<UserProfile />)

  fireEvent.press(await screen.findByLabelText('Report or block'))
  const onBlock = (showUserSafetyActions as jest.Mock).mock.calls[0][2]
  onBlock()
  expect(router.back).toHaveBeenCalled()
})

describe('a request they sent you, opened from their profile (R4.1 6.2)', () => {
  const RECEIVED = { ...BEN, id: 'u_ben', connection: { conversationId: null, request: 'received' as const } }
  const pending = [{ id: 'req-1', senderId: 'u_ben', message: 'Saw you at Toit. Coffee?', status: 'pending' }]

  beforeEach(() => {
    mockParams = { id: 'u_ben' }
    api.getPublicProfile.mockResolvedValue({ success: true, data: RECEIVED })
    api.getMessageRequests.mockResolvedValue({ success: true, data: { requests: pending } } as never)
  })

  it('shows who asked and their note verbatim, with Decline and Accept in the tray', async () => {
    await render(<UserProfile />)
    expect(await screen.findByText('Ben wants to message you')).toBeTruthy()
    expect(screen.getByText('Saw you at Toit. Coffee?')).toBeTruthy()
    expect(screen.getByLabelText('Accept Ben’s request')).toBeTruthy()
    expect(screen.getByLabelText('Decline Ben’s request')).toBeTruthy()
    // The tray is theirs: no Like and no Connect beside it.
    expect(screen.queryByLabelText(ASK)).toBeNull()
  })

  it('Accept answers that request, says success once, and opens the chat', async () => {
    api.respondToMessageRequest.mockResolvedValue({ success: true, data: { success: true, status: 'accepted', conversationId: 'conv-5', sender: { id: 'u_ben', name: 'Ben', avatar: null } } })
    await render(<UserProfile />)
    await fireEvent.press(await screen.findByLabelText('Accept Ben’s request'))
    await waitFor(() => expect(api.respondToMessageRequest).toHaveBeenCalledWith('req-1', 'accept'))
    await waitFor(() => expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ params: expect.objectContaining({ conversationId: 'conv-5' }) })))
  })

  it('Decline answers it and leaves nothing to offer, since a pair has one request for all time', async () => {
    api.respondToMessageRequest.mockResolvedValue({ success: true, data: { success: true, status: 'declined', conversationId: null, sender: { id: 'u_ben', name: 'Ben', avatar: null } } })
    await render(<UserProfile />)
    await fireEvent.press(await screen.findByLabelText('Decline Ben’s request'))
    await waitFor(() => expect(api.respondToMessageRequest).toHaveBeenCalledWith('req-1', 'decline'))
    expect(await screen.findByText('Declined')).toBeTruthy()
    expect(screen.queryByText('Ben wants to message you')).toBeNull()
  })

  it('a refused answer says so and keeps the prompt', async () => {
    api.respondToMessageRequest.mockResolvedValue({ success: false, error: 'nope' })
    await render(<UserProfile />)
    await fireEvent.press(await screen.findByLabelText('Accept Ben’s request'))
    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith("Couldn’t accept that request. Try again.", 'error', { haptic: 'error' }))
    expect(screen.getByText('Ben wants to message you')).toBeTruthy()
  })

  it('stays Requested when the request cannot be matched (a room handle)', async () => {
    api.getMessageRequests.mockResolvedValue({ success: true, data: { requests: [{ ...pending[0], senderId: 'u_other' }] } } as never)
    await render(<UserProfile />)
    expect(await screen.findByText('Requested')).toBeTruthy()
    expect(screen.queryByText('Ben wants to message you')).toBeNull()
  })
})

describe('their badges', () => {
  // profile-badges.itest.ts: `{ kind, label }[]`, top-level on `GET /users/:id` beside `friend`, for whoever may see who they are;
  // the key is absent otherwise. The page reads them from that one answer and asks nothing more.
  const NIGHTS = [{ kind: 'nights_out', label: '5+ nights this month' }]
  const connection = { conversationId: null, request: null }
  const openWith = async (users: Record<string, unknown>) => {
    api.getPublicProfile.mockResolvedValue({ success: true, data: { ...BEN, connection, ...users } } as never)
    await render(<UserProfile />)
    await screen.findByLabelText(ASK)
  }

  it('reads them from the one answer, and asks nothing more', async () => {
    await openWith({ friend: { state: 'none', canAdd: true }, badges: NIGHTS })
    expect(await screen.findByLabelText('Badge: 5+ nights this month')).toBeTruthy()
    expect(api.getPublicProfile).toHaveBeenCalledTimes(1)
    expect(api.getProfile).not.toHaveBeenCalled()
  })

  it('a missing `badges` is none: nothing drawn, and nothing more asked', async () => {
    await openWith({ friend: { state: 'none', canAdd: true } })
    expect(screen.queryByLabelText(/^Badge:/)).toBeNull()
    expect(api.getProfile).not.toHaveBeenCalled()
  })

  it('draws nothing for none earned, or for a `badges` that is not a list', async () => {
    await openWith({ badges: [] })
    expect(screen.queryByLabelText(/^Badge:/)).toBeNull()
    await screen.unmount()
    await openWith({ badges: 'nights_out' })
    expect(screen.queryByLabelText(/^Badge:/)).toBeNull()
  })

  it('draws none for somebody still anonymous to you, whatever the payload carries', async () => {
    api.getPublicProfile.mockResolvedValue({ success: true, data: { id: 'rh_ben', name: 'Amber Fox', identityVisible: false, badges: NIGHTS } })
    await render(<UserProfile />)
    await screen.findByLabelText(ASK)
    expect(screen.queryByLabelText(/^Badge:/)).toBeNull()
    expect(api.getProfile).not.toHaveBeenCalled()
  })

  it('a late answer for somebody the page has moved on from is not drawn on the next person', async () => {
    let answerBen: (v: unknown) => void = () => {}
    api.getPublicProfile.mockImplementation(((id: string) =>
      id === 'rh_ben' ? new Promise((r) => (answerBen = r)) : Promise.resolve({ success: true, data: { ...BEN, id, name: 'Cleo', connection } })) as never)
    const view = await render(<UserProfile />)
    mockParams = { id: 'rh_cleo', eventId: 'e1' }
    await view.rerender(<UserProfile />)
    await screen.findByText('Cleo')
    await act(async () => answerBen({ success: true, data: { ...BEN, connection, badges: NIGHTS } }))
    expect(screen.queryByLabelText(/^Badge:/)).toBeNull()
  })
})

/*
 * D-M12 / D-LM4 / D-LM12: a revealed profile with nothing filled in says so (it was a black void above the dock); your own
 * page says it is how others see you, with Edit; the dock's note is capped at the meta role.
 * Negative control: without `ProfileBody`'s empty line, the self line or the note's cap, these fail.
 */
describe('one profile body', () => {
  it('a revealed profile with no sections says "Nothing here yet", and the dock note is capped', async () => {
    mockParams = { id: 'u_ben' }
    api.getPublicProfile.mockResolvedValue({ success: true, data: { ...BEN, bio: '', photos: [], connection: { conversationId: 'c1', request: null } } })
    await render(<UserProfile />)
    expect(await screen.findByText(PROFILE_EMPTY)).toBeTruthy()
    expect(screen.getByText('You can message each other.').props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.meta)
  })

  it('an unrevealed profile lets its note explain the absence: no "Nothing here yet"', async () => {
    api.getPublicProfile.mockResolvedValue({ success: true, data: { id: 'rh_ben', identityVisible: false } })
    await render(<UserProfile />)
    expect(await screen.findByText(/hasn’t revealed who they are yet/)).toBeTruthy()
    expect(screen.queryByText(PROFILE_EMPTY)).toBeNull()
  })

  it('the work field is a label, never the stored code (MED-1, OD-3 keeps it on an unrevealed profile; the city goes, D-030)', async () => {
    api.getWorkFields.mockResolvedValue({ success: true, data: { workFields: [{ slug: 'data_ai', label: 'Data & AI' }] } } as never)
    api.getPublicProfile.mockResolvedValue({ success: true, data: { id: 'rh_ben', identityVisible: false, work_field: 'data_ai', location: 'Bengaluru' } } as never)
    await render(<UserProfile />)
    expect(await screen.findByText('Data & AI')).toBeTruthy()
    expect(screen.queryByText(/data_ai|Bengaluru/)).toBeNull()
  })

  it('when GET /users/:id fails the /profiles/:id fallback (nested under profile, YOU-13) fails closed: no age, no location (D-030)', async () => {
    api.getPublicProfile.mockResolvedValue({ success: false, error: 'boom' } as never)
    api.getProfile.mockResolvedValue({ success: true, data: { name: 'Ben', interests: [], profile: { age: 29, location: 'Bengaluru', photos: ['https://cdn/ben.jpg'] } } } as never)
    await render(<UserProfile />)
    expect(await screen.findByText('Someone')).toBeTruthy()
    // Only your own id skips it (D-088).
    expect(api.getProfile).toHaveBeenCalledWith(mockParams.id)
    expect(screen.queryByText(/29|Bengaluru/)).toBeNull()
    expect(screen.queryByTestId('hero-subtitle')).toBeNull()
  })

  it('an unrevealed profile opened by id draws no interest chips, whatever the payload carries (YOU-03)', async () => {
    api.getPublicProfile.mockResolvedValue({
      success: true,
      data: { id: 'rh_ben', identityVisible: false, interests: [{ name: 'Vinyl' }, { name: 'Chess' }], sharedInterests: ['Vinyl'], work_field: 'Design' },
    } as never)
    await render(<UserProfile />)
    expect(await screen.findByText(/hasn’t revealed who they are yet/)).toBeTruthy()
    for (const chip of ['Vinyl', 'Chess', 'Interests']) expect(screen.queryByText(chip)).toBeNull()
  })

  it('your own profile says it is how others see you, with Edit', async () => {
    mockParams = { id: 'u_me' }
    api.getPublicProfile.mockResolvedValue({ success: true, data: { ...BEN, id: 'u_me', isOwnProfile: true } })
    await render(<UserProfile />)
    expect(await screen.findByText(SELF_PREVIEW)).toBeTruthy()
    fireEvent.press(screen.getByTestId('profile-self-edit'))
    expect(router.push).toHaveBeenCalledWith('/edit-profile')
  })

  it('your own page that did not load says so: never the fallback, which would call you unrevealed (D-088)', async () => {
    mockParams = { id: 'u_me' }
    api.getPublicProfile.mockResolvedValue({ success: false, error: 'down' })
    // It would answer, and must not be asked.
    api.getProfile.mockResolvedValue({ success: true, data: { name: 'Ben', interests: [], profile: {} } } as never)
    await render(<UserProfile />)
    expect(await screen.findByText('This profile didn’t load')).toBeTruthy()
    expect(screen.getByText('Try again')).toBeTruthy()
    expect(screen.queryByText(/hasn’t revealed who they are yet/)).toBeNull()
    expect(api.getProfile).not.toHaveBeenCalled()
  })

  it('your own profile is the violet world (you), not rose: its Edit is lit (rc7 D11; board C: one positive look)', async () => {
    mockParams = { id: 'u_me' }
    api.getPublicProfile.mockResolvedValue({ success: true, data: { ...BEN, id: 'u_me', isOwnProfile: true } })
    await render(<UserProfile />)
    await screen.findByText(SELF_PREVIEW)
    const fills = JSON.stringify(screen.toJSON())
    expect(isLitControl(screen.getByTestId('profile-self-edit'))).toBe(true)
    expect(fills).not.toContain(COLOR.selectionRoseFill)
  })
})
