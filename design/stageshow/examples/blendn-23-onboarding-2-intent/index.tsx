import friendship from './friendship.png'
import networking from './networking.png'
import './intent.css'
import { Screen } from '../../blendn-ui/Screen'
import { Dock, Step } from '../blendn-22-onboarding-1-name/shell'
import { tap, type Tap } from '../blendn-20-support/tap'

export default function OnboardingIntent() {
  return (
    <Screen<Tap> initial={{ on: false }} script={tap('nickname', { again: true })} className="bl-ob">
      {(s) => (
        <Step index={1}>
          <p className="bl-ob-title">What brings <span className="bl-ob-grad">you out?</span></p>
          <p className="bl-ob-sub">It shapes who you’re introduced to.</p>
          <img className="bl-ob2-pic" src={friendship} alt="Friendship" style={{ left: 24 }} />
          <img className="bl-ob2-pic" src={networking} alt="Networking" style={{ left: 205 }} />
          <div className="bl-ob2-just"><span>Just here</span><small>no matching</small></div>
          <p className="bl-ob2-label">Use a nickname at events</p>
          <span className="bl-ob2-switch" data-target="nickname" data-off={s.on || undefined}><i /></span>
          <p className="bl-ob-body" style={{ top: 518.5 }}>Join rooms under a made-up name. Off, we’ll offer to<br />show your name and photo when you check in.</p>
          <Dock top={696} primary="Continue" secondary="Skip" />
        </Step>
      )}
    </Screen>
  )
}
