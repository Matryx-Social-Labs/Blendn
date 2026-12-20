import '../../blendn-ui/unslop.css'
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
    <Screen<S> initial={{ name: '' }} script={script} className="unslop bl-newcrew">
      {(s) => (
        <>
          <div className="unslop bl-sheet">
            <span className="unslop bl-grab" />
            <h1 className="unslop bl-sheet__title">Make a crew</h1>
            <p className="unslop bl-step"><b>1</b> of 2 • Name and friends</p>
          </div>
          <img className="unslop bl-emblem" src={emblem} alt="" />
          <span className="unslop bl-field" data-target="name">
            <span className="unslop bl-field__value" data-empty={!s.name || undefined}>{s.name || 'Crew name'}</span>
            <span className="unslop bl-field__count">{s.name.length}/32</span>
          </span>
          <p className="unslop bl-shuffle"><Shuffle size={20} strokeWidth={1.5} /> Shuffle</p>
          <p className="unslop bl-ask">Friends to ask · 0 picked</p>
          <p className="unslop bl-note">Add friends first — a crew is made from your friends.</p>
          <span className="unslop bl-next">Next</span>
        </>
      )}
    </Screen>
  )
}
