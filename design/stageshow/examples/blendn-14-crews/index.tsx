import { Users } from 'lucide-react'
import type { Act } from '../../kit'
import { Empty } from '../blendn-13-friend-requests/Empty'
import './crews.css'
import { Header } from '../../blendn-ui/chrome'
import { Screen } from '../../blendn-ui/Screen'

type S = object

const script = async (a: Act<S>) => {
  await a.wait(1800)
  a.mark('make')
  await a.click('make')
  await a.wait(1400)
  await a.move({ x: 200, y: 700 })
  await a.wait(1800)
}

export default function Crews() {
  return (
    <Screen<S> initial={{}} script={script} className="bl-crews">
      {(s) => (
        <>
          <Header title="Crews" />
          <Empty top={126} icon={<Users size={28} strokeWidth={1.5} />} title="Go out together. Meet other crews."
            lines={['Make a crew from your friends. When two of', 'you are at the same night, the Room shows', 'you as one.']}>
            <span className="bl-primary bl-make" data-target="make">Make a crew</span>
          </Empty>
        </>
      )}
    </Screen>
  )
}
