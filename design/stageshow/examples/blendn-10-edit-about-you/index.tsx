import { BadgeCheck, CalendarCheck, ChevronRight, Eye, MessageCircle, Sparkles, Star } from 'lucide-react'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { Header } from '../../blendn-ui/chrome'
import { B, T } from '../blendn-02-pulse/place'
import { Card, Group, Rule, Switch, Tile } from '../blendn-07-settings/rows'
import './edit-about-you.css'

type S = { sign: boolean }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('sign')
  a.put({ sign: true })
  await a.wait(1600)
  await a.click('sign')
  a.put({ sign: false })
  await a.move({ x: 200, y: 700 })
  await a.wait(1600)
}

// The star here is the "Sign" row's own icon.
const pickers = [
  [MessageCircle, 'Languages you speak', 'Not set · up to five', 0],
  [Star, 'Sign', 'Not set', 231],
  [Sparkles, 'This or that', 'Not set', 462],
] as const

export default function EditAboutYou() {
  return (
    <Screen<S> initial={{ sign: false }} script={script} className="bl-s10">
      {(s) => (
        <>
          <Header title="Shown when you share one" />
          <T x={71} y={404} s={14} c="#b3aead">On cards only when you and someone share one. Never</T>
          <T x={71} y={463} s={14} c="#b3aead">used to rank.</T>

          <Card y={536} h={692} />
          {pickers.map(([Icon, title, sub, d]) => (
            <div key={title}>
              <B x={119} y={623 + d}><Icon size={20} strokeWidth={1.75} /></B>
              <T x={224} y={621 + d} s={17} w={500}>{title}</T>
              <T x={224} y={692 + d} s={14} c="#b3aead">{sub}</T>
              <B x={1017} y={625 + d}><ChevronRight size={18} strokeWidth={1.5} color="#9a9594" /></B>
            </div>
          ))}
          <Rule x={224} y={766} />
          <Rule x={224} y={997} />

          <Group y={1300}>ON YOUR CARD</Group>
          <Card y={1346} h={709} />
          <Tile y={1393}><Eye size={20} strokeWidth={1.75} /></Tile>
          <T x={259} y={1442} s={17} w={500}>Show my sign</T>
          <Switch y={1395} on={s.sign} target="sign" />
          <Rule x={259} y={1535} />
          <Tile y={1603} on><BadgeCheck size={20} strokeWidth={1.75} /></Tile>
          <T x={259} y={1620} s={17} w={500}>Show my badges</T>
          <T x={259} y={1691} s={14} c="#b3aead">Never shown in rooms under 8</T>
          <Switch y={1605} on />
          <Rule x={259} y={1766} />
          <Tile y={1864}><CalendarCheck size={20} strokeWidth={1.75} /></Tile>
          <T x={259} y={1851} s={17} w={500}>Show “Shows up”</T>
          <T x={259} y={1922} s={14} c="#b3aead">80%+ of your RSVPs became</T>
          <T x={259} y={1981} s={14} c="#b3aead">nights, 3 or more</T>
          <Switch y={1866} on={false} />

          <B x={71} y={2287} w={1043} h={165} r={83} className="bl-mid bl-savebar">Save</B>
        </>
      )}
    </Screen>
  )
}
