import '../../blendn-ui/unslop.css'
import { Mail } from 'lucide-react'
import { Spinner, States, type Act } from '../../kit'
import lockup from './lockup-hero.png'
import './sign-in.css'
import map from './map.png'
import { MapPin } from 'lucide-react'
import { Screen } from '../../blendn-ui/Screen'

// Blend'n, screen 1: the signed-out landing (blendn/app/index.tsx).
// One story: a finger taps Google and the button works.
// Geometry is in the iPhone's own points (402 × 874), measured off the simulator.
// The loop ends with the attempt let go, as a cancelled Google sheet does.

type S = { busy: boolean }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  a.mark('google')
  await a.click('google')
  a.put({ busy: true })
  await a.wait(2400)
  a.put({ busy: false })
  await a.move({ x: 200, y: 700 })
  await a.wait(1800)
}

function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.5 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6C12.3 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z" />
      <path fill="#FBBC05" d="M10.4 28.8A14.5 14.5 0 0 1 9.5 24c0-1.7.3-3.3.8-4.8l-7.8-6A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.8-6z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.9l-7.8 6C6.5 42.6 14.6 48 24 48z" />
    </svg>
  )
}

export default function SignIn() {
  return (
    <Screen<S> initial={{ busy: false }} script={script} className="unslop bl-signin">
      {(s) => (
        <>
            {/* The product's own material: the venue on the dark city map. */}
            <div className="bl-scene">
              <img src={map} alt="" />
              <span className="bl-pin"><MapPin size={20} strokeWidth={1.75} /></span>
            </div>
            <div className="bl-brand">
              <img src={lockup} alt="Blend’n" className="bl-lockup" />
              <p className="bl-tagline">Same place. Same vibe.<br />Instant connections.</p>
            </div>
            <div className="bl-dock">
              <span className="bl-btn bl-btn--light bl-btn--google" data-target="google">
                <States
                  value={s.busy ? 'busy' : 'idle'}
                  states={{
                    idle: <span className="bl-label"><GoogleMark /> Continue with Google</span>,
                    busy: <span className="bl-label"><Spinner size={20} /></span>,
                  }}
                />
              </span>
              <span className="bl-btn bl-btn--light bl-btn--apple">
                <span aria-hidden>{'\uF8FF'}</span> Continue with Apple
              </span>
              <span className="bl-or">or</span>
              <span className="bl-btn bl-btn--line">
                <Mail size={20} strokeWidth={1.75} /> Continue with email
              </span>
              <p className="bl-legal">By continuing you agree to our <u>Terms</u> and <u>Privacy Policy</u>.</p>
            </div>
        </>
      )}
    </Screen>
  )
}
