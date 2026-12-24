import { Image } from 'expo-image'
import { StyleSheet, View } from 'react-native'

import { COLOR, ICON, RADIUS, SIZE, SPACE } from '../../lib/design/tokens'
import type { LngLat } from '../../lib/mapLit'
import { mapCreditLine } from '../../lib/mapStyleEmber'
import { useReducedMotion } from '../../lib/motion'
import { MAP_STILL } from '../../lib/onboardingAssets'
import { MapCredit } from '../home/MapCredit'
import { Icon } from '../ui/Icon'
import { LiveCityMap } from './LiveCityMap'

/**
 * The picture on the location step (mock-up 26): the app's lit map, live (`LiveCityMap`), over a still of it, with a pin on
 * its middle. The still is what shows under Reduce Motion, offline, and until the live map has fully drawn, so the step never
 * shows a broken map. Decorative, hidden from a screen reader (the question and its sentence say what the step is for), and it
 * names no city (SCRUM-997). Its credit is not: one, over the still and the live map alike, for as long as either shows.
 *
 * It takes the page down to the dock, and never less than `MAP_MIN`: under that the page scrolls.
 */

const MAP_MIN = 232
/** The disc's own ink edge, so it reads on any street. */
const PIN_EDGE = SPACE.xs

export function LocationIllustration({
  you = null,
  onShown,
  onLive,
  mapOn = true,
}: {
  you?: LngLat | null
  onShown?: () => void
  onLive?: (live: boolean) => void
  /** False once the step is covered by the next (it stays mounted under it): the map, and its native view, are let go. */
  mapOn?: boolean
}) {
  const reduceMotion = useReducedMotion()
  return (
    <View testID="location-map" style={styles.card}>
      <View testID="location-picture" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.picture}>
        <Image source={MAP_STILL} contentFit="cover" style={StyleSheet.absoluteFill} />
        {reduceMotion || !mapOn ? null : <LiveCityMap you={you} onShown={onShown} onLive={onLive} />}
        <View testID="location-pin" style={styles.pin}>
          <Icon name="map-pin" size={ICON.control} color={COLOR.ink} />
        </View>
      </View>
      <View pointerEvents="box-none" style={styles.credit}>
        {/* Made anew once the next step covers this one, so its sheet does not stay open over that step. */}
        <MapCredit text={mapCreditLine(false)} stays key={mapOn ? 'on' : 'covered'} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    minHeight: MAP_MIN,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLOR.hairline,
    overflow: 'hidden',
    backgroundColor: COLOR.surfaceSunken,
  },
  picture: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  credit: { position: 'absolute', top: 0, left: SPACE.sm, right: SPACE.sm },
  pin: {
    width: SIZE.control,
    height: SIZE.control,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.capsule,
    borderWidth: PIN_EDGE,
    borderColor: COLOR.ink,
    backgroundColor: COLOR.textPrimary,
  },
})
