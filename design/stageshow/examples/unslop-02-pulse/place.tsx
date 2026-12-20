import type { CSSProperties, ReactNode } from 'react'
import './place.css'

// Placement for the screens measured off a 1185px-wide view of the screenshot (402pt wide).
export const u = (v: number) => v / 2.948

type Box = { x: number; y: number; w?: number; h?: number; r?: number; className?: string; style?: CSSProperties; target?: string; children?: ReactNode }

export function B({ x, y, w, h, r, className = '', style, target, children }: Box) {
  return (
    <div className={`bl-at ${className}`} data-target={target} style={{ left: u(x), top: u(y), width: w && u(w), height: h && u(h), borderRadius: r && u(r), ...style }}>
      {children}
    </div>
  )
}

/** A line of text: `x` its left edge, `y` its visual middle. */
export function T({ x, y, s, w = 400, c, style, className = '', children }: { x: number; y: number; s: number; w?: number; c?: string; style?: CSSProperties; className?: string; children: ReactNode }) {
  return (
    <span className={`bl-at bl-t ${className}`} style={{ left: u(x), top: u(y) - s * 0.7, fontSize: s, lineHeight: `${s * 1.4}px`, fontWeight: w, color: c, ...style }}>
      {children}
    </span>
  )
}
