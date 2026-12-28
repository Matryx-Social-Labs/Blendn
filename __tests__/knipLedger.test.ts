import { readFileSync } from 'fs'
import { join } from 'path'

/** Lowered when a leftover goes, never raised. At most, not exactly: two pull requests that each remove one may land together. */
const LEFTOVERS = 98

type Ledger = { suppressions: Record<string, Record<string, Record<string, { reason?: string }>>> }

const ledger: Ledger = JSON.parse(readFileSync(join(__dirname, '..', '.knip-suppressions.production.json'), 'utf8'))
const leftovers = Object.entries(ledger.suppressions).flatMap(([file, kinds]) =>
  Object.values(kinds).flatMap((names) => Object.entries(names).map(([name, { reason }]) => ({ leftover: `${file} ${name}`, reason })))
)

// knip fails on a new finding and on a line that no longer applies, but `--suppress-all` adds any line, and knip never asks for a reason.
describe('the list of leftovers', () => {
  it('says why for every line', () => {
    expect(leftovers.filter(({ reason }) => !reason?.trim()).map(({ leftover }) => leftover)).toEqual([])
  })

  it('only shrinks', () => {
    expect(leftovers.length).toBeLessThanOrEqual(LEFTOVERS)
  })
})
