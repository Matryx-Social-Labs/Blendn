import '../../blendn-ui/unslop.css'
import { Beer, ChevronLeft, EyeOff, Info, Navigation, Radio, Share } from 'lucide-react'
import { Spinner, States, type Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import './ui.css'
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
    <Screen<S> initial={{ busy: false }} script={script} className="unslop bl-venue">
      {(s) => (
        <>
          <div className="bv-mapbox">
            <img src={map} alt="" className="bv-map" />
            <span className="bv-fade" />
          </div>
          <span className="bv-pin"><Beer size={24} strokeWidth={1.5} /></span>
          <div className="un-header">
            <span className="un-icon bv-mapbtn" data-target="back"><ChevronLeft size={20} strokeWidth={1.5} /></span>
            <span className="un-spacer" />
            <span className="un-icon bv-mapbtn"><Share size={20} strokeWidth={1.5} /></span>
          </div>

          <div className="bv-page">
            <div className="bv-intro">
              <h1 className="un-h1">Arbor Brewing Company</h1>
              <p className="un-meta">Brewery · 8, Allied Grande Plaza, Magrath Road,<br />Ashok Nagar, Bengaluru 560025</p>
              <div className="bv-open">
                Open till 1 AM
                <span className="un-btn un-btn--line un-btn--small"><Navigation size={18} strokeWidth={1.5} /> Directions</span>
              </div>
            </div>

            <div className="un-note bv-claimrow">
              <Info size={20} strokeWidth={1.5} />
              <div>
                <p className="un-strong">Nobody runs this place on Blend’n yet</p>
                <p className="un-meta">Own it? <u>Claim it</u> to post offers and see your nights</p>
              </div>
            </div>

            <div className="bv-section">
              <h2 className="un-h2">Tonight here</h2>
              <div className="bv-empty">
                <p className="un-strong">Nothing on here tonight</p>
                <p className="un-meta">When you’re here, go live and see who else is</p>
              </div>
            </div>

            <div className="bv-section">
              <h2 className="un-h2">Who’s here</h2>
              <div className="un-note">
                <EyeOff size={20} strokeWidth={1.5} />
                <p className="un-meta">Go live here to see who else is. Everyone is a creature until they choose otherwise.</p>
              </div>
            </div>

            <h2 className="un-h2">Where</h2>
          </div>

          <div className="un-dock">
            <div className="bv-status">
              <p className="un-strong">Nothing on here</p>
              <p className="un-meta">Go live when you’re here</p>
            </div>
            <span className="un-btn un-btn--main bv-live" data-target="live">
              <States
                value={s.busy ? 'busy' : 'idle'}
                states={{
                  idle: <span className="bv-label"><Radio size={18} strokeWidth={1.5} /> Go live</span>,
                  busy: <span className="bv-label"><Spinner size={20} /></span>,
                }}
              />
            </span>
          </div>
        </>
      )}
    </Screen>
  )
}
