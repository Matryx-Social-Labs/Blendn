// "See as others do": the Me screen dimmed behind a sheet with two views. Screens 35 and 36.
import { ChevronRight, Eye, EyeOff, Images, Pencil, Settings, UserPlus, Users } from 'lucide-react'
import type { Act } from '../../kit'
import '../unslop-29-venue/ui.css'
import me from '../unslop-36-preview-shown/me.png'
import horse from './horse.png'
import night0 from './night0.png'
import night1 from './night1.png'
import night2 from './night2.png'
import './preview.css'

export type S = { shown: boolean }

export const script = (start: boolean) => async (a: Act<S>) => {
  await a.wait(1800)
  await a.click(start ? 'nickname' : 'shown')
  a.put({ shown: !start })
  await a.wait(2400)
  await a.click(start ? 'shown' : 'nickname')
  a.put({ shown: start })
  await a.move({ x: 200, y: 700 })
  await a.wait(1400)
}

const Row = ({ title, sub }: { title: string; sub: string }) => (
  <div>
    <Users size={20} strokeWidth={1.5} />
    <div>
      <p className="un-strong">{title}</p>
      <p className="un-meta">{sub}</p>
    </div>
    <span className="un-spacer" />
    <ChevronRight size={18} strokeWidth={1.5} />
  </div>
)

function Behind() {
  return (
    <>
      <div className="un-header">
        <span className="un-spacer" />
        <span className="un-icon"><UserPlus size={20} strokeWidth={1.5} /></span>
        <span className="un-icon"><Settings size={20} strokeWidth={1.5} /></span>
      </div>
      <div className="bp-me">
        <div className="bp-id">
          <div className="bp-face"><img src={me} alt="" /><span><Images size={14} strokeWidth={1.5} /></span></div>
          <div>
            <p className="un-h2">Hemanth, 28</p>
            <p className="un-meta">Bengaluru · Joined Feb 2026</p>
          </div>
        </div>
        <div className="bp-actions">
          <span className="un-btn un-btn--line"><Pencil size={18} strokeWidth={1.5} /> Edit profile</span>
          <span className="un-btn un-btn--line"><Eye size={18} strokeWidth={1.5} /> See as others do</span>
        </div>
        <div className="bp-list">
          <Row title="Friends" sub="Add people you go out with" />
          <Row title="Crews" sub="Make one from your friends" />
        </div>
        <div className="bp-nights">
          <span className="un-h2">Nights out</span>
          <span className="un-caption">16</span>
          <span className="un-caption">See all</span>
        </div>
        <div className="bp-thumbs">
          {[night0, night1, night2].map((src) => <img key={src} src={src} alt="" />)}
        </div>
      </div>
    </>
  )
}

const TAGS = [
  'Supper clubs', 'Talks', 'Film screenings', 'Comedy', 'Live gigs', 'Art fairs', 'Founders',
  'Product launches', 'Exhibitions', 'Demo days', 'Hackathons', 'Conferences', 'Coffee', 'Meetups',
]

export function Preview({ shown }: S) {
  return (
    <>
      <Behind />
      <span className="un-scrim" />
      <div className="un-sheet bp-sheet" data-shown={shown || undefined}>
        <span className="un-grab" />
        <h2 className="un-h2">See as others do</h2>
        <div className="bp-seg">
          <i data-shown={shown || undefined} />
          <span data-target="nickname" data-on={!shown || undefined}>Nickname</span>
          <span data-target="shown" data-on={shown || undefined}>Shown</span>
        </div>

        {shown ? (
          <>
            <div className="bp-who">
              <img src={me} alt="" />
              <div>
                <p className="un-h2">Hemanth</p>
                <p className="un-meta">Shown to you · 28</p>
              </div>
            </div>
            <p className="un-caption bp-label">About</p>
            <p className="bp-about">AI engineer building LLM-powered products, with a frontend craftsman's eye. Co-founder of Unbothered Studio (Awwwards, CSS Design Awards). Shipped Comet Currency and Blend'n. Always up for talking agents, React Native and good design.</p>
            <p className="un-caption bp-label">Interests</p>
            <div className="bp-tags">{TAGS.map((t) => <span key={t}>{t}</span>)}</div>
            <p className="un-caption bp-label">Work</p>
            <p className="bp-about">AI Engineer at Redica Systems</p>
            <div className="un-note">
              <Eye size={20} strokeWidth={1.5} />
              <p className="un-meta">People you show yourself to see this. Each room also adds what you answer there.</p>
            </div>
          </>
        ) : (
          <>
            <div className="bp-who">
              <img src={horse} alt="" />
              <div>
                <p className="un-h2">Burning Wave</p>
                <p className="un-meta">Nickname only</p>
              </div>
            </div>
            <div className="un-note">
              <EyeOff size={20} strokeWidth={1.5} />
              <p className="un-meta">People in a room see this until you show who you are, plus what you answer and have in common there. This name is from your last room; each room gives you its own.</p>
            </div>
          </>
        )}
      </div>
    </>
  )
}
