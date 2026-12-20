/*
 * The worst-ground page (app/preview/ds-worst): each solid part renders over
 * the ground it is there to be judged on, and the toasts come back after they
 * leave, so a device shot always finds one.
 */
import { act, render, screen, within } from '@testing-library/react-native'
import React from 'react'

import DsWorstPreview from '../app/preview/ds-worst'
import { H } from '../lib/haptics'

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)

beforeEach(() => {
  for (const k of Object.keys(H)) jest.spyOn(H, k as keyof typeof H).mockImplementation(() => {})
})
afterEach(() => jest.useRealTimers())

/** The cells drawn over the photo, and the part each must hold. */
const OVER_PHOTO: [string, string][] = [
  ['ds-worst-venuepass', 'Vinyl Night'],
  ['ds-worst-toast', 'You’re live at Toit · 45 min'],
  ['ds-worst-banner', 'Priya wants to be friends'],
]

describe('the worst-ground page, app/preview/ds-worst', () => {
  it('draws each part over the photo', async () => {
    await render(<DsWorstPreview />)
    for (const [cell, text] of OVER_PHOTO) {
      const stage = within(screen.getByTestId(cell))
      expect(stage.getByTestId('ds-worst-photo')).toBeTruthy()
      expect(stage.getByText(text, { exact: false })).toBeTruthy()
    }
    for (const [cell, part] of [
      ['ds-worst-wavetoast', 'ds-worst-wavetoast-part'],
      ['ds-worst-disc', 'ds-worst-disc-part'],
    ]) {
      expect(within(screen.getByTestId(cell)).getByTestId('ds-worst-photo')).toBeTruthy()
      expect(within(screen.getByTestId(cell)).getByTestId(part)).toBeTruthy()
    }
  })

  it('draws the menu and the reaction bar over a photo message', async () => {
    await render(<DsWorstPreview />)
    const menu = within(screen.getByTestId('ds-worst-contextmenu'))
    expect(menu.getByText('Reply')).toBeTruthy()
    expect(menu.getByText('Block…')).toBeTruthy()
    // The photo message under it is a real bubble's photo, not the stage's.
    expect(menu.queryByTestId('ds-worst-photo')).toBeNull()
    expect(within(screen.getByTestId('ds-worst-reactionbar')).getAllByText('🔥').length).toBeGreaterThan(0)
  })

  it('draws the reveal bar and the pill over a busy chat', async () => {
    await render(<DsWorstPreview />)
    for (const cell of ['ds-worst-revealbar', 'ds-worst-newpill']) {
      expect(within(screen.getByTestId(cell)).getByText('Rumours side two. Fight me.')).toBeTruthy()
    }
    expect(within(screen.getByTestId('ds-worst-newpill')).getByTestId('ds-worst-newpill-pill')).toBeTruthy()
  })

  it('brings the wave toast back after it leaves', async () => {
    jest.useFakeTimers()
    await render(<DsWorstPreview />)
    // One wave toast, one landing.
    expect(H.arrive).toHaveBeenCalledTimes(1)
    // The dwell, then the exit: each timer is set by the render the one before it causes.
    for (let i = 0; i < 3; i++) {
      await act(async () => {
        jest.advanceTimersByTime(15_000)
      })
    }
    // It left on its own clock and was mounted again: it landed again.
    expect((H.arrive as jest.Mock).mock.calls.length).toBeGreaterThan(1)
    expect(screen.getByTestId('ds-worst-wavetoast-part')).toBeTruthy()
  })
})
