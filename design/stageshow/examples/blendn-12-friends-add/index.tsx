import { QrCode } from 'lucide-react'
import type { Act } from '../../kit'
import { LinkCard, ShareButton } from '../blendn-11-friends/LinkCard'
import './add.css'
import { Header } from '../../blendn-ui/chrome'
import { Screen } from '../../blendn-ui/Screen'

type S = { qr: boolean }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  a.mark('qr')
  await a.click('qr')
  a.put({ qr: true })
  await a.wait(2000)
  await a.click('link')
  a.put({ qr: false })
  await a.move({ x: 200, y: 700 })
  await a.wait(1800)
}

export default function AddFriends() {
  return (
    <Screen<S> initial={{ qr: false }} script={script} className="bl-add">
      {(s) => (
        <>
          <Header title="Add friends" />
          <p className="bl-why">Nobody can find you by searching. Send your link, or<br />let them scan.</p>
          <LinkCard top={192} height={221}>
            {s.qr && <span className="bl-code"><QrCode size={128} strokeWidth={1.25} /></span>}
            <span className="bl-seg bl-seg--link" data-on={!s.qr || undefined} data-target="link">Link</span>
            <span className="bl-seg bl-seg--qr" data-on={s.qr || undefined} data-target="qr">QR code</span>
          </LinkCard>
          <ShareButton top={427} />
          <p className="bl-reset">Reset link</p>
        </>
      )}
    </Screen>
  )
}
