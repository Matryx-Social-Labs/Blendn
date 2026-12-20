import '../../blendn-ui/unslop.css'
import { Users } from 'lucide-react'
import type { Act } from '../../kit'
import { Empty } from '../unslop-13-friend-requests/Empty'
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
    <Screen<S> initial={{}} script={script} className="unslop bl-blank">
      {(s) => (
        <>
          <Header title="Crews" />
          <Empty icon={<Users size={32} strokeWidth={1.5} />} title="Go out together. Meet other crews"
            lines={['Make a crew from your friends. When two of', 'you are at the same night, the Room shows', 'you as one.']}>
            <span className="unslop bl-primary" data-target="make">Make a crew</span>
          </Empty>
        </>
      )}
    </Screen>
  )
}
