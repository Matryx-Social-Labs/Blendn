import { EyeOff, Plus, X } from 'lucide-react'
import { Spinner, type Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { Header } from '../../blendn-ui/chrome'
import { B, T, u } from '../blendn-02-pulse/place'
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
// the live ones below sit exactly over them.
export default function EditProfile() {
  return (
    <Screen<S> initial={{ busy: false }} script={script} className="bl-s09">
      {(s) => (
        <>
          <Header title="Edit profile" right={<span className="bl-save" data-target="save">{s.busy ? <Spinner size={20} /> : 'Save'}</span>} />
          <img src={main} alt="" className="bl-at" style={{ left: u(72), top: u(373), width: u(677), borderRadius: 16 }} />
          <img src={p1} alt="" className="bl-at" style={{ left: u(776), top: u(373), width: u(337), borderRadius: 16 }} />
          <img src={p2} alt="" className="bl-at" style={{ left: u(776), top: u(738), width: u(337), borderRadius: 16 }} />
          <B x={95} y={396} w={127} h={71} r={36} className="bl-mid bl-main">Main</B>
          {[[650, 390], [1013, 390], [1013, 756]].map(([x, y]) => <B key={y + x} x={x} y={y} w={82} h={82} r={41} className="bl-mid bl-x"><X size={17} strokeWidth={2} /></B>)}
          <B x={95} y={983} w={394} h={71} r={36} className="bl-mid bl-blurred"><EyeOff size={15} strokeWidth={1.75} />Blurred for others</B>
          {[71, 423, 775].map((x) => <B key={x} x={x} y={1103} w={339} h={341} r={48} className="bl-mid bl-slot"><Plus size={24} strokeWidth={1.5} color="#b3aead" /></B>)}
          <T x={71} y={1512} s={14} c="#9a9594">Hold and drag to reorder. Shown once you reveal.</T>

          <B x={71} y={1586} w={1043} h={1100} r={96} style={{ background: '#242121' }} />
          <T x={142} y={1674} s={13} c="#b3aead">You</T>
          {([['Name', 'Hemanth', 1768], ['Age', '28', 2057], ['Where you are', 'Bengaluru', 2346]] as const).map(([label, value, y]) => (
            <div key={label}>
              <T x={142} y={y} s={13} w={500} c="#b3aead">{label}</T>
              <B x={130} y={y + 48} w={925} h={165} r={83} className="bl-input">{value}</B>
            </div>
          ))}
        </>
      )}
    </Screen>
  )
}
