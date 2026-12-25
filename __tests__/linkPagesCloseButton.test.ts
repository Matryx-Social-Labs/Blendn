/**
 * The two pages a link opens (a friend's, a crew's) hand-rolled their close button 6 pt lower and 8 pt further out than every
 * other screen's. They use the shared bar now, and only one of the bar and the page may pad for the status bar.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

it.each(['f', 'c'])('app/%s/[token]: the close is the shared TopBar, which alone pads for the status bar', (route) => {
  const source = readFileSync(join(__dirname, `../app/${route}/[token].tsx`), 'utf8')
  expect(source).toMatch(/<TopBar close onBack=\{close\}/)
  expect(source).not.toContain('icon="x"')
  expect(source).not.toMatch(/edges=\{\[[^\]]*'top'/)
})
