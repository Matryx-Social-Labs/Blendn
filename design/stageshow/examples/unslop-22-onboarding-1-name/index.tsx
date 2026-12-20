import '../../blendn-ui/unslop.css'
import { Eye, MessageCircle, VenetianMask } from 'lucide-react'
import { Screen } from '../../blendn-ui/Screen'
import { Dock, Step } from './shell'
import { tap, type Tap } from '../unslop-20-support/tap'
import './name.css'

export default function OnboardingName() {
  return (
    <Screen<Tap> initial={{ on: false }} script={tap('primary')} className="unslop bl-ob">
      {(s) => (
        <Step index={0}>
          <h2 className="bl-ob-title">What should we call you?</h2>
          <ul className="bl-ob1-who">
            <li><VenetianMask size={20} strokeWidth={1.5} /><p>In rooms you’re a made-up name.</p></li>
            <li><Eye size={20} strokeWidth={1.5} /><p>If you show yours, people there see your first name.</p></li>
            <li><MessageCircle size={20} strokeWidth={1.5} /><p>Your full name is for people you match or talk with.</p></li>
          </ul>
          <span className="bl-ob-label">Your name</span>
          <span className="bl-ob1-input">Hemanth<i /></span>
          <Dock primary="Continue" busy={s.on} />
        </Step>
      )}
    </Screen>
  )
}
