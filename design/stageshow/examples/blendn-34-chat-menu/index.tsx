import { ChevronRight, HeartOff, UserPlus } from 'lucide-react'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { B, I, T, u } from '../blendn-29-venue/ui'
import { Thread } from '../blendn-33-chat-thread/thread'
import './menu.css'

// Blend'n, screen 34: the thread's menu. Cancel closes it, the dots bring it back.
type S = { open: boolean }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('cancel')
  a.put({ open: false })
  await a.wait(1400)
  await a.click('dots')
  a.put({ open: true })
  await a.move({ x: 200, y: 700 })
  await a.wait(1600)
}

const TOP = 1774
// sheet children are placed in screen coordinates, shifted by the sheet's top
const y = (v: number) => v - TOP - 3

export default function ChatMenu() {
  return (
    <Screen<S> initial={{ open: true }} script={script} className="bl-menu">
      {(s) => (
        <>
          <Thread />
          <B x={1020} y={242} w={60} h={60} target="dots" />
          <span className="bm-scrim" data-open={s.open || undefined} />
          <div className="bx-sheet bm-sheet" data-open={s.open || undefined} style={{ top: u(TOP) }}>
            <span className="bx-grab" style={{ top: u(y(1798)) }} />
            <T x={70} y={y(1892)} s={24} w={700}>Shreya</T>
            <I x={94} y={y(2040)} c="#eb8ea1"><UserPlus size={16} strokeWidth={1.75} /></I>
            <T x={154} y={y(2042)} s={17} c="#eb8ea1">Add friend</T>
            <B x={70} y={y(2110)} w={1043} h={3} style={{ height: 1, background: 'rgba(255,255,255,.1)' }} />
            <I x={94} y={y(2181)} c="#ff5a4f"><HeartOff size={16} strokeWidth={1.75} /></I>
            <T x={154} y={y(2183)} s={17} c="#ff5a4f">Unmatch...</T>
            <I x={1090} y={y(2182)} c="#b3aead"><ChevronRight size={17} strokeWidth={1.75} /></I>
            <B x={420} y={y(2325)} w={345} h={95} target="cancel" />
            <T x={592} y={y(2372)} s={16} w={700} a="center">Cancel</T>
          </div>
        </>
      )}
    </Screen>
  )
}
