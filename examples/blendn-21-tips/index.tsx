import { Screen } from '../../blendn-ui/Screen'
import { Header } from '../../blendn-ui/chrome'
import './tips.css'

const groups = [
  { label: 'Before you go', top: 190.5, card: 216, height: 78, tips: [
    { lines: ['Hold an event to save, share or preview it.'], where: 'The Pulse • when you first see an event' },
  ] },
  { label: 'At the door', top: 318.5, card: 344, height: 204, tips: [
    { lines: ['You’re at the venue. Tap the button, then', 'hold to check in.'], where: 'The center button • when you can first check in' },
    { lines: ['Show this to the staff. They type the code', 'and tap Redeemed. It works once, today.'], where: 'An offer code • the first time you have one' },
  ] },
  { label: 'Inside', top: 573, card: 598.5, height: 228, tips: [
    { lines: ['People here can’t see your name or photo', 'until you choose to show them. You', 'decide, per event.'], where: 'The Room • your first time in one' },
    { lines: ['Everyone here is on tonight’s names until', 'they reveal.'], where: 'A Mix • the first one you open' },
  ] },
]

export default function Tips() {
  return (
    <Screen className="bl-tips" initial={{}}>
      {() => (
        <>
          <Header title="Tips" />
          <p className="bl-tips-intro">Each tip shows once, the first time it applies. They’re all<br />here to read again.</p>
          {groups.map((g) => (
            <div key={g.label}>
              <p className="bl-tips-label" style={{ top: g.top }}>{g.label}</p>
              <div className="bl-tips-card" style={{ top: g.card, height: g.height }}>
                {g.tips.map((t) => (
                  <div key={t.where}>
                    <p>{t.lines.map((l) => <span key={l}>{l}</span>)}</p>
                    <small>{t.where.split('•')[0]}<i>•</i>{t.where.split('•')[1]}</small>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <p className="bl-tips-label" style={{ top: 851 }}>After</p>
        </>
      )}
    </Screen>
  )
}
