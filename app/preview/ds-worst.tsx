import { Fragment, useState, type ReactNode } from 'react'
import { Image as RNImage, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { WaveToast } from '../../components/blendn/WaveToast'
import { ChatBubble } from '../../components/ds/ChatBubble'
import { type ChatPerson } from '../../components/ds/chatShared'
import { ContextMenu, type MenuItem } from '../../components/ds/ContextMenu'
import { Disc } from '../../components/ds/Disc'
import { InAppBanner } from '../../components/ds/InAppBanner'
import { NewPill } from '../../components/ds/NewPill'
import { ReactionBar } from '../../components/ds/ReactionBar'
import { RevealBar } from '../../components/ds/RevealBar'
import { Toast } from '../../components/ds/Toast'
import { VenuePass } from '../../components/ds/VenuePass'
import { COLOR, RADIUS, SPACE, TYPE } from '../../lib/design/tokens'

/**
 * The parts D-075 made solid, each over the worst ground it meets in the app:
 * a photo message under the menu and the reaction bar, a venue photo under
 * the pass, a busy chat under the reveal bar and the new-messages pill, a
 * photo under every toast and the Disc's check-in label. The parts are the
 * real components; this page draws only the ground under them.
 *
 * Deep-link `exp+blendn:///preview/ds-worst` (dev builds only). Each cell has
 * a testID (`ds-worst-<part>`) to scroll to and screenshot. The toasts leave
 * on their own clock and come straight back, so a shot always finds one.
 * EmailSheet is not here: its worst ground is the landing, shot on the real
 * sign-in route.
 */
export default function DsWorstPreview() {
  const insets = useSafeAreaInsets()
  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.scroll, { paddingTop: insets.top + SPACE.xl, paddingBottom: insets.bottom + SPACE.xxl }]}>
      <Text style={styles.display}>Solid parts · worst ground</Text>
      <Cell label="ContextMenu · over a photo message" testID="ds-worst-contextmenu">
        <PhotoMessage />
        <View style={styles.overTop}>
          <ContextMenu items={MENU} />
        </View>
      </Cell>
      <Cell label="ReactionBar · over a photo message" testID="ds-worst-reactionbar">
        <PhotoMessage />
        <View style={styles.overTop}>
          <ReactionBar mine={['🔥']} onPick={noop} />
        </View>
      </Cell>
      <Cell label="VenuePass · over a venue photo" testID="ds-worst-venuepass">
        <Photo />
        <View style={styles.inset}>
          <VenuePass title="Vinyl Night" cover={PHOTO_URI} hereCount={14} tasteCount={4} onConfirm={noop} />
        </View>
      </Cell>
      <Cell label="RevealBar · over a busy chat" testID="ds-worst-revealbar">
        <BusyChat />
        <View style={styles.overBottom}>
          <RevealBar state="none" you={{ face: { kind: 'creature', pseudonym: 'Night Cat' }, name: 'Night Cat' }} them={{ face: { kind: 'creature', pseudonym: 'Cosmic Panda' }, name: 'Cosmic Panda' }} onSwap={noop} onCancel={noop} />
        </View>
      </Cell>
      <Cell label="NewPill · over a busy chat" testID="ds-worst-newpill">
        <BusyChat />
        <NewPill label="New messages" direction="down" count="3" bottom={SPACE.lg} accessibilityLabel="3 new messages" onPress={noop} testID="ds-worst-newpill-pill" />
      </Cell>
      <Cell label="Toast · over a photo" testID="ds-worst-toast">
        <Photo />
        <Again>{(done) => <Toast kind="success" text="You’re live at Toit · 45 min" onDismiss={done} testID="ds-worst-toast-part" />}</Again>
      </Cell>
      <Cell label="InAppBanner · over a photo" testID="ds-worst-banner">
        <Photo />
        <Again>
          {(done) => (
            <InAppBanner visual={{ type: 'photo', uri: PHOTO_URI }} title="Priya wants to be friends" context="From Vinyl Night" onPress={noop} onDismiss={done} testID="ds-worst-banner-part" />
          )}
        </Again>
      </Cell>
      <Cell label="WaveToast · over a photo" testID="ds-worst-wavetoast">
        <Photo />
        <Again>
          {(done) => <WaveToast toast={WAVES} onOpen={noop} onWaveBack={noop} onSeeAll={noop} onSafety={noop} onDone={done} testID="ds-worst-wavetoast-part" />}
        </Again>
      </Cell>
      <Cell label="Disc · the check-in label over a photo" testID="ds-worst-disc">
        <Photo />
        <View style={styles.overBottom}>
          <Disc target={{ state: 'checkin', eventId: 'e', badge: 0 }} venue="Toit" onPress={noop} testID="ds-worst-disc-part" />
        </View>
      </Cell>
    </ScrollView>
  )
}

const noop = () => {}
/** An existing fixture, the one the P3 gallery's photo messages use. */
const PHOTO_URI = RNImage.resolveAssetSource(require('../../assets/fixtures/sample-clip-poster.jpg')).uri
const PANDA: ChatPerson = { name: 'Cosmic Panda' }
const HERON: ChatPerson = { name: 'Quiet Heron' }
const MENU: MenuItem[] = [
  { icon: 'user', label: 'Quiet Heron', chevron: true, onPress: noop },
  { icon: 'reply', label: 'Reply', onPress: noop },
  { icon: 'copy', label: 'Copy', onPress: noop },
  { icon: 'flag', label: 'Report…', onPress: noop },
  { icon: 'ban', label: 'Block…', destructive: true, onPress: noop },
]
const WAVES = { waves: [{ eventId: 'e', fromUserId: 'u', fromName: 'Cosmic Panda', at: 0 }] }

/** A labelled stage the part sits on; `testID` is the cell's. */
function Cell({ label, testID, children }: { label: string; testID: string; children: ReactNode }) {
  return (
    <View testID={testID} style={styles.cell}>
      <Text style={styles.caption}>{label}</Text>
      <View style={styles.stage}>{children}</View>
    </View>
  )
}

/** The stage filled with the photo. */
function Photo() {
  return <RNImage testID="ds-worst-photo" source={{ uri: PHOTO_URI }} resizeMode="cover" style={StyleSheet.absoluteFill} />
}

function PhotoMessage() {
  return (
    <View style={styles.feed}>
      <ChatBubble mine={false} sender={HERON} first last photo={{ uri: PHOTO_URI, onPress: noop }} time="9:42 PM" reactions={[]} />
    </View>
  )
}

const BUSY: [ChatPerson | null, string][] = [
  [PANDA, 'Anyone else here for the B-side argument?'],
  [PANDA, 'Rumours side two. Fight me.'],
  [HERON, 'set times are up: toit.in/vinyl-night'],
  [null, 'Tusk. You were right. Don’t tell anyone.'],
  [HERON, 'the queue at the bar is ten deep, who wants a round'],
  [PANDA, '🔥🔥'],
]

/** Real bubbles, close together, the way a full room scrolls under the bar. */
function BusyChat() {
  return (
    <View style={styles.feed}>
      {BUSY.map(([sender, text], i) => (
        <ChatBubble
          key={text}
          mine={sender === null}
          sender={sender ?? { name: 'You' }}
          first={BUSY[i - 1]?.[0] !== sender}
          last={BUSY[i + 1]?.[0] !== sender}
          text={text}
          time="9:44 PM"
          reactions={[]}
        />
      ))}
    </View>
  )
}

/** Mounts its child again each time it leaves, so a toast on its own clock is always on screen. */
function Again({ children }: { children: (done: () => void) => ReactNode }) {
  const [round, setRound] = useState(0)
  return <Fragment key={round}>{children(() => setRound((n) => n + 1))}</Fragment>
}

const STAGE_HEIGHT = 360

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLOR.ink },
  scroll: { paddingHorizontal: SPACE.gutter, gap: SPACE.xxl },
  display: { ...TYPE.display, color: COLOR.textPrimary },
  cell: { gap: SPACE.sm },
  caption: { ...TYPE.meta, color: COLOR.textTertiary },
  stage: { height: STAGE_HEIGHT, borderRadius: RADIUS.rowInCard, overflow: 'hidden', backgroundColor: COLOR.ink },
  feed: { gap: SPACE.xs, padding: SPACE.md },
  overTop: { position: 'absolute', top: SPACE.xxl, left: SPACE.xl, right: SPACE.xl },
  overBottom: { position: 'absolute', bottom: SPACE.lg, left: SPACE.md, right: SPACE.md, alignItems: 'center' },
  inset: { flex: 1, justifyContent: 'flex-end', padding: SPACE.md },
})
