// Small placement helpers. Coordinates are the screenshot as viewed at 1185 wide.
import type { CSSProperties, ReactNode } from 'react'
import './ui.css'

export const K = 1185 / 402
export const u = (v: number) => v / K

/** A line of text: x is its left edge (or right edge / centre), y its vertical middle. */
export function T({ x, y, s, w = 400, c, a, mono, className = '', style, children }: {
  x: number; y: number; s: number; w?: number; c?: string; a?: 'right' | 'center'; mono?: boolean
  className?: string; style?: CSSProperties; children: ReactNode
}) {
  const shift = a === 'right' ? '-100%' : a === 'center' ? '-50%' : '0'
  return (
    <span className={`bx-t ${mono ? 'bx-mono' : ''} ${className}`}
      style={{ left: u(x), top: u(y), fontSize: s, fontWeight: w, color: c, translate: `${shift} -50%`, ...style }}>
      {children}
    </span>
  )
}

/** An absolutely placed box. */
export function B({ x, y, w, h, r, className = '', style, target, children }: {
  x: number; y: number; w: number; h: number; r?: number; className?: string; style?: CSSProperties; target?: string; children?: ReactNode
}) {
  return (
    <span className={`bx ${className}`} data-target={target}
      style={{ left: u(x), top: u(y), width: u(w), height: u(h), borderRadius: r === undefined ? undefined : r, ...style }}>
      {children}
    </span>
  )
}

/** An icon centred on a point. */
export function I({ x, y, c, children }: { x: number; y: number; c?: string; children: ReactNode }) {
  return <span className="bx-i" style={{ left: u(x), top: u(y), color: c }}>{children}</span>
}
