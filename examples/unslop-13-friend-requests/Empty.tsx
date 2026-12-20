import type { ReactNode } from 'react'
import './empty.css'

/** The app's empty state: an icon, a title, a few lines, left-aligned and anchored to the bottom, with the action under the thumb. */
export function Empty({ icon, title, lines, children }: { icon: ReactNode; title: string; lines: string[]; children?: ReactNode }) {
  return (
    <div className="bl-empty">
      <span className="bl-empty__icon">{icon}</span>
      <p className="bl-empty__title">{title}</p>
      <p className="bl-empty__body">{lines.join(' ')}</p>
      {children}
    </div>
  )
}
