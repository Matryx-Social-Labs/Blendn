import '../../blendn-ui/unslop.css'
import { MessageCircle } from 'lucide-react'
import { Header } from '../../blendn-ui/chrome'
import { Screen } from '../../blendn-ui/Screen'
import { Empty } from '../unslop-13-friend-requests/Empty'

export default function MessageRequests() {
  return (
    <Screen<object> initial={{}} className="unslop bl-blank">
      {() => (
        <>
          <Header title="Message requests" />
          <Empty icon={<MessageCircle size={32} strokeWidth={1.5} />} title="No message requests"
            lines={['Somebody you met who asks to message you', 'shows up here.']} />
        </>
      )}
    </Screen>
  )
}
