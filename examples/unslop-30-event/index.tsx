import '../../blendn-ui/unslop.css'
import { CalendarDays, MapPin, Navigation, Users } from 'lucide-react'
import { Screen } from '../../blendn-ui/Screen'
import { Actions, Bar, script, type S } from './parts'
import photo from './photo.jpg'

// Blend'n, screen 30: an ended event. One tap: save it, then unsave.
export default function Event() {
  return (
    <Screen<S> initial={{ saved: false }} script={script} className="unslop bl-event">
      {(s) => (
        <>
          <Actions saved={s.saved} />
          <div className="be-page">
            <div className="be-photo"><img src={photo} alt="" /></div>
            <h1 className="un-h1">Founders' Breakfast Club<br />— Koramangala</h1>
            <div className="be-rows">
              <div className="be-row">
                <CalendarDays size={20} strokeWidth={1.5} />
                <div className="be-text">
                  <p className="un-strong">Tue 29 Sep – Thu 19 Nov · 8:30 AM</p>
                  <p className="un-meta">Till 10:30 AM</p>
                </div>
              </div>
              <div className="be-row">
                <MapPin size={20} strokeWidth={1.5} />
                <div className="be-text">
                  <p className="un-strong">Third Wave Coffee, Koramangala</p>
                  <p className="un-meta">Bengaluru</p>
                </div>
                <span className="un-icon"><Navigation size={18} strokeWidth={1.5} /></span>
              </div>
              <div className="be-row">
                <Users size={20} strokeWidth={1.5} />
                <div className="be-text">
                  <p className="un-strong">1 spot left</p>
                  <p className="un-meta">By Nightshift Collective</p>
                </div>
              </div>
            </div>
          </div>
          <Bar />
        </>
      )}
    </Screen>
  )
}
