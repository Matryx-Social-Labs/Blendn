import '../../blendn-ui/unslop.css'
import { CircleHelp, Copy, ExternalLink, Mail, Smartphone, User } from 'lucide-react'
import { Screen } from '../../blendn-ui/Screen'
import { Header } from '../../blendn-ui/chrome'
import { tap, type Tap } from './tap'
import './support.css'

const chips = ['My account', 'A person or a room', 'Something broke', 'Something else']

const Apple = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 6.5c-1-.6-2.2-1-3.4-.8C5.800 6 4 8.3 4 11.400c0 4.3 2.900 9.100 5.200 9.100 1.100 0 1.700-.7 2.800-.7s1.700.7 2.800.7c2.300 0 5.200-4.8 5.200-9.100 0-3.100-1.800-5.4-4.6-5.700-1.200-.2-2.400.2-3.4.8zM12 6.500c0-2 1.2-3.5 3-4" />
  </svg>
)

export default function Support() {
  return (
    <Screen<Tap> initial={{ on: false }} script={tap('broke')} className="unslop bl-sup">
      {(s) => (
        <>
          <Header title="Contact support" />
          <div className="bl-sup-page">
            <h2 className="bl-sup-q">What is it about?</h2>
            <div className="bl-sup-chips">
              {chips.map((label) => (
                <span key={label} className="bl-sup-chip" data-target={label === 'Something broke' ? 'broke' : undefined} data-on={(s.on && label === 'Something broke') || undefined}>{label}</span>
              ))}
            </div>
            <p className="bl-sup-help">It becomes the subject line, so the right person reads it first. Safety comes first in the queue.</p>
            <p className="bl-sup-label">Your email includes these</p>
            <div className="bl-sup-card">
              <div><Smartphone size={20} strokeWidth={1.5} /><span>App</span><b>1.0.0 (1)</b></div>
              <div><Apple /><span>iOS</span><b>26.5</b></div>
              <div><User size={20} strokeWidth={1.5} /><span>Account ID</span><b>cmlt…z6dj</b></div>
            </div>
            <div className="bl-sup-foot">
              <div className="bl-primary"><Mail size={20} strokeWidth={1.75} />Email support</div>
              <p className="bl-sup-mail">support@blendn.app <Copy size={16} strokeWidth={1.5} /></p>
              <div className="bl-sup-center">
                <CircleHelp size={20} strokeWidth={1.5} />
                <p><span>Help center</span><small>Answers to the common questions</small></p>
                <ExternalLink size={16} strokeWidth={1.5} />
              </div>
              <p className="bl-sup-note">Nothing is sent until you press Send in your mail app.</p>
            </div>
          </div>
        </>
      )}
    </Screen>
  )
}
