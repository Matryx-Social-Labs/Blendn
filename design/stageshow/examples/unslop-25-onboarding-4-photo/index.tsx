import '../../blendn-ui/unslop.css'
import { Plus } from 'lucide-react'
import './photo.css'
import { Screen } from '../../blendn-ui/Screen'
import { Dock, Step } from '../unslop-22-onboarding-1-name/shell'
import { tap, type Tap } from '../unslop-20-support/tap'

export default function OnboardingPhoto() {
  return (
    <Screen<Tap> initial={{ on: false }} script={tap('primary')} className="unslop bl-ob">
      {(s) => (
        <Step index={3}>
          <h2 className="bl-ob-title">Add a photo</h2>
          <p className="bl-ob-sub">Until you choose to show who you are, people see it blurred.</p>
          <div className="bl-ob4-main">
            <span><Plus size={24} strokeWidth={1.75} /></span>
            <b>Main photo</b>
            <p>Your main photo is the one people see on your profile and in messages.</p>
          </div>
          <div className="bl-ob4-slots">{[0, 1, 2, 3, 4].map((i) => <i key={i}><Plus size={16} strokeWidth={1.5} /></i>)}</div>
          <Dock primary="Choose a photo" secondary="Skip" busy={s.on} />
        </Step>
      )}
    </Screen>
  )
}
