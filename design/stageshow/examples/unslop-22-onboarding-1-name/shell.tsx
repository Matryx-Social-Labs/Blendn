import type { ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Spinner } from '../../kit'
import '../../blendn-ui/chrome.css'
import './onboarding.css'

/** The parts every onboarding step shares: the header, the progress bar and the dock. */
export function Step({ index, done = index + 1, hero = false, children }: { index: number; done?: number; hero?: boolean; children: ReactNode }) {
  return (
    <div className="bl-ob-page">
      <div className="bl-ob-head">
        {index === 0 ? <span className="bl-ob-notyou">Not you?</span> : <span className="bl-ob-back"><ChevronLeft size={22} strokeWidth={1.75} /></span>}
      </div>
      {!hero && <div className="bl-ob-bar">{[0, 1, 2, 3, 4].map((i) => <i key={i} data-on={i < done || undefined} />)}</div>}
      {children}
    </div>
  )
}

/** Sits at the foot of the step's column. */
export function Dock({ caption, primary, secondary, busy }: { caption?: string; primary: string; secondary?: string; busy?: boolean }) {
  return (
    <div className="bl-ob-dock">
      {caption && <p className="bl-ob-caption">{caption}</p>}
      <span className="bl-primary bl-ob-primary" data-target="primary">
        {busy ? <Spinner size={20} /> : primary}
      </span>
      {secondary && <span className="bl-ob-secondary">{secondary}</span>}
    </div>
  )
}
