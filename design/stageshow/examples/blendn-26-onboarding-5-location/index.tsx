import map from './map.png'
import './location.css'
import { Screen } from '../../blendn-ui/Screen'
import { Dock, Step } from '../blendn-22-onboarding-1-name/shell'
import { tap, type Tap } from '../blendn-20-support/tap'

export default function OnboardingLocation() {
  return (
    <Screen<Tap> initial={{ on: false }} script={tap('primary')} className="bl-ob">
      {(s) => (
        <Step index={4}>
          <p className="bl-ob-title">See what’s on <span className="bl-ob-grad">near you</span></p>
          <p className="bl-ob-sub">Used to show what’s nearby and to check<br />you in at the door. Never shared with<br />strangers.</p>
          <img className="bl-ob5-map" src={map} alt="" />
          <Dock top={696} primary="Allow location" secondary="Maybe later" busy={s.on} />
        </Step>
      )}
    </Screen>
  )
}
