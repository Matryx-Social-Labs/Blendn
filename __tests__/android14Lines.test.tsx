/*
 * Android 14+ at 2.0 (01b item 30, SCRUM-1109): a heading's line is as many times its letters as its design says, so y, g and p
 * keep their foot. These are the titles whose letters stop at a lower cap than their role's (the line does not stop with them:
 * React Native caps the letters alone), or that draw a line of their own.
 */
import { render, screen } from '@testing-library/react-native'
import React from 'react'
import { Dimensions, Platform, StyleSheet } from 'react-native'

import { BanterHeader } from '../components/banter/BanterParts'
import { LensBlocks } from '../components/ds/LensBlocks'
import { TopBar } from '../components/ds/TopBar'
import { ProfileHeroStage } from '../components/profile/ProfileHeroStage'
import { androidSpToDp } from '../lib/design/androidFontScale'
import { SIZE, TYPE } from '../lib/design/tokens'

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default)
jest.mock('../components/ds/Orbs', () => ({ Orbs: () => null }))

const SCALE = 2
const was = { OS: Platform.OS, Version: Platform.Version, window: Dimensions.get('window') }
const phone = (OS: string, Version: unknown, window: typeof was.window) => {
  Object.defineProperty(Platform, 'OS', { value: OS, configurable: true })
  Object.defineProperty(Platform, 'Version', { value: Version, configurable: true })
  Dimensions.set({ window, screen: window })
}
beforeEach(() => phone('android', 34, { ...was.window, fontScale: SCALE }))
afterAll(() => phone(was.OS, was.Version, was.window))

/** What the phone draws, in dp: the letters stop at their cap, the line does not. */
const drawn = (node: ReturnType<typeof screen.getByText>) => {
  const { fontSize, lineHeight } = StyleSheet.flatten(node.props.style)
  return { letters: Math.min(androidSpToDp(fontSize, SCALE), fontSize * node.props.maxFontSizeMultiplier), line: androidSpToDp(lineHeight, SCALE) }
}
const proportion = ({ letters, line }: ReturnType<typeof drawn>) => line / letters
const role = (name: 'heading' | 'display') => TYPE[name].lineHeight / TYPE[name].fontSize

it('the top bar’s title, held at 1.3×: the line its circle is set level with', async () => {
  await render(<TopBar title="Notify me" onBack={jest.fn()} />)
  const title = drawn(screen.getByRole('header', { name: 'Notify me' }))
  expect(proportion(title)).toBeCloseTo(role('heading'))
  expect(title.line).toBeCloseTo(TYPE.heading.lineHeight * 1.3)
})

it('the Banter title: its line fills the 48 dp circle row, never more', async () => {
  await render(<BanterHeader bell={null} searching={false} onSearch={jest.fn()} canMarkAll={false} onMarkAll={jest.fn()} />)
  const title = drawn(screen.getByRole('header', { name: 'Banter' }))
  expect(proportion(title)).toBeCloseTo(role('display'))
  expect(title.line).toBeCloseTo(SIZE.circleButtonAndroid)
})

it('the profile’s name, and its age in mono on the same line: the later span sets the line, so both ask for the same one', async () => {
  await render(<ProfileHeroStage testID="hero" width={390} photos={[]} name="Priya" age={26} seed="Quiet Heron" />)
  const name = drawn(screen.getByRole('header', { name: 'Priya, 26' }))
  expect(proportion(name)).toBeCloseTo(role('display'))
  expect(drawn(screen.getByText('26')).line).toBe(name.line)
})

it.each([
  ['the page', false, 27 / 20],
  ['the sheet', true, 24 / 18],
])('tonight’s question on %s, which draws the board’s own line', async (_, compact, board) => {
  await render(<LensBlocks lead={[]} tonight={null} common={undefined} ask="What are you trying?" onAsk={jest.fn()} compact={compact} testID="l" />)
  expect(proportion(drawn(screen.getByText('What are you trying?')))).toBeCloseTo(board)
})

it('tonight’s answer, the same', async () => {
  await render(<LensBlocks lead={[]} tonight={{ question: 'What are you trying?', answer: 'Anything spicy' }} common={undefined} testID="l" />)
  expect(proportion(drawn(screen.getByText('Anything spicy')))).toBeCloseTo(27 / 20)
})
