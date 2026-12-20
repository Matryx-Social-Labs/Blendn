import '../../blendn-ui/unslop.css'
import { Screen } from '../../blendn-ui/Screen'
import { Preview, script, type S } from './preview'

// Blend'n, "See as others do", opening on Nickname. One story: switch view and switch back.
export default function PreviewNickname() {
  return (
    <Screen<S> initial={{ shown: false }} script={script(false)} className="unslop bl-preview">
      {(s) => <Preview shown={s.shown} />}
    </Screen>
  )
}
