// "See as others do": the Me screen dimmed behind a sheet with two views. Screens 35 and 36.
import { ChevronRight, Eye, EyeOff, Images, Pencil, Settings, UserPlus, Users } from 'lucide-react'
import type { Act } from '../../kit'
import { B, I, T, u } from '../blendn-29-venue/ui'
import me from '../blendn-36-preview-shown/me.png'
import horse from './horse.png'
import meDim from './me-dim.png'
import night0 from './night0.png'
import night1 from './night1.png'
import night2 from './night2.png'
import './preview.css'

export type S = { shown: boolean }

export const script = (start: boolean) => async (a: Act<S>) => {
  await a.wait(1800)
  await a.click(start ? 'nickname' : 'shown')
  a.put({ shown: !start })
  await a.wait(2400)
  await a.click(start ? 'shown' : 'nickname')
  a.put({ shown: start })
  await a.move({ x: 200, y: 700 })
  await a.wait(1400)
}

// colours as they read through the scrim
const d1 = '#66625f', d2 = '#474443'

function Behind() {
  return (
    <>
      <B x={855} y={189} w={129} h={129} r={99} className="bp-ring bx-center"><UserPlus size={22} strokeWidth={1.75} /></B>
      <B x={1008} y={189} w={130} h={129} r={99} className="bp-ring bx-center"><Settings size={22} strokeWidth={1.75} /></B>
      <img src={meDim} alt="" className="bp-img" style={{ left: u(71), top: u(372), width: u(258), height: u(258) }} />
      <B x={60} y={360} w={282} h={282} r={99} style={{ border: '2px solid #4b3654' }} />
      <B x={258} y={559} w={73} h={73} r={99} className="bx-center" style={{ background: '#121111', color: d1 }}><Images size={14} strokeWidth={1.75} /></B>
      <T x={378} y={468} s={24} w={700} c={d1}>Hemanth, 28</T>
      <T x={378} y={549} s={14} c={d2}>Bengaluru · Joined <span className="bx-mono">Feb 2026</span></T>
      <B x={71} y={666} w={416} h={142} r={99} className="bx-tint bp-edit" />
      <I x={147} y={737} c={d1}><Pencil size={18} strokeWidth={1.75} /></I>
      <T x={201} y={739} s={16} w={700} c={d1}>Edit profile</T>
      <B x={511} y={666} w={539} h={142} r={99} style={{ border: '1px solid #2b2929' }} />
      <I x={588} y={737} c={d1}><Eye size={18} strokeWidth={1.75} /></I>
      <T x={640} y={739} s={16} w={700} c={d1}>See as others do</T>
      <B x={71} y={890} w={1043} h={460} r={24} style={{ background: '#100f0f' }} />
      <I x={147} y={1005} c={d1}><Users size={20} strokeWidth={1.5} /></I>
      <T x={224} y={975} s={17} w={500} c={d1}>Friends</T>
      <T x={224} y={1046} s={14} c={d2}>Add people you go out with</T>
      <I x={1043} y={1005} c={d2}><ChevronRight size={18} /></I>
      <B x={224} y={1119} w={890} h={3} style={{ height: 1, background: '#1c1a1a' }} />
      <I x={147} y={1236} c={d1}><Users size={20} strokeWidth={1.5} /></I>
      <T x={224} y={1206} s={17} w={500} c={d1}>Crews</T>
      <T x={224} y={1276} s={14} c={d2}>Make one from your friends</T>
      <I x={1043} y={1236} c={d2}><ChevronRight size={18} /></I>
      <T x={71} y={1475} s={20} w={700} c={d1}>Nights out</T>
      <B x={359} y={1439} w={85} h={65} r={99} className="bx-center bp-count">16</B>
      <T x={1113} y={1480} s={14} w={700} c={d1} a="right">See all</T>
      {[night0, night1, night2].map((src, i) => (
        <img key={src} src={src} alt="" className="bp-img" style={{ left: u([88, 442, 796][i]), top: u(1549), width: u(296) }} />
      ))}
    </>
  )
}

const TAGS: [number, number, number, string][] = [
  [71, 1545, 315, 'Supper clubs'], [410, 1545, 166, 'Talks'], [599, 1545, 361, 'Film screenings'],
  [71, 1662, 228, 'Comedy'], [323, 1662, 233, 'Live gigs'], [580, 1662, 216, 'Art fairs'], [820, 1662, 246, 'Founders'],
  [71, 1780, 395, 'Product launches'], [490, 1780, 271, 'Exhibitions'], [785, 1780, 280, 'Demo days'],
  [71, 1898, 290, 'Hackathons'], [385, 1898, 309, 'Conferences'], [718, 1898, 196, 'Coffee'],
  [71, 2016, 230, 'Meetups'],
]
const ABOUT = [
  'AI engineer building LLM-powered products, with', "a frontend craftsman's eye. Co-founder of",
  'Unbothered Studio (Awwwards, CSS Design', "Awards). Shipped Comet Currency and Blend'n.",
  'Always up for talking agents, React Native and', 'good design.',
]

export function Preview({ shown }: S) {
  const top = shown ? 323 : 1573
  const y = (v: number) => v - top - 3
  const seg = shown ? 519 : 1769
  return (
    <>
      <Behind />
      <div className="bx-sheet bp-sheet" style={{ top: u(top) }}>
        <span className="bx-grab" style={{ top: u(y(shown ? 347 : 1596)) }} />
        <T x={70} y={y(shown ? 442 : 1692)} s={24} w={700}>See as others do</T>
        <B x={71} y={y(seg)} w={1043} h={141} r={99} style={{ background: '#232120' }} />
        <B x={shown ? 593 : 82} y={y(seg + 12)} w={510} h={118} r={99} className="bp-thumb" />
        <B x={71} y={y(seg)} w={522} h={141} target="nickname" />
        <B x={592} y={y(seg)} w={522} h={141} target="shown" />
        <T x={337} y={y(seg + 73)} s={16} w={shown ? 500 : 700} a="center">Nickname</T>
        <T x={847} y={y(seg + 73)} s={16} w={shown ? 700 : 500} a="center">Shown</T>

        {shown ? (
          <>
            <img src={me} alt="" className="bp-img" style={{ left: u(70), top: u(y(707)), width: u(212), height: u(212) }} />
            <T x={325} y={y(785)} s={24} w={700}>Hemanth</T>
            <T x={325} y={y(863)} s={14} c="#b3aead">Shown to you · 28</T>
            <T x={71} y={y(996)} s={13} c="#b3aead">About</T>
            {ABOUT.map((t, i) => <T key={t} x={71} y={y(1079 + i * 65)} s={16}>{t}</T>)}
            <T x={71} y={y(1497)} s={13} c="#b3aead">Interests</T>
            {TAGS.map(([x, ty, w, label]) => <B key={label} x={x} y={y(ty)} w={w} h={94} r={99} className="bp-tag">{label}</B>)}
            <T x={71} y={y(2174)} s={13} c="#b3aead">Work</T>
            <T x={71} y={y(2258)} s={16}>AI Engineer at Redica Systems</T>
            <I x={94} y={y(2364)} c="#b3aead"><Eye size={16} strokeWidth={1.75} /></I>
            <T x={142} y={y(2367)} s={14} c="#b3aead">People you show yourself to see this. Each room also</T>
            <T x={142} y={y(2426)} s={14} c="#b3aead">adds what you answer there.</T>
          </>
        ) : (
          <>
            <img src={horse} alt="" className="bp-img" style={{ left: u(71), top: u(y(1957)), width: u(212), height: u(212) }} />
            <T x={325} y={y(2035)} s={24} w={700}>Burning Wave</T>
            <T x={325} y={y(2113)} s={14} c="#b3aead">Nickname only</T>
            <I x={94} y={y(2247)} c="#b3aead"><EyeOff size={16} strokeWidth={1.75} /></I>
            {['People in a room see this until you show who you are,', 'plus what you answer and have in common there.', 'This name is from your last room; each room gives', 'you its own.'].map((t, i) => (
              <T key={t} x={142} y={y(2249 + i * 59)} s={14} c="#b3aead">{t}</T>
            ))}
          </>
        )}
      </div>
    </>
  )
}
