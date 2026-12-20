// The event page's header buttons and bottom bar, shared with screen 31.
import type { ReactNode } from 'react'
import { Bookmark, ChevronLeft, Ellipsis, Share, Star } from 'lucide-react'
import type { Act } from '../../kit'
import '../unslop-29-venue/ui.css'
import './event.css'

export type S = { saved: boolean }

export const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('save')
  a.put({ saved: true })
  await a.wait(1800)
  await a.click('save')
  a.put({ saved: false })
  await a.move({ x: 200, y: 700 })
  await a.wait(1400)
}

export function Actions({ saved, children }: S & { children?: ReactNode }) {
  return (
    <div className="un-header">
      <span className="un-icon" data-target="back"><ChevronLeft size={20} strokeWidth={1.5} /></span>
      <span className="be-title">{children}</span>
      <span className="be-save" data-target="save">
        <Bookmark size={18} strokeWidth={1.5} fill={saved ? '#fff' : 'none'} />
        {saved ? 'Saved' : 'Save'}
      </span>
      <span className="un-icon"><Share size={20} strokeWidth={1.5} /></span>
      <span className="un-icon"><Ellipsis size={20} strokeWidth={1.5} /></span>
    </div>
  )
}

export function Bar() {
  return (
    <div className="un-dock">
      <div>
        <p className="un-strong">Ended</p>
        <p className="un-meta">Thu 19 Nov · 8:30 AM</p>
      </div>
      <span className="un-btn un-btn--main"><Star size={18} strokeWidth={1.5} /> Rate the night</span>
    </div>
  )
}
