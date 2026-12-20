import '../../blendn-ui/unslop.css'
import { Check, Plus } from 'lucide-react'
import './interests.css'
import { Screen } from '../../blendn-ui/Screen'
import { Dock, Step } from '../unslop-22-onboarding-1-name/shell'
import { tap, type Tap } from '../unslop-20-support/tap'

const groups = [
  ['Arts & culture', ['Art fairs', 'Exhibitions', 'Film screenings', 'Heritage walks', 'Literature', 'Theatre', 'Workshops']],
  ['Business & professional', ['Conferences', 'Expos and trade shows', 'Job fairs', 'Product launches']],
] as const

export default function OnboardingInterests() {
  return (
    <Screen<Tap> initial={{ on: false }} script={tap('art', { again: true })} className="unslop bl-ob">
      {(s) => (
        <Step index={2}>
          <h2 className="bl-ob-title">What are you into?</h2>
          <p className="bl-ob-sub">Pick a few. It’s how you’ll find things in common.</p>
          {groups.map(([group, chips]) => (
            <div key={group} className="bl-ob3-group">
              <span className="bl-ob-label">{group}</span>
              <div>
                {chips.map((label) => {
                  const on = s.on && label === 'Art fairs'
                  return (
                    <span key={label} className="bl-ob3-chip" data-on={on || undefined} data-target={label === 'Art fairs' ? 'art' : undefined}>
                      {on ? <Check size={16} strokeWidth={1.75} /> : <Plus size={16} strokeWidth={1.5} />}{label}
                    </span>
                  )
                })}
              </div>
            </div>
          ))}
          <Dock caption={s.on ? '1 picked' : 'None picked yet'} primary="Continue" secondary="Skip" />
        </Step>
      )}
    </Screen>
  )
}
