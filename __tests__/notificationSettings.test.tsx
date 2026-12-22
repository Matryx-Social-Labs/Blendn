/**
 * Notification settings (Flow 9 · 9.6): the master switch, the phone blocking, the kinds dimming with the master,
 * and the degrade: no per-kind switch until the server sends them.
 */
import { within, act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Linking, Platform, StyleSheet } from 'react-native'

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
jest.mock('../lib/logger', () => ({ Logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() } }))
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() }, useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 59, bottom: 34, left: 0, right: 0 }) }))
const mockUser = { user: { id: 'u_me' } }
jest.mock('../lib/useAuth', () => ({ useAuth: () => mockUser }))
jest.mock('../lib/apiClient', () => ({
  apiClient: { getProfile: jest.fn(), updateProfile: jest.fn(), queuedRequest: jest.fn(), getEventCities: jest.fn() },
}))
jest.mock('../lib/notifications', () => ({
  initializePushNotifications: jest.fn(async () => null),
  removePushTokenFromProfile: jest.fn(async () => true),
}))
const mockShowToast = jest.fn()
jest.mock('../components/Toast', () => ({ useToast: () => ({ showToast: mockShowToast }) }))
jest.mock('expo-notifications', () => ({ getPermissionsAsync: jest.fn() }))
jest.mock('expo-application', () => ({ applicationId: 'app.blendn' }))
jest.mock('../lib/haptics', () => ({ H: { toggle: jest.fn(), error: jest.fn(), primary: jest.fn(), success: jest.fn() } }))

import * as Notifications from 'expo-notifications'
import NotificationSettingsScreen from '../app/notification-settings'
import { OFFERS_PUSH_OFF } from '../components/notifications/OffersFromPlacesRow'
import { SheetHost } from '../components/SheetHost'
import { apiClient } from '../lib/apiClient'
import { openChannelSettings } from '../lib/channelSettings'
import { parsePrefs } from '../lib/notificationPrefs'
import { initializePushNotifications, removePushTokenFromProfile } from '../lib/notifications'
import { closeSheet } from '../lib/sheet'
import { View } from 'react-native'
import { forgetPushPermission } from '../lib/pushStatus'
import { resetPushPreferenceStore } from '../lib/usePushPreference'

const api = apiClient as jest.Mocked<typeof apiClient>
const permissions = Notifications.getPermissionsAsync as jest.Mock
const Screen = () => (
  <View>
    <NotificationSettingsScreen />
    <SheetHost />
  </View>
)

/** The server's answers by path: offers on, per-kind preferences per test. */
let kinds: unknown = { success: false, errorCode: 'NOT_FOUND' }
/** `/me/offers`: a place has regulars on for this person, unless a test says not (D21). */
let offers: unknown = { success: true, data: { enabled: true, regulars: { active: true } } }
beforeEach(() => {
  offers = { success: true, data: { enabled: true, regulars: { active: true } } }
  // The permission is read once a session (RC drive D1): each test is a new one.
  forgetPushPermission()
  resetPushPreferenceStore()
  jest.clearAllMocks()
  kinds = { success: false, errorCode: 'NOT_FOUND' }
  api.getProfile.mockResolvedValue({ success: true, data: { profile: { push_enabled: true } } } as never)
  api.updateProfile.mockResolvedValue({ success: true } as never)
  api.getEventCities.mockResolvedValue({ success: true, data: { cities: [] } } as never)
  permissions.mockResolvedValue({ status: 'granted', canAskAgain: true })
  ;(api.queuedRequest as jest.Mock).mockImplementation((url: string, init?: RequestInit) => {
    if (url.includes('notification-preferences')) {
      return Promise.resolve(init?.method === 'PUT' ? { success: true, data: { matches: false, crew: true, night: true } } : kinds)
    }
    return Promise.resolve(init?.method === 'PUT' ? { success: true, data: { enabled: true } } : offers)
  })
})
afterEach(async () => {
  await act(async () => closeSheet())
})

describe('parsePrefs', () => {
  it('takes all three booleans or nothing', () => {
    expect(parsePrefs({ matches: true, crew: false, night: true })).toEqual({ matches: true, crew: false, night: true })
    for (const bad of [null, 'x', {}, { matches: true, crew: false }, { matches: 1, crew: 0, night: 1 }]) expect(parsePrefs(bad)).toBeNull()
  })

  // 00p-2 (SCRUM-1533): the server's fourth key. Negative control: before this, `waves` was dropped.
  it('takes `waves` when the server sends it', () => {
    expect(parsePrefs({ matches: true, crew: false, night: true, waves: false })).toEqual({ matches: true, crew: false, night: true, waves: false })
  })

  it('an older server without `waves` (or with a non-boolean one) still gives the three, and no waves', () => {
    expect(parsePrefs({ matches: true, crew: false, night: true })).toEqual({ matches: true, crew: false, night: true })
    expect(parsePrefs({ matches: true, crew: false, night: true, waves: 'on' })).toEqual({ matches: true, crew: false, night: true })
  })
})

describe('Waves (00p-2, SCRUM-1533)', () => {
  const four = { matches: true, crew: true, night: true, waves: true }
  const WAVES = /^Waves, Someone in the room waves at you/
  const WAVES_FOOT = 'Turning Waves off also stops its bell row'
  const serve = (put: unknown) =>
    (api.queuedRequest as jest.Mock).mockImplementation((url: string, init?: RequestInit) =>
      url.includes('notification-preferences') ? Promise.resolve(init?.method === 'PUT' ? put : kinds) : Promise.resolve(offers)
    )

  // Negative control: before this, there was no Waves row, and the foot said only that the bell still fills.
  it('the server sends `waves`: a Waves switch right under Waves and friends, a flip saves just that one, and the foot says the bell row goes too', async () => {
    kinds = { success: true, data: four }
    serve({ success: true, data: { ...four, waves: false } })
    await render(<Screen />)
    const row = await screen.findByRole('switch', { name: WAVES })
    const ids = within(screen.getByTestId('notification-settings-kinds')).getAllByTestId(/^pref-[a-z]+$/).map((r) => r.props.testID)
    expect(ids).toEqual(['pref-matches', 'pref-waves', 'pref-crew', 'pref-night'])
    expect(screen.getByText(`These stop the push only; the bell still fills. ${WAVES_FOOT}`)).toBeTruthy()
    fireEvent.press(row)
    await waitFor(() => {
      const put = (api.queuedRequest as jest.Mock).mock.calls.find(([, init]) => init?.method === 'PUT' && String(init.body).includes('waves'))
      expect(put?.[1].body).toBe(JSON.stringify({ waves: false }))
    })
    await waitFor(() => expect(screen.getByRole('switch', { name: WAVES }).props.accessibilityState.checked).toBe(false))
  })

  it('puts Waves back, with a toast naming it, when its save fails', async () => {
    kinds = { success: true, data: four }
    serve({ success: false })
    await render(<Screen />)
    fireEvent.press(await screen.findByRole('switch', { name: WAVES }))
    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith('Couldn’t save “Waves”. Try again.', 'error', { haptic: 'error' }))
    expect(screen.getByRole('switch', { name: WAVES }).props.accessibilityState.checked).toBe(true)
  })

  it('an older server without `waves`: the three switches as before, no Waves row, and no word about it in the foot', async () => {
    kinds = { success: true, data: { matches: true, crew: true, night: true } }
    await render(<Screen />)
    expect(await screen.findByRole('switch', { name: /^Waves and friends/ })).toBeTruthy()
    expect(screen.getByRole('switch', { name: /^Your crew/ })).toBeTruthy()
    expect(screen.queryByTestId('pref-waves')).toBeNull()
    expect(screen.queryByText(new RegExp(WAVES_FOOT))).toBeNull()
  })

  // The wave push rides the `matches` channel on Android, so Waves cannot open a channel of its own: it is the account's switch.
  // Negative control: an Android row on at load opened its channel, and Waves would have opened none.
  it('on Android, Waves is a switch while the kinds on at load open their channels', async () => {
    const original = Platform.OS
    Platform.OS = 'android'
    try {
      kinds = { success: true, data: four }
      await render(<Screen />)
      expect(await screen.findByRole('switch', { name: WAVES })).toBeTruthy()
      expect(screen.queryByRole('switch', { name: /^Waves and friends/ })).toBeNull()
      const send = jest.spyOn(Linking, 'sendIntent').mockResolvedValue()
      fireEvent.press(screen.getByTestId('pref-matches'))
      await waitFor(() => expect(send).toHaveBeenCalledWith('android.settings.CHANNEL_NOTIFICATION_SETTINGS', expect.arrayContaining([{ key: 'android.provider.extra.CHANNEL_ID', value: 'matches' }])))
    } finally {
      Platform.OS = original
    }
  })

  // SCRUM-1568 (board waves-row-00p-2 A): one tile and one text column for every row. Negative control: on dev the channel
  // rows, Sounds and Your city drew a bare glyph, 12 pt left of the Waves switch's text.
  it('on Android no row draws a tile (D-070, mock-up 07: bare glyphs): the channel rows beside Waves, and the Sounds card', async () => {
    const original = Platform.OS
    Platform.OS = 'android'
    try {
      kinds = { success: true, data: four }
      await render(<Screen />)
      await screen.findByRole('switch', { name: WAVES })
      for (const id of ['pref-matches', 'pref-crew', 'pref-night']) expect(screen.queryByTestId(`${id}-tile`, { includeHiddenElements: true })).toBeNull()
      expect(screen.queryByTestId('notification-settings-sounds-tile', { includeHiddenElements: true })).toBeNull()
      expect(screen.getByRole('switch', { name: WAVES })).toBeTruthy()
    } finally {
      Platform.OS = original
    }
  })
})

describe('the master switch', () => {
  it('shows what the account says and saves as before', async () => {
    await render(<Screen />)
    const toggle = () => screen.getByRole('switch', { name: /^Push notifications/ })
    await waitFor(() => expect(toggle().props.accessibilityState).toMatchObject({ checked: true, disabled: false }))
    fireEvent.press(toggle())
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith('u_me', { push_enabled: false }))
  })

  it('dimmed, it says why: checking while it reads, and a row to try again when the read failed (r7 L9)', async () => {
    let answer: (v: unknown) => void = () => {}
    api.getProfile.mockReturnValueOnce(new Promise((r) => (answer = r)) as never)
    await render(<Screen />)
    expect(screen.getByText('Checking your setting…')).toBeTruthy()
    await act(async () => answer({ success: false, error: 'offline' }))
    expect(await screen.findByText('Couldn’t load this setting. Tap to try again.')).toBeTruthy()
    fireEvent.press(screen.getByTestId('settings-pushEnabled-retry'))
    await waitFor(() => expect(screen.getByRole('switch', { name: /^Push notifications/ }).props.accessibilityState).toMatchObject({ checked: true, disabled: false }))
  })

  it('rolls back, with a toast naming it, when the save fails', async () => {
    api.updateProfile.mockResolvedValue({ success: false, error: 'no' } as never)
    await render(<Screen />)
    await waitFor(() => expect(screen.getByRole('switch', { name: /^Push notifications/ }).props.accessibilityState.disabled).toBe(false))
    fireEvent.press(screen.getByRole('switch', { name: /^Push notifications/ }))
    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith('Couldn’t save “Push notifications”. Try again.', 'error', { haptic: 'error' }))
    expect(screen.getByRole('switch', { name: /^Push notifications/ }).props.accessibilityState.checked).toBe(true)
  })

  it('dims the kinds when it is off, and they take no touch', async () => {
    kinds = { success: true, data: { matches: true, crew: true, night: true } }
    api.getProfile.mockResolvedValue({ success: true, data: { profile: { push_enabled: false } } } as never)
    await render(<Screen />)
    await waitFor(() => expect(screen.getByRole('switch', { name: /^Push notifications/ }).props.accessibilityState.checked).toBe(false))
    // Each row says dimmed and refuses, so a screen reader cannot switch a kind the dim says is off (M10); pointerEvents never stopped that.
    const rows = await within(screen.getByTestId('notification-settings-kinds')).findAllByTestId(/^pref-[a-zA-Z_]+$/)
    expect(rows.length).toBeGreaterThan(1)
    for (const row of rows) expect(row.props.accessibilityState.disabled).toBe(true)
    expect(screen.getByRole('switch', { name: /^Push notifications/ }).props.accessibilityState.disabled).toBe(false)
  })
})

describe('the phone blocking', () => {
  it('is a row with Turn on, and Turn on opens the phone’s settings; the switch reads off', async () => {
    permissions.mockResolvedValue({ status: 'denied', canAskAgain: false })
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue()
    await render(<Screen />)
    expect(await screen.findByText('Your phone is blocking Blend’n’s notifications')).toBeTruthy()
    expect(screen.getByRole('switch', { name: /^Push notifications/ }).props.accessibilityState.checked).toBe(false)
    fireEvent.press(screen.getByRole('button', { name: 'Turn on' }))
    await waitFor(() => expect(openSettings).toHaveBeenCalled())
    expect(api.updateProfile).not.toHaveBeenCalled()
  })

  it('explains, and changes nothing, when the switch is pressed', async () => {
    permissions.mockResolvedValue({ status: 'denied', canAskAgain: false })
    await render(<Screen />)
    await screen.findByText('Your phone is blocking Blend’n’s notifications')
    fireEvent.press(screen.getByRole('switch', { name: /^Push notifications/ }))
    expect(await screen.findByText('Notifications are off')).toBeTruthy()
    expect(api.updateProfile).not.toHaveBeenCalled()
  })

  it('is not shown when pushes are on', async () => {
    await render(<Screen />)
    await waitFor(() => expect(screen.getByRole('switch', { name: /^Push notifications/ }).props.accessibilityState.checked).toBe(true))
    expect(screen.queryByText(/blocking/)).toBeNull()
  })
})

describe('the kinds, until the server sends them', () => {
  it('hides the per-kind switches and keeps Offers, the one the server has', async () => {
    await render(<Screen />)
    expect(await screen.findByRole('switch', { name: /^Offers from places/ })).toBeTruthy()
    for (const title of ['Waves and friends', 'Your crew', 'After the night']) expect(screen.queryByText(title)).toBeNull()
  })

  it('shows them once the server sends all three, and a flip saves just that one', async () => {
    kinds = { success: true, data: { matches: true, crew: true, night: true } }
    await render(<Screen />)
    const row = await screen.findByRole('switch', { name: /^Waves and friends/ })
    fireEvent.press(row)
    await waitFor(() => {
      const put = (api.queuedRequest as jest.Mock).mock.calls.find(([, init]) => init?.method === 'PUT' && String(init.body).includes('matches'))
      expect(put?.[1].body).toBe(JSON.stringify({ matches: false }))
    })
    expect(screen.getByRole('switch', { name: /^Your crew/ })).toBeTruthy()
    expect(screen.getByRole('switch', { name: /^After the night/ })).toBeTruthy()
  })

  it('puts a kind back with a toast when its save fails', async () => {
    kinds = { success: true, data: { matches: true, crew: true, night: true } }
    ;(api.queuedRequest as jest.Mock).mockImplementation((url: string, init?: RequestInit) =>
      url.includes('notification-preferences') ? Promise.resolve(init?.method === 'PUT' ? { success: false } : kinds) : Promise.resolve({ success: true, data: { enabled: true } })
    )
    await render(<Screen />)
    fireEvent.press(await screen.findByRole('switch', { name: /^Your crew/ }))
    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith('Couldn’t save “Your crew”. Try again.', 'error', { haptic: 'error' }))
    expect(screen.getByRole('switch', { name: /^Your crew/ }).props.accessibilityState.checked).toBe(true)
  })

  it('says what the switches do: they stop the push only', async () => {
    await render(<Screen />)
    expect(await screen.findByText('These stop the push only; the bell still fills')).toBeTruthy()
  })
})

describe('openChannelSettings', () => {
  it('asks the phone for that channel’s page on Android, and falls back to the app’s settings', async () => {
    const original = Platform.OS
    Platform.OS = 'android'
    const send = jest.spyOn(Linking, 'sendIntent').mockResolvedValueOnce()
    await openChannelSettings('crew')
    expect(send).toHaveBeenCalledWith('android.settings.CHANNEL_NOTIFICATION_SETTINGS', [
      { key: 'android.provider.extra.APP_PACKAGE', value: 'app.blendn' },
      { key: 'android.provider.extra.CHANNEL_ID', value: 'crew' },
    ])
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue()
    send.mockRejectedValueOnce(new Error('no'))
    await openChannelSettings('crew')
    expect(open).toHaveBeenCalled()
    Platform.OS = original
  })
})

// D21 (D-M4, D-LM13): no control for a feature that doesn't exist; no live switch for offers that can't arrive.
// Negative control: the row as it was (always drawn, live with push off) fails both.
describe('Offers from places, while regulars are deferred', () => {
  it('is not drawn until the server says a place has regulars on for this person', async () => {
    offers = { success: true, data: { enabled: true } }
    await render(<Screen />)
    await screen.findByRole('switch', { name: /^Push notifications/ })
    await act(async () => {})
    expect(screen.queryByText('Offers from places')).toBeNull()
  })

  it('with push off it is off, held, and says why', async () => {
    api.getProfile.mockResolvedValue({ success: true, data: { profile: { push_enabled: false } } } as never)
    await render(<Screen />)
    const row = await screen.findByRole('switch', { name: /^Offers from places/ })
    expect(row.props.accessibilityState).toMatchObject({ disabled: true, checked: false })
    expect(screen.getByText(OFFERS_PUSH_OFF)).toBeTruthy()
  })
})

describe('one offers row', () => {
  it('Android lists “Offers from places” once: no second “Offers channel” row beside it (drive r7)', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'notification-settings.tsx'), 'utf8') as string
    expect(src).not.toMatch(/Offers channel/)
    expect(src.match(/<OffersFromPlacesRow\b/g)).toHaveLength(1)
  })
})

describe('Flow 9 A (SCRUM-1075)', () => {
  const allOn = { success: true, data: { matches: true, crew: true, night: true } }

  it('is titled “Notification settings”, not the feed’s name', async () => {
    await render(<Screen />)
    expect(await screen.findByRole('header', { name: 'Notification settings' })).toBeTruthy()
    expect(screen.queryByRole('header', { name: 'Notifications' })).toBeNull()
  })

  it('each kind says what it covers, and “Matches” is gone', async () => {
    kinds = allOn
    await render(<Screen />)
    expect(await screen.findByText('Someone waves back, a friend request, a reveal')).toBeTruthy()
    expect(screen.getByText('Crewmates arriving, a crew invite, a Mix')).toBeTruthy()
    expect(screen.getByText('Rate the night, your recap')).toBeTruthy()
    expect(screen.getByRole('switch', { name: /^Waves and friends/ })).toBeTruthy()
    expect(screen.queryByText(/Matches/)).toBeNull()
  })

  it('the kinds dim while the phone blocks push, and the label says why', async () => {
    kinds = allOn
    permissions.mockResolvedValue({ status: 'denied', canAskAgain: false })
    await render(<Screen />)
    expect(await screen.findByText('Tell me about · off while push is off')).toBeTruthy()
    const rows = await within(screen.getByTestId('notification-settings-kinds')).findAllByTestId(/^pref-[a-zA-Z_]+$/)
    for (const row of rows) expect(row.props.accessibilityState.disabled).toBe(true)
  })

  it('negative control: with push on they are live and the label is plain', async () => {
    kinds = allOn
    await render(<Screen />)
    const rows = await within(screen.getByTestId('notification-settings-kinds')).findAllByTestId(/^pref-[a-zA-Z_]+$/)
    await waitFor(() => expect(rows[0].props.accessibilityState.disabled).toBe(false))
    expect(screen.getByText('Tell me about')).toBeTruthy()
  })

  const home = (slug: string) => api.getProfile.mockResolvedValue({ success: true, data: { profile: { push_enabled: true, homeCitySlug: slug } } } as never)
  const cities = [
    { city: 'Thiruvananthapuram', eventCount: 3, slug: 'tvm', country: 'IN', whatsappChannelUrl: 'https://whatsapp.com/channel/0029Va' },
    { city: 'Saint-Jean-sur-Richelieu', eventCount: 1, slug: 'sjr', country: 'CA', whatsappChannelUrl: null },
  ]

  it('a home city the server sends a channel for has its WhatsApp row, which opens the channel', async () => {
    home('tvm')
    api.getEventCities.mockResolvedValue({ success: true, data: { cities } } as never)
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
    await render(<Screen />)
    fireEvent.press(await screen.findByRole('link', { name: /^Blend’n Thiruvananthapuram on WhatsApp/ }))
    expect(openURL).toHaveBeenCalledWith('https://whatsapp.com/channel/0029Va')
  })

  it('negative controls: a city with a null channel (Canada, staging) has none, and neither has an Indian one with none set', async () => {
    home('sjr')
    api.getEventCities.mockResolvedValue({ success: true, data: { cities } } as never)
    const view = await render(<Screen />)
    await waitFor(() => expect(api.getEventCities).toHaveBeenCalled())
    await act(async () => {})
    expect(screen.queryByTestId('notification-settings-city')).toBeNull()
    await view.unmount()
    home('tvm')
    api.getEventCities.mockResolvedValue({ success: true, data: { cities: [{ ...cities[0], whatsappChannelUrl: null }] } } as never)
    await render(<Screen />)
    await act(async () => {})
    expect(screen.queryByTestId('notification-settings-city')).toBeNull()
  })
})

// D-070, mock-up 08 (data: unslop-spec). Negative control: dev's compact bar, 24 pt gaps, Banner card, and 14 pt foot in a third inset.
describe('mock-up 08', () => {
  const allOn = { success: true, data: { matches: true, waves: true, crew: true, night: true } }
  const hidden = { includeHiddenElements: true }
  const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id, hidden).props.style)
  const blocked = () => permissions.mockResolvedValue({ status: 'denied', canAskAgain: false })
  let os: { restore: () => void } | undefined
  afterEach(() => {
    os?.restore()
    os = undefined
  })

  it('the large title, and the page 12 under it with nothing between its groups but their labels', async () => {
    await render(<Screen />)
    expect(await screen.findByTestId('notification-settings-top-large')).toBeTruthy()
    const content = StyleSheet.flatten(screen.getByTestId('notification-settings-scroll').props.contentContainerStyle)
    // Insets of 59: 2, the 40 row, 8, the 36 title, then 12.
    expect(content.paddingTop).toBe(59 + 2 + 40 + 8 + 36 + 12)
    expect(content.gap ?? 0).toBe(0)
  })

  it('the phone blocking is the notice row, and the push row under it does not say it again', async () => {
    blocked()
    await render(<Screen />)
    expect(await screen.findByTestId('notification-settings-os-action')).toBeTruthy()
    expect(flat('notification-settings-os')).toMatchObject({ minHeight: 64, borderTopWidth: 1 })
    expect(screen.getByRole('switch', { name: 'Push notifications' })).toBeTruthy()
  })

  // Negative control: the switch showed off and a tap saved `push_enabled: false`, so asking for push switched the account off.
  it('the phone has not been asked yet: the switch shows off, and a tap turns push on', async () => {
    permissions.mockResolvedValue({ status: 'undetermined', canAskAgain: true })
    await render(<Screen />)
    await screen.findByTestId('notification-settings-os')
    const master = screen.getByRole('switch', { name: 'Push notifications' })
    expect(master.props.accessibilityState.checked).toBe(false)
    await act(async () => fireEvent.press(master))
    expect(api.updateProfile.mock.calls).toEqual([['u_me', { push_enabled: true }]])
    // The phone is asked and registers; nothing is taken away. (A simulator and an emulator have no push token to show this.)
    await waitFor(() => expect(initializePushNotifications).toHaveBeenCalledTimes(1))
    expect(removePushTokenFromProfile).not.toHaveBeenCalled()
  })

  // Negative control: the switch showed on, a guess, and a tap saved `push_enabled: false` a moment before it would have read off.
  it('the phone has not answered yet: the switch holds still, and says why', async () => {
    let answer: (value: unknown) => void = () => {}
    permissions.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    await render(<Screen />)
    const held = await screen.findByRole('switch', { name: 'Push notifications, Checking your setting…' })
    expect(held.props.accessibilityState.disabled).toBe(true)
    await act(async () => fireEvent.press(held))
    expect(api.updateProfile).not.toHaveBeenCalled()
    await act(async () => answer({ status: 'undetermined', canAskAgain: true }))
    expect(screen.getByRole('switch', { name: 'Push notifications' }).props.accessibilityState).toMatchObject({ checked: false, disabled: false })
  })

  it('a phone that gives no answer lets go of the switch: it goes by the account, and can still turn push off (control)', async () => {
    permissions.mockRejectedValue(new Error('no answer'))
    await render(<Screen />)
    const master = await screen.findByRole('switch', { name: 'Push notifications' })
    expect(master.props.accessibilityState).toMatchObject({ checked: true, disabled: false })
    await act(async () => fireEvent.press(master))
    expect(api.updateProfile.mock.calls).toEqual([['u_me', { push_enabled: false }]])
    // Off takes this phone's token with it, and asks for nothing.
    expect(removePushTokenFromProfile).toHaveBeenCalledTimes(1)
    expect(initializePushNotifications).not.toHaveBeenCalled()
  })

  // The save rolled back to an account nobody had read, and that counted as fresh for 30 s: "Checking your setting…" had no way out.
  describe('Turn on pressed before the account has been read, and the save fails', () => {
    const profile = { success: true, data: { profile: { push_enabled: true } } }
    /** The account's first read lands while the save is out, so it is dropped; the save then fails, and `next` answers any read after it. */
    const failTurnOn = async (next: () => Promise<unknown>) => {
      let land: (value: unknown) => void = () => {}
      let finish: (value: unknown) => void = () => {}
      api.getProfile.mockReturnValue(new Promise((resolve) => (land = resolve)) as never)
      api.updateProfile.mockReturnValue(new Promise((resolve) => (finish = resolve)) as never)
      permissions.mockResolvedValue({ status: 'undetermined', canAskAgain: true })
      await render(<Screen />)
      await act(async () => fireEvent.press(await screen.findByTestId('notification-settings-os-action')))
      await act(async () => land(profile))
      api.getProfile.mockImplementation(next as never)
      await act(async () => finish({ success: false }))
      expect(mockShowToast).toHaveBeenCalledWith('Couldn’t save “Push notifications”. Try again.', 'error', { haptic: 'error' })
    }

    it('reads the account again, and the switch works', async () => {
      await failTurnOn(() => Promise.resolve(profile))
      expect(screen.getByRole('switch', { name: 'Push notifications' }).props.accessibilityState).toMatchObject({ checked: false, disabled: false })
      await act(async () => fireEvent.press(screen.getByRole('switch', { name: 'Push notifications' })))
      expect(api.updateProfile).toHaveBeenCalledTimes(2)
    })

    it('that read failing too leaves the row to tap', async () => {
      await failTurnOn(() => Promise.reject(new Error('offline')))
      api.getProfile.mockResolvedValue(profile as never)
      await act(async () => fireEvent.press(screen.getByTestId('settings-pushEnabled-retry')))
      expect(screen.getByRole('switch', { name: 'Push notifications' }).props.accessibilityState.disabled).toBe(false)
    })

    it('with the account read, a failed save goes back to it and reads nothing (control)', async () => {
      api.updateProfile.mockResolvedValue({ success: false } as never)
      await render(<Screen />)
      const master = await screen.findByRole('switch', { name: 'Push notifications' })
      api.getProfile.mockClear()
      await act(async () => fireEvent.press(master))
      expect(screen.getByRole('switch', { name: 'Push notifications' }).props.accessibilityState).toMatchObject({ checked: true, disabled: false })
      expect(api.getProfile).not.toHaveBeenCalled()
    })
  })

  it('Turn on is busy while it saves, and a second press sends nothing', async () => {
    permissions.mockResolvedValue({ status: 'undetermined', canAskAgain: true })
    let finish: (value: never) => void = () => {}
    api.updateProfile.mockReturnValue(new Promise<never>((resolve) => (finish = resolve)))
    await render(<Screen />)
    await act(async () => fireEvent.press(await screen.findByTestId('notification-settings-os-action')))
    const button = screen.getByTestId('notification-settings-os-action')
    expect(button.props.accessibilityState).toMatchObject({ busy: true })
    await act(async () => fireEvent.press(button))
    expect(api.updateProfile).toHaveBeenCalledTimes(1)
    await act(async () => finish({ success: true } as never))
  })

  it('the kinds are 72 pt rows with one line under each, and none for an offers row that is not there', async () => {
    kinds = allOn
    offers = { success: true, data: { enabled: true } }
    await render(<Screen />)
    await screen.findByTestId('pref-night')
    await act(async () => {})
    for (const key of ['matches', 'waves', 'crew', 'night']) expect(flat(`pref-${key}`).minHeight).toBe(72)
    expect(screen.getAllByTestId('notification-settings-tell-me-divider', hidden)).toHaveLength(4)
  })

  it('the phone’s own row stands 16 apart with a line above it', async () => {
    await render(<Screen />)
    await screen.findByTestId('notification-settings-sounds')
    expect(screen.getByTestId('notification-settings-system-line-above', hidden)).toBeTruthy()
    expect(flat('notification-settings-apart').marginTop).toBe(16)
  })

  it('the foot is a note on the gutter, 12 under the last line', async () => {
    await render(<Screen />)
    const line = await screen.findByText(/^These stop the push only/)
    const foot = StyleSheet.flatten(line.props.style)
    expect(foot).toMatchObject({ fontSize: 13, lineHeight: 20, marginTop: 12 })
    expect(foot.paddingHorizontal).toBeUndefined()
    // It explains the arrows and the switches, so it doubles with the text size as it did (WCAG 1.4.4).
    expect(line.props.maxFontSizeMultiplier).toBe(2)
  })

  it('on Android the foot says what an arrow does first', async () => {
    os = jest.replaceProperty(Platform, 'OS', 'android')
    await render(<Screen />)
    expect(await screen.findByText('Rows with an arrow open that channel in your phone’s settings. These stop the push only; the bell still fills')).toBeTruthy()
  })
})
