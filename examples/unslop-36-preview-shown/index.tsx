import '../../blendn-ui/unslop.css'
import { Screen } from '../../blendn-ui/Screen'
import { Preview, script, type S } from '../unslop-35-preview-nickname/preview'

// Blend'n, "See as others do", opening on Shown. One story: switch view and switch back.
export default function PreviewShown() {
  return (
    <Screen<S> initial={{ shown: true }} script={script(true)} className="unslop bl-preview">
      {(s) => <Preview shown={s.shown} />}
    </Screen>
  )
}
