import { useEffect } from 'react'
import { View } from 'react-native'

import { backToTabs, openBlendn } from '../lib/blendnOverlay'
import { COLOR } from '../lib/design/tokens'

/**
 * `/room` — kept as an address, not a screen.
 *
 * The Room is the Blend'n overlay now, hosted by the tab layout
 * (`components/blendn/BlendnScreen.tsx`, `lib/blendnOverlay.ts`), because a
 * modal route could not have a chat or a profile pushed on top of it on iOS.
 * Anything that still links here — a wave's notification, a deep link — opens
 * the overlay and steps out of the way, back to the tabs (`backToTabs`), so the
 * address keeps working.
 */
export default function RoomRoute() {
  useEffect(() => {
    openBlendn()
    backToTabs()
  }, [])
  return <View style={{ flex: 1, backgroundColor: COLOR.ink }} />
}
