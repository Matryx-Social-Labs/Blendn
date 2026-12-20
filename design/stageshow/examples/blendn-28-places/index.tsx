import { Beer, ChevronDown, MapPin, Music2, Search, SlidersHorizontal } from 'lucide-react'
import { Screen } from '../../blendn-ui/Screen'
import { TabBar } from '../../blendn-ui/chrome'
import { tap, type Tap } from '../blendn-20-support/tap'
import map from './map.png'
import avatar from './avatar.png'
import './places.css'
import '../blendn-22-onboarding-1-name/onboarding.css'

export default function Places() {
  return (
    <Screen<Tap> initial={{ on: false }} script={tap('events')} className="bl-pl">
      {(s) => (
        <>
          <img className="bl-pl-map" src={map} alt="" />
          <div className="bl-pl-sheet" />
          <span className="bl-pl-handle" />
          <span className="bl-pl-tab" style={{ left: 24 }} data-on={s.on || undefined} data-target="events">Events</span>
          <span className="bl-pl-tab" style={{ left: 105 }} data-on={!s.on || undefined}>Places</span>
          <span className="bl-pl-line" style={s.on ? { left: 24, width: 63 } : { left: 104.5, width: 64 }} />
          <span className="bl-pl-city"><MapPin size={16} strokeWidth={1.75} />Bengaluru<ChevronDown size={14} strokeWidth={1.75} /></span>
          <p className="bl-pl-stats">1,543 PLACES · 4+ OPEN TONIGHT</p>
          <span className="bl-pl-search"><Search size={20} strokeWidth={1.75} />Search places</span>
          <span className="bl-pl-filter"><SlidersHorizontal size={22} strokeWidth={1.75} /></span>
          <p className="bl-pl-h" style={{ top: 560 }}>Open tonight <em>• 4</em></p>
          <p className="bl-pl-all">See all</p>
          <div className="bl-pl-card" style={{ left: 24, background: 'linear-gradient(135deg, #3b2a22 0 62%, #593128 62%)' }}><Beer size={84} strokeWidth={1.25} /></div>
          <div className="bl-pl-card" style={{ left: 236, background: 'linear-gradient(135deg, #3e282d 0 62%, #38293f 62%)' }}><Music2 size={84} strokeWidth={1.25} /></div>
          <p className="bl-pl-name" style={{ left: 28 }}>Arbor Brewing Company</p>
          <p className="bl-pl-name" style={{ left: 240 }}>BFlat Bar</p>
          <p className="bl-pl-addr" style={{ left: 28 }}>Brewery • 8, Allied Grande Pl…</p>
          <p className="bl-pl-addr" style={{ left: 240 }}>Live music venue • 776, 100 Feet Rd</p>
          <TabBar active="pulse" avatar={avatar} />
          <p className="bl-pl-h bl-pl-near">Near you</p>
          <span className="bl-pl-next" />
        </>
      )}
    </Screen>
  )
}
