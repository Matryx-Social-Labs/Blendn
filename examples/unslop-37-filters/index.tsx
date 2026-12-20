import '../../blendn-ui/unslop.css'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import '../unslop-29-venue/ui.css'
import map from './map.png'
import './filters.css'

// Blend'n, screen 37: the filter sheet. One tap: Tonight, then back to Any time.
type S = { when: string }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('when-Tonight')
  a.put({ when: 'Tonight' })
  await a.wait(1800)
  await a.click('when-Any time')
  a.put({ when: 'Any time' })
  await a.move({ x: 200, y: 700 })
  await a.wait(1400)
}

const WHAT = [
  'Arts & Culture', 'Business & Professional', 'Community', 'Food & Drink', 'IPL', 'Learning', 'Markets & Fairs',
  'Music', 'Networking', 'Nightlife', 'Outdoor', 'Social', 'Sports', 'Tech', 'Wellness',
]
const WHEN = ['Any time', 'Tonight', 'This weekend', 'This week']

export default function Filters() {
  return (
    <Screen<S> initial={{ when: 'Any time' }} script={script} className="unslop bl-filters">
      {(s) => (
        <>
          <img src={map} alt="" className="bf-map" />
          <div className="un-sheet bf-sheet">
            <span className="un-grab" />
            <div className="bf-head">
              <h2 className="un-h1">Filters</h2>
              <span className="un-meta" style={{ color: 'var(--text-3)' }}>Clear all</span>
            </div>
            <p className="bf-label"><span>What</span><span>Any</span></p>
            <div className="bf-chips">{WHAT.map((w) => <span key={w} className="bf-chip">{w}</span>)}</div>
            <p className="bf-label"><span>When</span></p>
            <div className="bf-chips">
              {WHEN.map((w) => <span key={w} data-target={`when-${w}`} className={`bf-chip ${s.when === w ? 'bf-chip--on' : ''}`}>{w}</span>)}
            </div>
            <p className="un-meta bf-empty">Nothing matches. Try another day or category.</p>
            <span className="un-btn bf-show">Show 0 events</span>
          </div>
        </>
      )}
    </Screen>
  )
}
