import type { ReactNode } from 'react'
import { Link as LinkIcon, Share } from 'lucide-react'
import avatar from './avatar.png'
import './friends.css'

/** Your own card: who you are and your link. */
export function LinkCard({ top, height, children }: { top: number; height: number; children?: ReactNode }) {
  return (
    <div className="bl-linkcard" style={{ top, height }}>
      <img className="bl-linkcard__face" src={avatar} alt="" />
      <p className="bl-linkcard__name">Hemanth</p>
      <p className="bl-linkcard__on">on Blend’n</p>
      <span className="bl-linkcard__url"><LinkIcon size={16} strokeWidth={1.75} />staging.blen….app/…VYr2_w</span>
      {children}
    </div>
  )
}

export function ShareButton({ top }: { top: number }) {
  return (
    <span className="bl-primary bl-share" style={{ top }} data-target="share">
      <Share size={19} strokeWidth={1.75} /> Share my link
    </span>
  )
}
