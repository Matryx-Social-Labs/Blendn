import type { ReactNode } from 'react'
import './empty.css'

/** The app's empty state: a disc with an icon, a title, a few centred lines. `top` is the disc's, in points. */
export function Empty({ top, icon, title, lines, tone, children }: { top: number; icon: ReactNode; title: string; lines: string[]; tone?: 'violet'; children?: ReactNode }) {
  return (
    <div className="bl-empty" style={{ top }}>
      <span className="bl-empty__disc" data-tone={tone}>{icon}</span>
      <p className="bl-empty__title">{title}</p>
      <p className="bl-empty__body">{lines.map((l) => <span key={l}>{l}</span>)}</p>
      {children}
    </div>
  )
}
