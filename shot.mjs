// node shot.mjs <example-id> ... : writes shots/<id>.png, the phone screen alone at 1206 × 2622.
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
mkdirSync('shots', { recursive: true })
const browser = await chromium.launch({ executablePath: CHROME })
for (const id of process.argv.slice(2)) {
  const url = `http://127.0.0.1:5199/preview.html?capture=${id}`
  const probe = await browser.newPage({ viewport: { width: 500, height: 900 }, reducedMotion: 'reduce' })
  await probe.goto(url)
  const width = (await probe.locator('.ss-phone__screen').boundingBox()).width
  await probe.close()
  const page = await browser.newPage({ viewport: { width: 500, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 1206 / width })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.addStyleTag({ content: '.ss-phone__window,.ss-phone__screen{border-radius:0!important;clip-path:none!important;mask:none!important;-webkit-mask:none!important;z-index:50!important;position:relative}.ss-phone__bands,.ss-phone__photo{display:none!important}' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
  await page.locator('.ss-phone__screen').screenshot({ path: `shots/${id}.png` })
  execFileSync('sips', ['-z', '2622', '1206', `shots/${id}.png`], { stdio: 'ignore' })
  console.log(id, errors.length ? errors.join('; ') : 'ok')
  await page.close()
}
await browser.close()
