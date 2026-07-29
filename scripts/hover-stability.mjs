/**
 * Pointing at something must not move it, or anything else.
 *
 * This has been got wrong three times, each through a different door, and every
 * one of them reached the layout the same way: the info strip names whatever is
 * under the pointer, and the relations view measures the strip to know how much
 * room it has, so anything that changes the strip changes where every hexagram
 * sits. First the strip's height varied with its content. Then it swapped to a
 * verse variant when a moving line was marked, differing by half a pixel of text
 * metrics — enough, once rounded, to move the whole arrangement by a pixel and a
 * half.
 *
 * The first version of this check drove hover through the store, which fires
 * none of that: no pointer handler, no marked line, no variant switch. It
 * reported the scene stable while it visibly was not. So this hovers with a real
 * pointer over a real figure, and watches three things at once — the node
 * positions in the scene, the captions, and every box in the DOM.
 *
 * Needs the dev server running. Run: node scripts/hover-stability.mjs
 */
import puppeteer from 'puppeteer-core'

/** below this is sub-pixel settling, not movement */
const TOLERANCE = 0.3
/** world units per CSS pixel at the focus camera */
const UNIT = 0.0108

const browser = await puppeteer.launch({
  executablePath:
    process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--hide-scrollbars', '--window-size=1440,900'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 4000))
await page.evaluate(() => {
  window.__select(0b011010)
  window.__focus(true)
})

// park the pointer clear of everything and let the fly-in finish settling
await page.mouse.move(20, 500)
await new Promise((r) => setTimeout(r, 12000))

/** every caption, keyed by what it says, so a reordered DOM cannot fake a match */
const captions = () =>
  page.evaluate(() => {
    const m = {}
    for (const el of document.querySelectorAll('.seat-label')) {
      const r = el.getBoundingClientRect()
      m[el.innerText.replace(/\s+/g, ' ').trim()] = [+r.x.toFixed(2), +r.y.toFixed(2)]
    }
    return m
  })

/** where the nodes actually are in the scene */
const nodes = () => page.evaluate(() => window.__live.map((v) => [v.x, v.y, v.z]))

/*
 * The strip's own contents are meant to change — hovering a change previews
 * that transition's verse, which is the point of the bar. What must not change
 * is the strip's own box, because that is what the arrangement is measured
 * against, and the chrome around it. Everything outside the strip must also
 * stay mounted and put.
 */
const boxes = () =>
  page.evaluate(() => {
    const frame = {}
    for (const sel of ['.infostrip', '.rail', '.topbar']) {
      const r = document.querySelector(sel)?.getBoundingClientRect()
      if (r) frame[sel] = [+r.x.toFixed(1), +r.y.toFixed(1), +r.width.toFixed(1), +r.height.toFixed(1)]
    }
    /*
     * The chrome the reader can point at. Not a sweep of every element: the
     * labels floating over the scene live in wrappers of their own that move
     * with the scene by design, and the scene is checked directly above, so a
     * blanket sweep only reports that twice and buries the real signal.
     */
    const outside = []
    for (const el of document.querySelectorAll(
      '.rail-item, .wordmark, .topbar-right > *, .studybtn, .study-panel, .cast-panel',
    )) {
      const r = el.getBoundingClientRect()
      if (!r.width && !r.height) continue
      const name = typeof el.className === 'string' ? el.className.split(' ')[0] : el.tagName
      outside.push([name, +r.x.toFixed(1), +r.y.toFixed(1), +r.width.toFixed(1), +r.height.toFixed(1)])
    }
    return { frame, outside }
  })

const before = { cap: await captions(), node: await nodes(), box: await boxes() }

// hover a figure with a real pointer: just above its caption
const at = await page.evaluate(() => {
  const r = document.querySelector('.seat-label').getBoundingClientRect()
  return { x: r.x + r.width / 2, y: r.y - 40 }
})
await page.mouse.move(at.x, at.y)
await new Promise((r) => setTimeout(r, 900))

const hovered = await page.evaluate(() => window.__app.getState().hovered)
const after = { cap: await captions(), node: await nodes(), box: await boxes() }

const problems = []
if (hovered === null)
  problems.push('the pointer never actually hovered a hexagram, so this check proved nothing')

let capWorst = 0
for (const [text, xy] of Object.entries(before.cap)) {
  const now = after.cap[text]
  if (!now) {
    problems.push(`caption disappeared on hover: ${text}`)
    continue
  }
  capWorst = Math.max(capWorst, Math.abs(now[0] - xy[0]), Math.abs(now[1] - xy[1]))
}
if (capWorst > TOLERANCE) problems.push(`captions moved ${capWorst.toFixed(2)}px`)

const nodeWorst =
  before.node.reduce((w, v, i) => Math.max(w, ...v.map((x, k) => Math.abs(x - after.node[i][k]))), 0) /
  UNIT
if (nodeWorst > TOLERANCE) problems.push(`nodes moved ${nodeWorst.toFixed(2)}px in the scene`)

let boxWorst = 0
for (const [sel, box] of Object.entries(before.box.frame)) {
  const now = after.box.frame[sel]
  if (!now) {
    problems.push(`${sel} disappeared on hover`)
    continue
  }
  const d = Math.max(...box.map((v, k) => Math.abs(v - now[k])))
  boxWorst = Math.max(boxWorst, d)
  // the strip's box is what the arrangement is measured against
  if (d > 0.6) problems.push(`${sel} moved or resized ${d.toFixed(1)}px — this reaches the layout`)
}
if (before.box.outside.length !== after.box.outside.length)
  problems.push(
    `chrome elements mounted or unmounted: ${before.box.outside.length} -> ${after.box.outside.length}`,
  )
for (let i = 0; i < Math.min(before.box.outside.length, after.box.outside.length); i++) {
  for (let k = 1; k < 5; k++) {
    const d = Math.abs(before.box.outside[i][k] - after.box.outside[i][k])
    boxWorst = Math.max(boxWorst, d)
    if (d > 0.6) problems.push(`${before.box.outside[i][0]} moved or resized ${d.toFixed(1)}px`)
  }
}

console.log(`hovered hexagram ${hovered} with a real pointer`)
console.log(`  captions moved    ${capWorst.toFixed(2)}px`)
console.log(`  scene nodes moved ${nodeWorst.toFixed(2)}px`)
console.log(`  worst DOM box     ${boxWorst.toFixed(1)}px`)
console.log(
  problems.length ? `FAIL\n  ${problems.join('\n  ')}` : 'stable — pointing at a hexagram moves nothing',
)
await browser.close()
process.exit(problems.length ? 1 : 0)
