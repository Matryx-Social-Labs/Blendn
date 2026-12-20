import '../../blendn-ui/unslop.css'
import { Bell, BellOff, Hand, Moon, Smartphone, SquareArrowOutUpRight, Users } from 'lucide-react'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { Label, Row, Toggle, Top } from '../unslop-07-settings/rows'
import './notification-settings.css'

type S = { push: boolean }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('push')
  a.put({ push: true })
  await a.wait(1800)
  await a.click('push')
  a.put({ push: false })
  await a.move({ x: 200, y: 700 })
  await a.wait(1600)
}

const rows = [
  [Hand, 'Waves and friends', 'Someone waves back, a friend request, a reveal'],
  [Hand, 'Waves', 'Someone in the room waves at you'],
  [Users, 'Your crew', 'Crewmates arriving, a crew invite, a Mix'],
  [Moon, 'After the night', 'Rate the night, your recap'],
] as const

export default function NotificationSettings() {
  return (
    <Screen<S> initial={{ push: false }} script={script} className="unslop ul bl-s08">
      {(s) => (
        <div className="ul-page">
          <Top title="Notification settings" />
          <div className="ul-row bl-blocked">
            <BellOff strokeWidth={1.5} />
            <span className="ul-grow">Your phone is blocking Blend’n’s notifications</span>
            <span className="ul-btn ul-main"><Bell size={16} strokeWidth={1.5} />Turn on</span>
          </div>
          <Row icon={<Bell strokeWidth={1.5} />} title="Push notifications" end={<Toggle on={s.push} target="push" />} />

          <Label>{s.push ? 'Tell me about' : 'Tell me about · off while push is off'}</Label>
          <div className="bl-dim" style={{ opacity: s.push ? 1 : 0.5 }}>
            {rows.map(([Icon, title, sub]) => (
              <Row key={title} icon={<Icon strokeWidth={1.5} />} title={title} sub={sub} end={<Toggle on />} />
            ))}
          </div>

          <div className="bl-system">
            <Row icon={<Smartphone strokeWidth={1.5} />} title="Sounds, pop-ups and lock screen" end={<SquareArrowOutUpRight className="ul-chevron" size={20} strokeWidth={1.5} />} />
          </div>
          <p className="ul-note">These stop the push only; the bell still fills. Turning Waves off also stops its bell row</p>
        </div>
      )}
    </Screen>
  )
}
