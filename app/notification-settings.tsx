import { router, useFocusEffect } from 'expo-router'
import { useState } from 'react'
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { BannerPresence } from '../components/motion/BannerPresence'
import { SettingsGroup, SettingsRow } from '../components/ds/SettingsRow'
import { font, HueProvider, useBoldText } from '../components/ds/shared'
import { TopBar } from '../components/ds/TopBar'
import { CityChannelRow } from '../components/notifications/CityChannelRow'
import { OffersFromPlacesRow, useOffersFromPlaces } from '../components/notifications/OffersFromPlacesRow'
import { PushOffNotice } from '../components/notifications/PushOffNotice'
import { COLOR, SPACE, MAX_FONT_SCALE } from '../lib/design/tokens'
import { openChannelSettings } from '../lib/channelSettings'
import { muteEnds, mutedRoomRoute, useMutedRooms } from '../lib/mutedRooms'
import { PREF_ROWS, PREFS_FOOT, WAVES_FOOT } from '../lib/notificationPrefs'
import { useAuth } from '../lib/useAuth'
import { useNotificationPrefs } from '../lib/useNotificationPrefs'
import { usePushPreference } from '../lib/usePushPreference'
import { useTopBarOverlay } from '../lib/useTopBarState'

const OS_BLOCKING_TEXT = 'Your phone is blocking Blend’n’s notifications'
/** The rooms listed here before "See all": past this the list is its own screen, which is virtualised. */
const MUTED_PREVIEW = 3
const ANDROID_FOOT = 'Rows with an arrow open that channel in your phone’s settings'

/**
 * Notification settings (Flow 9 · 9.6), reached from Settings and from the Notifications screen's ⋯.
 *
 * The master switch is the account's `push_enabled`, which the server already honours. Under "Tell me about"
 * each kind says what it covers, and they dim when push cannot arrive (the master off, or the phone blocking it).
 * "Your city" is the home city's WhatsApp Channel, where the server sends one (`CityChannelRow`). iOS shows a switch per kind only once the server sends them
 * (`useNotificationPrefs`: none until then, never a switch that cannot save); Android's rows open that
 * channel in the phone's settings, which needs no server. Waves (00p-2) is a switch on both, once the server sends it.
 * Offers are the server's already. The switches stop the push only: the bell still fills, except for Waves, and the
 * foot says so while that row is there.
 */
function NotificationSettingsContent() {
  const bold = useBoldText()
  const insets = useSafeAreaInsets()
  const bar = useTopBarOverlay({ large: true })
  const push = usePushPreference()
  useFocusEffect(push.reloadIfStale)
  // Read here, not at import: the screen is drawn per platform.
  const android = Platform.OS === 'android'
  const kinds = useNotificationPrefs()
  const offers = useOffersFromPlaces()
  // The kinds that were off when the server first answered (Android): they stay switches, so turning one on does not swap the
  // row for a channel link under the finger (M6). Taken once, in state: a ref cannot be read while rendering.
  const [offAtLoad, setOffAtLoad] = useState<ReadonlySet<string> | null>(null)
  if (kinds.prefs && offAtLoad === null) setOffAtLoad(new Set(PREF_ROWS.filter((r) => kinds.prefs![r.key] === false).map((r) => r.key)))
  const { user } = useAuth()
  const masterOff = push.enabled === false
  const phoneBlocks = push.off && push.enabled !== false
  // The kinds dim whenever push cannot arrive, the phone's block included: on-looking switches over a block were a lie (Flow 9 A · 6).
  const kindsOff = masterOff || phoneBlocks
  const muted = useMutedRooms()
  const mutedMore = muted.rooms.length - MUTED_PREVIEW
  const foot = [android && ANDROID_FOOT, PREFS_FOOT, kinds.prefs?.waves !== undefined && WAVES_FOOT].filter(Boolean).join('. ')

  return (
    <View style={styles.container}>
      <ScrollView
        testID="notification-settings-scroll"
        contentContainerStyle={[styles.content, { paddingTop: bar.contentTop, paddingBottom: insets.bottom + SPACE.xl }]}
        scrollIndicatorInsets={{ top: bar.indicatorTop }}
        showsVerticalScrollIndicator={false}
        {...bar.scrollProps}
      >
        {phoneBlocks ? (
          <BannerPresence>
            <PushOffNotice text={OS_BLOCKING_TEXT} onTurnOn={() => void push.turnOn()} busy={push.saving} testID="notification-settings-os" />
          </BannerPresence>
        ) : null}

        <SettingsGroup testID="notification-settings-master">
          {/*
            The switch holds still until the account has said (`enabled` is null), and says why it is dimmed (r7 L9): still
            reading, or the read failed, in which case the row is the way to try again.
          */}
          {push.loadFailed && push.enabled === null ? (
            <SettingsRow
              icon="bell"
              title="Push notifications"
              hint="Couldn’t load this setting. Tap to try again."
              onPress={() => void push.load()}
              testID="settings-pushEnabled-retry"
            />
          ) : (
            <SettingsRow
              icon="bell"
              title="Push notifications"
              hint={push.enabled === null ? 'Checking your setting…' : undefined}
              trail="switch"
              value={push.enabled === true && !phoneBlocks}
              onValueChange={push.toggle}
              busy={push.saving}
              disabled={push.enabled === null}
              testID="settings-pushEnabled"
            />
          )}
        </SettingsGroup>

        {/* Off: each row says dimmed and refuses, which a screen reader honours (pointerEvents never stopped it), and fades (M10). */}
        <View testID="notification-settings-kinds">
          {/* On both platforms (SCRUM-1568, board waves-row-00p-2 A): Android's arrow rows share the switches' column. */}
          <SettingsGroup switches tall testID="notification-settings-tell-me" title={kindsOff ? 'Tell me about · off while push is off' : 'Tell me about'}>
            {PREF_ROWS.map((row) => {
              const value = kinds.prefs?.[row.key]
              // Android's rows open the phone's channel page, except one the account turned off elsewhere (iOS): the phone's channel is still on, so only a switch can turn it back on (SYS-08).
              // Waves has no channel of its own (it rides `matches`), so it is always the switch; none until the server sends it.
              if (value !== undefined && (!android || !row.channel || offAtLoad?.has(row.key))) {
                return (
                  <SettingsRow
                    key={row.key}
                    icon={row.icon}
                    title={row.title}
                    hint={row.hint}
                    trail="switch"
                    value={value}
                    onValueChange={() => void kinds.toggle(row.key)}
                    busy={kinds.saving.has(row.key)}
                    disabled={kindsOff}
                    testID={`pref-${row.key}`}
                  />
                )
              }
              const channel = row.channel
              return android && channel ? (
                <SettingsRow key={row.key} icon={row.icon} title={row.title} hint={row.hint} trail="external" opens="opens your phone’s settings" disabled={kindsOff} onPress={() => void openChannelSettings(channel)} testID={`pref-${row.key}`} />
              ) : null
            })}
            {/* One offers row on both platforms, once a place has regulars on (D21): the account's switch, held while push can't arrive. */}
            {offers.active ? <OffersFromPlacesRow key="offers" offers={offers} pushOff={kindsOff} /> : null}
          </SettingsGroup>
        </View>
        {user ? <CityChannelRow userId={user.id} /> : null}
        {/* Frame 04: the rooms you silenced, each opening its info. A few here; the rest on their own screen. */}
        {muted.rooms.length > 0 ? (
          <SettingsGroup title="Muted rooms" testID="notification-settings-muted">
            {muted.rooms.slice(0, MUTED_PREVIEW).map((room) => (
              <SettingsRow
                key={room.id}
                icon="bell-off"
                title={room.title}
                hint={muteEnds(room.mute)}
                trail="chevron"
                onPress={() => router.push(mutedRoomRoute(room) as never)}
                testID={`muted-room-${room.id}`}
              />
            ))}
            {mutedMore > 0 || muted.scanning || muted.capped || muted.partial ? (
              <SettingsRow
                key="all"
                icon="bell-off"
                title={mutedMore > 0 && !muted.scanning && !muted.capped && !muted.partial ? `See all ${muted.rooms.length} muted rooms` : 'See all muted rooms'}
                trail="chevron"
                onPress={() => router.push('/muted-rooms')}
                testID="notification-settings-muted-all"
              />
            ) : null}
          </SettingsGroup>
        ) : null}
        {/* The phone owns sounds, pop-ups and the lock screen (E9, SYS-07): the app's page in its settings. */}
        <View testID="notification-settings-apart" style={styles.apart}>
          <SettingsGroup switches ruledAbove testID="notification-settings-system">
            <SettingsRow
              icon="smartphone"
              title="Sounds, pop-ups and lock screen"
              trail="external"
              opens="opens your phone’s settings"
              onPress={() => void Linking.openSettings().catch(() => {})}
              testID="notification-settings-sounds"
            />
          </SettingsGroup>
        </View>
        {/* It explains the arrows and the switches, so it grows as reading text does, past a note's own cap. */}
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('note', bold), styles.foot]}>{foot}</Text>
      </ScrollView>
      <View style={bar.barPin} onLayout={bar.onBarLayout} pointerEvents="box-none">
        <TopBar large title="Notification settings" state={bar.state} onBack={() => router.back()} testID="notification-settings-top" />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  // No gap: a group's own label carries the room above and below it (mock-up 08).
  content: { paddingHorizontal: SPACE.gutter },
  apart: { marginTop: SPACE.lg },
  foot: { color: COLOR.textTertiary, marginTop: SPACE.md },
})

/** Violet world: one hue on this screen (`HueProvider`), as Settings. */
export default function NotificationSettingsScreen() {
  return (
    <HueProvider value="violet">
      <NotificationSettingsContent />
    </HueProvider>
  )
}
