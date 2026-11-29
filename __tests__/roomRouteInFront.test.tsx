/**
 * SCRUM-1564: a wave's bell row opened the Room behind the Notifications screen. The Room is an overlay hosted by the
 * tab layout, under the root stack; `/room` opened it and stepped back one screen, so whatever had been pushed under
 * `/room` (Notifications, an event page) stayed in front of it. The #650 tests asked only which route was pushed, and
 * passed while the product failed: these drive the real router and ask what is in front at the end.
 *
 * Every way a notification reaches `/room` meets at `openWhenReady` → `router.push('/room')`: the bell row
 * (`navigateFromNotificationData`), the in-app banner and a warm or cold push tap (`landFromNotificationData`), and a
 * target held until sign-in (`pendingRoute`, pushed by the root guard). So `/room` itself goes back to the tabs.
 *
 * Negative controls: `app/room.tsx` as it was (`router.back()`) fails the first two tests (Notifications, or the event
 * page, is still the top of the root stack). `backToTabs` deciding by `router.canDismiss()`, as `chat/[id]` did, fails
 * the held tap and the live room's message (a second tabs screen is left on the stack).
 */
// One app for the file: a second render in one file does not take expo-router's store over, so RNTL must not unmount
// it after the first test. First, so it is read before RNTL registers its cleanup.
import '@testing-library/react-native/dont-cleanup-after-each'
import React from 'react'
import { View } from 'react-native'
import { act, cleanup, renderRouter } from 'expo-router/testing-library'
import { router, Slot, Stack } from 'expo-router'

jest.mock('../lib/apiClient', () => ({ apiClient: {}, TokenStorage: {} }))
jest.mock('../lib/logger', () => ({ Logger: { debug: jest.fn(), warn: jest.fn(), error: jest.fn(), info: jest.fn() } }))

/* eslint-disable import/first */
import { blendnClosed, getRoomTab, isBlendnOpen, setCurrentTab, setLiveRoomChat, useBlendnOpen } from '../lib/blendnOverlay'
import { landFromNotificationData, navigateFromNotificationData } from '../lib/notifications'
import { openWhenReady, resetPendingRoute, setRouteReady, takePendingRoute } from '../lib/pendingRoute'
/* eslint-enable import/first */

/** The wave's payload as the server writes it (00p-2 drive: `{type: wave, eventId, chatGroupId}` on a `group_message`). */
const WAVE = { type: 'group_message', kind: 'wave', eventId: 'e1', chatGroupId: 'g1' }

const Stub = () => <View />
/** The tab layout as far as this needs it: the tabs, and the Room over them while it is open. */
function TabsHost() {
  const open = useBlendnOpen()
  return (
    <View>
      <Slot />
      {open ? <View testID="the-room" /> : null}
    </View>
  )
}

type State = { routes: { name: string; state?: unknown }[] } | undefined
const rootStack = (state: State): State => (state?.routes[0]?.name === '__root' ? (state.routes[0].state as State) : state)

/** The router harness runs on fake timers (as `linkOverModal.test.tsx` does). A tap is several hops (the push, the
 * route's effect, its own navigation), each settled in a round of its own. */
async function settle() {
  for (let round = 0; round < 4; round++) {
    await act(async () => {
      jest.advanceTimersByTime(1000)
    })
  }
}

type StackRead = () => string[] | undefined
let stack: StackRead

/** One app for the file (see the first import); each test starts on the tabs. */
beforeAll(async () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const r = renderRouter(
    {
      _layout: () => <Stack />,
      '(tabs)/_layout': TabsHost,
      '(tabs)/events': Stub,
      notifications: Stub,
      'event/[id]': Stub,
      room: require('../app/room').default,
      'chat/[id]': require('../app/chat/[id]').default,
    },
    { initialUrl: '/events' }
  )
  /* eslint-enable @typescript-eslint/no-require-imports */
  await r
  await settle()
  stack = () => rootStack(r.getRouterState() as State)?.routes.map((route) => route.name)
})
afterAll(async () => {
  await cleanup()
  jest.useRealTimers()
})

beforeEach(async () => {
  resetPendingRoute()
  act(() => (router.canDismiss() ? router.dismissAll() : undefined))
  await settle()
  blendnClosed()
  setCurrentTab('events')
  expect(stack()).toEqual(['(tabs)'])
})

describe('a notification that opens the Room ends with the Room in front (SCRUM-1564)', () => {
  it('the wave bell row, tapped on the Notifications screen', async () => {
    act(() => router.push('/notifications'))
    await settle()
    expect(stack()).toEqual(['(tabs)', 'notifications'])
    setRouteReady(true)

    act(() => navigateFromNotificationData(WAVE))
    await settle()

    // In front: nothing over the tabs, and the Room open on People.
    expect(stack()).toEqual(['(tabs)'])
    expect(isBlendnOpen()).toBe(true)
    expect(getRoomTab()).toBe('people')
  })

  it('a push or the in-app banner, tapped on a pushed event page', async () => {
    act(() => router.push('/event/e9'))
    await settle()
    setRouteReady(true)

    act(() => landFromNotificationData(WAVE))
    await settle()

    expect(stack()).toEqual(['(tabs)'])
    expect(isBlendnOpen()).toBe(true)
  })

  it('a tap held until the app was ready (cold start, sign-in), pushed by the root guard', async () => {
    openWhenReady('/room')
    // What `app/_layout.tsx` does once it lands on an ordinary screen.
    const waiting = takePendingRoute()
    expect(waiting).toBe('/room')
    act(() => router.push('/room'))
    await settle()

    expect(stack()).toEqual(['(tabs)'])
    expect(isBlendnOpen()).toBe(true)
  })

  it('/room with nothing under it (a cold link) is replaced by the tabs, with the Room open', async () => {
    act(() => router.replace('/room'))
    await settle()

    expect(stack()).toEqual(['(tabs)'])
    expect(isBlendnOpen()).toBe(true)
  })

  /*
   * The other overlay target: a push or bell row for the room you are in opens `chat/[id]`, which opens the Room on Chat
   * and steps back to the tabs the same way. Negative control: either route deciding by `router.canDismiss()` (the
   * store's state, not yet updated when the route's first effect runs) leaves a second tabs screen on the stack here.
   */
  it('the live room’s message, tapped on the tabs, opens the Room on Chat over one tabs screen', async () => {
    setLiveRoomChat('g1')
    setRouteReady(true)
    try {
      act(() => navigateFromNotificationData({ type: 'group_message', chatGroupId: 'g1', eventId: 'e1' }))
      await settle()

      expect(stack()).toEqual(['(tabs)'])
      expect(isBlendnOpen()).toBe(true)
      expect(getRoomTab()).toBe('chat')
    } finally {
      setLiveRoomChat(null)
    }
  })
})
