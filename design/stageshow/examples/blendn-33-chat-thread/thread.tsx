// The private thread with Shreya, shared with the menu on screen 34.
import { ArrowLeftRight, Check, ChevronLeft, EllipsisVertical, Eye, Send, UserPlus } from 'lucide-react'
import { Spinner, States } from '../../kit'
import { B, I, T, u } from '../blendn-29-venue/ui'
import me from './me.png'
import her from './her.png'
import head from './her-head.png'
import pair from './pair.png'
import './thread.css'

export type Friend = 'add' | 'busy' | 'sent'

const Img = ({ src, x, y, w, h }: { src: string; x: number; y: number; w: number; h: number }) => (
  <img src={src} alt="" className="bt-img" style={{ left: u(x), top: u(y), width: u(w), height: u(h) }} />
)
const msg = '#b3aead'

export function Thread({ friend = 'add' }: { friend?: Friend }) {
  return (
    <>
      <B x={48} y={189} w={1090} h={164} r={99} className="bt-glass" />
      <I x={125} y={271}><ChevronLeft size={22} strokeWidth={1.75} /></I>
      <Img src={head} x={218} y={218} w={106} h={106} />
      <T x={354} y={244} s={17} w={500}>Shreya</T>
      <I x={377} y={301} c={msg}><Eye size={15} strokeWidth={1.75} /></I>
      <T x={419} y={304} s={14.35} c={msg}>Names swapped</T>
      <I x={1049} y={271}><EllipsisVertical size={20} strokeWidth={2} /></I>

      <B x={48} y={389} w={1090} h={318} r={24} className="bt-glass" />
      <Img src={me} x={94} y={424} w={106} h={106} />
      <T x={224} y={455} s={12.5} w={500}>You · Hemanth</T>
      <I x={247} y={502} c={msg}><Eye size={15} strokeWidth={1.75} /></I>
      <T x={282} y={503} s={12.5} c={msg}>seen</T>
      <I x={592} y={477} c={msg}><ArrowLeftRight size={15} strokeWidth={1.75} /></I>
      <Img src={her} x={651} y={424} w={106} h={106} />
      <T x={781} y={455} s={12.5} w={500}>Shreya</T>
      <I x={804} y={502} c={msg}><Eye size={15} strokeWidth={1.75} /></I>
      <T x={839} y={503} s={12.5} c={msg}>seen</T>
      <I x={117} y={620} c={msg}><Eye size={15} strokeWidth={1.75} /></I>
      <T x={154} y={622} s={14.7} c={msg}>You can both see each other</T>
      <B x={721} y={566} w={370} h={106} r={99} className="bx-tint bt-friend" target="friend">
        <States
          value={friend}
          states={{
            add: <span className="bt-label"><UserPlus size={16} strokeWidth={1.75} /> Add friend</span>,
            busy: <span className="bt-label"><Spinner size={18} /></span>,
            sent: <span className="bt-label"><Check size={16} strokeWidth={1.75} /> Requested</span>,
          }}
        />
      </B>

      <B x={71} y={749} w={1043} h={465} r={24} className="bx-card" />
      <Img src={pair} x={478} y={796} w={229} h={130} />
      <T x={592} y={990} s={20} w={700} a="center">You both waved</T>
      <T x={592} y={1081} s={14} c={msg} a="center">You and Shreya both waved. Say something —</T>
      <T x={592} y={1140} s={14} c={msg} a="center">they’re on the same screen.</T>

      <B x={500} y={1262} w={186} h={70} r={99} className="bx-card" />
      <T x={592} y={1298} s={12} c={msg} a="center">26 Sep</T>

      <B x={415} y={1380} w={699} h={111} className="bt-mine" />
      <T x={450} y={1437} s={16.7}>never forgetting a jacket again</T>
      <T x={1114} y={1528} s={11.5} w={500} c="#9a9594" a="right" mono>12:25 AM</T>
      <B x={71} y={1598} w={597} h={111} className="bt-theirs" />
      <T x={106} y={1655} s={16.7}>that descent was freezing</T>
      <T x={71} y={1746} s={11.5} w={500} c="#9a9594" mono>12:30 AM</T>
      <B x={71} y={1816} w={797} h={111} className="bt-theirs" />
      <T x={106} y={1873} s={16.7}>next ride is in two weeks if you're in</T>
      <T x={71} y={1964} s={11.5} w={500} c="#9a9594" mono>11:30 PM</T>

      <B x={502} y={1987} w={182} h={70} r={99} className="bx-card" />
      <T x={592} y={2023} s={12} c={msg} a="center">27 Sep</T>
      <B x={532} y={2105} w={582} h={111} className="bt-mine" />
      <T x={567} y={2162} s={16.7}>I'm in, send me the route</T>
      <T x={958} y={2253} s={11.5} w={500} c="#9a9594" a="right" mono>12 AM</T>
      <I x={1005} y={2251} c="#9a9594"><Check size={14} strokeWidth={1.75} /></I>
      <T x={1113} y={2254} s={12} c="#9a9594" a="right">Sent</T>

      <B x={48} y={2311} w={1090} h={164} r={99} className="bt-glass" />
      <T x={95} y={2400} s={17} c={msg}>Message Shreya</T>
      <B x={991} y={2328} w={130} h={130} r={99} className="bx-card bx-center bt-send"><Send size={20} strokeWidth={1.75} /></B>
    </>
  )
}
