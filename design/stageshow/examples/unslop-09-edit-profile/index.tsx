import '../../blendn-ui/unslop.css'
import { EyeOff, Plus, X } from 'lucide-react'
import { Spinner, type Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { B, u } from '../unslop-02-pulse/place'
import { Label, Top } from '../unslop-07-settings/rows'
import main from './main.png'
import p1 from './p1.png'
import p2 from './p2.png'
import './edit-profile.css'

type S = { busy: boolean }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('save')
  a.put({ busy: true })
  await a.wait(1600)
  a.put({ busy: false })
  await a.move({ x: 200, y: 700 })
  await a.wait(1600)
}

// The photo crops carry their own "Main", "Blurred for others" and close marks;
// the live ones below sit exactly over them (measured from the crops' top left, 72 × 373).
export default function EditProfile() {
  return (
    <Screen<S> initial={{ busy: false }} script={script} className="unslop ul bl-s09">
      {(s) => (
        <div className="ul-page">
          <Top title="Edit profile" right={<span className="ul-btn ul-main" data-target="save">{s.busy ? <Spinner size={20} /> : 'Save'}</span>} />
          <div className="bl-photos-grid">
            <img src={main} alt="" className="bl-at" style={{ left: 0, top: 0, width: u(677) }} />
            <img src={p1} alt="" className="bl-at" style={{ left: u(704), top: 0, width: u(337) }} />
            <img src={p2} alt="" className="bl-at" style={{ left: u(704), top: u(365), width: u(337) }} />
            <B x={23} y={23} w={127} h={71} r={36} className="bl-mid bl-main">Main</B>
            {[[578, 17], [941, 17], [941, 383]].map(([x, y]) => <B key={y + x} x={x} y={y} w={82} h={82} r={41} className="bl-mid bl-x"><X size={16} strokeWidth={1.5} /></B>)}
            <B x={23} y={610} w={394} h={71} r={36} className="bl-mid bl-blurred"><EyeOff size={16} strokeWidth={1.5} />Blurred for others</B>
          </div>
          <div className="bl-slots">
            {[0, 1, 2].map((i) => <span key={i}><Plus size={24} strokeWidth={1.5} /></span>)}
          </div>
          <p className="ul-note">Hold and drag to reorder. Shown once you reveal</p>

          <Label>You</Label>
          {[['Name', 'Hemanth'], ['Age', '28'], ['Where you are', 'Bengaluru']].map(([label, value]) => (
            <div className="bl-field" key={label}>
              <span>{label}</span>
              <div>{value}</div>
            </div>
          ))}
        </div>
      )}
    </Screen>
  )
}
