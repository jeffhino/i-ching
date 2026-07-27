/**
 * Hovering must not move the arrangement.
 *
 * The info strip names whatever is under the pointer, so its content changes on
 * every hover; the relations view measures that strip to know how much room it
 * has. When the strip's height depended on its content the two formed a loop —
 * hover, strip reflows by 4px, frame shrinks, every hexagram on screen slides.
 * It read as the whole UI jittering under the cursor.
 *
 * Needs the dev server running. Run: node scripts/hover-stability.mjs
 */
import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new', args: ['--hide-scrollbars', '--window-size=1440,900'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 4000))
await page.evaluate(() => { window.__select(0b011010); window.__focus(true) })
await new Promise((r) => setTimeout(r, 4000))

const seats = () => page.evaluate(() => [...document.querySelectorAll('.seat-label')]
  .map((e) => { const r = e.getBoundingClientRect(); return +(r.y).toFixed(1) }).sort((a, b) => a - b))

const a = await seats()
await page.evaluate(() => window.__app.getState().hover(20))
await new Promise((r) => setTimeout(r, 1200))
const b = await seats()
await page.evaluate(() => window.__app.getState().hover(null))
await new Promise((r) => setTimeout(r, 1200))
const c = await seats()

console.log('seat label y, no hover :', a.slice(0, 5).join(' '))
console.log('seat label y, hovering :', b.slice(0, 5).join(' '))
console.log('seat label y, released :', c.slice(0, 5).join(' '))
const shift = a.map((v, i) => Math.abs(v - b[i]))
// and nothing in the chrome may reflow either: the strip names whatever is
// under the pointer, so its fields swap content on every hover
const boxes = () => page.evaluate(() => {
  const out = []
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect()
    if (!r.width && !r.height) continue
    // the value inside a reserved field is absolutely positioned; it may change
    // width without moving anything, which is the whole point of reserving
    if (el.classList.contains('strip-value')) continue
    out.push({ k: el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : el.tagName,
               x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) })
  }
  return out
})
await page.evaluate(() => window.__app.getState().hover(null))
await new Promise((r) => setTimeout(r, 800))
const boxA = await boxes()
await page.evaluate(() => window.__app.getState().hover(20))
await new Promise((r) => setTimeout(r, 800))
const boxB = await boxes()
let reflow = []
if (boxA.length !== boxB.length) reflow.push(`element count ${boxA.length} -> ${boxB.length}`)
for (let i = 0; i < Math.min(boxA.length, boxB.length); i++) {
  const d = Math.max(Math.abs(boxA[i].w - boxB[i].w), Math.abs(boxA[i].h - boxB[i].h), Math.abs(boxA[i].x - boxB[i].x))
  if (d > 0.5) reflow.push(`${boxA[i].k} moved/resized ${d.toFixed(1)}px`)
}
console.log(reflow.length ? `chrome reflow on hover:\n  ${reflow.slice(0, 8).join('\n  ')}` : 'no chrome element reflows on hover')

const worst = Math.max(...shift)
console.log(`\nmax shift caused purely by hovering: ${worst.toFixed(1)}px across ${a.length} figures`)
const ok = worst < 0.5 && c.every((v, i) => Math.abs(v - a[i]) < 0.5) && reflow.length === 0
console.log(ok ? 'stable — hovering does not move the arrangement' : 'FAIL — hovering moves the arrangement')
await browser.close()
process.exit(ok ? 0 : 1)
