import { Bell, BellOff, Clock, Ellipsis } from 'lucide-react'
import { Spinner, type Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { Header } from '../../blendn-ui/chrome'
import { B, T, u } from '../blendn-02-pulse/place'
import t0 from './t0.png'
import t1 from './t1.png'
import t2 from './t2.png'
import t3 from './t3.png'
import t4 from './t4.png'
import t5 from './t5.png'
import t6 from './t6.png'
import './notifications.css'

type S = { busy: boolean }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('on')
  a.put({ busy: true })
  await a.wait(1800)
  a.put({ busy: false })
  await a.move({ x: 200, y: 700 })
  await a.wait(1600)
}

const rows: [string, number, string[], string][] = [
  [t0, 802, ['Starting in ~60 minutes at Atta', 'Galatta'], 'Author Evening: Writing Bengaluru · 24 Nov'],
  [t1, 1079, ['Starting in ~60 minutes at Olive', 'Beach'], 'Sunday Jazz Brunch at Olive Beach · 24 Nov'],
  [t2, 1356, ['Starting in ~60 minutes at Byg', 'Brewski Brewing Company, Hennur'], 'Singles Mixer at Byg Brewski · 23 Nov'],
  [t3, 1633, ['Starting in ~60 minutes at High Ultra', 'Lounge'], 'Rooftop Sundowner: House & Disco · 19 Nov'],
  [t4, 1910, ['Starting in ~60 minutes at Third', 'Wave Coffee, Koramangala'], "Founders' Breakfast Club — Koramangala · 19..."],
  [t5, 2187, ['Starting in ~60 minutes at BFlat Bar'], 'Tuesday Stand-up at BFlat · 18 Nov'],
]

export default function Notifications() {
  return (
    <Screen<S> initial={{ busy: false }} script={script} className="bl-s06">
      {(s) => (
        <>
          <Header title="Notifications" right={<span className="bl-circle"><Ellipsis size={24} strokeWidth={2} /></span>} />
          <B x={71} y={383} w={1043} h={248} r={48} style={{ background: '#242121' }} />
          <B x={119} y={478}><BellOff size={20} strokeWidth={1.75} /></B>
          {['Push is off. These still land', 'here, but your phone won’t', 'tell you.'].map((l, i) => <T key={l} x={212} y={451 + i * 59} s={14}>{l}</T>)}
          <B x={753} y={454} w={314} h={106} r={53} target="on" className="bl-mid bl-turn">
            {s.busy ? <Spinner size={18} /> : <><Bell size={15} strokeWidth={1.75} />Turn on</>}
          </B>
          <T x={71} y={731} s={20} w={700} style={{ letterSpacing: -0.2 }}>New</T>
          {rows.map(([img, top, title, sub]) => (
            <div key={sub}>
              <img src={img} alt="" className="bl-at bl-thumb" style={{ left: u(47), top: u(top), width: u(118) }} />
              <B x={119} y={top + 71} w={56} h={56} r={28} className="bl-mid bl-clock"><Clock size={9.5} strokeWidth={2} /></B>
              {title.map((l, i) => <T key={l} x={200} y={top + 38 + i * 71} s={17} w={700}>{l}</T>)}
              <T x={200} y={top + 38 + title.length * 71 + 0} s={14} c="#b3aead">{sub}</T>
              <B x={1114} y={top + 29} w={24} h={24} r={12} style={{ background: '#eb8ea1' }} />
            </div>
          ))}
          <T x={71} y={2458} s={20} w={700} style={{ letterSpacing: -0.2 }}>Earlier</T>
          <img src={t6} alt="" className="bl-at bl-thumb bl-thumb--cut" style={{ left: u(47), top: u(2529), width: u(118) }} />
          <T x={200} y={2561} s={17} w={700}>Starting in ~60 minutes at Third Wave</T>
        </>
      )}
    </Screen>
  )
}
