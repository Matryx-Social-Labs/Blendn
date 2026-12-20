import '../../blendn-ui/unslop.css'
import '../unslop-07-settings/flow.css'
import { Eye, Images, Pencil, Settings, UserPlus, Users, UsersRound } from 'lucide-react'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { TabBar } from '../../blendn-ui/chrome'
import { Chevron, Row } from '../unslop-07-settings/rows'
import avatar from '../unslop-02-pulse/avatar.png'
import photo from './photo.png'
import n0 from './n0.png'
import n1 from './n1.png'
import n2 from './n2.png'
import n3 from './n3.png'
import n4 from './n4.png'
import n5 from './n5.png'
import './me.css'

// Each card's date and title are part of its photo.
const nights = [n0, n1, n2, n3, n4, n5]

const script = async (a: Act<object>) => {
  await a.wait(1800)
  await a.click('edit')
  await a.wait(600)
  await a.move({ x: 200, y: 700 })
  await a.wait(1600)
}

export default function Me() {
  return (
    <Screen initial={{}} script={script} className="unslop ul bl-s05">
      {() => (
        <>
          <div className="ul-page">
            <div className="ul-top">
              <span />
              <span className="ul-icon"><UserPlus size={24} strokeWidth={1.5} /></span>
              <span className="ul-icon"><Settings size={24} strokeWidth={1.5} /></span>
            </div>
            <div className="bl-who">
              <span className="bl-face">
                <img src={photo} alt="" />
                <span><Images size={16} strokeWidth={1.5} /></span>
              </span>
              <div>
                <h1>Hemanth, 28</h1>
                <p>Bengaluru · Joined Feb 2026</p>
              </div>
            </div>
            <div className="bl-actions">
              <span className="ul-btn ul-main" data-target="edit"><Pencil size={16} strokeWidth={1.5} />Edit profile</span>
              <span className="ul-btn"><Eye size={16} strokeWidth={1.5} />See as others do</span>
            </div>
            <Row icon={<Users strokeWidth={1.5} />} title="Friends" sub="Add people you go out with" end={<Chevron />} />
            <Row icon={<UsersRound strokeWidth={1.5} />} title="Crews" sub="Make one from your friends" end={<Chevron />} />
            <div className="bl-section"><h2>Nights out</h2><span>16</span><u>See all</u></div>
            <div className="bl-nights">
              {nights.map((img, i) => <img key={i} src={img} alt="" className={i < 3 ? undefined : 'bl-cut'} />)}
            </div>
            <div className="bl-section"><h2>Badges</h2></div>
          </div>
          <TabBar active="me" avatar={avatar} />
        </>
      )}
    </Screen>
  )
}
