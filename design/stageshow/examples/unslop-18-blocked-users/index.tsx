import '../../blendn-ui/unslop.css'
import { Ban } from 'lucide-react'
import { Header } from '../../blendn-ui/chrome'
import { Screen } from '../../blendn-ui/Screen'
import { Empty } from '../unslop-13-friend-requests/Empty'

export default function BlockedUsers() {
  return (
    <Screen<object> initial={{}} className="unslop bl-blank">
      {() => (
        <>
          <Header title="Blocked" />
          <Empty icon={<Ban size={32} strokeWidth={1.5} />} title="Nobody blocked"
            lines={['Block someone from their profile or a chat.', 'They aren’t told, and you can unblock here any', 'time.']} />
        </>
      )}
    </Screen>
  )
}
