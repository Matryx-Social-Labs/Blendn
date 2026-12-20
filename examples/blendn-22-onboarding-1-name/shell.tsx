import type { ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Spinner } from '../../kit'
import '../../blendn-ui/chrome.css'
import './onboarding.css'

const mix = (t: number) => `rgb(${[240, 84, 35].map((c, i) => Math.round(c + ([146, 93, 169][i] - c) * t)).join(',')})`

/** The parts every onboarding step shares: the lights, the header, the progress bar and the dock. */
export function Step({ index, done = index + 1, hero = false, children }: { index: number; done?: number; hero?: boolean; children: ReactNode }) {
  const drift = 402 * 0.06 * (index / 5)
  const at = (x: number, y: number) => ({ left: x - 230, top: y - 230 })
  return (
    <>
      <span className="bl-ob-light" style={{ ...at(hero ? 88 : 48, hero ? 297 : 830), ['--c' as string]: mix((0.6 * index) / 5) }} />
      <span className="bl-ob-light" style={{ ...at((hero ? 330 : 370) - drift, hero ? 228 : 769), ['--c' as string]: '#925da9' }} />
      <div className="bl-ob-head">
        {index === 0 ? <span className="bl-ob-notyou">Not you?</span> : <span className="bl-ob-back"><ChevronLeft size={22} strokeWidth={1.75} /></span>}
      </div>
      {!hero && <div className="bl-ob-bar">{[0, 1, 2, 3, 4].map((i) => <i key={i} data-on={i < done || undefined} />)}</div>}
      {children}
    </>
  )
}

/** `button` and `top` are in screen points. */
export function Dock({ top, button = 712, caption, primary, secondary, busy }: { top: number; button?: number; caption?: string; primary: string; secondary?: string; busy?: boolean }) {
  return (
    <>
      <div className="bl-ob-dock" style={{ top }} />
      {caption && <p className="bl-ob-caption">{caption}</p>}
      <span className="bl-primary bl-ob-primary" data-target="primary" style={{ top: button }}>
        {busy ? <Spinner size={20} /> : primary}
      </span>
      {secondary && <span className="bl-ob-secondary">{secondary}</span>}
    </>
  )
}
