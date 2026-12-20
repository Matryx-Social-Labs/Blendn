import '../../blendn-ui/unslop.css'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { Thread, type Friend } from './thread'

// Blend'n, screen 33: a private thread. One tap: Add friend, then it resets.
type S = { friend: Friend }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('friend')
  a.put({ friend: 'busy' })
  await a.wait(900)
  a.put({ friend: 'sent' })
  await a.wait(1800)
  a.put({ friend: 'add' })
  await a.move({ x: 200, y: 700 })
  await a.wait(1400)
}

export default function ChatThread() {
  return (
    <Screen<S> initial={{ friend: 'add' }} script={script} className="unslop bl-thread">
      {(s) => <Thread friend={s.friend} />}
    </Screen>
  )
}
