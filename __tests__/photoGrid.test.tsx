/**
 * Edit profile's photo grid, drawn (Flow 6 edit 01 · 03 · 04 · 05 · 11; R4.1 6-4 #08): the tile for a photo on its way and the one
 * that did not get there, the moderation tile, the load that failed, and the screen reader's way to move a photo. Dragging is
 * `photoDrag.test.tsx`.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo, StyleSheet } from 'react-native'

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
jest.mock('../lib/photoUtils', () => ({
  cachePhoto: jest.fn(async () => null),
  deletePhoto: jest.fn(async () => true),
  loadUserPhotos: jest.fn(),
  loadPulledPhotos: jest.fn(async () => ({ pulled: [], live: null })),
  reorderPhotos: jest.fn(),
  selectAndUploadPhoto: jest.fn(),
  uploadPhoto: jest.fn(),
}))
jest.mock('../lib/logger', () => ({ Logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } }))
jest.mock('../lib/haptics', () => ({ H: { drag: jest.fn(), success: jest.fn(), error: jest.fn() } }))
const mockShowToast = jest.fn()
jest.mock('../components/Toast', () => ({ useToast: () => ({ showToast: mockShowToast }) }))
jest.mock('../lib/sheet', () => ({ showSheet: jest.fn() }))
jest.mock('../components/OptimizedImage', () => ({ OptimizedImage: () => null }))

/* eslint-disable import/first */
import * as photoUtils from '../lib/photoUtils'
import { H } from '../lib/haptics'
import PhotoManager from '../components/PhotoManager'
import { PulledFace } from '../components/profile/PhotoGridTile'
import { MATERIAL } from '../lib/design/tokens'
import { pulledPhotos } from '../lib/photoStates'
import AsyncStorage from '@react-native-async-storage/async-storage'
/* eslint-enable import/first */

const pu = photoUtils as jest.Mocked<typeof photoUtils>
const url = (n: number) => `https://cdn/p${n}.jpg`
const list = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `u_${i}`, url: url(i), order: i, isPrimary: i === 0 }))

beforeEach(async () => {
  jest.clearAllMocks()
  await AsyncStorage.clear()
  pu.loadUserPhotos.mockResolvedValue(list(3))
  pu.reorderPhotos.mockResolvedValue({ ok: true, photos: [] } as never)
})

const act1 = (label: string, actionName: string) =>
  fireEvent(screen.getByLabelText(label), 'accessibilityAction', { nativeEvent: { actionName } })

describe('the grid at rest (edit 01)', () => {
  it('marks the first Main and, from three photos, draws the row of three under them (board A 03: no count header)', async () => {
    await render(<PhotoManager userId="u" />)
    await screen.findByLabelText('Photo 3 of 3')
    expect(screen.queryByText(/saved as you go/)).toBeNull()
    expect(screen.getByText('Main')).toBeTruthy()
    expect(screen.getByText('Hold and drag to reorder. Shown once you reveal')).toBeTruthy()
    // It says who sees them, so it grows with the reader's text, up to twice.
    expect(screen.getByText('Hold and drag to reorder. Shown once you reveal').props.maxFontSizeMultiplier).toBe(2)
    // One Add in the reading order; the other empty slots are for a finger.
    expect(screen.getAllByLabelText('Add photo')).toHaveLength(1)
  })

  it('draws three skeleton tiles while it loads (edit 11)', async () => {
    pu.loadUserPhotos.mockReturnValue(new Promise(() => {}))
    await render(<PhotoManager userId="u" />)
    expect(screen.getByTestId('photos-loading')).toBeTruthy()
    expect(screen.queryByLabelText('Add photo')).toBeNull()
  })

  it('does not draw an empty grid for a read that failed, since Add there would overwrite the photos the server has (6-4 #08)', async () => {
    pu.loadUserPhotos.mockResolvedValueOnce(null)
    await render(<PhotoManager userId="u" />)
    await screen.findByText('Your photos didn’t open.')
    expect(screen.queryByLabelText('Add photo')).toBeNull()
    pu.loadUserPhotos.mockResolvedValueOnce(list(2))
    fireEvent.press(screen.getByText('Try again'))
    await screen.findByLabelText('Photo 2 of 2')
  })
})

describe('without dragging', () => {
  it('offers a screen reader Make main photo, Move earlier and Move later where they apply', async () => {
    await render(<PhotoManager userId="u" />)
    const first = await screen.findByLabelText('Photo 1 of 3, main photo')
    const last = screen.getByLabelText('Photo 3 of 3')
    expect(first.props.accessibilityActions.map((a: { name: string }) => a.name)).toEqual(['later'])
    expect(last.props.accessibilityActions.map((a: { name: string }) => a.name)).toEqual(['makeMain', 'earlier'])
  })

  it('moves a photo one place earlier', async () => {
    await render(<PhotoManager userId="u" />)
    await screen.findByLabelText('Photo 3 of 3')
    await act(async () => {
      act1('Photo 3 of 3', 'earlier')
    })
    await waitFor(() => expect(pu.reorderPhotos).toHaveBeenCalled())
    expect(pu.reorderPhotos.mock.calls[0][1]).toEqual([url(0), url(2), url(1)])
  })
})

describe('a photo on its way (edit 03 · 04)', () => {
  it('holds the next slot with a progress bar while it uploads, and takes it back when the write lands', async () => {
    let progress: (f: number) => void = () => {}
    let picked: (uri: string) => void = () => {}
    let finish: (v: { success: true; url: string }) => void = () => {}
    pu.selectAndUploadPhoto.mockImplementation((_, hooks) => {
      picked = hooks?.onPicked ?? picked
      progress = hooks?.onProgress ?? progress
      return new Promise((resolve) => (finish = resolve as never))
    })
    await render(<PhotoManager userId="u" />)
    await screen.findByLabelText('Photo 3 of 3')
    await fireEvent.press(screen.getByLabelText('Add photo'))
    await act(async () => picked('file://new.jpg'))
    expect(screen.getByTestId('tile-uploading')).toBeTruthy()
    await act(async () => progress(0.62))
    expect(screen.getByTestId('tile-uploading').props.accessibilityValue).toMatchObject({ now: 62 })
    await act(async () => finish({ success: true, url: url(9) }))
    await waitFor(() => expect(screen.queryByTestId('tile-uploading')).toBeNull())
    await screen.findByLabelText('Photo 4 of 4')
  })

  it('keeps the file on a tile that did not upload, and Retry sends that file', async () => {
    pu.selectAndUploadPhoto.mockImplementation(async (_, hooks) => {
      hooks?.onPicked?.('file://new.jpg')
      return { success: false, error: 'Upload failed with status 502' }
    })
    await render(<PhotoManager userId="u" />)
    await screen.findByLabelText('Photo 3 of 3')
    await fireEvent.press(screen.getByLabelText('Add photo'))
    await screen.findByLabelText('Didn’t upload. Retry')
    expect(mockShowToast).toHaveBeenCalledWith("Couldn’t upload that photo. Try again.", 'error', { haptic: 'error' })

    pu.uploadPhoto.mockResolvedValue({ success: true, url: url(9) })
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Didn’t upload. Retry'))
    })
    expect(pu.uploadPhoto).toHaveBeenCalledWith('file://new.jpg', 'u', undefined, 'profile', expect.any(Function))
    await screen.findByLabelText('Photo 4 of 4')
    expect(screen.queryByLabelText('Didn’t upload. Retry')).toBeNull()
  })
})

describe('a photo moderation took down (edit 05)', () => {
  it('C13: is an empty tile with the shield glyph and no words on it; a screen reader still hears why, and its × clears the slot', async () => {
    const onRemove = jest.fn()
    await render(<PulledFace onRemove={onRemove} removeLabel="Remove photo 2" removeDisabled={false} />)
    expect(screen.queryByText('Removed · didn’t meet the photo rules')).toBeNull()
    expect(screen.getByLabelText('Removed. This photo didn’t meet the photo rules')).toBeTruthy()
    fireEvent.press(screen.getByLabelText('Remove photo 2'))
    expect(onRemove).toHaveBeenCalled()
  })

  it('its × has an edge under Increase Contrast, as the other controls do', async () => {
    const asked = jest.spyOn(AccessibilityInfo, 'isDarkerSystemColorsEnabled').mockResolvedValue(true)
    await render(<PulledFace onRemove={jest.fn()} removeLabel="Remove photo 2" removeDisabled={false} />)
    await waitFor(() => expect(StyleSheet.flatten(screen.getByLabelText('Remove photo 2').props.style)).toMatchObject({ borderWidth: 1, borderColor: MATERIAL.hairlineIncreaseContrast }))
    asked.mockResolvedValue(false)
  })

  // `photo_states` as the server sends it for your own profile (blendn-admin __tests__/integration/profile-friends-push-gaps.itest.ts):
  // the live photo, then the pulled one with no URL.
  const photoStates = (wasMain: boolean) => [
    { url: url(0), pulled: false, pulled_at: null, was_main: false },
    { url: null, pulled: true, pulled_at: '2026-10-21T09:15:00.000Z', was_main: wasMain },
  ]

  it('is drawn after the photos that are up, and is never part of what is written', async () => {
    pu.loadUserPhotos.mockResolvedValue(list(2))
    pu.loadPulledPhotos.mockResolvedValue({ pulled: pulledPhotos(photoStates(false)), live: null })
    await render(<PhotoManager userId="u" />)
    await screen.findByTestId('tile-pulled')
    // Two photos up and one removed: the photos on the profile, then the removed one.
    expect(screen.getAllByLabelText(/^Photo \d of 2/)).toHaveLength(2)
    await act(async () => {
      act1('Photo 2 of 2', 'earlier')
    })
    await waitFor(() => expect(pu.reorderPhotos).toHaveBeenCalled())
    expect(pu.reorderPhotos.mock.calls[0][1]).toEqual([url(1), url(0)])
  })

  it('draws nothing when the server sends no photo_states (an older server)', async () => {
    pu.loadPulledPhotos.mockResolvedValue({ pulled: pulledPhotos(undefined), live: null })
    await render(<PhotoManager userId="u" />)
    await screen.findByLabelText('Photo 3 of 3')
    expect(screen.queryByTestId('tile-pulled')).toBeNull()
    expect(screen.getByText('Hold and drag to reorder. Shown once you reveal')).toBeTruthy()
  })

  it('lets the person replace it: the tile adds a different photo, and its notice goes once that photo is on the profile', async () => {
    pu.loadUserPhotos.mockResolvedValue(list(2))
    pu.loadPulledPhotos.mockResolvedValue({ pulled: pulledPhotos(photoStates(false)), live: null })
    pu.selectAndUploadPhoto.mockResolvedValue({ success: true, url: url(9) } as never)
    await render(<PhotoManager userId="u" />)
    await screen.findByTestId('tile-pulled')
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Removed. This photo didn’t meet the photo rules. Add a different photo'))
    })
    await screen.findByLabelText('Photo 3 of 3')
    expect(pu.selectAndUploadPhoto).toHaveBeenCalled()
    expect(pu.reorderPhotos.mock.calls[0][1]).toEqual([url(0), url(1), url(9)])
    expect(screen.queryByTestId('tile-pulled')).toBeNull()
  })

  it('keeps the notice when the replacement is cancelled, and its × dismisses it', async () => {
    pu.loadUserPhotos.mockResolvedValue(list(2))
    pu.loadPulledPhotos.mockResolvedValue({ pulled: pulledPhotos(photoStates(false)), live: null })
    pu.selectAndUploadPhoto.mockResolvedValue({ success: false, cancelled: true } as never)
    await render(<PhotoManager userId="u" />)
    await screen.findByTestId('tile-pulled')
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Removed. This photo didn’t meet the photo rules. Add a different photo'))
    })
    expect(screen.getByTestId('tile-pulled')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Dismiss removed photo'))
    expect(screen.queryByTestId('tile-pulled')).toBeNull()
  })

  it('gives its slot to a photo when the grid is full: never more than six tiles', async () => {
    pu.loadUserPhotos.mockResolvedValue(list(6))
    pu.loadPulledPhotos.mockResolvedValue({ pulled: pulledPhotos(photoStates(false)), live: null })
    await render(<PhotoManager userId="u" />)
    await screen.findByLabelText('Photo 6 of 6')
    expect(screen.queryByTestId('tile-pulled')).toBeNull()
  })

  it('says what the main photo is now when the main one was taken down, and where to write', async () => {
    pu.loadUserPhotos.mockResolvedValue(list(2))
    pu.loadPulledPhotos.mockResolvedValue({ pulled: pulledPhotos(photoStates(true)), live: null })
    await render(<PhotoManager userId="u" />)
    await screen.findByTestId('photos-main-pulled')
    expect(screen.getByText('Your main photo was removed. The next one is your main photo now.')).toBeTruthy()
    expect(screen.getByText('Think we got it wrong? Write to support@blendn.app.')).toBeTruthy()
    expect(screen.queryByText(/Hold and drag to reorder/)).toBeNull()
  })

  const REPLACE = 'Removed. This photo didn’t meet the photo rules. Add a different photo'
  const STAMP = '2026-10-21T09:15:00.000Z'

  it('a dismissed notice stays dismissed: it is kept per account, and the next load does not draw it', async () => {
    pu.loadUserPhotos.mockResolvedValue(list(2))
    pu.loadPulledPhotos.mockResolvedValue({ pulled: pulledPhotos(photoStates(false)), live: null })
    await render(<PhotoManager userId="u" />)
    await screen.findByTestId('tile-pulled')
    await fireEvent.press(screen.getByLabelText('Dismiss removed photo'))
    await waitFor(async () => expect(await AsyncStorage.getItem('pulled:u')).toBe(JSON.stringify([STAMP])))
  })

  it('a replaced notice is kept too, once the replacement is on the profile', async () => {
    pu.loadUserPhotos.mockResolvedValue(list(2))
    pu.loadPulledPhotos.mockResolvedValue({ pulled: pulledPhotos(photoStates(false)), live: null })
    pu.selectAndUploadPhoto.mockResolvedValue({ success: true, url: url(9) } as never)
    await render(<PhotoManager userId="u" />)
    await screen.findByTestId('tile-pulled')
    await act(async () => {
      fireEvent.press(screen.getByLabelText(REPLACE))
    })
    await screen.findByLabelText('Photo 3 of 3')
    await waitFor(async () => expect(await AsyncStorage.getItem('pulled:u')).toBe(JSON.stringify([STAMP])))
  })

  it('a replacement that failed to upload and went through on Retry still clears the notice it was for', async () => {
    pu.loadUserPhotos.mockResolvedValue(list(2))
    pu.loadPulledPhotos.mockResolvedValue({ pulled: pulledPhotos(photoStates(false)), live: null })
    pu.selectAndUploadPhoto.mockImplementation(async (_, hooks) => {
      hooks?.onPicked?.('file://new.jpg')
      return { success: false, error: 'Upload failed with status 502' } as never
    })
    await render(<PhotoManager userId="u" />)
    await screen.findByTestId('tile-pulled')
    await act(async () => {
      fireEvent.press(screen.getByLabelText(REPLACE))
    })
    await screen.findByLabelText('Didn’t upload. Retry')
    expect(screen.getByTestId('tile-pulled')).toBeTruthy()
    pu.uploadPhoto.mockResolvedValue({ success: true, url: url(9) })
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Didn’t upload. Retry'))
    })
    await screen.findByLabelText('Photo 3 of 3')
    expect(screen.queryByTestId('tile-pulled')).toBeNull()
    await waitFor(async () => expect(await AsyncStorage.getItem('pulled:u')).toBe(JSON.stringify([STAMP])))
  })

  it('a replacement that was cancelled is not carried into the next, plain Add: the notice stays', async () => {
    pu.loadUserPhotos.mockResolvedValue(list(2))
    pu.loadPulledPhotos.mockResolvedValue({ pulled: pulledPhotos(photoStates(false)), live: null })
    pu.selectAndUploadPhoto.mockResolvedValueOnce({ success: false, cancelled: true } as never)
    await render(<PhotoManager userId="u" />)
    await screen.findByTestId('tile-pulled')
    await act(async () => {
      fireEvent.press(screen.getByLabelText(REPLACE))
    })
    pu.selectAndUploadPhoto.mockResolvedValueOnce({ success: true, url: url(9) } as never)
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add photo'))
    })
    await screen.findByLabelText('Photo 3 of 3')
    expect(screen.getByTestId('tile-pulled')).toBeTruthy()
    expect(await AsyncStorage.getItem('pulled:u')).toBeNull()
  })

  it('a removed photo that was not the main one leaves the usual line', async () => {
    pu.loadUserPhotos.mockResolvedValue(list(2))
    pu.loadPulledPhotos.mockResolvedValue({ pulled: pulledPhotos(photoStates(false)), live: null })
    await render(<PhotoManager userId="u" />)
    await screen.findByTestId('tile-pulled')
    expect(screen.queryByTestId('photos-main-pulled')).toBeNull()
    expect(screen.getByText(/Hold and drag to reorder/)).toBeTruthy()
  })
})

/* Mock-up 09 (D-070): the main 2fr over two rows, two slots beside it; the row of three only from three photos. */
describe('the mock-up’s layout', () => {
  const rect = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style)

  it('one photo: the main and two slots beside it, nothing under them', async () => {
    pu.loadUserPhotos.mockResolvedValue(list(1))
    // An earlier test's removed photo would hold slot 1.
    pu.loadPulledPhotos.mockResolvedValue({ pulled: [], live: null })
    await render(<PhotoManager userId="u" />)
    await screen.findByTestId('photo-tile-0')
    expect(screen.getAllByTestId(/^photo-slot-/)).toHaveLength(2)
    const main = rect('photo-tile-0')
    const side = rect('photo-slot-1')
    expect(main.width).toBeCloseTo(2 * side.width, 5)
    expect(main.height).toBeCloseTo(2 * side.height + 8, 5)
    // The board's 240 pt, whatever the width (square slots made it 231 on a 390 pt phone).
    expect(main.height).toBe(240)
  })

  it('control: three photos open the row under them, up to six slots, all one size and 96 tall', async () => {
    await render(<PhotoManager userId="u" />)
    await screen.findByLabelText('Photo 3 of 3')
    const [a, b, c] = [3, 4, 5].map((slot) => rect(`photo-slot-${slot}`))
    expect([a.width, b.width]).toEqual([c.width, c.width])
    expect(c.height).toBe(96)
  })
})
