import '../../blendn-ui/unslop.css'
import '../unslop-07-settings/flow.css'
import { Screen } from '../../blendn-ui/Screen'
import { TabBar } from '../../blendn-ui/chrome'
import { Label } from '../unslop-07-settings/rows'
import avatar from '../unslop-02-pulse/avatar.png'
import './going.css'

// weekday, day, month, title, where, time, can be rated
const rows: [string, string, string, string, string, string, boolean?][] = [
  ['Thu', '19', 'Nov', "Founders' Breakfast Club — Koramangala", 'Third Wave Coffee, Koramangala', '8:30 AM', true],
  ['Wed', '18', 'Nov', 'AI in Production — Bangalore Tech Meetup #42', 'WeWork Embassy Golf Links', '10:20 AM', true],
  ['Tue', '17', 'Nov', 'Bengaluru Design Festival 2026', 'Bangalore Palace Grounds, Trip...', '12:45 AM', true],
  ['Sat', '26', 'Sep', 'Bangalore AI Builders: Agents in Production', '91springboard Koramangala', '7 PM', true],
  ['Sun', '15', 'Nov', 'Nandi Hills Sunrise Ride', 'Decathlon Hebbal (meeting point)', '4:30 AM', true],
  ['Wed', '23', 'Sep', 'Stand-up Night at The Humming Tree', 'The Humming Tree', '8 PM'],
]

export default function Going() {
  return (
    <Screen initial={{}} className="unslop ul bl-s03">
      {() => (
        <>
          <div className="ul-page">
            <div className="ul-head"><h1>Going</h1></div>
            <Label>Past</Label>
            {rows.map(([wd, day, mon, title, where, time, rate]) => (
              <div className="ul-row" key={day + mon}>
                <span className="bl-date"><span>{wd}</span><b>{day}</b><span>{mon}</span></span>
                <span className="ul-grow">
                  <b>{title}</b>
                  <span className="bl-where"><span className="ul-one">{where}</span><span>· {time}</span></span>
                  {rate && <span className="bl-rate">Rate who you met</span>}
                </span>
              </div>
            ))}
          </div>
          <TabBar active="going" avatar={avatar} />
        </>
      )}
    </Screen>
  )
}
