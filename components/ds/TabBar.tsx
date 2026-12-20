import { useEffect, useState, type Ref } from 'react'
import { AppState, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Icon, type IconName } from '../ui/Icon'
import { SolidBarFade } from '../ui/GradientFill'
import { COLOR, FONT_FAMILY, ICON, MATERIAL, RADIUS, SIZE, SPACE, SPRING } from '../../lib/design/tokens'
import { useReducedMotion } from '../../lib/motion'
import { Avatar } from './Avatar'
import { personFace } from '../../lib/personFace'
import { Disc, type DiscProps } from './Disc'
import { PresenceDot } from './MonoFamily'
import { CONTROL_FONT_CAP, font, PRESSED_WASH, useBoldText, useIncreaseContrast } from './shared'

export type Tab = 'pulse' | 'going' | 'banter' | 'me'

const TABS: readonly { key: Tab; label: string; icon: IconName }[] = [
  { key: 'pulse', label: 'Pulse', icon: 'radio' },
  { key: 'going', label: 'Going', icon: 'calendar' },
  { key: 'banter', label: 'Banter', icon: 'message-circle' },
  { key: 'me', label: 'Me', icon: 'circle-user-round' },
]

/** The slot each tab sits in: the disc owns the middle one (2). */
const SLOT: Record<Tab, number> = { pulse: 0, going: 1, banter: 3, me: 4 }

/** The bar's top edge: a 1 pt hairline (mock 03, `nav` border-top). */
const HAIRLINE = 1

/**
 * How far the tabs sit below the bar's top edge: under the hairline and 4 pt of padding, centred in what is left of the
 * 62 pt above the safe area. 5.5 pt; the mock's 59 pt row puts them at 6.5 (within a point).
 */
export const TAB_TOP = HAIRLINE + SPACE.xs + (SIZE.tabBar - HAIRLINE - SPACE.xs - SIZE.tab) / 2

/**
 * The docked bar's height, from the screen's bottom edge: 62 pt over the safe area, and never less than 8 pt under the
 * tabs where there is none. 96 on a 34 pt home indicator, as mock 03. A tab screen's list clears exactly this; the fade
 * above it does not count (decided per advisor).
 */
export function tabBarHeight(bottomInset: number) {
  return SIZE.tabBar + Math.max(bottomInset, SPACE.sm)
}

/** A slot's centre in screen x: the five 56 pt tabs spread edge to edge inside 16 pt of padding (mock 03's space-between). */
export function slotCentre(slot: number, screenWidth: number) {
  'worklet'
  return SPACE.lg + SIZE.tab / 2 + (slot * (screenWidth - 2 * SPACE.lg - SIZE.tab)) / 4
}

/**
 * How far the centre button's venue pill (components/ds/Disc) rises above the bar's top edge: it sits `SPACE.md` over
 * the disc and is a `SIZE.tag` tall. Whatever floats over the bar (the Android snackbar) clears it.
 */
export const TAB_BAR_HINT_RISE = SIZE.disc + SPACE.md + SIZE.tag - (TAB_TOP + SIZE.tab)

export type TabBarProps = {
  selected: Tab
  /** Every tap, the selected tab's too (re-tapping it scrolls to the top: the screen's call). */
  onSelect: (tab: Tab) => void
  /** The centre disc, exactly as `<Disc>` takes it; the bar only reserves its 56 pt slot. */
  disc: DiscProps
  /** Your own face on Me: your photo, else your initial on your hue disc (`personFace`), the outlined person until either is known. */
  mePhoto?: string
  /** Your name, for your initial when there is no photo. */
  meName?: string
  /** Conversations with something unread from the other side: a dot on Banter's glyph, the count only in its spoken label ("Banter, 3 new"). */
  banterUnread?: number
  /** The disc's slot, for whoever points at it (the centre button's coach mark). */
  discRef?: Ref<View>
  /** Stepped away while the keyboard is up: kept mounted, not drawn. */
  hidden?: boolean
  testID?: string
}

/**
 * The tab bar (mock 03, D-070): docked edge to edge, solid ink under a 1 pt hairline, with a 40 pt fade above it so the
 * page dissolves into it rather than meeting a hard edge. Pulse · Going · the disc · Banter · Me as five 56 pt tabs; the
 * selected one is the raised fill (`surfaceRaised`, radius 16) and white, the rest `textSecondary`. One fill, not one per
 * tab: it slides to the new tab on `SPRING.snap` and a second tap retargets it; under Reduce Motion it jumps. The same on
 * Android (decided per advisor), whose tabs ripple inside their 16 pt corners.
 *
 * Silent: no haptic on a tab switch (§10.1 rule 5); the disc has its own. Labels cap at 1.3×, and at the accessibility
 * sizes a long-press shows the large content viewer. Increase Contrast: the 50% hairline. Bold Text: every label 700,
 * so the fill alone tells selected from not.
 */
export function TabBar({ selected, onSelect, disc, mePhoto, meName, banterUnread = 0, discRef, hidden = false, testID = 'tabs' }: TabBarProps) {
  const insets = useSafeAreaInsets()
  const contrast = useIncreaseContrast()
  const screenWidth = useWindowDimensions().width
  const reduceMotion = useReducedMotion()
  // A photo URL that failed to load: Me shows the glyph for that URL (E1), and a new URL gets its try.
  const [deadPhoto, setDeadPhoto] = useState<string | null>(null)
  // A URL that failed (offline, a blip) gets another try when the app comes back to the front.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setDeadPhoto(null))
    return () => sub.remove()
  }, [])

  const slot = useSharedValue<number>(SLOT[selected])
  useEffect(() => {
    if (slot.get() === SLOT[selected]) return
    slot.set(reduceMotion ? SLOT[selected] : withSpring(SLOT[selected], SPRING.snap))
  }, [selected, reduceMotion, slot])
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: slotCentre(slot.get(), screenWidth) - SIZE.tab / 2 }] }))

  const tab = (t: (typeof TABS)[number]) => (
    <TabCell
      key={t.key}
      tab={t}
      on={t.key === selected}
      unread={t.key === 'banter' ? banterUnread : 0}
      photo={t.key === 'me' && mePhoto && mePhoto !== deadPhoto ? mePhoto : undefined}
      name={t.key === 'me' ? meName?.trim() || undefined : undefined}
      onPhotoError={() => setDeadPhoto(mePhoto ?? null)}
      onSelect={onSelect}
      testID={testID}
    />
  )

  return (
    <View testID={testID} pointerEvents="box-none" style={[styles.bar, { height: tabBarHeight(insets.bottom) }, hidden && styles.hidden]}>
      <SolidBarFade testID={`${testID}-fade`} color={COLOR.ink} pointerEvents="none" style={styles.fade} />
      <View testID={`${testID}-surface`} pointerEvents="none" style={[styles.surface, contrast && styles.contrast]} />
      <View testID={`${testID}-row`} accessibilityRole="tablist" pointerEvents="box-none" style={styles.row}>
        <Animated.View testID={`${testID}-pill`} pointerEvents="none" style={[styles.pill, pill]} />
        {TABS.slice(0, 2).map(tab)}
        <View testID={`${testID}-disc-slot`} pointerEvents="box-none" style={styles.slot}>
          {/* Sized by the disc, not the slot: what the centre button's coach mark frames. */}
          <View ref={discRef}>
            <Disc {...disc} />
          </View>
        </View>
        {TABS.slice(2).map(tab)}
      </View>
    </View>
  )
}

/** One tab: its glyph (or your face, on Me) over its name. */
function TabCell({
  tab: { key, label: name, icon },
  on,
  unread,
  photo,
  name: who,
  onPhotoError,
  onSelect,
  testID,
}: {
  tab: (typeof TABS)[number]
  on: boolean
  unread: number
  photo?: string
  /** Me with no photo: your initial (`personFace`). */
  name?: string
  onPhotoError: () => void
  onSelect: (tab: Tab) => void
  testID: string
}) {
  const bold = useBoldText()
  const fresh = unread > 0
  const label = fresh ? `${name}, ${unread} new` : name
  const ink = on ? COLOR.textPrimary : COLOR.textSecondary

  return (
    <Pressable
      testID={`${testID}-${key}`}
      onPress={() => onSelect(key)}
      // Clipped to the tab's 16 pt corners by its `overflow: hidden`. A no-op on iOS.
      android_ripple={{ color: PRESSED_WASH.android, borderless: false }}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      /*
       * The label is capped at CONTROL_FONT_CAP, as UIKit's own tab bar is; at the accessibility sizes a long-press shows
       * the large content viewer (the glyph and the name, big), as it does there (D2). iOS only; a no-op on Android.
       */
      accessibilityShowsLargeContentViewer
      accessibilityLargeContentTitle={label}
      style={styles.tab}
    >
      {photo ? (
        <Avatar kind="photo" uri={photo} name={who ?? ''} size={ICON.nav} ring={on ? COLOR.textPrimary : undefined} onError={onPhotoError} testID={`${testID}-me-avatar`} />
      ) : who ? (
        <Avatar {...personFace({ named: true, name: who })} size={ICON.nav} ring={on ? COLOR.textPrimary : undefined} testID={`${testID}-me-initial`} />
      ) : (
        <View>
          <Icon name={icon} size={ICON.nav} color={ink} active={on} />
          {fresh ? (
            <View style={styles.dot} pointerEvents="none">
              <PresenceDot testID={`${testID}-banter-dot`} />
            </View>
          ) : null}
        </View>
      )}
      <Text testID={`${testID}-${key}-label`} style={[font('caption', bold, FONT_FAMILY.brand[500]), { color: ink }]} maxFontSizeMultiplier={CONTROL_FONT_CAP} numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  hidden: { display: 'none' },
  fade: { position: 'absolute', left: 0, right: 0, top: -SIZE.tabBarFade, height: SIZE.tabBarFade },
  surface: { ...StyleSheet.absoluteFill, backgroundColor: COLOR.ink, borderTopWidth: HAIRLINE, borderTopColor: COLOR.hairline },
  contrast: { borderTopColor: MATERIAL.hairlineIncreaseContrast },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: SIZE.tab, marginTop: TAB_TOP, paddingHorizontal: SPACE.lg },
  // On the glyph's top-right corner.
  dot: { position: 'absolute', top: -SPACE.xxs, right: -SPACE.xxs },
  slot: { width: SIZE.tab, height: SIZE.tab, alignItems: 'center', justifyContent: 'center' },
  // The label's 16 pt line under a 2 pt gap: the mock's 3 pt gap over a 15 pt line, the same 42 pt column.
  tab: { width: SIZE.tab, height: SIZE.tab, borderRadius: RADIUS.tab, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: SPACE.xxs },
  pill: { position: 'absolute', left: 0, top: 0, width: SIZE.tab, height: SIZE.tab, borderRadius: RADIUS.tab, backgroundColor: COLOR.surfaceRaised },
})
