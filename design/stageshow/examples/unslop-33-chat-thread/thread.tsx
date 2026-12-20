// The private thread with Shreya, shared with the menu on screen 34.
import { ArrowLeftRight, Check, ChevronLeft, EllipsisVertical, Eye, Send, UserPlus } from 'lucide-react'
import { Spinner, States } from '../../kit'
import '../unslop-29-venue/ui.css'
import me from './me.png'
import her from './her.png'
import head from './her-head.png'
import pair from './pair.png'
import './thread.css'

export type Friend = 'add' | 'busy' | 'sent'

const Person = ({ src, name }: { src: string; name: string }) => (
  <div className="bt-person">
    <img src={src} alt="" className="bt-face" />
    <div>
      <p className="un-meta" style={{ color: 'var(--text)' }}>{name}</p>
      <p className="un-caption bt-sub"><Eye size={14} strokeWidth={1.5} /> seen</p>
    </div>
  </div>
)

const Msg = ({ mine, time, sent, children }: { mine?: boolean; time: string; sent?: boolean; children: string }) => (
  <div className={`bt-msg ${mine ? 'bt-msg--mine' : ''}`}>
    <p>{children}</p>
    <span className="un-caption">{time}{sent && <><Check size={14} strokeWidth={1.5} /> Sent</>}</span>
  </div>
)

export function Thread({ friend = 'add' }: { friend?: Friend }) {
  return (
    <>
      <div className="un-header bt-head">
        <span className="un-icon"><ChevronLeft size={20} strokeWidth={1.5} /></span>
        <img src={head} alt="" className="bt-face" />
        <div>
          <p className="un-strong">Shreya</p>
          <p className="un-meta bt-sub"><Eye size={14} strokeWidth={1.5} /> Names swapped</p>
        </div>
        <span className="un-spacer" />
        <span className="un-icon" data-target="dots"><EllipsisVertical size={20} strokeWidth={1.5} /></span>
      </div>

      <div className="bt-page">
        <div className="bt-swap">
          <div className="bt-people">
            <Person src={me} name="You · Hemanth" />
            <ArrowLeftRight size={16} strokeWidth={1.5} />
            <Person src={her} name="Shreya" />
          </div>
          <div className="bt-both un-meta">
            <span><Eye size={16} strokeWidth={1.5} /> You can both see each other</span>
            <span className="un-btn un-btn--main un-btn--small bt-friend" data-target="friend">
              <States
                value={friend}
                states={{
                  add: <span className="bt-label"><UserPlus size={16} strokeWidth={1.5} /> Add friend</span>,
                  busy: <span className="bt-label"><Spinner size={18} /></span>,
                  sent: <span className="bt-label"><Check size={16} strokeWidth={1.5} /> Requested</span>,
                }}
              />
            </span>
          </div>
        </div>

        <div className="bt-waved">
          <img src={pair} alt="" className="bt-pair" />
          <h2 className="un-h2">You both waved</h2>
          <p className="un-meta">You and Shreya both waved. Say something —<br />they’re on the same screen.</p>
        </div>

        <span className="un-caption bt-date">26 Sep</span>
        <Msg mine time="12:25 AM">never forgetting a jacket again</Msg>
        <Msg time="12:30 AM">that descent was freezing</Msg>
        <Msg time="11:30 PM">next ride is in two weeks if you're in</Msg>
        <span className="un-caption bt-date">27 Sep</span>
        <Msg mine time="12 AM" sent>I'm in, send me the route</Msg>
      </div>

      <div className="bt-composer">
        Message Shreya
        <span className="bt-send"><Send size={20} strokeWidth={1.5} /></span>
      </div>
    </>
  )
}
