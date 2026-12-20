import { Bell, BellOff, Hand, Moon, Smartphone, SquareArrowOutUpRight, Users } from 'lucide-react'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { Header } from '../../blendn-ui/chrome'
import { B, T } from '../blendn-02-pulse/place'
import { Card, Group, Rule, Switch, Tile } from '../blendn-07-settings/rows'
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

// icon, title, title y, lines, first line y, switch top, tile top
const rows = [
  [Hand, 'Waves and friends', 1045, ['Someone waves back, a friend', 'request, a reveal'], 1117, 1060, 1058],
  [Hand, 'Waves', 1335, ['Someone in the room waves at', 'you'], 1406, 1350, 1348],
  [Users, 'Your crew', 1625, ['Crewmates arriving, a crew', 'invite, a Mix'], 1696, 1640, 1638],
  [Moon, 'After the night', 1915, ['Rate the night, your recap'], 1986, 1900, 1898],
] as const

export default function NotificationSettings() {
  return (
    <Screen<S> initial={{ push: false }} script={script} className="bl-s08">
      {(s) => (
        <>
          <Header title="Notification settings" />
          <B x={71} y={371} w={1043} h={189} r={48} style={{ background: '#242121' }} />
          <B x={119} y={436}><BellOff size={20} strokeWidth={1.75} /></B>
          <T x={212} y={439} s={14}>Your phone is blocking</T>
          <T x={212} y={498} s={14}>Blend’n’s notifications.</T>
          <B x={753} y={413} w={314} h={106} r={53} className="bl-mid bl-turn"><Bell size={15} strokeWidth={1.75} />Turn on</B>

          <Card y={631} h={189} />
          <Tile y={678}><Bell size={20} strokeWidth={1.75} /></Tile>
          <T x={259} y={727} s={17} w={500}>Push notifications</T>
          <Switch y={680} on={s.push} target="push" />

          <Group y={915}>{s.push ? 'TELL ME ABOUT' : 'TELL ME ABOUT · OFF WHILE PUSH IS OFF'}</Group>
          <Card y={961} h={1100} />
          <div className="bl-dim" style={{ opacity: s.push ? 1 : 0.5 }}>
            {rows.map(([Icon, title, ty, lines, ly, sy, tile]) => (
              <div key={title}>
                <Tile y={tile} on><Icon size={20} strokeWidth={1.75} /></Tile>
                <T x={259} y={ty} s={17} w={500}>{title}</T>
                {lines.map((l, i) => <T key={l} x={259} y={ly + i * 59} s={14} c="#b3aead">{l}</T>)}
                <Switch y={sy} on />
              </div>
            ))}
          </div>
          {[1250, 1540, 1830].map((y) => <Rule key={y} x={259} y={y} />)}

          <B x={71} y={2132} w={1043} h={236} r={72} style={{ background: '#242121' }} />
          <Tile y={2203}><Smartphone size={20} strokeWidth={1.75} /></Tile>
          <T x={259} y={2216} s={17} w={500}>Sounds, pop-ups and lock</T>
          <T x={259} y={2287} s={17} w={500}>screen</T>
          <B x={1020} y={2227}><SquareArrowOutUpRight size={16} strokeWidth={1.5} color="#9a9594" /></B>

          <T x={118} y={2471} s={14} c="#9a9594">These stop the push only; the bell still fills. Turning</T>
          <T x={118} y={2530} s={14} c="#9a9594">Waves off also stops its bell row.</T>
        </>
      )}
    </Screen>
  )
}
