/*
 * The email screens open over the landing, not in its place (Flow 1c, option C): both are transparent modals with no stack
 * animation of their own (the sheet rises by itself, components/onboarding/EmailSheet.tsx). A push would cover the landing.
 */
import { readFileSync } from 'fs'
import { join } from 'path'

const layout = readFileSync(join(__dirname, '../app/_layout.tsx'), 'utf8')
const screenOptions = (name: string) => {
  const at = layout.indexOf(`<Stack.Screen name="${name}"`)
  expect(at).toBeGreaterThan(-1)
  return layout.slice(at, layout.indexOf('/>', at))
}

it.each(['sign-in', 'forgot-password'])('%s is a transparent modal over the landing, with no animation of its own', (name) => {
  const options = screenOptions(name)
  expect(options).toMatch(/presentation: 'transparentModal'/)
  expect(options).toMatch(/animation: 'none'/)
  expect(options).toMatch(/contentStyle: \{ backgroundColor: 'transparent' \}/)
})
