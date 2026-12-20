import '../../blendn-ui/unslop.css'
import '../unslop-07-settings/flow.css'
import { ArrowLeftRight, Bell, Search } from 'lucide-react'
import { Screen } from '../../blendn-ui/Screen'
import { TabBar } from '../../blendn-ui/chrome'
import { Label } from '../unslop-07-settings/rows'
import avatar from '../unslop-02-pulse/avatar.png'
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
    <Screen initial={{}} className="unslop ul bl-s04">
      {() => (
        <>
          <div className="ul-page">
            <div className="ul-head">
              <h1>Banter</h1>
              <span>
                <span className="ul-icon"><Bell size={24} strokeWidth={1.5} /><span className="ul-badge">9+</span></span>
                <span className="ul-icon"><Search size={24} strokeWidth={1.5} /></span>
              </span>
            </div>
            <Label>People</Label>
            {people.map(([img, name, date, line]) => (
              <div className="ul-row" key={name}>
                <img src={img} alt="" className="bl-face" />
                <span className="ul-grow">
                  <span className="bl-name"><b>{name}</b><span>{date}</span></span>
                  {line
                    ? <small className={`ul-one ${line === 'Start chatting' ? 'bl-start' : ''}`}>{line}</small>
                    : <span className="bl-swap"><ArrowLeftRight size={12} strokeWidth={1.5} />Wants to swap names</span>}
                </span>
              </div>
            ))}
          </div>
          <TabBar active="banter" avatar={avatar} />
        </>
      )}
    </Screen>
  )
}
