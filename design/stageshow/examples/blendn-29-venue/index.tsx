import { Beer, ChevronLeft, EyeOff, Info, Navigation, Radio, Share } from 'lucide-react'
import { Spinner, States, type Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { B, I, T, u } from './ui'
import map from './map.png'
import './venue.css'

// Blend'n, screen 29: a venue page. One tap: Go live works for a moment, then lets go.
type S = { busy: boolean }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('live')
  a.put({ busy: true })
  await a.wait(2000)
  a.put({ busy: false })
  await a.move({ x: 200, y: 700 })
  await a.wait(1600)
}

export default function Venue() {
  return (
    <Screen<S> initial={{ busy: false }} script={script} className="bl-venue">
      {(s) => (
        <>
          <img src={map} alt="" className="bv-map" />
          <span className="bv-fade" />
          {/* the map's own controls are baked into the crop */}
          <B x={48} y={190} w={129} h={129} r={99} target="back" />
          <I x={112} y={254} c="transparent"><ChevronLeft size={22} /></I>
          <I x={1073} y={254} c="transparent"><Share size={22} /></I>
          <B x={528} y={377} w={129} h={129} r={99} className="bv-pin"><Beer size={21} strokeWidth={1.75} /></B>

          <B x={750} y={684} w={388} h={129} r={99} className="bx-tint bv-directions" />
          <I x={823} y={749}><Navigation size={17} strokeWidth={1.75} /></I>
          <T x={868} y={750} s={16} w={700}>Directions</T>

          <T x={71} y={887} s={28} w={700}>Arbor Brewing Company</T>
          <T x={71} y={978} s={15} c="#b3aead">Brewery · 8, Allied Grande Plaza, Magrath Road,</T>
          <T x={71} y={1037} s={15} c="#b3aead">Ashok Nagar, Bengaluru 560025</T>
          <T x={71} y={1102} s={15} c="#30d158">Open till 1 AM</T>

          <B x={71} y={1211} w={1043} h={204} r={18} className="bx-card" />
          <I x={144} y={1285} c="#b3aead"><Info size={20} strokeWidth={1.75} /></I>
          <T x={213} y={1284} s={15} w={700}>Nobody runs this place on Blend’n yet</T>
          <T x={213} y={1349} s={13} c="#b3aead">Own it? <b className="bv-claim">Claim it</b> to post offers and see your nights.</T>

          <T x={71} y={1540} s={20} w={700}>Tonight here</T>
          <B x={71} y={1609} w={1043} h={226} r={20} className="bx-card bx-line" />
          <T x={119} y={1692} s={17} w={500}>Nothing on here tonight</T>
          <T x={119} y={1759} s={14} c="#b3aead">When you’re here, go live and see who else is.</T>

          <T x={71} y={1959} s={20} w={700}>Who’s here</T>
          <I x={94} y={2061} c="#b3aead"><EyeOff size={16} strokeWidth={1.75} /></I>
          <T x={142} y={2062} s={14} c="#b3aead">Go live here to see who else is. Everyone is a creature</T>
          <T x={142} y={2121} s={14} c="#b3aead">until they choose otherwise.</T>
          <T x={71} y={2271} s={20} w={700}>Where</T>

          <span className="bv-bar" style={{ top: u(2286) }} />
          <T x={71} y={2374} s={17} w={700}>Nothing on here</T>
          <T x={71} y={2434} s={13} c="#b3aead">Go live when you’re here</T>
          <B x={778} y={2322} w={360} h={154} r={99} className="bx-tint bv-live" target="live">
            <States
              value={s.busy ? 'busy' : 'idle'}
              states={{
                idle: <span className="bv-label"><Radio size={17} strokeWidth={1.75} /> Go live</span>,
                busy: <span className="bv-label"><Spinner size={20} /></span>,
              }}
            />
          </B>
        </>
      )}
    </Screen>
  )
}
