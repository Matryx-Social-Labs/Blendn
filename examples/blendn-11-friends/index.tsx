import { QrCode, UserPlus } from 'lucide-react'
import type { Act } from '../../kit'
import { LinkCard, ShareButton } from './LinkCard'
import './empty-friends.css'
import { Header } from '../../blendn-ui/chrome'
import { Screen } from '../../blendn-ui/Screen'

type S = object

const script = async (a: Act<S>) => {
  await a.wait(1800)
  a.mark('share')
  await a.click('share')
  await a.wait(1400)
  await a.move({ x: 200, y: 700 })
  await a.wait(1800)
}

export default function Friends() {
  return (
    <Screen<S> initial={{}} script={script} className="bl-friends">
      {(s) => (
        <>
          <Header title="Friends" right={<span className="bl-circle" data-target="add"><UserPlus size={24} strokeWidth={1.5} /></span>} />
          <h1 className="bl-none">No friends yet</h1>
          <p className="bl-why">Nobody can find you by searching. Send your link to<br />the people you want here.</p>
          <LinkCard top={267} height={161} />
          <ShareButton top={452} />
          <p className="bl-qr"><QrCode size={20} strokeWidth={1.75} /> Show my QR code</p>
        </>
      )}
    </Screen>
  )
}
