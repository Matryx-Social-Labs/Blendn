import '../../blendn-ui/unslop.css'
import '../unslop-07-settings/flow.css'
import { Bell, Calendar, ChevronDown, MapPin, Navigation, Search, SlidersHorizontal } from 'lucide-react'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { TabBar } from '../../blendn-ui/chrome'
import map from './map.png'
import city from './city.png'
import avatar from './avatar.png'
import './pulse.css'

type S = { tonight: boolean }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('tonight')
  a.put({ tonight: true })
  await a.wait(1600)
  await a.click('tonight')
  a.put({ tonight: false })
  await a.move({ x: 200, y: 700 })
  await a.wait(1600)
}

export default function Pulse() {
  return (
    <Screen<S> initial={{ tonight: false }} script={script} className="unslop ul bl-s02">
      {(s) => (
        <>
          <img src={map} alt="" className="bl-map" />
          <span className="bl-over bl-word">Blend’n</span>
          <span className="bl-over bl-bell"><Bell size={20} strokeWidth={1.5} /><span className="ul-badge">9+</span></span>
          <span className="bl-over bl-locate"><Navigation size={20} strokeWidth={1.5} /></span>

          <div className="bl-sheet">
            <i className="bl-grab" />
            <div className="bl-switcher">
              <b>Events</b>
              <span>Places</span>
              <span className="bl-pill bl-city"><MapPin size={16} strokeWidth={1.5} />Bengaluru<ChevronDown size={16} strokeWidth={1.5} /></span>
              <span className="bl-pill bl-search"><Search size={20} strokeWidth={1.5} /></span>
            </div>
            <div className="bl-chips">
              <span data-target="tonight" className={`bl-pill ${s.tonight ? 'bl-pill--on' : ''}`}>Tonight</span>
              <span className="bl-pill">This weekend</span>
              <span className="bl-pill"><SlidersHorizontal size={16} strokeWidth={1.5} />Filters</span>
            </div>
            <img src={city} alt="" className="bl-city-art" />
            <div className="bl-empty">
              <Calendar size={24} strokeWidth={1.5} />
              <h2>Nothing on in Bengaluru</h2>
              <p>Nothing is on here at the moment. Try another city, or check back.</p>
              <span className="ul-btn ul-main">Change city</span>
            </div>
          </div>

          <TabBar active="pulse" avatar={avatar} />
        </>
      )}
    </Screen>
  )
}
