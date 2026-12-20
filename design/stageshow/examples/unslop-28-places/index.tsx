import '../../blendn-ui/unslop.css'
import { Beer, ChevronDown, MapPin, Music2, Search, SlidersHorizontal } from 'lucide-react'
import { Screen } from '../../blendn-ui/Screen'
import { TabBar } from '../../blendn-ui/chrome'
import { tap, type Tap } from '../unslop-20-support/tap'
import map from './map.png'
import avatar from './avatar.png'
import './places.css'

export default function Places() {
  return (
    <Screen<Tap> initial={{ on: false }} script={tap('events')} className="unslop bl-pl">
      {(s) => (
        <>
          <img className="bl-pl-map" src={map} alt="" />
          <div className="bl-pl-sheet">
            <span className="bl-pl-handle" />
            <div className="bl-pl-top">
              <span className="bl-pl-tab" data-on={s.on || undefined} data-target="events">Events</span>
              <span className="bl-pl-tab" data-on={!s.on || undefined}>Places</span>
              <span className="bl-pl-city"><MapPin size={16} strokeWidth={1.5} />Bengaluru<ChevronDown size={16} strokeWidth={1.5} /></span>
            </div>
            <p className="bl-pl-stats">1,543 places · 4+ open tonight</p>
            <div className="bl-pl-find">
              <span className="bl-pl-search"><Search size={20} strokeWidth={1.5} />Search places</span>
              <span className="bl-pl-filter"><SlidersHorizontal size={20} strokeWidth={1.5} /></span>
            </div>
            <div className="bl-pl-h"><p>Open tonight <em>4</em></p><span>See all</span></div>
            <div className="bl-pl-cards">
              <div>
                <span><Beer size={32} strokeWidth={1.5} /></span>
                <b>Arbor Brewing Company</b>
                <small>Brewery</small>
                <small>8, Allied Grande Pl…</small>
              </div>
              <div>
                <span><Music2 size={32} strokeWidth={1.5} /></span>
                <b>BFlat Bar</b>
                <small>Live music venue</small>
                <small>776, 100 Feet Rd</small>
              </div>
            </div>
            <div className="bl-pl-h"><p>Near you</p></div>
            <span className="bl-pl-next" />
          </div>
          <TabBar active="pulse" avatar={avatar} />
        </>
      )}
    </Screen>
  )
}
