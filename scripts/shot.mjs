/**
 * Headless screenshot harness — lets the scene be SEEN during development.
 * Usage: node scripts/shot.mjs out.png [url] [actionScript]
 * actionScript (optional): JS evaluated in the page before the shot, e.g. clicks.
 */
import puppeteer from 'puppeteer-core'

const [, , out = 'shot.png', url = 'http://localhost:5173', action = ''] = process.argv

const browser = await puppeteer.launch({
  // macOS default; override for another machine or a different browser
  executablePath:
    process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--hide-scrollbars', '--window-size=1440,900', '--force-color-profile=srgb'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 })
await new Promise((r) => setTimeout(r, 4500))
if (action) {
  await page.evaluate(action)
  await new Promise((r) => setTimeout(r, 2500))
}
await page.screenshot({ path: out })
if (errors.length) console.log('PAGE ERRORS:\n' + errors.join('\n'))
else console.log('clean')
await browser.close()
