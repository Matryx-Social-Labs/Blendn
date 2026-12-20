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
  // The screen starts on a half pixel, so the capture has a sliver of the frame on two sides: cut to the screen.
  const box = await page.locator('.ss-phone__screen').boundingBox()
  const k = 1206 / width
  execFileSync('python3', ['-I', '-c', 'import sys\nfrom PIL import Image\np,x,y=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])\nImage.open(p).crop((x,y,x+1206,y+2622)).save(p)', `shots/${id}.png`, String(Math.round((box.x % 1) * k)), String(Math.round((box.y % 1) * k))])
  console.log(id, errors.length ? errors.join('; ') : 'ok')
  await page.close()
}
await browser.close()
process.exit(0)
