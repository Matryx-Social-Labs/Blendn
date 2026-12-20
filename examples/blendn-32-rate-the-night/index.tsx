import { X } from 'lucide-react'
import type { Act } from '../../kit'
import { Screen } from '../../blendn-ui/Screen'
import { B, T, u } from '../blendn-29-venue/ui'
import thumb from './thumb.png'
import './rate.css'

// Blend'n, screen 32: rate the night. One tap on 4, then the screen is fresh again.
type S = { pick: number }

const script = async (a: Act<S>) => {
  await a.wait(1800)
  await a.click('r4')
  a.put({ pick: 4 })
  await a.wait(2000)
  a.put({ pick: 0 })
  await a.move({ x: 200, y: 700 })
  await a.wait(1400)
}

export default function Rate() {
  return (
    <Screen<S> initial={{ pick: 0 }} script={script} className="bl-rate">
      {(s) => (
        <>
          <B x={48} y={189} w={129} h={129} r={99} className="bx-round"><X size={22} strokeWidth={1.75} /></B>
          <B x={71} y={365} w={1043} h={321} r={20} className="bx-card bx-line" />
          <img src={thumb} alt="" className="br-thumb" style={{ left: u(101), top: u(443), width: u(166), height: u(165) }} />
          <T x={302} y={431} s={17} w={500}>Founders' Breakfast Club —</T>
          <T x={302} y={496} s={17} w={500}>Koramangala</T>
          <T x={302} y={564} s={14} c="#b3aead">Thu 19 Nov</T>
          <T x={302} y={629} s={14} c="#b3aead">Third Wave Coffee, Koramangala</T>

          <T x={71} y={819} s={28} w={700}>How was the night?</T>
          <T x={71} y={918} s={15} c="#b3aead">One tap. It helps whoever puts on the next one.</T>

          {[71, 285, 500, 715, 930].map((x, i) => (
            <B key={x} x={x} y={1013} w={184} h={165} r={16} target={`r${i + 1}`} className={`br-num bx-card bx-line ${s.pick === i + 1 ? 'br-num--on' : ''}`}>{i + 1}</B>
          ))}
          <T x={71} y={1230} s={13} c="#b3aead">Not great</T>
          <T x={1114} y={1230} s={13} c="#b3aead" a="right">Loved it</T>
          <T x={592} y={2377} s={16} w={700} a="center">Skip</T>
        </>
      )}
    </Screen>
  )
}
