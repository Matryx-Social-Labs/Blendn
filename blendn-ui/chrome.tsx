import type { ReactNode } from 'react'
import { CalendarDays, ChevronLeft, MessageCircle, RadioTower } from 'lucide-react'
import monogram from './monogram.png'
import './chrome.css'

/** A pushed screen's header: round back button, title, optional right-hand control. */
export function Header({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <div className="bl-header">
      <span className="bl-circle" data-target="back"><ChevronLeft size={22} strokeWidth={1.75} /></span>
      <span className="bl-header__title">{title}</span>
      <span className="bl-header__right">{right}</span>
    </div>
  )
}

/** The floating tab bar of the four tabs and the centre button. `avatar` is the Me photo. */
export function TabBar({ active, avatar }: { active: 'pulse' | 'going' | 'banter' | 'me'; avatar: string }) {
  const tab = (id: typeof active, label: string, icon: ReactNode) => (
    <span className="bl-tab" data-on={active === id || undefined} data-target={`tab-${id}`}>{icon}<span>{label}</span></span>
  )
  return (
    <nav className="bl-tabbar">
      {tab('pulse', 'Pulse', <RadioTower size={24} strokeWidth={1.75} />)}
      {tab('going', 'Going', <CalendarDays size={24} strokeWidth={1.75} />)}
      <span className="bl-tab bl-tab--centre"><img src={monogram} alt="" /></span>
      {tab('banter', 'Banter', <MessageCircle size={24} strokeWidth={1.75} />)}
      {tab('me', 'Me', <img className="bl-tab__avatar" src={avatar} alt="" />)}
    </nav>
  )
}
