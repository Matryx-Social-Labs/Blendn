import '../../blendn-ui/unslop.css'
import { Ban, Bell, CheckCheck, Eye, Navigation, Users } from 'lucide-react'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { Chevron, Label, Row, Toggle, Top } from './rows'
import me from './me.png'

type S = { online: boolean }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('online')
  a.put({ online: true })
  await a.wait(1600)
  await a.click('online')
  a.put({ online: false })
  await a.move({ x: 200, y: 700 })
  await a.wait(1600)
}

export default function SettingsScreen() {
  return (
    <Screen<S> initial={{ online: false }} script={script} className="unslop ul bl-s07">
      {(s) => (
        <>
          <div className="ul-page">
            <Top title="Settings" />
            <Row
              icon={<img src={me} alt="" width={48} height={48} style={{ borderRadius: '50%' }} />}
              title="Hemanth"
              sub={<span className="ul-one" style={{ display: 'block' }}>Signed in with Google · hemanth@unbot...</span>}
            />
            <Label>Notifications</Label>
            <Row icon={<Bell strokeWidth={1.5} />} title="Notification settings" sub="Off" end={<Chevron />} />
            <Label>Privacy &amp; safety</Label>
            <Row
              icon={<Eye strokeWidth={1.5} />}
              title="Show online status"
              sub="Off: you’re counted at events but not listed to other people there"
              end={<Toggle on={s.online} target="online" />}
            />
            <Row icon={<CheckCheck strokeWidth={1.5} />} title="Read receipts" end={<Toggle on />} />
            <Row
              icon={<Users strokeWidth={1.5} />}
              title="Friends can see I’m here"
              sub="On · friends at your event see you, with your name and photo, and can message you"
              end={<Toggle on />}
            />
            <Row icon={<Navigation strokeWidth={1.5} />} title="Location for nearby events" end={<Toggle on />} />
            <Row icon={<Ban strokeWidth={1.5} />} title="Blocked" end={<Chevron />} />
            <Label>Where you are</Label>
          </div>
          <div className="ul-fade" />
        </>
      )}
    </Screen>
  )
}
