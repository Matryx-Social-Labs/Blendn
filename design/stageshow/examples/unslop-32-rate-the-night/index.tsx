import '../../blendn-ui/unslop.css'
import { X } from 'lucide-react'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import '../unslop-29-venue/ui.css'
import thumb from './thumb.png'
import './rate.css'

// Blend'n, screen 32: rate the night. One tap on 4, then the screen is fresh again.
type S = { pick: number }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('r4')
  a.put({ pick: 4 })
  await a.wait(2000)
  a.put({ pick: 0 })
  await a.move({ x: 200, y: 700 })
  await a.wait(1400)
}

export default function Rate() {
  return (
    <Screen<S> initial={{ pick: 0 }} script={script} className="unslop bl-rate">
      {(s) => (
        <>
          <div className="un-header"><span className="un-icon"><X size={20} strokeWidth={1.5} /></span></div>
          <div className="br-event">
            <img src={thumb} alt="" className="br-thumb" />
            <div>
              <p className="un-strong">Founders' Breakfast Club —<br />Koramangala</p>
              <p className="un-meta">Thu 19 Nov</p>
              <p className="un-meta">Third Wave Coffee, Koramangala</p>
            </div>
          </div>

          <div className="br-ask">
            <h1 className="br-title">How was the night?</h1>
            <p className="un-meta">One tap. It helps whoever puts on the next one.</p>
            <div className="br-scale">
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} data-target={`r${n}`} className={`br-num ${s.pick === n ? 'br-num--on' : ''}`}>{n}</span>
              ))}
            </div>
            <div className="br-ends un-caption"><span>Not great</span><span>Loved it</span></div>
          </div>

          <span className="un-btn br-skip">Skip</span>
        </>
      )}
    </Screen>
  )
}
