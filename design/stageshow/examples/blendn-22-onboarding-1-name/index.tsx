import { Screen } from '../../blendn-ui/Screen'
import { Dock, Step } from './shell'
import { tap, type Tap } from '../blendn-20-support/tap'
import './name.css'

export default function OnboardingName() {
  return (
    <Screen<Tap> initial={{ on: false }} script={tap('primary')} className="bl-ob">
      {(s) => (
        <Step index={0}>
          <p className="bl-ob-title">What should we <span className="bl-ob-grad" style={{ ['--b' as string]: '#c95a63' }}>call</span><br /><span className="bl-ob-grad" style={{ ['--a' as string]: '#b7657f' }}>you?</span></p>
          <p className="bl-ob-sub" style={{ top: 226.5 }}>In rooms you’re a made-up name. If you<br />show yours, people there see your first name.<br />Your full name is for people you match or talk<br />with.</p>
          <span className="bl-ob-mono" style={{ top: 346 }}>YOUR NAME</span>
          <span className="bl-ob1-input">Hemanth</span>
          <Dock top={752} button={768} primary="Continue" busy={s.on} />
        </Step>
      )}
    </Screen>
  )
}
