import { Check, Plus } from 'lucide-react'
import './interests.css'
import { Screen } from '../../blendn-ui/Screen'
import { Dock, Step } from '../blendn-22-onboarding-1-name/shell'
import { tap, type Tap } from '../blendn-20-support/tap'

const chips = [
  ['Art fairs', 24, 282, 116], ['Exhibitions', 148, 282, 138.5],
  ['Film screenings', 24, 338, 175], ['Heritage walks', 207.5, 338, 168.5],
  ['Literature', 24, 394, 129], ['Theatre', 161.5, 394, 114],
  ['Workshops', 24, 450, 143],
  ['Conferences', 24, 534, 154],
  ['Expos and trade shows', 24, 590, 233],
  ['Job fairs', 24, 646, 122], ['Product launches', 154.5, 646, 189],
] as const

export default function OnboardingInterests() {
  return (
    <Screen<Tap> initial={{ on: false }} script={tap('art', { again: true })} className="bl-ob">
      {(s) => (
        <Step index={2}>
          <p className="bl-ob-title">What are <span className="bl-ob-grad">you into?</span></p>
          <p className="bl-ob-sub">Pick a few. It’s how you’ll find things in<br />common.</p>
          <span className="bl-ob-mono" style={{ top: 258 }}>ARTS &amp; CULTURE</span>
          <span className="bl-ob-mono" style={{ top: 510 }}>BUSINESS &amp; PROFESSIONAL</span>
          <div className="bl-ob3-list">
            {chips.map(([label, x, y, w]) => {
              const on = s.on && label === 'Art fairs'
              return (
                <span key={label} className="bl-ob3-chip" style={{ left: x, top: y - 100, width: w }} data-on={on || undefined} data-target={label === 'Art fairs' ? 'art' : undefined}>
                  {on ? <Check size={18} strokeWidth={2} /> : <Plus size={18} strokeWidth={1.5} />}{label}
                </span>
              )
            })}
          </div>
          <Dock top={668} caption={s.on ? '1 picked' : 'None picked yet'} primary="Continue" secondary="Skip" />
        </Step>
      )}
    </Screen>
  )
}
