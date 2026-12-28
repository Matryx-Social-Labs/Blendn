/*
 * The map still behind the landing and on the location step (mock-ups 01 and 26) is drawn from other people's data. Its
 * sources are named twice, in the notice beside the file and in the credit over it, and the two have to agree (D-087).
 */
import { readFileSync } from 'fs'
import { join } from 'path'

import { MAP_CREDITS, mapCreditLine, OWN_BUILDINGS_CREDITS } from '../lib/mapStyleEmber'

const read = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8')
const notice = () => read('assets/onboarding/map-still.NOTICE.md')
/** The sources the notice lists, each "- name: what it is. link". */
const named = () => [...notice().matchAll(/^- (.+?): /gm)].map((line) => line[1])

it('the still the app draws has its notice beside it', () => {
  expect(read('lib/onboardingAssets.ts')).toMatch(/MAP_STILL = require\('\.\.\/assets\/onboarding\/map-still\.webp'\)/)
  expect(notice()).toMatch(/^# map-still\.webp$/m)
})

it('the credit over it on both screens stays, and names every source the notice names, and no other', () => {
  expect(named().sort()).toEqual(mapCreditLine(false).split(' · ').sort())
  for (const screen of ['app/index.tsx', 'components/onboarding/PermissionIllustration.tsx'])
    expect(read(screen)).toMatch(/<MapCredit text=\{mapCreditLine\(false\)\} stays /)
})

it('each source has the link and the licence About › Map data gives it', () => {
  const credits = Object.values(MAP_CREDITS).filter((credit) => named().includes(credit.text))
  expect(credits).toHaveLength(3)
  for (const credit of credits) {
    expect(notice()).toContain(credit.href)
    if ('licence' in credit) expect(notice()).toContain(credit.licence)
  }
})

it('it is not credited to our building tiles, which it does not draw', () => {
  for (const credit of OWN_BUILDINGS_CREDITS.filter((c) => c !== MAP_CREDITS.openStreetMap)) expect(notice()).not.toContain(credit.text)
})
