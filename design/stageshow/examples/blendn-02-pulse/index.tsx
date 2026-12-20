import { Bell, Calendar, ChevronDown, MapPin, Navigation, Search, SlidersHorizontal } from 'lucide-react'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { TabBar } from '../../blendn-ui/chrome'
import { B, T, u } from './place'
import map from './map.png'
import city from './city.png'
import avatar from './avatar.png'
import './pulse.css'

type S = { tonight: boolean }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('tonight')
  a.put({ tonight: true })
  await a.wait(1600)
  await a.click('tonight')
  a.put({ tonight: false })
  await a.move({ x: 200, y: 700 })
  await a.wait(1600)
}

export default function Pulse() {
  return (
    <Screen<S> initial={{ tonight: false }} script={script} className="bl-s02">
      {(s) => (
        <>
          <img src={map} alt="" className="bl-at" style={{ left: 0, top: 0, width: 402 }} />
          <B x={47} y={189} w={300} h={130} r={65} className="bl-glass bl-mid"><b style={{ fontSize: 21 }}>Blend’n</b></B>
          <B x={1008} y={189} w={130} h={130} r={65} className="bl-glass bl-mid"><Bell size={23} strokeWidth={1.75} /></B>
          <B x={1070} y={187} w={70} h={57} r={29} className="bl-mid bl-badge">9+</B>
          <B x={1008} y={890} w={130} h={130} r={65} className="bl-glass bl-mid bl-locate"><Navigation size={20} strokeWidth={1.5} /></B>

          <B x={0} y={1055} w={1185} h={1521} className="bl-sheet" />
          <B x={551} y={1078} w={106} h={15} r={8} style={{ background: '#959090' }} />

          <T x={72} y={1258} s={22} w={700} style={{ letterSpacing: -0.4 }}>Events</T>
          <B x={71} y={1308} w={189} h={12} r={6} style={{ background: '#f05423' }} />
          <T x={309} y={1258} s={22} w={700} c="#9a9594" style={{ letterSpacing: -0.4 }}>Places</T>
          <B x={608} y={1203} w={388} h={106} r={53} className="bl-chip" />
          <B x={636} y={1234}><MapPin size={15} strokeWidth={1.75} /></B>
          <T x={697} y={1257} s={15} w={500}>Bengaluru</T>
          <B x={923} y={1227}><ChevronDown size={14} color="#b3aead" /></B>
          <B x={1019} y={1197} w={118} h={118} r={59} className="bl-chip bl-mid"><Search size={22} strokeWidth={1.75} /></B>

          <B x={71} y={1380} w={235} h={106} r={53} target="tonight" className={`bl-chip bl-mid ${s.tonight ? 'bl-chip--on' : ''}`}>Tonight</B>
          <B x={329} y={1380} w={356} h={106} r={53} className="bl-chip bl-mid">This weekend</B>
          <B x={709} y={1380} w={266} h={106} r={53} className="bl-chip bl-mid"><SlidersHorizontal size={15} strokeWidth={1.75} style={{ marginRight: 7 }} />Filters</B>

          <img src={city} alt="" className="bl-at" style={{ left: u(71), top: u(1579), width: u(1044) }} />
          <B x={510} y={2040} w={165} h={165} r={83} className="bl-mid" style={{ background: '#242121' }}><Calendar size={28} strokeWidth={1.5} color="#b3aead" /></B>
          <T x={0} y={2278} s={17} w={500} style={{ width: 402, textAlign: 'center' }}>Nothing on in Bengaluru</T>
          <B x={78} y={2558} w={1029} h={160} r={80} style={{ background: 'linear-gradient(100deg,#d83f0f,#bb556b 55%,#925da9)' }} />

          <TabBar active="pulse" avatar={avatar} />
        </>
      )}
    </Screen>
  )
}
