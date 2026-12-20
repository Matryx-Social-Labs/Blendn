import { Shuffle } from 'lucide-react'
import type { Act } from '../../kit'
import emblem from './emblem.png'
import './new.css'
import { Header } from '../../blendn-ui/chrome'
import { Screen } from '../../blendn-ui/Screen'

type S = { name: string }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  a.mark('name')
  await a.click('name')
  for (let i = 1; i <= 'Night Owls'.length; i++) {
    a.put({ name: 'Night Owls'.slice(0, i) })
    await a.wait(90)
  }
  await a.wait(1600)
  a.put({ name: '' })
  await a.move({ x: 200, y: 700 })
  await a.wait(1800)
}

export default function NewCrew() {
  return (
    <Screen<S> initial={{ name: '' }} script={script} className="bl-newcrew">
      {(s) => (
        <>
          <div className="bl-sheet">
            <span className="bl-grab" />
            <h1 className="bl-sheet__title">Make a crew</h1>
            <p className="bl-step"><b>1</b> of 2 • Name and friends</p>
          </div>
          <img className="bl-emblem" src={emblem} alt="" />
          <span className="bl-field" data-target="name">
            <span className="bl-field__value" data-empty={!s.name || undefined}>{s.name || 'Crew name'}</span>
            <span className="bl-field__count">{s.name.length}/32</span>
          </span>
          <p className="bl-shuffle"><Shuffle size={18} strokeWidth={1.75} /> Shuffle</p>
          <p className="bl-ask">FRIENDS TO ASK · 0 PICKED</p>
          <p className="bl-note">Add friends first — a crew is made from your friends.</p>
          <span className="bl-next">Next</span>
        </>
      )}
    </Screen>
  )
}
