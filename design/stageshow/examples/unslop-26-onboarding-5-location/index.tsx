import '../../blendn-ui/unslop.css'
import { MapPin } from 'lucide-react'
import map from './map.png'
import './location.css'
import { Screen } from '../../blendn-ui/Screen'
import { Dock, Step } from '../unslop-22-onboarding-1-name/shell'
import { tap, type Tap } from '../unslop-20-support/tap'

export default function OnboardingLocation() {
  return (
    <Screen<Tap> initial={{ on: false }} script={tap('primary')} className="unslop bl-ob">
      {(s) => (
        <Step index={4}>
          <h2 className="bl-ob-title">See what’s on near you</h2>
          <p className="bl-ob-sub">Used to show what’s nearby and to check you in at the door. Never shared with strangers.</p>
          <div className="bl-ob5-map">
            <img src={map} alt="" />
            <span><MapPin size={20} strokeWidth={1.75} /></span>
          </div>
          <Dock primary="Allow location" secondary="Maybe later" busy={s.on} />
        </Step>
      )}
    </Screen>
  )
}
