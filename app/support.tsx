import { router } from 'expo-router'
import { useState } from 'react'
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Button } from '../components/ds/Button'
import { ChipSet } from '../components/ds/ChipSet'
import { SettingsGroup, SettingsRow } from '../components/ds/SettingsRow'
import { font, minTarget, useBoldText } from '../components/ds/shared'
import { Title } from '../components/ds/Title'
import { TopBar } from '../components/ds/TopBar'
import ScalePress from '../components/motion/ScalePress'
import { useToast } from '../components/Toast'
import { Icon, type IconName } from '../components/ui/Icon'
import { COLOR, FONT_FAMILY, ICON, MAX_FONT_SCALE, PRESS, SIZE, SPACE } from '../lib/design/tokens'
import { BLENDN_LINKS, openInApp } from '../lib/links'
import { appVersionLabel, platformParts, shortAccountId, SUPPORT_EMAIL, supportMailto } from '../lib/support'
import { useAuth } from '../lib/useAuth'
import { useCopy } from '../lib/useCopy'
import { useTopBarOverlay } from '../lib/useTopBarState'

/** What it is about: the email's subject, so the right person reads it first (remaining-screens 04 A). Client only. */
const TOPICS = ['My account', 'A person or a room', 'Something broke', 'Something else'].map((label) => ({ key: label, label }))
const SUBJECT = 'Blend’n support'
/** The page ends 40 from the foot of the phone (mock-up 20), or just clear of a home indicator taller than that. */
const PAGE_FOOT = 40

/**
 * Contact support (mock-up 20): an email to a person, with what they will ask for already in it.
 *
 * A topic first (none picked: the plain subject), then what the draft carries (the app, the phone, your account) in an
 * outlined card. At the foot of the page the ways to write: Email support as the one gradient primary, the address written
 * once, which copies on a tap, and the Help center, which opens over the app. The last line says nothing is sent until you
 * press Send in your mail app, which is true: it is your mail app.
 */
export default function SupportScreen() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const bar = useTopBarOverlay()
  const insets = useSafeAreaInsets()
  const bold = useBoldText()
  const { copied, copy } = useCopy(SUPPORT_EMAIL)
  const [topic, setTopic] = useState<string | null>(null)

  const email = () =>
    Linking.openURL(supportMailto({ subject: topic ? `${SUBJECT}: ${topic}` : SUBJECT, userId: user?.id })).catch(() =>
      // No mail app set up. The address is on screen, so say where to write.
      showToast(`No email app opened. Write to ${SUPPORT_EMAIL}.`, 'info')
    )

  const openHelp = () => openInApp(BLENDN_LINKS.help).catch(() => showToast("That page didn’t open. Try again.", 'error'))

  const os = platformParts()
  const details: { icon: IconName; name: string; value: string }[] = [
    { icon: 'smartphone', name: 'App', value: appVersionLabel() },
    // The system it runs on; Android's old smartphone-nfc read as a phone set to vibrate (r7 L15).
    { icon: Platform.OS === 'ios' ? 'apple' : 'cpu', name: os.name, value: os.version },
    ...(user?.id ? [{ icon: 'user' as const, name: 'Account ID', value: shortAccountId(user.id) }] : []),
  ]

  return (
    <View style={styles.screen}>
      <ScrollView
        {...bar.scrollProps}
        contentContainerStyle={[
          styles.content,
          { paddingTop: bar.contentTop + SPACE.xs + SPACE.xxs, paddingBottom: Math.max(PAGE_FOOT, insets.bottom + SPACE.xxs) },
        ]}
        scrollIndicatorInsets={{ top: bar.indicatorTop }}
        showsVerticalScrollIndicator={false}
        testID="support-scroll"
      >
        <Title accessibilityRole="header" style={styles.ink}>
          What is it about?
        </Title>
        <View style={styles.topics} testID="support-topics">
          <ChipSet
            items={TOPICS}
            selection="single"
            size="cell"
            selected={topic ? [topic] : []}
            onToggle={(key) => setTopic((was) => (was === key ? null : key))}
            testID="support-topic"
          />
        </View>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.help]}>
          It becomes the subject line, so the right person reads it first. Safety comes first in the queue.
        </Text>

        <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold), styles.label]}>
          Your email includes these
        </Text>
        <SettingsGroup look="card" testID="support-details">
          {details.map((row, i) => (
            <SettingsRow
              key={row.name}
              icon={row.icon}
              title={row.name}
              label={`${row.name}, ${row.value}`}
              accessory={
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE.meta} style={[font('meta', bold, FONT_FAMILY.mono[500]), styles.value]}>
                  {row.value}
                </Text>
              }
              testID={`support-detail-${i}`}
            />
          ))}
        </SettingsGroup>

        <View style={styles.foot} testID="support-foot">
          <Button label="Email support" icon="mail" onPress={() => void email()} testID="support-email" />
          <ScalePress
            haptic={false}
            pressedScale={PRESS.scale}
            onPress={copy}
            accessibilityRole="button"
            accessibilityLabel={`${SUPPORT_EMAIL}, copies the address`}
            hitSlop={{ top: (minTarget() - SIZE.targetIos) / 2, bottom: (minTarget() - SIZE.targetIos) / 2 }}
            style={styles.address}
            testID="support-address"
          >
            {/* One line, shrunk to fit: an address broken mid-way can't be read back (D-L13). */}
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE.meta}
              style={[font('control', bold, FONT_FAMILY.brand[400]), styles.addressText]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {SUPPORT_EMAIL}
            </Text>
            <Icon
              name={copied ? 'check' : 'copy'}
              size={ICON.inline}
              color={COLOR.textSecondary}
              testID={copied ? 'support-address-copied' : 'support-address-copy'}
            />
          </ScalePress>
          <View style={styles.helpCenter} testID="support-help">
            <SettingsGroup look="single" testID="support-help-group">
              <SettingsRow
                icon="circle-question-mark"
                title="Help center"
                hint="Answers to the common questions"
                trail="external"
                onPress={() => void openHelp()}
              />
            </SettingsGroup>
          </View>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE.note} style={[font('note', bold), styles.note]}>
            Nothing is sent until you press Send in your mail app.
          </Text>
        </View>
      </ScrollView>
      <View style={bar.barPin} onLayout={bar.onBarLayout} pointerEvents="box-none">
        <TopBar title="Contact support" state={bar.state} onBack={() => router.back()} testID="support-top" />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLOR.ink },
  content: { flexGrow: 1, paddingHorizontal: SPACE.gutter },
  ink: { color: COLOR.textPrimary },
  topics: { marginTop: SPACE.lg },
  help: { marginTop: SPACE.md, color: COLOR.textTertiary },
  label: { marginTop: SPACE.xxl, marginBottom: SPACE.sm, color: COLOR.textSecondary },
  value: { color: COLOR.textSecondary },
  // At the foot of a short page, after the content of a long one.
  foot: { marginTop: 'auto', paddingTop: SPACE.xl },
  address: {
    alignSelf: 'center',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    marginTop: SPACE.xs,
    minHeight: SIZE.targetIos,
    paddingHorizontal: SPACE.lg,
  },
  addressText: { flexShrink: 1, color: COLOR.textSecondary },
  helpCenter: { marginTop: SPACE.sm },
  note: { marginTop: SPACE.lg, color: COLOR.textTertiary, textAlign: 'center' },
})
