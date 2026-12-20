import '../../blendn-ui/unslop.css'
import { MapPin, Navigation, Users } from 'lucide-react'
import { Screen } from '../../blendn-ui/Screen'
import { Actions, Bar, script, type S } from '../unslop-30-event/parts'
import './details.css'

// Blend'n, screen 31: the same event, scrolled. One tap: save it, then unsave.
export default function EventDetails() {
  return (
    <Screen<S> initial={{ saved: false }} script={script} className="unslop bl-details">
      {(s) => (
        <>
          <Actions saved={s.saved}>Founders' Breakfast Club — Koramangala</Actions>
          <div className="bd-page">
            <div className="be-rows">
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

            <div className="bd-days">
              <div className="bd-day"><s>Tue 29</s><span className="un-caption">Cancelled</span></div>
              <div className="bd-day bd-day--on"><span className="un-strong">Thu 19</span><span className="un-caption">Day 2</span></div>
            </div>

            <div className="bd-section">
              <h2 className="un-h2">The experience</h2>
              <p className="un-body">An early, informal breakfast for people building companies in <b>Bengaluru</b>. No talks, no pitching — just a good breakfast and a table of people who get it.</p>
              <p className="un-body">We mix the seating every 30 minutes so you meet at least six new people before your first call.</p>
            </div>

            <div className="bd-section">
              <h2 className="un-h2">Accessibility</h2>
              <div className="bd-access">
                <div><p className="un-strong">Toilets</p><p className="un-meta">Standard</p></div>
                <div><p className="un-strong">Entrance</p><p className="un-meta">Two steps at the front door; staff can help</p></div>
              </div>
            </div>
          </div>
          <Bar />
        </>
      )}
    </Screen>
  )
}
