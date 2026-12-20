import { Screen } from '../../blendn-ui/Screen'
import { TabBar } from '../../blendn-ui/chrome'
import { B, T } from '../blendn-02-pulse/place'
import avatar from '../blendn-02-pulse/avatar.png'
import './going.css'

// date box top, weekday, day, month, title lines [y, text], where, its y, time, time x, rate y
const rows: [number, string, string, string, [number, string][], string, number, string, number, number?][] = [
  [514, 'THU', '19', 'NOV', [[533, "Founders' Breakfast Club —"], [604, 'Koramangala']], 'Third Wave Coffee, Koramangala', 669, '8:30 AM', 911, 741],
  [833, 'WED', '18', 'NOV', [[853, 'AI in Production — Bangalore Tech'], [923, 'Meetup #42']], 'WeWork Embassy Golf Links', 988, '10:20 AM', 828, 1060],
  [1147, 'TUE', '17', 'NOV', [[1201, 'Bengaluru Design Festival 2026']], 'Bangalore Palace Grounds, Trip...', 1266, '12:45 AM', 929, 1368],
  [1460, 'SAT', '26', 'SEP', [[1479, 'Bangalore AI Builders: Agents in'], [1550, 'Production']], '91springboard Koramangala', 1615, '7 PM', 818, 1687],
  [1773, 'SUN', '15', 'NOV', [[1827, 'Nandi Hills Sunrise Ride']], 'Decathlon Hebbal (meeting point)', 1892, '4:30 AM', 915, 1994],
  [2086, 'WED', '23', 'SEP', [[2105, 'Stand-up Night at The Humming'], [2176, 'Tree']], 'The Humming Tree', 2241, '8 PM', 655],
]

export default function Going() {
  return (
    <Screen initial={{}} className="bl-s03">
      {() => (
        <>
          <T x={71} y={266} s={34} w={700} style={{ letterSpacing: -0.7 }}>Going</T>
          <T x={71} y={413} s={20} w={700} style={{ letterSpacing: -0.2 }}>Past</T>
          {rows.map(([top, wd, day, mon, title, where, wy, time, tx, rate]) => (
            <div key={day + mon}>
              <B x={71} y={top} w={165} h={165} r={36} className="bl-date">
                <span>{wd}</span><b>{day}</b><span>{mon}</span>
              </B>
              {title.map(([y, t]) => <T key={t} x={271} y={y} s={17} w={500}>{t}</T>)}
              <T x={271} y={wy} s={14} c="#b3aead">{where}</T>
              <T x={tx - 28} y={wy} s={14} c="#b3aead">·</T>
              <T x={tx} y={wy} s={14} w={500} c="#b3aead" className="bl-mono">{time}</T>
              {rate && <T x={271} y={rate} s={15} w={700}>Rate who you met</T>}
            </div>
          ))}
          <B x={71} y={2395} w={165} h={81} style={{ background: '#1b1919' }} />
          <T x={271} y={2424} s={17} w={500} style={{ opacity: 0.2 }}>Founders Breakfast Sunrise</T>
          <TabBar active="going" avatar={avatar} />
        </>
      )}
    </Screen>
  )
}
