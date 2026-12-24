/**
 * The onboarding frame at the accessibility sizes (FIX-ROUND-FINAL GO-01, audit A1/A32): the short line over the primary is
 * Satoshi meta in textSecondary (≥ 4.5:1 on ink), capped at meta's role cap, and nothing in the frame grows without a cap.
 * The lock note that once stood under the dock, uncapped, pushed the headline off the screen; mock-up 26 draws none.
 */
import { act, render, screen } from '@testing-library/react-native'
import { Dimensions, StyleSheet } from 'react-native'
import type { ReactTestRendererJSON } from 'react-test-renderer'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }) }))

/* eslint-disable import/first */
import { OnboardingScreen } from '../components/onboarding/OnboardingScreen'
import { COLOR, MAX_FONT_SCALE, TYPE } from '../lib/design/tokens'
/* eslint-enable import/first */

/** iOS AX XXXL (RCTAccessibilityManager.mm). */
const AX_XXXL = 3.571
const window = Dimensions.get('window')
const atScale = (fontScale: number) => act(async () => Dimensions.set({ window: { ...window, fontScale }, screen: { ...window, fontScale } }))
afterEach(() => atScale(2))

type Node = ReactTestRendererJSON
function uncapped(tree: Node | Node[] | null): string[] {
  const found: string[] = []
  const walk = (n: Node) => {
    if (n.type === 'Text') {
      if (!n.props.maxFontSizeMultiplier) found.push(JSON.stringify(n.children))
      return
    }
    ;(n.children ?? []).forEach((c) => typeof c === 'object' && walk(c))
  }
  ;(Array.isArray(tree) ? tree : tree ? [tree] : []).forEach(walk)
  return found
}

const NOTE = 'None picked yet'

it('sets the dock’s caption in capped meta, secondary grey, and caps everything else, at AX XXXL', async () => {
  await atScale(AX_XXXL)
  await render(
    <OnboardingScreen step="details" title="What are you into?" ctaLabel="Continue" onContinue={jest.fn()} secondaryLabel="Skip" onSecondary={jest.fn()} dockCaption={NOTE} />
  )
  const note = screen.getByText(NOTE)
  expect(note.props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE.meta)
  const style = StyleSheet.flatten(note.props.style)
  expect(style.fontFamily).toBe(TYPE.meta.fontFamily)
  expect(style.fontSize).toBe(TYPE.meta.fontSize)
  expect(style.color).toBe(COLOR.textSecondary)
  expect(uncapped(screen.toJSON())).toEqual([])
  expect(screen.getByTestId('onboarding-title')).toBeTruthy()
})
