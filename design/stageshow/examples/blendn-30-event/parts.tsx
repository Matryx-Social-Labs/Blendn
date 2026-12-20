// The event page's header buttons and bottom bar, shared with screen 31.
import { Bookmark, ChevronLeft, Ellipsis, Share, Star } from 'lucide-react'
import type { Act } from '../../kit'
import { B, I, T, u } from '../blendn-29-venue/ui'
import './event.css'

export type S = { saved: boolean }

export const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('save')
  a.put({ saved: true })
  await a.wait(1800)
  await a.click('save')
  a.put({ saved: false })
  await a.move({ x: 200, y: 700 })
  await a.wait(1400)
}

export function Actions({ saved }: S) {
  return (
    <>
      <B x={48} y={189} w={129} h={129} r={99} className="be-glass" target="back"><ChevronLeft size={22} strokeWidth={1.75} /></B>
      <B x={582} y={189} w={249} h={129} r={99} className="be-glass" target="save" />
      <I x={643} y={253}><Bookmark size={18} strokeWidth={1.75} fill={saved ? '#fff' : 'none'} /></I>
      <T x={690} y={255} s={15} w={700}>{saved ? 'Saved' : 'Save'}</T>
      <B x={855} y={189} w={129} h={129} r={99} className="be-glass"><Share size={21} strokeWidth={1.75} /></B>
      <B x={1008} y={189} w={130} h={129} r={99} className="be-glass"><Ellipsis size={24} strokeWidth={2.25} /></B>
    </>
  )
}

export function Bar() {
  return (
    <>
      <span className="be-bar" style={{ top: u(2286) }} />
      <T x={71} y={2374} s={17} w={700}>Ended</T>
      <T x={71} y={2434} s={13} c="#b3aead">Thu 19 Nov · 8:30 AM</T>
      <B x={623} y={2322} w={515} h={154} r={99} className="bx-fill" />
      <I x={714} y={2399}><Star size={18} strokeWidth={1.75} /></I>
      <T x={765} y={2401} s={16} w={700}>Rate the night</T>
    </>
  )
}
