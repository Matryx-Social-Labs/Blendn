import '../../blendn-ui/unslop.css'
import { BadgeCheck, CalendarCheck, Eye, MessageCircle, Sparkles, Star } from 'lucide-react'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import '../../blendn-ui/chrome.css'
import { Chevron, Label, Row, Toggle, Top } from '../unslop-07-settings/rows'
import './edit-about-you.css'

type S = { sign: boolean }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('sign')
  a.put({ sign: true })
  await a.wait(1600)
  await a.click('sign')
  a.put({ sign: false })
  await a.move({ x: 200, y: 700 })
  await a.wait(1600)
}

// The star here is the "Sign" row's own icon.
const pickers = [
  [MessageCircle, 'Languages you speak', 'Not set · up to five'],
  [Star, 'Sign', 'Not set'],
  [Sparkles, 'This or that', 'Not set'],
] as const

export default function EditAboutYou() {
  return (
    <Screen<S> initial={{ sign: false }} script={script} className="unslop ul bl-s10">
      {(s) => (
        <>
          <div className="ul-page">
            <Top title="Shown when you share one" />
            <p className="bl-intro">On cards only when you and someone share one. Never used to rank.</p>
            {pickers.map(([Icon, title, sub]) => (
              <Row key={title} icon={<Icon strokeWidth={1.5} />} title={title} sub={sub} end={<Chevron />} />
            ))}
            <Label>On your card</Label>
            <Row icon={<Eye strokeWidth={1.5} />} title="Show my sign" end={<Toggle on={s.sign} target="sign" />} />
            <Row icon={<BadgeCheck strokeWidth={1.5} />} title="Show my badges" sub="Never shown in rooms under 8" end={<Toggle on />} />
            <Row icon={<CalendarCheck strokeWidth={1.5} />} title="Show “Shows up”" sub="80%+ of your RSVPs became nights, 3 or more" end={<Toggle on={false} />} />
          </div>
          <span className="bl-primary bl-savebar">Save</span>
        </>
      )}
    </Screen>
  )
}
