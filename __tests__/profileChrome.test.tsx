/**
 * Flow 6's shared chrome: the bar's thresholds (DS #30), the hero's stretch cap (DS #32), what Nights out draws (Me 04 · 05 · 06),
 * the docked tray's reach on a small phone, and the paged viewer's counter.
 */
import { act, fireEvent, render, screen, userEvent, within } from '@testing-library/react-native'
import { processColor, StyleSheet } from 'react-native'

const mockInsets = { top: 59, bottom: 34, left: 0, right: 0 }
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => mockInsets }))
jest.mock('../components/OptimizedImage', () => ({ OptimizedImage: () => null }))

/* eslint-disable import/first */
import { ToastDockContext } from '../components/toastDock'
import { Banner } from '../components/ds/Banner'
import { NightsOut, FIRST_NIGHT, NIGHTS_FAILED, NIGHTS_HELD } from '../components/profile/NightsOut'
import { BAR_GLASS_AT, BAR_TITLE_SWAP, barStateAt } from '../components/profile/ProfileBar'
import { dockClearance, ProfileDock } from '../components/profile/ProfileDock'
import { HERO_STRETCH_MAX, heroHeightFor, stretchScale } from '../components/profile/ProfileHeroStage'
import { nextPage } from '../components/profile/ProfileHeroPager'
import { counterOf, pageAt } from '../components/profile/PhotoViewer'
import { nightLabel, nightsCounts, nightsView } from '../lib/meProfile'
import { compactCount } from '../lib/format'
import { COLOR, SIZE, SPACE } from '../lib/design/tokens'
import { tint } from '../lib/theme'
import { atScale, AX_XXXL, resetScale } from './helpers/ax'
/* eslint-enable import/first */

const night = (n: number) => ({ id: `e${n}`, title: `Night ${n}`, start_time: new Date(Date.now() - n * 86_400_000).toISOString(), cover_image_url: null })

describe('the bar (DS #30)', () => {
  it('brings the glass up over the first 8 pt, and states it past them', () => {
    expect(BAR_GLASS_AT).toBe(8)
    expect(barStateAt(0).glassOpacity).toBe(0)
    expect(barStateAt(4).glassOpacity).toBeCloseTo(0.5)
    expect(barStateAt(8).glassOpacity).toBe(1)
    expect(barStateAt(80).glassOpacity).toBe(1)
    expect(barStateAt(8).glass).toBe(false)
    expect(barStateAt(9).glass).toBe(true)
  })
  it('crossfades the small title between 24 and 56 pt', () => {
    expect(barStateAt(0).titleOpacity).toBe(0)
    expect(barStateAt(24).titleOpacity).toBe(0)
    expect(barStateAt(40).titleOpacity).toBeCloseTo(0.5)
    expect(barStateAt(56).titleOpacity).toBe(1)
    expect(barStateAt(500).titleOpacity).toBe(1)
    expect(BAR_TITLE_SWAP).toBe(40)
  })
})

describe('the hero (DS #32)', () => {
  it('is 1.3 times the width, so the name sits above the fold', () => {
    expect(heroHeightFor(390)).toBe(507)
    expect(heroHeightFor(375)).toBe(488)
  })
  it('stretches with the pull, never past 1.15, never below 1', () => {
    expect(stretchScale(0, 500)).toBe(1)
    expect(stretchScale(-20, 500)).toBe(1)
    expect(stretchScale(50, 500)).toBeCloseTo(1.1)
    expect(stretchScale(400, 500)).toBe(HERO_STRETCH_MAX)
  })
  it('advances the pager and wraps', () => {
    expect(nextPage(0, 3)).toBe(1)
    expect(nextPage(2, 3)).toBe(0)
    expect(nextPage(0, 0)).toBe(0)
  })
})

describe('Nights out chooses its state (Me 04 · 05 · 06)', () => {
  it('is a skeleton grid while the first load runs', () => {
    expect(nightsView('loading', []).kind).toBe('loading')
  })
  it('is an invitation, not a grid, for someone with no night yet', () => {
    expect(nightsView('ready', []).kind).toBe('first')
  })
  it('keeps the last good tiles when a refresh failed', () => {
    expect(nightsView('failed', [night(1)])).toMatchObject({ kind: 'tiles', failed: true })
  })
  it('says a failure with nothing to show without tiles', () => {
    expect(nightsView('failed', []).kind).toBe('failed')
  })
  // D-H1: "48 NIGHTS" over "Your first night isn't written yet". The free 3 can be nights still going, which the list hides.
  it('never says "first night" under a count above 0: nights still going say they land later', () => {
    expect(nightsView('ready', [], 2)).toEqual({ kind: 'pending', total: 2 })
  })
  it('is the first night only when the count is 0, or unknown', () => {
    expect(nightsView('ready', [], 0).kind).toBe('first')
    expect(nightsView('ready', [], null).kind).toBe('first')
  })
  it('reads the total as the server’s count of nights, every one of them free (launch gate 5)', () => {
    expect(nightsCounts({ pagination: { totalCount: 48 } })).toEqual({ total: 48, running: 0 })
    // An old server still sends `lockedCount`: nothing is held back any more, so it adds nothing to the total.
    expect(nightsCounts({ pagination: { totalCount: 3 }, lockedCount: 45 } as never)).toEqual({ total: 3, running: 0 })
    expect(nightsCounts({})).toEqual({ total: null, running: 0 })
    expect(nightsCounts(null)).toEqual({ total: null, running: 0 })
  })
  // RC 7, account d: "4 NIGHTS" over one tile and "1 night out", because 3 nights were still going (S-1 lists them).
  it('counts the listed nights that have not ended, which the grid leaves out', () => {
    const NOW = Date.parse('2026-10-24T12:00:00.000Z')
    const events = [
      { end_time: '2026-10-24T18:00:00.000Z' },
      { end_time: '2026-10-25T02:00:00.000Z' },
      { end_time: '2026-10-24T12:00:00.000Z' },
      { end_time: '2026-10-23T22:00:00.000Z' },
    ]
    expect(nightsCounts({ pagination: { totalCount: 4 }, events }, NOW)).toEqual({ total: 4, running: 3 })
    expect(nightsView('ready', [night(1)], 4, 3)).toMatchObject({ kind: 'tiles', running: 3 })
  })
  // rc7 (drive 7 report, 4): "3 nights out in the last 12 weeks" under 46, and "40" against 44 ended. The line counted the
  // shown tiles in a window; it now says every ended night since you joined, which with the running ones is the stat.
  it('the line counts every ended night, so it and the running nights add up to the stat', () => {
    const a = nightsView('ready', [night(1), night(2), night(3)], 48, 0)
    expect(a).toMatchObject({ kind: 'tiles', ended: 48, running: 0 })
    const c = nightsView('ready', [night(1), night(2), night(3)], 46, 2)
    expect(c).toMatchObject({ kind: 'tiles', ended: 44, running: 2 })
    // No total from an older server: the ended nights it listed.
    expect(nightsView('ready', [night(1), night(2)], null, 0)).toMatchObject({ ended: 2 })
  })
  it('labels a night the way the tile reads', () => {
    expect(nightLabel(new Date(2025, 9, 3, 20).toISOString())).toBe('Fri 3 Oct')
    expect(nightLabel('nope')).toBe('')
  })
  it('the count is in the heading (Me + settings A 01: the stats card folded into Nights out)', async () => {
    await render(<NightsOut status="ready" events={[night(1)]} total={1048} onOpenEvent={jest.fn()} onSeeAll={jest.fn()} onRetry={jest.fn()} onFirstNight={jest.fn()} />)
    expect(screen.getByLabelText(/1,048/)).toBeTruthy()
  })

  const draw = (status: 'loading' | 'ready' | 'failed', events: ReturnType<typeof night>[]) =>
    render(<NightsOut status={status} events={events} onOpenEvent={jest.fn()} onSeeAll={jest.fn()} onRetry={jest.fn()} onFirstNight={jest.fn()} />)

  it('renders the skeleton grid', async () => {
    await draw('loading', [])
    expect(screen.getByTestId('nights-loading')).toBeTruthy()
    expect(screen.queryByTestId('nights-grid')).toBeNull()
  })
  it('renders the first-night invitation with its button', async () => {
    const onFirst = jest.fn()
    await render(<NightsOut status="ready" events={[]} onOpenEvent={jest.fn()} onSeeAll={jest.fn()} onRetry={jest.fn()} onFirstNight={onFirst} />)
    expect(screen.getByText(FIRST_NIGHT.title)).toBeTruthy()
    fireEvent.press(screen.getByText(FIRST_NIGHT.action))
    expect(onFirst).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('nights-grid')).toBeNull()
  })
  it('renders the failed notice over the last good tiles, with Try again', async () => {
    const onRetry = jest.fn()
    await render(<NightsOut status="failed" events={[night(1), night(2)]} onOpenEvent={jest.fn()} onSeeAll={jest.fn()} onRetry={onRetry} onFirstNight={jest.fn()} />)
    expect(screen.getByText(NIGHTS_FAILED.withTiles)).toBeTruthy()
    expect(screen.getByTestId('nights-grid')).toBeTruthy()
    fireEvent.press(screen.getByText('Try again'))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
  it('renders nights still going without the first-night card or a Blend\'n+ button', async () => {
    await render(<NightsOut status="ready" events={[]} total={1} onOpenEvent={jest.fn()} onSeeAll={jest.fn()} onRetry={jest.fn()} onFirstNight={jest.fn()} />)
    expect(screen.queryByText(FIRST_NIGHT.title)).toBeNull()
    expect(screen.getByText('1 night · it lands here once it ends')).toBeTruthy()
    expect(screen.queryByText('See Blend’n+')).toBeNull()
  })
  it('names Blend\'n+ nowhere under the tiles (launch gate 5): every night is free to see', async () => {
    await render(<NightsOut status="ready" events={[night(1), night(2), night(3)]} total={48} onOpenEvent={jest.fn()} onSeeAll={jest.fn()} onRetry={jest.fn()} onFirstNight={jest.fn()} />)
    expect(screen.getByTestId('nights-grid')).toBeTruthy()
    expect(screen.queryByText(/Blend’n\+/)).toBeNull()
    expect(screen.queryByTestId('nights-more')).toBeNull()
  })
  it('says the nights still running beside the ended tiles, so the section adds up to the stat (RC 7)', async () => {
    await render(
      <NightsOut status="ready" events={[night(1)]} total={4} runningCount={3} onOpenEvent={jest.fn()} onSeeAll={jest.fn()} onRetry={jest.fn()} onFirstNight={jest.fn()} />
    )
    expect(screen.getAllByLabelText(/^Night \d/)).toHaveLength(1)
    expect(screen.getByTestId('nights-running').props.children).toBe('3 nights still running · they land here once they end')
    expect(NIGHTS_HELD.running(1)).toBe('1 night still running · it lands here once it ends')
  })
  it('Me hands Nights out the running count from the same response as the stat (pinned at its source)', () => {
    const source = require('fs').readFileSync(require('path').join(__dirname, '../app/(tabs)/profile.tsx'), 'utf8') as string
    expect(source).toMatch(/total=\{nightCounts\.total\}/)
    expect(source).toMatch(/runningCount=\{nightCounts\.running/)
  })
  it('says nothing more when every night has ended', async () => {
    await render(<NightsOut status="ready" events={[night(1)]} total={1} onOpenEvent={jest.fn()} onSeeAll={jest.fn()} onRetry={jest.fn()} onFirstNight={jest.fn()} />)
    expect(screen.queryByTestId('nights-running')).toBeNull()
  })
  // Mock-up 05: "Nights out 16 … See all" over a whole row and a second one cut at 103 of its 141, square at the foot, faded to ink.
  const cutRow = () => screen.queryAllByTestId('night-cut', { includeHiddenElements: true })
  afterEach(resetScale)
  const nights = async (n: number, props: object = {}, scale = 1) => {
    await atScale(scale)
    return render(<NightsOut status="ready" events={Array.from({ length: n }, (_, i) => night(i + 1))} onOpenEvent={jest.fn()} onSeeAll={jest.fn()} onRetry={jest.fn()} onFirstNight={jest.fn()} {...props} />)
  }

  it('more nights than tiles: See all, and the second row is cut and fades to the page; each tile still opens its night and is read whole', async () => {
    const onOpenEvent = jest.fn()
    await nights(8, { total: 16, onOpenEvent })
    expect(screen.getByRole('button', { name: 'See all' })).toBeTruthy()
    expect(cutRow()).toHaveLength(3)
    // The second row, not the first.
    expect(within(cutRow()[0]).getByLabelText(/^Night 4, /)).toBeTruthy()
    for (const cut of cutRow()) {
      expect(StyleSheet.flatten(cut.props.style)).toMatchObject({ height: 103, overflow: 'hidden', borderTopLeftRadius: 12, borderTopRightRadius: 12 })
    }
    const [fade] = screen.getAllByTestId('night-cut-fade', { includeHiddenElements: true })
    expect(fade.props.pointerEvents).toBe('none')
    expect(StyleSheet.flatten(fade.props.style)).toMatchObject({ top: '55%', bottom: 0 })
    await userEvent.press(screen.getByLabelText(/^Night 5, /))
    expect(onOpenEvent).toHaveBeenCalledWith('e5')
  })

  // The cut hides the words at a tile's foot. The mock-up draws no large text: there the row is whole, so every tile shows its name.
  it.each([
    [1.4, 3],
    [1.5, 0],
    [AX_XXXL, 0],
  ])('at text size %s the second row has %s cut tiles', async (scale, cut) => {
    await nights(8, { total: 16 }, scale)
    expect(screen.getAllByLabelText(/^Night \d, /)).toHaveLength(6)
    expect(cutRow()).toHaveLength(cut)
  })

  it.each([
    ['six nights', { total: 6 }],
    // Nights still running are not tiles yet: they alone are not more to see.
    ['six and two still running', { total: 8, runningCount: 2 }],
    ['six and no count from the server', { total: null }],
  ])('%s: both rows are whole, and See all still shows (control)', async (_, props) => {
    await nights(6, props)
    expect(screen.getByRole('button', { name: 'See all' })).toBeTruthy()
    expect(screen.getAllByLabelText(/^Night \d, /)).toHaveLength(6)
    expect(cutRow()).toHaveLength(0)
  })

  it('the count is the heading’s plain number, not the lit capsule', async () => {
    await nights(8, { total: 16 })
    expect(StyleSheet.flatten(screen.getByText('16', { includeHiddenElements: true }).props.style)).toMatchObject({ fontSize: 14, color: COLOR.textTertiary })
  })

  it('draws at most six tiles', async () => {
    await draw('ready', [1, 2, 3, 4, 5, 6, 7, 8].map(night))
    expect(screen.getAllByLabelText(/^Night \d/)).toHaveLength(6)
  })
})

describe('the docked tray reaches the thumb on an iPhone SE', () => {
  it('floats SPACE.lg over the bottom inset, on the screen gutters', async () => {
    await render(
      <ProfileDock testID="dock" note="Connect sends a request and reveals your name and photo.">
        <Banner kind="info" text="child" />
      </ProfileDock>
    )
    const dock = StyleSheet.flatten(screen.getByTestId('dock').props.style)
    expect(dock.position).toBe('absolute')
    expect(dock.bottom).toBe(0)
    expect(screen.getByText(/Connect sends a request/)).toBeTruthy()
  })
  it('the note and the tray sit on SOLID ink, with the fade above it ending at 100% where the dock begins (the note overprinted the interest chips)', async () => {
    await render(
      <ProfileDock testID="dock" note="Connect sends a request and reveals your name and photo.">
        <Banner kind="info" text="child" />
      </ProfileDock>
    )
    await act(async () => {
      fireEvent(screen.getByTestId('dock'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 160 } } })
    })
    expect(StyleSheet.flatten(screen.getByTestId('dock-foot').props.style).backgroundColor).toBe(COLOR.ink)
    const fade = screen.getByTestId('dock-fade', { includeHiddenElements: true })
    // It starts where the foot ends (above the measured dock), and its last stop is the opaque ink the foot is.
    expect(StyleSheet.flatten(fade.props.style).bottom).toBe(160)
    expect(fade.props.colors[fade.props.colors.length - 1]).toBe(processColor(tint(COLOR.ink, 1)))
    expect(fade.props.colors[0]).toBe(processColor(tint(COLOR.ink, 0)))
  })
  it('a lead action stands full width above the buttons, in the same tray; with none, the tray is the one row', async () => {
    await render(
      <ProfileDock testID="dock" lead={<Banner kind="info" text="lead" />}>
        <Banner kind="info" text="child" />
      </ProfileDock>
    )
    const tray = StyleSheet.flatten(screen.getByTestId('dock-tray').props.style)
    expect(tray.flexDirection).toBe('column')
    expect(screen.getByText('lead')).toBeTruthy()
    expect(screen.getByText('child')).toBeTruthy()
    await screen.unmount()
    await render(
      <ProfileDock testID="dock">
        <Banner kind="info" text="child" />
      </ProfileDock>
    )
    expect(StyleSheet.flatten(screen.getByTestId('dock-tray').props.style).flexDirection).toBe('row')
  })
  it('keeps the tray clear of the hero: dock top sits below the name on a 667 pt phone', () => {
    // iPhone SE: 375 × 667, no island, a 0 inset. The hero's name sits 44 above its foot.
    const hero = heroHeightFor(375)
    const nameTop = hero - 44 - 40
    const dockTop = 667 - dockClearance(0) - SPACE.xl
    expect(dockTop).toBeGreaterThan(nameTop)
    // And the primary is on screen at all: its foot is inside the window.
    expect(667 - dockClearance(0) + SIZE.primary).toBeLessThan(667)
  })
  it('registers its height with the toast, so the Android snackbar stands above the tray', async () => {
    const unregister = jest.fn()
    const register = jest.fn(() => unregister)
    await render(
      <ToastDockContext.Provider value={register}>
        <ProfileDock testID="dock">
          <Banner kind="info" text="child" />
        </ProfileDock>
      </ToastDockContext.Provider>
    )
    expect(register).not.toHaveBeenCalled()
    await act(async () => {
      fireEvent(screen.getByTestId('dock'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 160 } } })
    })
    // The toast host clears the navigation bar itself, so only what stands above the inset counts: 160 less the 34 pt inset.
    expect(register).toHaveBeenLastCalledWith(expect.any(String), 126)
  })

  it('the page’s last section scrolls clear of the fade above the dock, not into it (r7 M2)', () => {
    const page = require('fs').readFileSync(require('path').join(__dirname, '../app/user/[id].tsx'), 'utf8')
    expect(page).toMatch(/paddingBottom: \(dockHeight \|\| dockClearance\(insets\.bottom\)\) \+ DOCK_FADE \+ SPACE\.xl/)
  })

  it('clears the Android navigation bar by the inset it is given', () => {
    expect(dockClearance(48) - dockClearance(0)).toBe(48)
  })
})

describe('the paged viewer', () => {
  it('rests on the page the offset is nearest, inside the set', () => {
    expect(pageAt(0, 390, 5)).toBe(0)
    expect(pageAt(400, 390, 5)).toBe(1)
    expect(pageAt(10_000, 390, 5)).toBe(4)
    expect(pageAt(-50, 390, 5)).toBe(0)
  })
  it('names where you are for a set, and nothing for one photo', () => {
    expect(counterOf(1, 5)).toEqual({ text: '2 / 5', spoken: 'Photo 2 of 5' })
    expect(counterOf(0, 1)).toBeNull()
  })
})

describe('worst-case data (break-ui)', () => {
  it('never draws a stat past four digits: it goes compact', () => {
    expect(compactCount(10_000)).toBe('10k')
    expect(compactCount(12_345)).toBe('12k')
    expect(compactCount(999_999)).toBe('999k')
    expect(compactCount(1_234_567)).toBe('1.2M')
    expect(compactCount(25_000_000)).toBe('25M')
  })
})
