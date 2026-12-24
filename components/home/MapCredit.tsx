import { useEffect, useState } from 'react'
import { Linking, StyleSheet, View } from 'react-native'
import Animated from 'react-native-reanimated'

import { MAP_DATA } from '../../lib/mapStyleEmber'
import { MAP_THEME } from '../../lib/mapTheme'
import { COLOR, MATERIAL, PRESS, RADIUS, SPACE } from '../../lib/design/tokens'
import { SettingsGroup, SettingsRow } from '../ds/SettingsRow'
import { Sheet } from '../ds/Sheet'
import { IC_HAIRLINE, minTarget, useIncreaseContrast, useReduceTransparency } from '../ds/shared'
import ScalePress from '../motion/ScalePress'
import { useToast } from '../Toast'
import { Text } from '../ui/Text'
import { useReducedMotion } from '../../lib/motion'

const FADE = { transition: `opacity ${MAP_THEME.credit.fadeMs}ms ease-out` }

/**
 * The map's credit, in its top corner (OSMF attribution guidelines): there
 * when the map first draws, and again whenever what it credits changes — our
 * buildings drawing after a pick to Bengaluru, say (review H1) — each time
 * until the next gesture or a few seconds. It fades; with Reduce Motion it is
 * simply gone. About › Map data lists every credit with its link (`MAP_CREDITS`).
 *
 * `gestures` counts the person's gestures on the map: one after the credit
 * appeared puts it away.
 *
 * `stays`: over a map that is a picture on a page with no way to About (the
 * landing, the location step). It never fades, sits where its caller puts it,
 * and opens the sources itself (SCRUM-1745).
 */
export function MapCredit(props: { text: string; stays: true } | (FadingProps & { stays?: false })) {
  return props.stays ? <StayingCredit text={props.text} /> : <FadingCredit {...props} />
}

type FadingProps = { text: string; top: number; gestures: number }

function FadingCredit({ text, top, gestures }: FadingProps) {
  const reduceMotion = useReducedMotion()
  // The credit as last put up: its line, the gesture count then, and whether its seconds are up.
  const [shown, setShown] = useState({ text, gestures, timedOut: false })
  // A new line is a new credit: up again (set during render, React's way to keep state from a prop).
  if (shown.text !== text) setShown({ text, gestures, timedOut: false })
  useEffect(() => {
    const timer = setTimeout(() => setShown((s) => (s.text === text ? { ...s, timedOut: true } : s)), MAP_THEME.credit.showForMs)
    return () => clearTimeout(timer)
  }, [text])
  const gone = shown.text !== text ? false : shown.timedOut || gestures !== shown.gestures
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden={gone}
      importantForAccessibility={gone ? 'no-hide-descendants' : 'auto'}
      style={[styles.credit, { top, opacity: gone ? 0 : MAP_THEME.credit.opacity }, !reduceMotion && FADE]}
    >
      <Text variant="caption" color={MAP_THEME.credit.color}>
        {text}
      </Text>
    </Animated.View>
  )
}

function StayingCredit({ text }: { text: string }) {
  const { showToast } = useToast()
  const reduceTransparency = useReduceTransparency()
  const contrast = useIncreaseContrast()
  const [open, setOpen] = useState(false)
  const openPage = (url: string) => () =>
    void Linking.openURL(url).catch(() => {
      // The sheet goes first: a toast is drawn under it.
      setOpen(false)
      showToast('That page didn’t open. Try again.', 'error')
    })
  return (
    <>
      <ScalePress
        haptic={false}
        pressedScale={PRESS.scale}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Map data, ${text}`}
        accessibilityHint="Opens the sources and their licences"
        style={[styles.target, { minHeight: minTarget() }]}
        testID="map-credit"
      >
        <View
          testID="map-credit-plate"
          style={[styles.plate, { backgroundColor: reduceTransparency ? MATERIAL.scrimPillReduceTransparency : MATERIAL.scrimPill }, contrast && IC_HAIRLINE]}
        >
          {/* White, not the map's grey: a lit roof can lie under the plate. */}
          <Text variant="caption" color={COLOR.textPrimary}>
            {text}
          </Text>
        </View>
      </ScalePress>
      <Sheet visible={open} onClose={() => setOpen(false)} title="Map data" testID="map-credit-sheet">
        <SettingsGroup>
          {MAP_DATA.map((c) => (
            <SettingsRow key={c.title} icon="map-pin" title={c.title} trail="external" onPress={openPage(c.url)} />
          ))}
        </SettingsGroup>
      </Sheet>
    </>
  )
}

const styles = StyleSheet.create({
  credit: { position: 'absolute', left: SPACE.md, right: SPACE.md },
  target: { alignSelf: 'flex-start', justifyContent: 'center', paddingVertical: SPACE.sm },
  plate: { paddingHorizontal: SPACE.sm, paddingVertical: SPACE.xs, borderRadius: RADIUS.thumb },
})
