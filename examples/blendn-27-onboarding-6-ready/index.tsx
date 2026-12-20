import './ready.css'
import { Screen } from '../../blendn-ui/Screen'
import { Dock, Step } from '../blendn-22-onboarding-1-name/shell'
import { tap, type Tap } from '../blendn-20-support/tap'

export default function OnboardingReady() {
  return (
    <Screen<Tap> initial={{ on: false }} script={tap('primary')} className="bl-ob">
      {(s) => (
        <Step index={5} hero>
          <div className="bl-ob6-card"><b>H</b><span>Hemanth</span></div>
          <p className="bl-ob-title" style={{ top: 463.5 }}>You’re in, Hemanth.</p>
          <p className="bl-ob-sub" style={{ top: 512.5 }}>This is how people see you once you choose<br />to show who you are.</p>
          <Dock top={696} primary="See what’s on" secondary="Edit my details" busy={s.on} />
        </Step>
      )}
    </Screen>
  )
}
