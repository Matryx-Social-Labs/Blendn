import { ArrowLeftRight, Bell, Search } from 'lucide-react'
import { Screen } from '../../blendn-ui/Screen'
import { TabBar } from '../../blendn-ui/chrome'
import { B, T, u } from '../blendn-02-pulse/place'
import avatar from '../blendn-02-pulse/avatar.png'
import a0 from './a0.png'
import a1 from './a1.png'
import a2 from './a2.png'
import a3 from './a3.png'
import a4 from './a4.png'
import a5 from './a5.png'
import a6 from './a6.png'
import './banter.css'

const people: [string, string, string, string?][] = [
  [a0, 'Abhishek Srinivasan', '29 Sep', 'Start chatting'],
  [a1, 'Kunal Mehta', '29 Sep', 'Start chatting'],
  [a2, 'Mellow Lynx', '28 Sep', 'mobile at a fintech — want to swap...'],
  [a3, 'Brave Kite', '28 Sep', "we're building one for clinics — want..."],
  [a4, 'Lunar Finch', '28 Sep'],
  [a5, 'Roshni', '28 Sep', 'just did too'],
  [a6, 'Shreya', '27 Sep', "You: I'm in, send me the route"],
]

export default function Banter() {
  return (
    <Screen initial={{}} className="bl-s04">
      {() => (
        <>
          <B x={0} y={0} w={1185} h={348} className="bl-top" />
          <T x={71} y={255} s={34} w={700} style={{ letterSpacing: -0.7 }}>Banter</T>
          <B x={855} y={189} w={130} h={130} r={65} className="bl-mid bl-btn"><Bell size={23} strokeWidth={1.75} /></B>
          <B x={918} y={187} w={67} h={57} r={29} className="bl-mid bl-badge">9+</B>
          <B x={1008} y={189} w={130} h={130} r={65} className="bl-mid bl-btn"><Search size={23} strokeWidth={1.75} /></B>
          <T x={71} y={554} s={20} w={700} style={{ letterSpacing: -0.2 }}>People</T>
          {people.map(([img, name, date, line], i) => {
            const top = 631 + i * 188.6
            return (
              <div key={name}>
                <img src={img} alt="" className="bl-at bl-face" style={{ left: u(71), top: u(top), width: u(153), height: u(153) }} />
                <T x={259} y={top + 47} s={17} w={500}>{name}</T>
                <T x={996} y={top + 56} s={12.5} w={500} c="#9a9594">{date}</T>
                {line ? <T x={259} y={top + 118} s={14} c="#b3aead">{line}</T> : (
                  <B x={259} y={top + 80} w={459} h={70} r={35} className="bl-swap"><ArrowLeftRight size={13} strokeWidth={1.75} />Wants to swap names</B>
                )}
              </div>
            )
          })}
          <TabBar active="banter" avatar={avatar} />
        </>
      )}
    </Screen>
  )
}
