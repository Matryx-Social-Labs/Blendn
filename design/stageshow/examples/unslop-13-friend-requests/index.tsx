import '../../blendn-ui/unslop.css'
import { UserPlus } from 'lucide-react'
import { Header } from '../../blendn-ui/chrome'
import { Screen } from '../../blendn-ui/Screen'
import { Empty } from '../unslop-13-friend-requests/Empty'

export default function FriendRequests() {
  return (
    <Screen<object> initial={{}} className="unslop bl-blank">
      {() => (
        <>
          <Header title="Friend requests" />
          <Empty icon={<UserPlus size={32} strokeWidth={1.5} />} title="No friend requests"
            lines={['When somebody opens your link and asks to', 'be your friend, they’ll be here.']} />
        </>
      )}
    </Screen>
  )
}
