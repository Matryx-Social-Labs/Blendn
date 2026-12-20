import { Plus } from 'lucide-react'
import './photo.css'
import { Screen } from '../../blendn-ui/Screen'
import { Dock, Step } from '../blendn-22-onboarding-1-name/shell'
import { tap, type Tap } from '../blendn-20-support/tap'

export default function OnboardingPhoto() {
  return (
    <Screen<Tap> initial={{ on: false }} script={tap('primary')} className="bl-ob">
      {(s) => (
        <Step index={3}>
          <p className="bl-ob-title">Add <span className="bl-ob-grad">a photo</span></p>
          <p className="bl-ob-sub">Until you choose to show who you are,<br />people see it blurred.</p>
          <p className="bl-ob-body" style={{ top: 258.5 }}>Your main photo is the one people see on your profile<br />and in messages.</p>
          <div className="bl-ob4-main"><span><Plus size={24} strokeWidth={1.75} /></span><small>Main photo</small></div>
          {[24, 96, 168, 240, 312].map((x) => <i key={x} className="bl-ob4-slot" style={{ left: x }} />)}
          <Dock top={696} primary="Choose a photo" secondary="Skip" busy={s.on} />
        </Step>
      )}
    </Screen>
  )
}
