import type { ReactNode } from 'react'
import { Stage, Phone, type Act } from '../kit'
import './base.css'

/** Every Blend'n screen: the app's dark phone, laid out in iPhone points (402 × 874). */
export function Screen<S extends object>({ initial, script, children, rest = { x: 200, y: 700 }, className = '' }: {
  initial: S
  /** Leave out for a still. */
  script?: (a: Act<S>) => Promise<void>
  children: (state: S) => ReactNode
  rest?: { x: number; y: number }
  className?: string
}) {
  return (
    <Stage<S>
      width={400}
      height={760}
      compact={{ below: 400, width: 358, height: 700 }}
      unframed
      initial={initial}
      poster={initial}
      script={script ?? (async () => {})}
      cursor={script ? { at: rest, style: 'touch' } : undefined}
      className={`bl ${className}`}
    >
      {(s, _rect, layout) => (
        <Phone width={layout === 'compact' ? 320 : 346} dark wallpaper="#0d0c0c">
          <div className="bl-screen">{children(s)}</div>
        </Phone>
      )}
    </Stage>
  )
}
