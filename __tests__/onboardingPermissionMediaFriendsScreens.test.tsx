/*
 * Location, Photos, Bring your friends, Preferences (Flow 2): the precise-location notice, the Settings sheet, a photo's
 * progress and its Retry, the friends primary that never dies, and the anonymity switch.
 */
import { act, fireEvent, render, screen, userEvent, waitFor, within } from '@testing-library/react-native'
import React from 'react'
import { StyleSheet } from 'react-native'

import { H } from '../lib/haptics'

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
const mockCommit = jest.fn(async (_patch?: unknown) => true)
let mockDraft: Record<string, unknown> = {}
let mockSaving = false
const mockPerm = jest.fn()
const mockSelect = jest.fn()
const mockUpload = jest.fn()
const mockInvite = jest.fn()
const mockPulled = jest.fn(async (..._a: unknown[]) => ({ pulled: [] as unknown[], live: null as string[] | null }))
const mockSeen = jest.fn()
let mockFocused = true
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() }, useFocusEffect: jest.fn(), useIsFocused: () => mockFocused }))
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('../lib/perf', () => ({ ScreenProfiler: ({ children }: { children: React.ReactNode }) => children }))
jest.mock('../lib/useOnboarding', () => ({
  useOnboarding: () => ({ draft: mockDraft, loaded: true, saving: mockSaving, commit: mockCommit, skip: jest.fn(), goBack: jest.fn() }),
}))
jest.mock('../lib/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }))
jest.mock('../components/Toast', () => ({ useToast: () => ({ showToast: jest.fn() }) }))
jest.mock('../components/OptimizedImage', () => ({ OptimizedImage: () => null }))
jest.mock('../lib/photoUtils', () => ({
  selectPhoto: () => mockSelect(),
  uploadPhoto: (...args: unknown[]) => mockUpload(...args),
  loadPulledPhotos: (...args: unknown[]) => mockPulled(...args),
}))
jest.mock('../lib/pulledNotices', () => ({ markPulledSeen: (...args: unknown[]) => mockSeen(...args) }))
jest.mock('../lib/useFriendInvite', () => ({ useFriendInvite: () => mockInvite() }))
jest.mock('../lib/cityStorage', () => ({ readStoredCity: jest.fn(async () => ({ city: 'Bengaluru', source: 'chosen' })) }))
// Every creature is drawn by this one component: a marker in its place makes "no creature on onboarding" checkable (direction A).
jest.mock('../components/ds/Creature', () => {
  const { View: MockView } = jest.requireActual('react-native')
  return { ...jest.requireActual('../components/ds/Creature'), Creature: () => <MockView testID="creature-glyph" /> }
})
const noCreature = () => expect(screen.queryByTestId('creature-glyph', { includeHiddenElements: true })).toBeNull()
const mockRequest = jest.fn(async () => ({ status: 'denied' }))
jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: (...args: unknown[]) => mockPerm(...args),
  requestForegroundPermissionsAsync: () => mockRequest(),
}))
// The live map is native (MapLibre): a stand-in that records what the step hands it (its own tests: liveCityMap.test.tsx).
const mockLive = jest.fn()
let mockMapLive = true
jest.mock('../components/onboarding/LiveCityMap', () => {
  const R = jest.requireActual('react')
  return {
    LiveCityMap: (p: { onLive?: (live: boolean) => void }) => {
      mockLive(p)
      R.useEffect(() => p.onLive?.(mockMapLive), [p])
      return null
    },
  }
})
const mockFix = jest.fn()
jest.mock('../lib/locationFix', () => ({ ...jest.requireActual('../lib/locationFix'), roughFix: (...a: unknown[]) => mockFix(...a) }))
let mockReduce = false
jest.mock('../lib/motion', () => ({ ...jest.requireActual('../lib/motion'), useReducedMotion: () => mockReduce }))

import LocationScreen from '../app/onboarding/location'
import MediaScreen from '../app/onboarding/media'
import { PhotoTile } from '../components/onboarding/PhotoTile'
import { photoNote } from '../components/onboarding/photoTiles'
import PreferencesScreen from '../app/onboarding/preferences'
import { COLOR, RADIUS } from '../lib/design/tokens'
import { mapCreditLine } from '../lib/mapStyleEmber'
import { stepPayload } from '../lib/onboarding'

const HIDDEN = { includeHiddenElements: true }

beforeEach(() => {
  jest.clearAllMocks()
  mockDraft = {}
  mockSaving = false
  mockReduce = false
  mockMapLive = true
  mockFocused = true
  mockRequest.mockImplementation(async () => ({ status: 'denied' }))
  mockPulled.mockImplementation(async () => ({ pulled: [], live: null }))
})

describe('location', () => {
  it('a still of the lit map, naming no city even with a browsed one stored (SCRUM-997), and no creature', async () => {
    mockPerm.mockResolvedValue({ granted: false, canAskAgain: true })
    await render(<LocationScreen />)
    expect(screen.getByRole('header', { name: 'See what’s on near you' })).toBeTruthy()
    expect(await screen.findByTestId('location-map', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.queryByText(/bengaluru/i, HIDDEN)).toBeNull()
    expect(screen.queryByText(/NEAR YOU/, HIDDEN)).toBeNull()
    expect(screen.queryByTestId('precise-off-notice')).toBeNull()
    expect(screen.getByText('Maybe later')).toBeTruthy()
    noCreature()
  })

  type LiveProps = { you: [number, number] | null; onShown?: () => void }
  const lastLive = () => mockLive.mock.calls[mockLive.mock.calls.length - 1][0] as LiveProps
  const allow = async () => {
    mockPerm.mockResolvedValue({ granted: false, canAskAgain: true, status: 'undetermined' })
    mockRequest.mockImplementation(async () => ({ status: 'granted' }))
    await render(<LocationScreen />)
    fireEvent.press(screen.getByRole('button', { name: 'Allow location' }))
  }

  it('the still carries the map’s own credit, pins the middle, and grows to the dock from a height it never goes under (mock-up 26)', async () => {
    mockPerm.mockResolvedValue({ granted: false, canAskAgain: true })
    await render(<LocationScreen />)
    expect(screen.getAllByText(mapCreditLine(false), HIDDEN)).toHaveLength(1)
    expect(screen.getByRole('button', { name: `Map data, ${mapCreditLine(false)}` })).toBeTruthy()
    expect(screen.getByTestId('location-pin', HIDDEN)).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId('location-map', HIDDEN).props.style)).toMatchObject({ flexGrow: 1, minHeight: 232, borderRadius: RADIUS.card, borderWidth: 1, borderColor: COLOR.hairline })
    expect(StyleSheet.flatten(screen.getByTestId('onboarding-body').props.style).flexGrow).toBe(1)
  })

  it('the live map sits over the still, with nowhere to fly to before Allow, and neither is read by a screen reader', async () => {
    mockPerm.mockResolvedValue({ granted: false, canAskAgain: true })
    await render(<LocationScreen />)
    expect(lastLive().you).toBeNull()
    expect(screen.getByTestId('location-picture', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.queryByTestId('location-picture')).toBeNull()
  })

  it('covered by the next step (still mounted under it), the live map is let go', async () => {
    mockPerm.mockResolvedValue({ granted: false, canAskAgain: true })
    mockFocused = false
    await render(<LocationScreen />)
    expect(mockLive).not.toHaveBeenCalled()
  })

  it('the credit’s sources, open as the step moves on, do not stay over the next step; the credit does', async () => {
    mockPerm.mockResolvedValue({ granted: false, canAskAgain: true })
    const view = await render(<LocationScreen />)
    const credit = { name: `Map data, ${mapCreditLine(false)}` }
    await userEvent.press(screen.getByRole('button', credit))
    expect(screen.getAllByRole('link').length).toBeGreaterThan(0)
    mockFocused = false
    await view.rerender(<LocationScreen />)
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByRole('button', credit)).toBeTruthy()
  })

  it('Back during the wait: the step has gone, and nothing commits after it', async () => {
    mockFix.mockResolvedValue({ coords: { longitude: 77.6, latitude: 12.97 } })
    await allow()
    await waitFor(() => expect(lastLive().you).toEqual([77.6, 12.97]))
    await act(async () => screen.unmount())
    await new Promise((r) => setTimeout(r, 50))
    expect(mockCommit).not.toHaveBeenCalled()
  })

  it('Allow again after a save that failed: no second wait for a flight already shown', async () => {
    mockFix.mockResolvedValue({ coords: { longitude: 77.6, latitude: 12.97 } })
    mockCommit.mockResolvedValueOnce(false)
    await allow()
    await waitFor(() => expect(lastLive().you).toEqual([77.6, 12.97]))
    await act(async () => lastLive().onShown?.())
    await waitFor(() => expect(mockCommit).toHaveBeenCalledTimes(1))
    fireEvent.press(screen.getByRole('button', { name: 'Allow location' }))
    await waitFor(() => expect(mockCommit).toHaveBeenCalledTimes(2))
    expect(mockFix).toHaveBeenCalledTimes(1)
  })

  it('on Allow the map flies to the fix and lights what is near; the step moves on only once it has (owner, 2026-11-01)', async () => {
    mockFix.mockResolvedValue({ coords: { longitude: 77.6, latitude: 12.97 } })
    await allow()
    await waitFor(() => expect(lastLive().you).toEqual([77.6, 12.97]))
    // Still flying: nothing committed yet.
    expect(mockCommit).not.toHaveBeenCalled()
    await act(async () => lastLive().onShown?.())
    await waitFor(() => expect(mockCommit).toHaveBeenCalledWith({ share_location: true }))
  })

  it('on Allow with no fix in time, the step moves on without a flight', async () => {
    mockFix.mockRejectedValue(new Error('timeout'))
    await allow()
    await waitFor(() => expect(mockCommit).toHaveBeenCalledWith({ share_location: true }))
    expect(lastLive().you).toBeNull()
  })

  it('with no live map (offline, failed, still drawing) Allow asks for no fix and moves on', async () => {
    mockMapLive = false
    await allow()
    await waitFor(() => expect(mockCommit).toHaveBeenCalledWith({ share_location: true }))
    expect(mockFix).not.toHaveBeenCalled()
  })

  it('a map that never says it has shown you: the step moves on at the cap, fix included (5 s)', async () => {
    mockFix.mockResolvedValue({ coords: { longitude: 77.6, latitude: 12.97 } })
    await allow()
    await waitFor(() => expect(lastLive().you).toEqual([77.6, 12.97]))
    expect(mockCommit).not.toHaveBeenCalled()
    await waitFor(() => expect(mockCommit).toHaveBeenCalledWith({ share_location: true }), { timeout: 6000 })
  }, 10000)

  it('under Reduce Motion there is no live map, only the still, and Allow asks for no fix', async () => {
    mockReduce = true
    await allow()
    await waitFor(() => expect(mockCommit).toHaveBeenCalledWith({ share_location: true }))
    expect(mockLive).not.toHaveBeenCalled()
    expect(mockFix).not.toHaveBeenCalled()
    expect(screen.getByTestId('location-map', { includeHiddenElements: true })).toBeTruthy()
  })

  it('Precise Location off is said above the map, which takes what is left', async () => {
    mockPerm.mockResolvedValue({ granted: true, canAskAgain: true, ios: { accuracy: 'reduced' } })
    await render(<LocationScreen />)
    expect(await screen.findByTestId('precise-off-notice')).toBeTruthy()
    expect(screen.getByText('Precise location is off, so check-in can’t confirm you’re inside the venue. Turn it on in Settings.')).toBeTruthy()
  })

  it('a location the phone will not ask for again opens the Settings sheet, and the step waits', async () => {
    mockPerm.mockResolvedValue({ granted: false, canAskAgain: false })
    await render(<LocationScreen />)
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    expect(await screen.findByText('Turn this on in Settings')).toBeTruthy()
    expect(mockCommit).not.toHaveBeenCalled()
  })
})

describe('photos', () => {
  const picked = { ok: true, uri: 'file://one.jpg' }

  it('empty, the main place takes the page down to the dock and says what the main photo is (mock-up 25)', async () => {
    await render(<MediaScreen />)
    const well = screen.getByTestId('media-add-well')
    expect(StyleSheet.flatten(well.props.style)).toMatchObject({ flexGrow: 1, minHeight: 232, borderRadius: RADIUS.card, backgroundColor: COLOR.surface })
    expect(StyleSheet.flatten(screen.getByTestId('onboarding-body').props.style).flexGrow).toBe(1)
    // Said once, inside the place: not again over the grid. The button reads it as its hint.
    expect(screen.getAllByText(photoNote(0))).toHaveLength(1)
    expect(within(well).getByText(photoNote(0))).toBeTruthy()
    expect(screen.getByLabelText('Add your main photo').props.accessibilityHint).toBe(photoNote(0))
  })

  it('with a photo up the page is a grid again: the note goes over it and nothing grows (control)', async () => {
    mockDraft = { photos: ['https://cdn/one.jpg'] }
    await render(<MediaScreen />)
    expect(StyleSheet.flatten(screen.getByTestId('onboarding-body').props.style).flexGrow).toBeUndefined()
    expect(screen.getByText(photoNote(1))).toBeTruthy()
    expect(within(screen.getByTestId('media-add-well')).queryByText(/Main photo/)).toBeNull()
  })

  it('a small empty place opens the picker too, and only the main one is offered to a screen reader', async () => {
    mockSelect.mockResolvedValue({ ok: false, cancelled: true })
    await render(<MediaScreen />)
    expect(screen.queryByTestId('media-slot-hint-3')).toBeNull()
    await userEvent.press(screen.getByTestId('media-slot-hint-3', HIDDEN))
    expect(mockSelect).toHaveBeenCalledTimes(1)
  })

  it('a small empty place opens nothing while a photo is on its way (control)', async () => {
    mockSelect.mockResolvedValue(picked)
    mockUpload.mockImplementation(() => new Promise(() => {}))
    await render(<MediaScreen />)
    void userEvent.press(screen.getByLabelText('Add your main photo'))
    await screen.findByLabelText('Uploading photo')
    await userEvent.press(screen.getByTestId('media-slot-hint-1', HIDDEN))
    expect(mockSelect).toHaveBeenCalledTimes(1)
  })

  it('while Continue or Skip saves, neither the well nor a small place opens the picker over the next step', async () => {
    mockSaving = true
    mockSelect.mockResolvedValue(picked)
    await render(<MediaScreen />)
    await userEvent.press(screen.getByLabelText('Add your main photo'))
    await userEvent.press(screen.getByTestId('media-slot-hint-1', HIDDEN))
    expect(mockSelect).not.toHaveBeenCalled()
  })

  it('a small place is no stop for a keyboard (it has no name; the well does the same), and its ripple keeps to its corners', async () => {
    await render(<MediaScreen />)
    const slot = screen.getByTestId('media-slot-hint-0', HIDDEN)
    expect(slot.props.focusable).toBe(false)
    expect(StyleSheet.flatten(slot.props.style).overflow).toBe('hidden')
  })

  it('an empty step is one large well, and its primary is Choose a photo: the picker, never a save of nothing', async () => {
    mockSelect.mockResolvedValue({ ok: false, cancelled: true })
    await render(<MediaScreen />)
    expect(screen.getByRole('header', { name: 'Add a photo' })).toBeTruthy()
    expect(screen.getByLabelText('Add your main photo')).toBeTruthy()
    expect(screen.queryByTestId('media-you-they')).toBeNull()
    expect(screen.getByText('Choose a photo')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    expect(mockSelect).toHaveBeenCalledTimes(1)
    expect(mockCommit).not.toHaveBeenCalled()
    expect(screen.getByText('Skip')).toBeTruthy()
    noCreature()
  })

  it('coming back and removing the last saved photo keeps Continue, which saves the removal (control: a first visit offers the picker)', async () => {
    mockDraft = { photos: ['https://cdn/one.jpg'] }
    await render(<MediaScreen />)
    await fireEvent.press(screen.getByLabelText(/^Remove/))
    expect(screen.getByText('Continue')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    expect(mockCommit).toHaveBeenCalledWith({ photos: [] })
  })

  it('two quick taps open one picker', async () => {
    let resolve: (v: unknown) => void = () => {}
    mockSelect.mockReturnValue(new Promise((r) => (resolve = r)))
    await render(<MediaScreen />)
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    await fireEvent.press(screen.getByLabelText('Add your main photo'))
    expect(mockSelect).toHaveBeenCalledTimes(1)
    resolve({ ok: false, cancelled: true })
  })

  it('with a main photo up it is shown twice, clear and blurred ("You see · They see"), and Continue saves it', async () => {
    mockDraft = { photos: ['https://cdn/one.jpg'] }
    await render(<MediaScreen />)
    const pair = screen.getByTestId('media-you-they')
    expect(pair.props.accessibilityLabel).toBe('Your photo, and how it looks to people before you show who you are: blurred')
    expect(screen.getByText('You see · They see', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByTestId('media-they-see', { includeHiddenElements: true }).props.blurRadius).toBeGreaterThan(0)
    expect(screen.getByTestId('media-you-see', { includeHiddenElements: true }).props.blurRadius ?? 0).toBe(0)
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    expect(mockCommit).toHaveBeenCalledWith({ photos: ['https://cdn/one.jpg'] })
  })

  it('an empty step draws its six places: the main well marked "Main photo", and five small slots under it (GO-11, A11)', async () => {
    await render(<MediaScreen />)
    expect(screen.getByText('Main photo')).toBeTruthy()
    expect(screen.getAllByTestId(/^media-slot-hint-/, { includeHiddenElements: true })).toHaveLength(5)
    // One copy line for the limit: the subtitle's "Up to six.", not a second "Add up to 6." under it.
    expect(screen.queryByText(/up to 6/i)).toBeNull()
  })

  it('with two photos and the add well, three small slots say what is left', async () => {
    mockDraft = { photos: ['a', 'b'].map((k) => `https://media/${k}`) }
    await render(<MediaScreen />)
    await screen.findByLabelText('Add a photo')
    expect(screen.getAllByTestId(/^media-slot-hint-/, { includeHiddenElements: true })).toHaveLength(3)
  })

  it('an uploading tile shows its ring and percentage, is not “made main”, and carries no label pill', async () => {
    await render(
      <PhotoTile tile={{ key: 'k', state: 'uploading', uri: 'f', progress: 0.62 }} index={1} slot={160} onMakeMain={jest.fn()} onRemove={jest.fn()} onRetry={jest.fn()} />
    )
    expect(screen.getByText('62%')).toBeTruthy()
    expect(screen.getByLabelText('Uploading photo').props.accessibilityValue).toMatchObject({ now: 62 })
    expect(screen.queryByText('Make main')).toBeNull()
    expect(screen.getByLabelText('Photo 2, uploading').props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('Continue waits while a tile uploads', async () => {
    mockSelect.mockResolvedValue(picked)
    let finish: (value: unknown) => void = () => {}
    mockUpload.mockImplementation(() => new Promise((resolve) => (finish = resolve)))
    await render(<MediaScreen />)
    const pressing = fireEvent.press(screen.getByLabelText('Add your main photo'))
    await waitFor(() => expect(screen.getByTestId('onboarding-primary').props.accessibilityState).toMatchObject({ disabled: true }))
    await act(async () => finish({ success: true, url: 'https://media/one' }))
    await pressing
    expect(screen.getByTestId('onboarding-primary').props.accessibilityState).toMatchObject({ disabled: false })
  })

  it('a failed upload keeps its file under Retry with one H.error, and Retry sends the same file again', async () => {
    const error = jest.spyOn(H, 'error').mockImplementation(() => {})
    mockSelect.mockResolvedValue(picked)
    mockUpload.mockResolvedValueOnce({ success: false, error: 'x' }).mockResolvedValueOnce({ success: true, url: 'https://media/one' })
    await render(<MediaScreen />)
    await fireEvent.press(screen.getByLabelText('Add your main photo'))
    expect(screen.getByText('Didn’t upload')).toBeTruthy()
    expect(error).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByTestId('photo-retry-0'))
    expect(mockUpload).toHaveBeenLastCalledWith('file://one.jpg', 'u1', undefined, 'profile', expect.any(Function))
    expect(screen.queryByText('Didn’t upload')).toBeNull()
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    expect(mockCommit).toHaveBeenCalledWith({ photos: ['https://media/one'] })
  })

  it('making another photo the main one ticks the selection once and puts it first', async () => {
    const select = jest.spyOn(H, 'select').mockImplementation(() => {})
    mockDraft = { photos: ['https://media/a', 'https://media/b'] }
    await render(<MediaScreen />)
    await fireEvent.press(screen.getByLabelText('Make photo 2 your main photo'))
    expect(select).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    expect(mockCommit).toHaveBeenCalledWith({ photos: ['https://media/b', 'https://media/a'] })
  })

  describe('a photo moderation took down (2.3 #19, C13)', () => {
    const PULLED = { pulledAt: '2026-10-20T10:00:00Z', wasMain: false }
    const REMOVED = 'Removed. This photo didn’t meet the photo rules. Add a different photo'

    it('is an empty tile with the shield glyph, beside the photos, and the add well is still there', async () => {
      mockDraft = { photos: ['https://media/a', 'https://media/b'] }
      mockPulled.mockResolvedValue({ pulled: [PULLED], live: null })
      await render(<MediaScreen />)
      await screen.findByTestId('photo-tile-pulled')
      expect(screen.getByLabelText(REMOVED)).toBeTruthy()
      expect(screen.queryByText(/photo rules/)).toBeNull()
      expect(screen.getByLabelText('Add a photo')).toBeTruthy()
      expect(mockPulled).toHaveBeenCalledWith('u1')
    })

    it('× clears it for good, and says so to the phone so it is not drawn again', async () => {
      mockDraft = { photos: ['https://media/a'] }
      mockPulled.mockResolvedValue({ pulled: [PULLED], live: null })
      await render(<MediaScreen />)
      await fireEvent.press(await screen.findByLabelText('Dismiss removed photo'))
      expect(screen.queryByTestId('photo-tile-pulled')).toBeNull()
      expect(mockSeen).toHaveBeenCalledWith('u1', PULLED)
    })

    it('adding a different photo takes its notice away', async () => {
      mockDraft = { photos: ['https://media/a'] }
      mockPulled.mockResolvedValue({ pulled: [PULLED], live: null })
      mockSelect.mockResolvedValue(picked)
      mockUpload.mockResolvedValue({ success: true, url: 'https://media/two' })
      await render(<MediaScreen />)
      await fireEvent.press(await screen.findByLabelText(REMOVED))
      await waitFor(() => expect(screen.queryByTestId('photo-tile-pulled')).toBeNull())
      expect(mockSeen).toHaveBeenCalledWith('u1', PULLED)
    })

    it('a removed main photo says the next one is main now, and where to write', async () => {
      mockDraft = { photos: ['https://media/a'] }
      mockPulled.mockResolvedValue({ pulled: [{ ...PULLED, wasMain: true }], live: null })
      await render(<MediaScreen />)
      await screen.findByTestId('media-main-pulled')
      expect(screen.getByText('Your main photo was removed. The next one is your main photo now.')).toBeTruthy()
      expect(screen.getByText(/Think we got it wrong\? Write to/)).toBeTruthy()
    })

    it('with nothing left, it is only "Your main photo was removed."', async () => {
      mockDraft = {}
      mockPulled.mockResolvedValue({ pulled: [{ ...PULLED, wasMain: true }], live: null })
      await render(<MediaScreen />)
      await screen.findByText('Your main photo was removed.')
    })

    it('H2: the draft is reconciled with the photos that are up: Continue never sends a pulled URL, and keeps what is not saved yet', async () => {
      mockDraft = { photos: ['https://media/a', 'https://media/pulled', 'https://media/b'] }
      mockPulled.mockResolvedValue({ pulled: [PULLED], live: ['https://media/a', 'https://media/b'] })
      mockSelect.mockResolvedValue(picked)
      mockUpload.mockResolvedValue({ success: true, url: 'https://media/new' })
      await render(<MediaScreen />)
      await screen.findByTestId('photo-tile-pulled')
      // A photo added here and not saved yet is not in the profile's list: it is kept.
      await fireEvent.press(screen.getByLabelText('Add a photo'))
      await waitFor(() => expect(mockUpload).toHaveBeenCalled())
      await fireEvent.press(screen.getByTestId('onboarding-primary'))
      expect(mockCommit).toHaveBeenCalledWith({ photos: ['https://media/a', 'https://media/b', 'https://media/new'] })
      expect(JSON.stringify(mockCommit.mock.calls)).not.toContain('pulled')
    })

    it('H2: nothing pulled means the draft is the draft, even when the profile lists fewer photos', async () => {
      mockDraft = { photos: ['https://media/a', 'https://media/b'] }
      mockPulled.mockResolvedValue({ pulled: [], live: ['https://media/a'] })
      await render(<MediaScreen />)
      await screen.findByLabelText('Add a photo')
      await fireEvent.press(screen.getByTestId('onboarding-primary'))
      expect(mockCommit).toHaveBeenCalledWith({ photos: ['https://media/a', 'https://media/b'] })
    })

    it('H2: a profile read that failed (no list) judges nothing', async () => {
      mockDraft = { photos: ['https://media/a', 'https://media/pulled'] }
      mockPulled.mockResolvedValue({ pulled: [PULLED], live: null })
      await render(<MediaScreen />)
      await screen.findByTestId('photo-tile-pulled')
      await fireEvent.press(screen.getByTestId('onboarding-primary'))
      expect(mockCommit).toHaveBeenCalledWith({ photos: ['https://media/a', 'https://media/pulled'] })
    })

    it('H2: the draft read again later (a save swaps the uploads) is still held to the photos that are up', async () => {
      mockDraft = { photos: ['https://media/a', 'https://media/pulled'] }
      mockPulled.mockResolvedValue({ pulled: [PULLED], live: ['https://media/a'] })
      const view = await render(<MediaScreen />)
      await screen.findByTestId('photo-tile-pulled')
      mockDraft = { photos: ['https://media/a', 'https://media/pulled'].slice() }
      await view.rerender(<MediaScreen />)
      await fireEvent.press(screen.getByTestId('onboarding-primary'))
      expect(mockCommit).toHaveBeenLastCalledWith({ photos: ['https://media/a'] })
    })

    it('five photos leave the sixth place to the well: no empty tile takes it', async () => {
      mockDraft = { photos: ['a', 'b', 'c', 'd', 'e'].map((k) => `https://media/${k}`) }
      mockPulled.mockResolvedValue({ pulled: [PULLED], live: null })
      await render(<MediaScreen />)
      await screen.findByLabelText('Add a photo')
      expect(screen.queryByTestId('photo-tile-pulled')).toBeNull()
    })
  })

  it('a cancelled picker adds no tile', async () => {
    mockSelect.mockResolvedValue({ ok: false, cancelled: true })
    await render(<MediaScreen />)
    await fireEvent.press(screen.getByLabelText('Add your main photo'))
    expect(mockUpload).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Add your main photo')).toBeTruthy()
  })
})

describe('preferences', () => {
  it('Just here is the one-line row under the pictures (mock-up 23)', async () => {
    await render(<PreferencesScreen />)
    expect(StyleSheet.flatten(screen.getByTestId('looking-for-just_here').props.style)).toMatchObject({ flexDirection: 'row', minHeight: 72 })
  })

  it('asks one question, with no creature anywhere on the step', async () => {
    await render(<PreferencesScreen />)
    expect(screen.getByRole('header', { name: 'What brings you out?' })).toBeTruthy()
    noCreature()
  })

  it('anonymity is one line with its switch: on by default, flipped, and what is stored is the inverse', async () => {
    await render(<PreferencesScreen />)
    const row = screen.getByTestId('onboarding-anonymous')
    expect(row.props.accessibilityState).toMatchObject({ checked: true })
    expect(screen.getByText('Use a nickname at events')).toBeTruthy()
    // Printed under the switch, not only a screen-reader hint: what the switch does is the SCRUM-493 promise.
    expect(screen.getByText('Join rooms under a made-up name. Off, we’ll offer to show your name and photo when you check in.')).toBeTruthy()
    await userEvent.press(row)
    expect(screen.getByTestId('onboarding-anonymous').props.accessibilityState).toMatchObject({ checked: false })
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    expect(mockCommit).toHaveBeenCalledWith(expect.objectContaining({ reveal_by_default: true }))
  })

  it('a tap on the switch’s knob flips it too: the row takes it (the switch on its own did nothing)', async () => {
    await render(<PreferencesScreen />)
    const row = screen.getByTestId('onboarding-anonymous')
    // One switch to a screen reader, the row.
    expect(screen.getAllByRole('switch')).toHaveLength(1)
    await userEvent.press(within(row).getAllByRole('switch', HIDDEN).at(-1)!)
    expect(screen.getByTestId('onboarding-anonymous').props.accessibilityState).toMatchObject({ checked: false })
  })

  it('asks an adult no orientation (D-002: it was for dating), and sends none from a resumed draft', async () => {
    mockDraft = { dateOfBirth: '1990-01-01', orientations: ['queer'], show_orientation: true }
    await render(<PreferencesScreen />)
    expect(screen.queryByText('Orientation')).toBeNull()
    expect(screen.queryByLabelText(/^Bisexual/)).toBeNull()
    expect(screen.queryByTestId('onboarding-show-orientation')).toBeNull()
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    const patch = mockCommit.mock.calls.at(-1)?.[0] as Record<string, unknown>
    expect(patch).not.toHaveProperty('orientations')
    expect(patch).not.toHaveProperty('show_orientation')
  })

  // What the hook sends: its merge of the draft and the patch, through the step's own fields.
  const sentOnContinue = (draft: Record<string, unknown>) =>
    stepPayload('preferences', { ...draft, ...(mockCommit.mock.calls.at(-1)?.[0] as object) })

  it('OUT-01: one tile, Continue: commit carries intent_default and no looking_for', async () => {
    mockDraft = { dateOfBirth: '1990-01-01' }
    await render(<PreferencesScreen />)
    await fireEvent.press(screen.getByTestId('looking-for-friendship'))
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    const patch = mockCommit.mock.calls.at(-1)?.[0] as Record<string, unknown>
    expect(patch.intent_default).toEqual(['friendship'])
    expect('looking_for' in patch).toBe(false)
    expect(sentOnContinue(mockDraft).intent_default).toEqual(['friendship'])
  })

  it('a draft whose only intent is a stored dating sends an empty list: Continue leaves what the screen shows (D-002)', async () => {
    mockDraft = { dateOfBirth: '1990-01-01', intent_default: ['dating'] }
    await render(<PreferencesScreen />)
    expect(screen.queryByTestId('looking-for-dating')).toBeNull()
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    // The hook spreads the patch over the draft, so the patch must overwrite the stale value, not omit it.
    expect(sentOnContinue(mockDraft).intent_default).toEqual([])
  })

  const tile = (name: string) => screen.getByTestId(`looking-for-${name}`)
  // Tiles and Just here are all checkboxes now (multi-select, SCRUM-1025): `checked` is the one state.
  const picked = (name: string) => tile(name).props.accessibilityState.checked

  it('Edit profile’s intents, in its words: Friendship and Networking tiles, and Just here; no Dating (D-002)', async () => {
    mockDraft = { dateOfBirth: '1990-01-01' }
    await render(<PreferencesScreen />)
    for (const label of ['Friendship', 'Networking']) expect(screen.getByLabelText(label)).toBeTruthy()
    expect(screen.queryByLabelText('Dating')).toBeNull()
    expect(screen.queryByTestId('looking-for-dating')).toBeNull()
    expect(screen.getByRole('checkbox', { name: 'Just here, no matching' })).toBeTruthy()
    expect(screen.queryByText('Both, depends on the night')).toBeNull()
    noCreature()
  })

  it('more than one can be picked (the same field and values as Edit profile)', async () => {
    mockDraft = { dateOfBirth: '1990-01-01' }
    await render(<PreferencesScreen />)
    await fireEvent.press(tile('networking'))
    await fireEvent.press(tile('friendship'))
    expect(picked('networking') && picked('friendship')).toBe(true)
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    expect(sentOnContinue(mockDraft).intent_default).toEqual(['networking', 'friendship'])
  })

  it('a second tap takes a tile back off', async () => {
    mockDraft = { dateOfBirth: '1990-01-01' }
    await render(<PreferencesScreen />)
    await fireEvent.press(tile('friendship'))
    await fireEvent.press(tile('networking'))
    await fireEvent.press(tile('networking'))
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    expect(sentOnContinue(mockDraft).intent_default).toEqual(['friendship'])
  })

  it('Just here means not looking: it clears the tiles, and a tile clears it (the server refuses the mix, SCRUM-518)', async () => {
    mockDraft = { dateOfBirth: '1990-01-01' }
    await render(<PreferencesScreen />)
    await userEvent.press(tile('friendship'))
    await userEvent.press(tile('just_here'))
    expect(picked('friendship')).toBe(false)
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    expect(sentOnContinue(mockDraft).intent_default).toEqual(['just_here'])
    await userEvent.press(tile('networking'))
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    expect(sentOnContinue(mockDraft).intent_default).toEqual(['networking'])
  })

  it('a resumed answer taken back off, leaving nothing, is withdrawn: an empty list is sent, never the old answer kept', async () => {
    mockDraft = { dateOfBirth: '1990-01-01', intent_default: ['networking'] }
    await render(<PreferencesScreen />)
    await fireEvent.press(tile('networking'))
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    expect(sentOnContinue(mockDraft).intent_default).toEqual([])
  })

  it('nothing stored and nothing touched: no intent is sent (control for the withdrawal above)', async () => {
    mockDraft = { dateOfBirth: '1990-01-01' }
    await render(<PreferencesScreen />)
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    expect(sentOnContinue(mockDraft)).not.toHaveProperty('intent_default')
  })

  it('a resumed answer shows picked and is sent as shown; a stored dating in it is dropped, never sent again (D-002)', async () => {
    mockDraft = { dateOfBirth: '1990-01-01', intent_default: ['friendship', 'dating'] }
    await render(<PreferencesScreen />)
    expect(picked('friendship')).toBe(true)
    expect(picked('networking')).toBe(false)
    await fireEvent.press(screen.getByTestId('onboarding-primary'))
    expect(sentOnContinue(mockDraft).intent_default).toEqual(['friendship'])
  })
})
