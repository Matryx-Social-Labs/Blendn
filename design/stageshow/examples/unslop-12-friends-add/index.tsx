import '../../blendn-ui/unslop.css'
import { QrCode } from 'lucide-react'
import type { Act } from '../../kit'
import { LinkCard, ShareButton } from '../unslop-11-friends/LinkCard'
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
    <Screen<S> initial={{ qr: false }} script={script} className="unslop bl-add">
      {(s) => (
        <>
          <Header title="Add friends" />
          <p className="unslop bl-why">Nobody can find you by searching. Send your link, or let them scan.</p>
          <LinkCard top={486} height={228}>
            {s.qr && <span className="unslop bl-code"><QrCode size={96} strokeWidth={1.25} /></span>}
            <span className="unslop bl-seg bl-seg--link" data-on={!s.qr || undefined} data-target="link">Link</span>
            <span className="unslop bl-seg bl-seg--qr" data-on={s.qr || undefined} data-target="qr">QR code</span>
          </LinkCard>
          <ShareButton top={730} />
          <p className="unslop bl-reset">Reset link</p>
        </>
      )}
    </Screen>
  )
}
