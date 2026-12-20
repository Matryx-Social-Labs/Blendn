import { Ban } from 'lucide-react'
import { Header } from '../../blendn-ui/chrome'
import { Screen } from '../../blendn-ui/Screen'
import { Empty } from '../blendn-13-friend-requests/Empty'

export default function BlockedUsers() {
  return (
    <Screen<object> initial={{}}>
      {() => (
        <>
          <Header title="Blocked" />
          <Empty top={126} icon={<Ban size={27} strokeWidth={1.6} />} title="Nobody blocked"
            lines={['Block someone from their profile or a chat.', 'They aren’t told, and you can unblock here any', 'time.']} />
        </>
      )}
    </Screen>
  )
}
