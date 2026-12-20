import '../../blendn-ui/unslop.css'
import { Bell, BellOff, Clock, Ellipsis } from 'lucide-react'
import { Spinner, type Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { Label, Row, Top } from '../unslop-07-settings/rows'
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

const rows: [string, string, string][] = [
  [t0, 'Starting in ~60 minutes at Atta Galatta', 'Author Evening: Writing Bengaluru · 24 Nov'],
  [t1, 'Starting in ~60 minutes at Olive Beach', 'Sunday Jazz Brunch at Olive Beach · 24 Nov'],
  [t2, 'Starting in ~60 minutes at Byg Brewski Brewing Company, Hennur', 'Singles Mixer at Byg Brewski · 23 Nov'],
  [t3, 'Starting in ~60 minutes at High Ultra Lounge', 'Rooftop Sundowner: House & Disco · 19 Nov'],
  [t4, 'Starting in ~60 minutes at Third Wave Coffee, Koramangala', "Founders' Breakfast Club — Koramangala · 19..."],
  [t5, 'Starting in ~60 minutes at BFlat Bar', 'Tuesday Stand-up at BFlat · 18 Nov'],
]

const thumb = (img: string) => (
  <span className="bl-thumb">
    <img src={img} alt="" />
    <span><Clock size={12} strokeWidth={1.5} /></span>
  </span>
)

export default function Notifications() {
  return (
    <Screen<S> initial={{ busy: false }} script={script} className="unslop ul bl-s06">
      {(s) => (
        <>
          <div className="ul-page">
            <Top title="Notifications" right={<span className="ul-icon"><Ellipsis size={24} strokeWidth={1.5} /></span>} />
            <div className="ul-row bl-push">
              <BellOff strokeWidth={1.5} />
              <span className="ul-grow">Push is off. These still land here, but your phone won’t tell you</span>
              <span className="ul-btn ul-main" data-target="on">
                {s.busy ? <Spinner size={16} /> : <><Bell size={16} strokeWidth={1.5} />Turn on</>}
              </span>
            </div>
            <Label>New</Label>
            {rows.map(([img, title, sub]) => (
              <Row key={sub} icon={thumb(img)} title={title} sub={<span className="ul-one">{sub}</span>} end={<i className="bl-dot" />} />
            ))}
            <Label>Earlier</Label>
            <Row icon={thumb(t6)} title="Starting in ~60 minutes at Third Wave" />
          </div>
          <div className="ul-fade" />
        </>
      )}
    </Screen>
  )
}
