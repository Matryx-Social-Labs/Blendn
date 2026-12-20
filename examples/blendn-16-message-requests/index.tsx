import { MessageCircle } from 'lucide-react'
import { Header } from '../../blendn-ui/chrome'
import { Screen } from '../../blendn-ui/Screen'
import { Empty } from '../blendn-13-friend-requests/Empty'

export default function MessageRequests() {
  return (
    <Screen<object> initial={{}}>
      {() => (
        <>
          <Header title="Message requests" />
          <Empty top={408} icon={<MessageCircle size={30} strokeWidth={1.6} />} title="No message requests"
            lines={['Somebody you met who asks to message you', 'shows up here.']} />
        </>
      )}
    </Screen>
  )
}
