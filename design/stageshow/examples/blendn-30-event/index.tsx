import { CalendarDays, MapPin, Navigation, Users } from 'lucide-react'
import { Screen } from '../../blendn-ui/Screen'
import { B, I, T, u } from '../blendn-29-venue/ui'
import { Actions, Bar, script, type S } from './parts'
import photo from './photo.jpg'

// Blend'n, screen 30: an ended event. One tap: save it, then unsave.
export default function Event() {
  return (
    <Screen<S> initial={{ saved: false }} script={script} className="bl-event">
      {(s) => (
        <>
          <span className="be-glow" />
          <img src={photo} alt="" className="be-photo" style={{ left: u(71), top: u(342), width: u(1044), height: u(1043) }} />
          <Actions saved={s.saved} />
          <T x={71} y={1505} s={28} w={700}>Founders' Breakfast Club</T>
          <T x={71} y={1602} s={28} w={700}>— Koramangala</T>

          <I x={103} y={1779}><CalendarDays size={22} strokeWidth={1.5} /></I>
          <T x={177} y={1752} s={17} w={500}>Tue 29 Sep – Thu 19 Nov · <span className="bx-mono">8:30 AM</span></T>
          <T x={177} y={1815} s={14} c="#b3aead">Till 10:30 AM</T>
          <I x={103} y={1946}><MapPin size={22} strokeWidth={1.5} /></I>
          <T x={177} y={1919} s={17} w={500}>Third Wave Coffee, Koramangala</T>
          <T x={177} y={1981} s={14} c="#b3aead">Bengaluru</T>
          <B x={996} y={1886} w={118} h={118} r={99} className="bx-card bx-center"><Navigation size={18} strokeWidth={1.75} /></B>
          <I x={103} y={2110}><Users size={22} strokeWidth={1.5} /></I>
          <T x={177} y={2083} s={17} w={500}>1 spot left</T>
          <T x={177} y={2146} s={14} c="#b3aead">By Nightshift Collective</T>
          <Bar />
        </>
      )}
    </Screen>
  )
}
