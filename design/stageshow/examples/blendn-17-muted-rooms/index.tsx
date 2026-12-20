import { BellOff } from 'lucide-react'
import type { Act } from '../../kit'
import { Empty } from '../blendn-13-friend-requests/Empty'
import './muted.css'
import { Header } from '../../blendn-ui/chrome'
import { Screen } from '../../blendn-ui/Screen'

type S = object

const script = async (a: Act<S>) => {
  await a.wait(1800)
  a.mark('banter')
  await a.click('banter')
  await a.wait(1400)
  await a.move({ x: 200, y: 700 })
  await a.wait(1800)
}

export default function MutedRooms() {
  return (
    <Screen<S> initial={{}} script={script} className="bl-muted">
      {(s) => (
        <>
          <Header title="Muted rooms" />
          <Empty top={343} tone="violet" icon={<BellOff size={28} strokeWidth={1.5} />} title="No muted rooms"
            lines={['Mute a room from its info, or swipe a chat left', 'in the Banter. It lands here, so you can turn it', 'back on.']}>
            <span className="bl-go" data-target="banter">Go to the Banter</span>
          </Empty>
        </>
      )}
    </Screen>
  )
}
