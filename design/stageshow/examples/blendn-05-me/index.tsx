import { ChevronRight, Eye, Images, Pencil, Settings, UserPlus, Users } from 'lucide-react'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { TabBar } from '../../blendn-ui/chrome'
import { B, T, u } from '../blendn-02-pulse/place'
import avatar from '../blendn-02-pulse/avatar.png'
import photo from './photo.png'
import n0 from './n0.png'
import n1 from './n1.png'
import n2 from './n2.png'
import n3 from './n3.png'
import n4 from './n4.png'
import n5 from './n5.png'
import './me.css'

// Each card's date and title are part of its photo.
const nights = [n0, n1, n2, n3, n4, n5]

const script = async (a: Act<object>) => {
  await a.wait(1800)
  await a.click('edit')
  await a.wait(600)
  await a.move({ x: 200, y: 700 })
  await a.wait(1600)
}

export default function Me() {
  return (
    <Screen initial={{}} script={script} className="bl-s05">
      {() => (
        <>
          <B x={855} y={189} w={130} h={130} r={65} className="bl-mid bl-round"><UserPlus size={23} strokeWidth={1.75} /></B>
          <B x={1008} y={189} w={130} h={130} r={65} className="bl-mid bl-round"><Settings size={23} strokeWidth={1.75} /></B>
          <B x={59} y={359} w={283} h={283} r={142} style={{ border: '2px solid #ba96d3' }} />
          <img src={photo} alt="" className="bl-at bl-face" style={{ left: u(71), top: u(371), width: u(260), height: u(260) }} />
          <B x={256} y={557} w={77} h={77} r={39} className="bl-mid bl-photos"><Images size={14} strokeWidth={1.75} /></B>
          <T x={378} y={468} s={24} w={700} style={{ letterSpacing: -0.4 }}>Hemanth, 28</T>
          <T x={378} y={549} s={14} c="#b3aead">Bengaluru · Joined <span className="bl-mono" style={{ fontWeight: 500 }}>Feb 2026</span></T>

          <B x={71} y={666} w={416} h={142} r={71} target="edit" className="bl-mid bl-edit"><Pencil size={18} strokeWidth={1.75} />Edit profile</B>
          <B x={511} y={666} w={539} h={142} r={71} className="bl-mid bl-see"><Eye size={18} strokeWidth={1.75} />See as others do</B>

          <B x={71} y={890} w={1043} h={461} r={72} style={{ background: '#242121' }} />
          {([['Friends', 'Add people you go out with', 0], ['Crews', 'Make one from your friends', 231]] as const).map(([t, sub, d]) => (
            <div key={t}>
              <B x={119} y={976 + d}><Users size={20} strokeWidth={1.75} /></B>
              <T x={224} y={975 + d} s={17} w={500}>{t}</T>
              <T x={224} y={1046 + d} s={14} c="#b3aead">{sub}</T>
              <B x={1017} y={978 + d}><ChevronRight size={18} strokeWidth={1.5} color="#9a9594" /></B>
            </div>
          ))}
          <B x={224} y={1120} w={890} style={{ height: 0.6, background: 'rgba(255,255,255,.07)' }} />

          <T x={71} y={1475} s={20} w={700} style={{ letterSpacing: -0.2 }}>Nights out</T>
          <B x={360} y={1440} w={84} h={64} r={32} className="bl-mid bl-count">16</B>
          <T x={988} y={1481} s={15} w={700}>See all</T>
          {nights.map((img, i) => (
            <img key={i} src={img} alt="" className={`bl-at ${i < 3 ? 'bl-night' : 'bl-night bl-night--cut'}`} style={{ left: u(71 + (i % 3) * 354), top: u(i < 3 ? 1549 : 1986), width: u(330) }} />
          ))}
          <T x={71} y={2523} s={20} w={700} style={{ letterSpacing: -0.2 }}>Badges</T>
          <TabBar active="me" avatar={avatar} />
        </>
      )}
    </Screen>
  )
}
