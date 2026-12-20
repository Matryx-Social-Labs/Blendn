import { Check, Copy, ExternalLink, FileText, Flag, Lock, MapPin, Scale } from 'lucide-react'
import type { Act } from '../../kit'
import monogram from '../../blendn-ui/monogram.png'
import './about.css'
import { Header } from '../../blendn-ui/chrome'
import { Screen } from '../../blendn-ui/Screen'

type S = { copied: boolean }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  a.mark('copy')
  await a.click('copy')
  a.put({ copied: true })
  await a.wait(1600)
  a.put({ copied: false })
  await a.move({ x: 200, y: 700 })
  await a.wait(1800)
}

export default function About() {
  return (
    <Screen<S> initial={{ copied: false }} script={script} className="bl-about">
      {(s) => (
        <>
          <Header title="About Blend’n" />
          <span className="bl-mark"><img src={monogram} alt="" /></span>
          <h1 className="bl-name">Blend’n</h1>
          <span className="bl-version" data-target="copy">
            <span className="bl-version__label">VERSION</span>
            <b>1.0.0 (1)</b>
            {s.copied ? <Check size={16} strokeWidth={1.75} /> : <Copy size={16} strokeWidth={1.5} />}
          </span>
          <div className="bl-list bl-list--legal">
            {([[FileText, 'Terms of Service'], [Lock, 'Privacy Policy'], [Flag, 'Community guidelines']] as const).map(([Icon, label]) => (
              <div className="bl-row" key={label}>
                <Icon className="bl-row__icon" size={20} strokeWidth={1.5} />
                <span>{label}</span>
                <ExternalLink className="bl-row__out" size={16} strokeWidth={1.5} />
              </div>
            ))}
            <div className="bl-row bl-row--tall">
              <Scale className="bl-row__icon" size={20} strokeWidth={1.5} />
              <span>Grievances</span>
              <small>Grievance officer: Likhith Gowda · Matryx<br />Social Labs Private Limited, No 12, 11th<br />Cross, near Kittur Rani Chennamma<br />Road, Bendre Nagar, Banashankari 2nd<br />Stage, Bengaluru 560070</small>
              <ExternalLink className="bl-row__out" size={16} strokeWidth={1.5} />
            </div>
          </div>
          <p className="bl-group">MAP DATA</p>
          <div className="bl-list bl-list--map">
            <div className="bl-row bl-row--two">
              <MapPin className="bl-row__icon" size={20} strokeWidth={1.5} />
              <span>© OpenStreetMap contributors<br />(ODbL)</span>
              <ExternalLink className="bl-row__out" size={16} strokeWidth={1.5} />
            </div>
            <div className="bl-row">
              <MapPin className="bl-row__icon" size={20} strokeWidth={1.5} />
              <span>OpenFreeMap</span>
              <ExternalLink className="bl-row__out" size={16} strokeWidth={1.5} />
            </div>
          </div>
        </>
      )}
    </Screen>
  )
}
