import '../../blendn-ui/unslop.css'
import friendship from './friendship.png'
import networking from './networking.png'
import './intent.css'
import { Screen } from '../../blendn-ui/Screen'
import { Dock, Step } from '../unslop-22-onboarding-1-name/shell'
import { tap, type Tap } from '../unslop-20-support/tap'

export default function OnboardingIntent() {
  return (
    <Screen<Tap> initial={{ on: false }} script={tap('nickname', { again: true })} className="unslop bl-ob">
      {(s) => (
        <Step index={1}>
          <h2 className="bl-ob-title">What brings you out?</h2>
          <p className="bl-ob-sub">It shapes who you’re introduced to.</p>
          <div className="bl-ob2-pics">
            <img src={friendship} alt="Friendship" />
            <img src={networking} alt="Networking" />
          </div>
          <div className="bl-ob2-just"><span>Just here</span><small>no matching</small></div>
          <div className="bl-ob2-nick">
            <p>Use a nickname at events</p>
            <span className="bl-ob2-switch" data-target="nickname" data-off={s.on || undefined}><i /></span>
          </div>
          <p className="bl-ob2-note">Join rooms under a made-up name. Off, we’ll offer to show your name and photo when you check in.</p>
          <Dock primary="Continue" secondary="Skip" />
        </Step>
      )}
    </Screen>
  )
}
