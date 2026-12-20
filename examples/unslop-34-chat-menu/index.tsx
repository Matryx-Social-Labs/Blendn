import '../../blendn-ui/unslop.css'
import { ChevronRight, HeartOff, UserPlus } from 'lucide-react'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { Thread } from '../unslop-33-chat-thread/thread'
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

export default function ChatMenu() {
  return (
    <Screen<S> initial={{ open: true }} script={script} className="unslop bl-menu">
      {(s) => (
        <>
          <Thread />
          <span className="un-scrim bm-scrim" data-open={s.open || undefined} />
          <div className="un-sheet bm-sheet" data-open={s.open || undefined}>
            <span className="un-grab" />
            <h2 className="un-h2">Shreya</h2>
            <div>
              <div className="bm-row"><UserPlus size={20} strokeWidth={1.5} /> Add friend</div>
              <div className="bm-row bm-row--danger">
                <HeartOff size={20} strokeWidth={1.5} /> Unmatch...
                <ChevronRight size={18} strokeWidth={1.5} />
              </div>
            </div>
            <span className="un-btn un-btn--line bm-cancel" data-target="cancel">Cancel</span>
          </div>
        </>
      )}
    </Screen>
  )
}
