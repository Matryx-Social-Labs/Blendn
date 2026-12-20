import { Ban, Bell, CheckCheck, ChevronRight, Eye, Navigation, Users } from 'lucide-react'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { Header } from '../../blendn-ui/chrome'
import { B, T, u } from '../blendn-02-pulse/place'
import { Card, Group, Rule, Switch, Tile } from './rows'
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
    <Screen<S> initial={{ online: false }} script={script} className="bl-s07">
      {(s) => (
        <>
          <Header title="Settings" />
          <Card y={442} h={230} />
          <img src={me} alt="" className="bl-at" style={{ left: u(118), top: u(498), width: u(118), borderRadius: '50%' }} />
          <T x={283} y={527} s={17} w={500}>Hemanth</T>
          <T x={283} y={598} s={14} c="#b3aead">Signed in with Google · hemanth@unbot...</T>

          <Group y={768}>NOTIFICATIONS</Group>
          <Card y={813} h={230} />
          <B x={119} y={900}><Bell size={20} strokeWidth={1.75} /></B>
          <T x={224} y={898} s={17} w={500}>Notification settings</T>
          <T x={224} y={969} s={14} c="#b3aead">Off</T>
          <B x={1017} y={902}><ChevronRight size={18} strokeWidth={1.5} color="#9a9594" /></B>

          <Group y={1139}>PRIVACY &amp; SAFETY</Group>
          <Card y={1185} h={1206} />
          <Tile y={1282}><Eye size={20} strokeWidth={1.75} /></Tile>
          <T x={259} y={1269} s={17} w={500}>Show online status</T>
          <T x={259} y={1341} s={14} c="#b3aead">Off: you’re counted at events but</T>
          <T x={259} y={1400} s={14} c="#b3aead">not listed to other people there.</T>
          <Switch y={1284} on={s.online} target="online" />
          <Rule x={259} y={1474} />
          <Tile y={1522} on><CheckCheck size={20} strokeWidth={1.75} /></Tile>
          <T x={259} y={1571} s={17} w={500}>Read receipts</T>
          <Switch y={1524} on />
          <Rule x={259} y={1663} />
          <Tile y={1791} on><Users size={20} strokeWidth={1.75} /></Tile>
          <T x={259} y={1749} s={17} w={500}>Friends can see I’m here</T>
          {['On · friends at your event see', 'you, with your name and photo,', 'and can message you'].map((l, i) => <T key={l} x={259} y={1820 + i * 59} s={14} c="#b3aead">{l}</T>)}
          <Switch y={1793} on />
          <Rule x={259} y={2012} />
          <Tile y={2060} on><Navigation size={20} strokeWidth={1.75} /></Tile>
          <T x={259} y={2109} s={17} w={500}>Location for nearby events</T>
          <Switch y={2062} on />
          <Rule x={259} y={2202} />
          <Tile y={2250}><Ban size={20} strokeWidth={1.75} /></Tile>
          <T x={259} y={2298} s={17} w={500}>Blocked</T>
          <B x={1017} y={2270}><ChevronRight size={18} strokeWidth={1.5} color="#9a9594" /></B>

          <Group y={2487}>WHERE YOU ARE</Group>
          <Card y={2533} h={200} />
        </>
      )}
    </Screen>
  )
}
