import { MapPin, Navigation, Users } from 'lucide-react'
import { Screen } from '../../blendn-ui/Screen'
import { B, I, T, u } from '../blendn-29-venue/ui'
import { Actions, Bar, script, type S } from '../blendn-30-event/parts'
import './details.css'

// Blend'n, screen 31: the same event, scrolled. One tap: save it, then unsave.
const lines = (ys: number[], text: string[]) => text.map((t, i) => <T key={t} x={71} y={ys[i]} s={17} c="#b3aead">{t}</T>)

export default function EventDetails() {
  return (
    <Screen<S> initial={{ saved: false }} script={script} className="bl-details">
      {(s) => (
        <>
          <span className="bd-glow" />
          <I x={103} y={362}><MapPin size={22} strokeWidth={1.5} /></I>
          <T x={177} y={391} s={14} c="#b3aead">Bengaluru</T>
          <B x={996} y={296} w={118} h={118} r={99} className="bx-card bx-center"><Navigation size={18} strokeWidth={1.75} /></B>
          <span className="bd-head" style={{ height: u(349) }} />
          <Actions saved={s.saved} />
          <T x={218} y={256} s={17} w={500}>Founders' Br...</T>

          <I x={103} y={520}><Users size={22} strokeWidth={1.5} /></I>
          <T x={177} y={493} s={17} w={500}>1 spot left</T>
          <T x={177} y={556} s={14} c="#b3aead">By Nightshift Collective</T>

          <B x={71} y={792} w={510} h={135} r={16} className="bd-day" />
          <T x={325} y={836} s={14} w={700} c="#8d8988" a="center" mono style={{ textDecoration: 'line-through' }}>Tue 29</T>
          <T x={325} y={890} s={12} c="#77716f" a="center">Cancelled</T>
          <B x={604} y={792} w={510} h={135} r={16} className="bd-day--on" />
          <T x={859} y={836} s={14} w={700} a="center" mono>Thu 19</T>
          <T x={859} y={890} s={12} c="#cfc4c1" a="center">Day 2</T>

          <T x={71} y={1064} s={20} w={700}>The experience</T>
          <T x={71} y={1171} s={17} c="#b3aead">An early, informal breakfast for people building</T>
          <T x={71} y={1242} s={17} c="#b3aead">companies in <span style={{ color: '#fff' }}>Bengaluru</span>. No talks, no pitching</T>
          {lines([1313, 1384], ['— just a good breakfast and a table of people', 'who get it.'])}
          {lines([1526, 1597, 1668], ['We mix the seating every 30 minutes so you', 'meet at least six new people before your first', 'call.'])}

          <T x={71} y={1836} s={20} w={700}>Accessibility</T>
          <T x={71} y={1955} s={17} w={500}>Toilets</T>
          {lines([2033], ['Standard'])}
          <T x={71} y={2138} s={17} w={500}>Entrance</T>
          {lines([2215], ['Two steps at the front door; staff can help'])}
          <Bar />
        </>
      )}
    </Screen>
  )
}
