import '../../blendn-ui/unslop.css'
import './ready.css'
import { Screen } from '../../blendn-ui/Screen'
import { Dock, Step } from '../unslop-22-onboarding-1-name/shell'
import { tap, type Tap } from '../unslop-20-support/tap'

export default function OnboardingReady() {
  return (
    <Screen<Tap> initial={{ on: false }} script={tap('primary')} className="unslop bl-ob">
      {(s) => (
        <Step index={5} hero>
          <div className="bl-ob6-card"><b>H</b><span>Hemanth</span></div>
          <h2 className="bl-ob-title">You’re in, Hemanth</h2>
          <p className="bl-ob-sub">This is how people see you once you choose to show who you are.</p>
          <Dock primary="See what’s on" secondary="Edit my details" busy={s.on} />
        </Step>
      )}
    </Screen>
  )
}
