import { router } from 'expo-router'
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { DiscMark, MONOGRAM_OPTICAL_ASPECT } from '../components/ds/DiscMark'
import { SettingsGroup, SettingsRow } from '../components/ds/SettingsRow'
import { CONTROL_FONT_CAP, font, minTarget, useBoldText, useIncreaseContrast } from '../components/ds/shared'
import { TopBar } from '../components/ds/TopBar'
import ScalePress from '../components/motion/ScalePress'
import { useToast } from '../components/Toast'
import { Icon } from '../components/ui/Icon'
import { COLOR, FONT_FAMILY, ICON, MATERIAL, MAX_FONT_SCALE, PRESS, RADIUS, SPACE } from '../lib/design/tokens'
import { BLENDN_LINKS, openInApp } from '../lib/links'
import { MAP_CREDITS } from '../lib/mapStyleEmber'
import { appVersionLabel, GRIEVANCE_LINE, grievanceMailto } from '../lib/support'
import { useCopy } from '../lib/useCopy'
import { useTopBarOverlay } from '../lib/useTopBarState'

/** The mark's box (mock-up 19: 48 square, the monogram as wide as it). */
const MARK = 48
const PILL_HEIGHT = 36
/** The credit line the two typefaces' licences ask for, at the foot. */
const FONT_CREDIT = 'Satoshi © Indian Type Foundry · Geist Mono © Vercel'

/** Who the map is drawn from, with their licences (the map's own credit fades: this is where it stays). */
const MAP_DATA = Object.values(MAP_CREDITS).map((c) => ({
  // A non-breaking space inside the licence keeps "(CC BY 4.0)" whole when the row wraps.
  title: 'licence' in c ? `${c.text} (${c.licence.replace(/ /g, '\u00A0')})` : c.text,
  url: c.href,
}))

/**
 * About Blend'n (mock-up 19): a short, quiet page on flat ink, from the left gutter. The gradient mark beside the name, the
 * version as a tap-to-copy pill (the first thing support asks for), the legal links one tap away, the grievance officer,
 * who the map is drawn from, and the typefaces' credit at the foot. No primary action.
 *
 * Our own pages open in the in-app browser (blendn.app only); the map's licence pages (OpenStreetMap's ODbL credit
 * among them) are other sites', and the grievance row opens the mail app. A link that will not open is a toast.
 */
export default function AboutScreen() {
  const { showToast } = useToast()
  const bar = useTopBarOverlay()
  const insets = useSafeAreaInsets()
  const bold = useBoldText()
  const contrast = useIncreaseContrast()
  const version = appVersionLabel()
  const { copied, copy } = useCopy(version)

  const fail = () => showToast("That page didn’t open. Try again.", 'error')
  const openOurs = (url: string) => () => void openInApp(url).catch(fail)
  const openTheirs = (url: string) => () => void Linking.openURL(url).catch(fail)

  return (
    <View style={styles.screen}>
      <ScrollView
        {...bar.scrollProps}
        contentContainerStyle={[styles.content, { paddingTop: bar.contentTop + SPACE.sm + SPACE.xxs, paddingBottom: insets.bottom + SPACE.xxl }]}
        scrollIndicatorInsets={{ top: bar.indicatorTop }}
        showsVerticalScrollIndicator={false}
        testID="about-scroll"
      >
        <View style={styles.lockup} testID="about-lockup">
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.mark} testID="about-mark">
            <DiscMark height={MARK / MONOGRAM_OPTICAL_ASPECT} />
          </View>
          {/* One line, shrunk to fit: a wordmark never breaks "Blend’ / n" (D-M10). */}
          <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE.display} numberOfLines={1} adjustsFontSizeToFit style={[font('display', bold), styles.name]} testID="about-wordmark">
            Blend’n
          </Text>
        </View>
        <ScalePress
          haptic={false}
          pressedScale={PRESS.scale}
          onPress={copy}
          accessibilityRole="button"
          accessibilityLabel={`Version ${version}`}
          accessibilityHint="Copies the version"
          hitSlop={{ top: (minTarget() - PILL_HEIGHT) / 2, bottom: (minTarget() - PILL_HEIGHT) / 2 }}
          style={[styles.pill, contrast && { borderColor: MATERIAL.hairlineIncreaseContrast }]}
          testID="about-version"
        >
          <Text maxFontSizeMultiplier={CONTROL_FONT_CAP} style={[font('meta', bold), styles.pillLabel]}>
            Version
          </Text>
          <Text maxFontSizeMultiplier={CONTROL_FONT_CAP} style={[font('meta', bold, FONT_FAMILY.brand[500]), styles.pillValue]}>
            {version}
          </Text>
          <Icon name={copied ? 'check' : 'copy'} size={ICON.inline} color={COLOR.textSecondary} testID={copied ? 'about-version-copied' : 'about-version-copy'} />
        </ScalePress>

        <View style={styles.legal} testID="about-legal">
          <SettingsGroup look="list" testID="about-legal-list">
            <SettingsRow icon="file-text" title="Terms of Service" trail="external" onPress={openOurs(BLENDN_LINKS.terms)} />
            <SettingsRow icon="lock" title="Privacy Policy" trail="external" onPress={openOurs(BLENDN_LINKS.privacy)} />
            <SettingsRow icon="flag" title="Community guidelines" trail="external" onPress={openOurs(BLENDN_LINKS.guidelines)} />
            <SettingsRow
              icon="scale"
              title="Grievances"
              hint={GRIEVANCE_LINE}
              trail="external"
              opens="opens your mail app"
              onPress={openTheirs(grievanceMailto())}
              testID="about-grievances"
            />
          </SettingsGroup>
        </View>

        <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE.sectionLabel} style={[font('sectionLabel', bold), styles.mapLabel, contrast && { color: COLOR.textPrimary }]}>
          Map data
        </Text>
        <SettingsGroup look="list" testID="about-map">
          {MAP_DATA.map((c) => (
            <SettingsRow key={c.title} icon="map-pin" title={c.title} trail="external" onPress={openTheirs(c.url)} />
          ))}
        </SettingsGroup>

        <Text maxFontSizeMultiplier={MAX_FONT_SCALE.caption} style={[font('caption', bold), styles.credit]}>{FONT_CREDIT}</Text>
      </ScrollView>
      <View style={bar.barPin} onLayout={bar.onBarLayout} pointerEvents="box-none">
        <TopBar title="About Blend’n" state={bar.state} onBack={() => router.back()} testID="about-top" />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLOR.ink },
  content: { flexGrow: 1, paddingHorizontal: SPACE.gutter },
  lockup: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
  mark: { width: MARK, height: MARK, alignItems: 'center', justifyContent: 'center' },
  name: { flexShrink: 1, color: COLOR.textPrimary },
  pill: {
    alignSelf: 'flex-start',
    marginTop: SPACE.lg,
    minHeight: PILL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    borderColor: COLOR.hairline,
  },
  pillLabel: { color: COLOR.textSecondary },
  pillValue: { color: COLOR.textPrimary, fontVariant: ['tabular-nums'] },
  legal: { marginTop: SPACE.xl },
  // 42 under the legal list and 12 over its own.
  mapLabel: { marginTop: SPACE.xxl + SPACE.sm + SPACE.xxs, marginBottom: SPACE.md, color: COLOR.textSecondary },
  // At the foot of a short page, after the content of a long one.
  credit: { marginTop: 'auto', paddingTop: SPACE.xxl, color: COLOR.textTertiary },
})
