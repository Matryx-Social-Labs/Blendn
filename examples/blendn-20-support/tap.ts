import type { Act } from '../../kit'

export type Tap = { on: boolean }

/** One tap and back: the target turns on, then off again (tapped a second time when `again`). */
export const tap = (target: string, { again = false, hold = 2200 } = {}) => async (a: Act<Tap>) => {
  await a.wait(1800)
  await a.click(target)
  a.put({ on: true })
  await a.wait(hold)
  if (again) await a.click(target)
  a.put({ on: false })
  await a.move({ x: 200, y: 700 })
  await a.wait(1800)
}
