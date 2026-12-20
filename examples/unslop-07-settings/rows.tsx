import type { ReactNode } from 'react'
import { B, T } from '../unslop-02-pulse/place'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import './rows.css'
import './flow.css'

export const Card = ({ y, h }: { y: number; h: number }) => <B x={71} y={y} w={1043} h={h} r={72} style={{ background: '#242121' }} />

export const Rule = ({ x, y }: { x: number; y: number }) => <B x={x} y={y} w={1114 - x} style={{ height: 0.6, background: 'rgba(255,255,255,.07)' }} />

export const Group = ({ y, children }: { y: number; children: ReactNode }) => (
  <T x={118} y={y} s={12.5} w={700} c="#b3aead" style={{ letterSpacing: 0.9 }}>{children}</T>
)

export const Tile = ({ y, on, children }: { y: number; on?: boolean; children: ReactNode }) => (
  <B x={118} y={y} w={94} h={94} r={26} className="bl-mid" style={{ background: on ? '#433247' : '#2e2a2a', color: on ? '#ba96d3' : '#fff' }}>{children}</B>
)

/** The 51 × 31 switch; `y` is its top. */
export const Switch = ({ y, on, target }: { y: number; on: boolean; target?: string }) => (
  <B x={917} y={y} w={150} h={91} r={46} target={target} className="bl-switch" style={{ background: on ? '#925da9' : '#959090' }}>
    <i data-on={on || undefined} />
  </B>
)

/* Flow layout shared by screens 2 to 10. */

/** A pushed screen's top: back, an optional right-hand control, then the large title. */
export const Top = ({ title, right }: { title: string; right?: ReactNode }) => (
  <>
    <div className="ul-top">
      <span className="ul-icon" data-target="back"><ChevronLeft size={24} strokeWidth={1.5} /></span>
      {right}
    </div>
    <h1>{title}</h1>
  </>
)

export const Label = ({ children }: { children: ReactNode }) => <h2 className="ul-label">{children}</h2>

/** A plain row on a hairline: icon or picture, title and lines, then whatever sits at the end. */
export const Row = ({ icon, title, sub, end }: { icon?: ReactNode; title: ReactNode; sub?: ReactNode; end?: ReactNode }) => (
  <div className="ul-row">
    {icon}
    <span className="ul-grow"><b>{title}</b>{sub && <small>{sub}</small>}</span>
    {end}
  </div>
)

export const Chevron = () => <ChevronRight className="ul-chevron" size={20} strokeWidth={1.5} />

export const Toggle = ({ on, target }: { on: boolean; target?: string }) => (
  <span className="ul-switch" data-on={on || undefined} data-target={target}><i /></span>
)
