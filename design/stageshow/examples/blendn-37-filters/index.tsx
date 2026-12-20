import { Bell, Cpu, Handshake, Moon, Mountain, Music2, Palette, Trophy, Utensils } from 'lucide-react'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { B, I, T, u } from '../blendn-29-venue/ui'
import map from './map.png'
import './filters.css'

// Blend'n, screen 37: the filter sheet. One tap: Tonight, then back to Any time.
type S = { when: string }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('when-Tonight')
  a.put({ when: 'Tonight' })
  await a.wait(1800)
  await a.click('when-Any time')
  a.put({ when: 'Any time' })
  await a.move({ x: 200, y: 700 })
  await a.wait(1400)
}

const icon = { size: 16, strokeWidth: 1.5 }
const WHAT: [number, number, number, string, React.ReactNode?][] = [
  [71, 1097, 405, 'Arts & Culture', <Palette {...icon} />], [500, 1097, 510, 'Business & Professional'],
  [71, 1226, 286, 'Community'], [381, 1226, 387, 'Food & Drink', <Utensils {...icon} />], [793, 1226, 129, 'IPL'],
  [71, 1356, 233, 'Learning'], [328, 1356, 359, 'Markets & Fairs'], [710, 1356, 251, 'Music', <Music2 {...icon} />],
  [71, 1486, 357, 'Networking', <Handshake {...icon} />], [452, 1486, 297, 'Nightlife', <Moon {...icon} />], [773, 1486, 299, 'Outdoor', <Mountain {...icon} />],
  [71, 1615, 181, 'Social'], [276, 1615, 261, 'Sports', <Trophy {...icon} />], [561, 1615, 232, 'Tech', <Cpu {...icon} />], [818, 1615, 237, 'Wellness'],
]
const WHEN: [number, number, number, string][] = [
  [71, 1851, 234, 'Any time'], [329, 1851, 212, 'Tonight'], [566, 1851, 324, 'This weekend'], [71, 1981, 253, 'This week'],
]
const TOP = 830
const y = (v: number) => v - TOP - 3

export default function Filters() {
  return (
    <Screen<S> initial={{ when: 'Any time' }} script={script} className="bl-filters">
      {(s) => (
        <>
          <img src={map} alt="" className="bf-map" />
          <I x={1073} y={253} c="transparent"><Bell size={22} /></I>
          <div className="bx-sheet" style={{ top: u(TOP) }}>
            <span className="bx-grab" style={{ top: u(y(854)) }} />
            <T x={71} y={y(948)} s={24} w={700}>Filters</T>
            <T x={1114} y={y(948)} s={14} w={700} c="#77716f" a="right">Clear all</T>
            <T x={82} y={y(1050)} s={11.5} w={700} c="#b3aead" mono style={{ letterSpacing: '.08em' }}>WHAT</T>
            <T x={1100} y={y(1050)} s={11.5} w={700} c="#b3aead" a="right" mono>Any</T>
            {WHAT.map(([x, top, w, label, ic]) => (
              <B key={label} x={x} y={y(top)} w={w} h={94} r={99} className="bf-chip">{ic}{label}</B>
            ))}
            <T x={82} y={y(1805)} s={11.5} w={700} c="#b3aead" mono style={{ letterSpacing: '.08em' }}>WHEN</T>
            {WHEN.map(([x, top, w, label]) => (
              <B key={label} x={x} y={y(top)} w={w} h={94} r={99} target={`when-${label}`} className={`bf-chip ${s.when === label ? 'bf-chip--on' : ''}`}>{label}</B>
            ))}
            <T x={592} y={y(2177)} s={14} c="#b3aead" a="center">Nothing matches. Try another day or category.</T>
            <B x={71} y={y(2287)} w={1043} h={165} r={99} className="bx-center bf-show">Show 0 events</B>
          </div>
        </>
      )}
    </Screen>
  )
}
