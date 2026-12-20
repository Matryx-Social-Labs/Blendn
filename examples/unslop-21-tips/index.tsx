import '../../blendn-ui/unslop.css'
import { Screen } from '../../blendn-ui/Screen'
import { Header } from '../../blendn-ui/chrome'
import './tips.css'

// The night in order. Every sentence is the app's own (blendn/lib/coachMarks.ts).
const groups = [
  { label: 'Before you go', tips: [
    { text: 'Hold an event to save, share or preview it.', where: 'The Pulse · when you first see an event' },
  ] },
  { label: 'At the door', tips: [
    { text: 'You’re at the venue. Tap the button, then hold to check in.', where: 'The center button · when you can first check in' },
    { text: 'Show this to the staff. They type the code and tap Redeemed. It works once, today.', where: 'An offer code · the first time you have one' },
  ] },
  { label: 'Inside', tips: [
    { text: 'People here can’t see your name or photo until you choose to show them. You decide, per event.', where: 'The Room · your first time in one' },
    { text: 'Everyone here is on tonight’s names until they reveal.', where: 'A Mix · the first one you open' },
  ] },
  { label: 'After', tips: [
    { text: 'Swipe a chat left to mute it.', where: 'The Banter · when you first have a chat to mute' },
  ] },
]

export default function Tips() {
  return (
    <Screen className="unslop bl-tips" initial={{}}>
      {() => (
        <>
          <Header title="Tips" />
          <div className="bl-tips-page">
            <p className="bl-tips-intro">Each tip shows once, the first time it applies. They’re all here to read again.</p>
            {groups.map((g) => (
              <section key={g.label}>
                <h2>{g.label}</h2>
                {g.tips.map((t) => (
                  <div key={t.where}>
                    <p>{t.text}</p>
                    <small>{t.where}</small>
                  </div>
                ))}
              </section>
            ))}
          </div>
        </>
      )}
    </Screen>
  )
}
