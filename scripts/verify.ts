/** Data-layer invariants. Run: npx tsx scripts/verify.ts */
import { HEXAGRAMS, BY_KW } from '../src/data/hexagrams'
import { inverse, complement, nuclear, yangCount } from '../src/data/relations'
import { SOVEREIGN, HOUSES, houseOf, analyzeLine, rulingLines, structureOf, MOON_PHASES, LUMINARIES } from '../src/data/structure'
import { focusLayout, METRICS, frameFor, CHROME, CARD, FIG, type Frame } from '../src/three/focusLayout'
import { readFileSync } from 'node:fs'
import { yarrowLine, readingFrom, castYarrow, isYang, isMoving, movingMask, splitWindow, type CastLine } from '../src/data/cast'

let failures = 0
let ran = 0
function check(name: string, ok: boolean) {
  ran++
  if (!ok) {
    failures++
    console.error(`FAIL ${name}`)
  }
}

// every King Wen number 1..64 appears exactly once
const kws = new Set(HEXAGRAMS.map((h) => h.kw))
check('64 unique King Wen numbers', kws.size === 64 && !kws.has(undefined as never))
for (let k = 1; k <= 64; k++) check(`kw ${k} present`, kws.has(k))

// King Wen pairing: consecutive odd/even pairs are inverses of each other,
// except the eight symmetric hexagrams (1/2, 27/28, 29/30, 61/62) which pair by complement
for (let odd = 1; odd <= 63; odd += 2) {
  const a = BY_KW[odd]
  const b = BY_KW[odd + 1]
  const inv = inverse(a.value)
  const paired = inv === a.value ? complement(a.value) : inv
  check(`kw ${odd}/${odd + 1} are a King Wen pair`, paired === b.value)
}

// spot checks against the tradition
check('1 is all yang', BY_KW[1].value === 0b111111)
check('2 is all yin', BY_KW[2].value === 0b000000)
check('11 Peace is heaven under earth', BY_KW[11].value === 0b000111)
check('12 Standstill is earth under heaven', BY_KW[12].value === 0b111000)
check('63 After Completion alternates from yang', BY_KW[63].value === 0b010101)
check('64 Before Completion alternates from yin', BY_KW[64].value === 0b101010)
check('29 doubles Water', BY_KW[29].lower === 2 && BY_KW[29].upper === 2)
check('30 doubles Fire', BY_KW[30].lower === 5 && BY_KW[30].upper === 5)
check('51 doubles Thunder', BY_KW[51].lower === 1 && BY_KW[51].upper === 1)
check('52 doubles Mountain', BY_KW[52].lower === 4 && BY_KW[52].upper === 4)
check('57 doubles Wind', BY_KW[57].lower === 6 && BY_KW[57].upper === 6)
check('58 doubles Lake', BY_KW[58].lower === 3 && BY_KW[58].upper === 3)

// relation spot checks
check('inverse of Peace is Standstill', HEXAGRAMS[inverse(BY_KW[11].value)].kw === 12)
check('complement of Peace is Standstill', HEXAGRAMS[complement(BY_KW[11].value)].kw === 12)
check('nuclear of Peace is Marrying Maiden', HEXAGRAMS[nuclear(BY_KW[11].value)].kw === 54)
check('nuclear of 1 is 1', HEXAGRAMS[nuclear(BY_KW[1].value)].kw === 1)
check('nuclear of 2 is 2', HEXAGRAMS[nuclear(BY_KW[2].value)].kw === 2)
check('nuclear of 63 is 64', HEXAGRAMS[nuclear(BY_KW[63].value)].kw === 64)
check('nuclear of 64 is 63', HEXAGRAMS[nuclear(BY_KW[64].value)].kw === 63)

// tier structure: 1,6,15,20,15,6,1
const tiers = [0, 0, 0, 0, 0, 0, 0]
for (const h of HEXAGRAMS) tiers[yangCount(h.value)]++
check('tier counts are binomial', tiers.join(',') === '1,6,15,20,15,6,1')


/* ---------------------------------------------------- structural analysis ---- */

// twelve sovereign hexagrams: yang count must climb 1..6 then fall 5..0
const sovYang = SOVEREIGN.map((s) => yangCount(BY_KW[s.kw].value))
check('sovereign cycle waxes and wanes', sovYang.join(',') === '1,2,3,4,5,6,5,4,3,2,1,0')
check('sovereign cycle starts at Return', SOVEREIGN[0].kw === 24)
check('sovereign cycle peaks at the Creative', SOVEREIGN[5].kw === 1)
check('sovereign cycle bottoms at the Receptive', SOVEREIGN[11].kw === 2)

// eight houses: all 64 placed, 8 per house, ranks 0-7 exactly once per house
check('all 64 hexagrams placed in a house', HOUSES.size === 64)
const byHouse = new Map<number, number[]>()
for (const [v, p] of HOUSES) {
  if (!byHouse.has(p.house)) byHouse.set(p.house, [])
  byHouse.get(p.house)!.push(p.rank)
}
check('eight houses exist', byHouse.size === 8)
for (const [h, ranks] of byHouse) {
  check(`house ${h} holds 8 with ranks 0-7`, ranks.sort((a, b) => a - b).join(',') === '0,1,2,3,4,5,6,7')
}
// the classical Qian house, in order
const qian = [1, 44, 33, 12, 20, 23, 35, 14]
qian.forEach((kw, rank) => {
  const p = houseOf(BY_KW[kw].value)
  check(`Qian house rank ${rank} is ${kw}`, p.house === 7 && p.rank === rank)
})
// the classical Kun house
const kunHouse = [2, 24, 19, 11, 34, 43, 5, 8]
kunHouse.forEach((kw, rank) => {
  const p = houseOf(BY_KW[kw].value)
  check(`Kun house rank ${rank} is ${kw}`, p.house === 0 && p.rank === rank)
})

// line analysis against known cases
const jiji = BY_KW[63].value // After Completion: every line correct
check('63 has all six lines correct', structureOf(jiji).correctCount === 6)
check('64 has no line correct', structureOf(BY_KW[64].value).correctCount === 0)
check('63 resonates in all three pairs', structureOf(jiji).correspondenceCount === 3)
const l2 = analyzeLine(jiji, 2)
check('63 line 2 is yin, central and correct', !l2.yang && l2.centralAndCorrect)
// lone-line rulers
check('Return (24) is ruled by its single yang at the bottom', rulingLines(BY_KW[24].value).includes(1))
check('Contemplation (20) rulers include the fifth place', rulingLines(BY_KW[20].value).includes(5))
// King Wen pairing surfaces in structure
check('11 pairs with 12', structureOf(BY_KW[11].value).pair.kw === 12)
check('64 pairs with 63', structureOf(BY_KW[64].value).pair.kw === 63)

// taking the nucleus twice lands every hexagram in {1, 2, 63, 64}
const attractors = new Set([1, 2, 63, 64])
const doubled = new Set(HEXAGRAMS.map((h) => HEXAGRAMS[nuclear(nuclear(h.value))].kw))
check('double nucleus lands in {1,2,63,64}', [...doubled].every((k) => attractors.has(k)))
check('all four attractors are reached', doubled.size === 4)
// one nuclear step has exactly 16 images
check('single nucleus has 16 images', new Set(HEXAGRAMS.map((h) => nuclear(h.value))).size === 16)
// the eight self-inverse hexagrams
const selfInverse = HEXAGRAMS.filter((h) => inverse(h.value) === h.value).map((h) => h.kw).sort((a, b) => a - b)
check('exactly 8 self-inverse hexagrams', selfInverse.join(',') === '1,2,27,28,29,30,61,62')

// najia: the trigram figures draw the moon — yang-line count tracks illumination
const waxing = MOON_PHASES.filter((m) => m.day <= 15)
check('waxing moon gains a yang line at each phase', waxing.map((m) => yangCount(m.trigram)).join(',') === '1,2,3')
const waning = MOON_PHASES.filter((m) => m.day > 15)
check('waning moon loses a yang line at each phase', waning.map((m) => yangCount(m.trigram)).join(',') === '2,1,0')
check('the luminaries stand outside the lunar cycle', Object.keys(LUMINARIES).every((t) => !MOON_PHASES.some((m) => m.trigram === Number(t))))
check('six phases plus two luminaries account for all eight trigrams', MOON_PHASES.length + Object.keys(LUMINARIES).length === 8)


/* ------------------------------------------------ relations view geometry --- */

const ALL = { change: true, inverse: true, complement: true, nuclear: true }
const CHANGE_ONLY = { change: true, inverse: false, complement: false, nuclear: false }

/** the frame the app would fit the arrangement into, for a window of this size */
const view = (width: number, height: number, panelOpen = false): Frame =>
  frameFor({ width, height, fov: 42, distance: 12.6, panelOpen })

/*
 * The shapes the arrangement actually has to survive. The relations view was
 * once fitted to hand-measured constants that only described a 16:10 window,
 * so everything else silently overflowed or sat in a third of the space.
 */
const VIEWS: [string, Frame][] = [
  ['1440x900', view(1440, 900)],
  ['1280x800', view(1280, 800)],
  ['1920x1080', view(1920, 1080)],
  ['2560x1080 ultrawide', view(2560, 1080)],
  ['1024x768', view(1024, 768)],
  ['1180x820 tablet', view(1180, 820)],
  ['820x1180 portrait', view(820, 1180)],
  ['390x844 phone', view(390, 844)],
  ['1440x900 + panel', view(1440, 900, true)],
]

for (const [name, filters] of [['all filters', ALL], ['change only', CHANGE_ONLY]] as const) {
  // 41 Decrease: distinct inverse, complement and nuclear, so every band appears
  const L = focusLayout(BY_KW[41].value, filters)
  const cell = L.cell

  for (const r of L.registers) {
    const ruleY = r.ruleFrom.y
    // the heading sits ABOVE its rule, never on it — otherwise the background
    // has to be knocked out behind the text, which reads as a panel
    check(`${name}: ${r.key} heading is above its rule`, r.at.y > ruleY)
    const headGap = r.at.y - ruleY
    check(
      `${name}: ${r.key} heading-to-rule gap is tight`,
      headGap > 0 && headGap < cell * (METRICS.HEAD_TEXT / 2 + METRICS.HEAD_TO_RULE) * 1.05,
    )
    // and the rule sits above the glyphs of its own band, close to them
    const mine = L.seats.filter((s) => (r.key === 'change' ? s.key === 'change' : s.key !== 'change'))
    const glyphTop = Math.max(...mine.map((s) => s.pos.y)) + (cell * METRICS.GLYPH_H) / 2
    check(`${name}: ${r.key} rule is above its glyphs`, ruleY > glyphTop)
    const ruleGap = ruleY - glyphTop
    check(`${name}: ${r.key} rule-to-glyph gap is tight`, ruleGap > 0 && ruleGap < cell * METRICS.RULE_TO_GLYPH * 1.05)
    // the two gaps should be of comparable order, not lopsided
    check(`${name}: ${r.key} the two gaps are not lopsided`, headGap / ruleGap < 3 && ruleGap / headGap < 3)
    // rules run the full measure, from one margin
    check(`${name}: ${r.key} rule spans the measure`, Math.abs(r.ruleTo.x - r.ruleFrom.x - L.measure) < 1e-9)
  }
  // every register hangs from the same left margin
  const margins = new Set(L.registers.map((r) => r.at.x.toFixed(4)))
  check(`${name}: registers share one left margin`, margins.size === 1)
  // bands do not collide
  if (L.registers.length > 1) {
    const [a, b] = L.registers
    check(`${name}: bands are ordered top to bottom`, a.at.y > b.at.y)
  }
}

/* ---------------------------------------------------------- responsiveness --- */

const EPS = 1e-6

/*
 * Whatever shape the window is, the arrangement is fitted inside the space the
 * chrome leaves and nothing hangs outside it. Every one of these overflowed
 * when the frame was a pair of hand-measured constants.
 */
for (const [vname, frame] of VIEWS) {
  const L = focusLayout(BY_KW[41].value, ALL, frame)
  const left = frame.cx - frame.w / 2
  const right = frame.cx + frame.w / 2
  const top = frame.cy + frame.h / 2
  const bottom = frame.cy - frame.h / 2

  check(`${vname}: every relation is seated`, L.seats.length === 9)

  // a seat occupies its cell across, and its glyph plus caption down
  const seated = L.seats.every(
    (s) =>
      s.pos.x - L.cell / 2 >= left - EPS &&
      s.pos.x + L.cell / 2 <= right + EPS &&
      s.pos.y + (L.cell * METRICS.GLYPH_H) / 2 <= top + EPS &&
      s.pos.y - ((L.cell * METRICS.GLYPH_H) / 2 + L.labelH) >= bottom - EPS,
  )
  check(`${vname}: no relation cell overflows the frame`, seated)

  const headed = L.registers.every(
    (r) => r.at.y <= top + EPS && r.ruleFrom.x >= left - EPS && r.ruleTo.x <= right + EPS,
  )
  check(`${vname}: headings and rules stay inside the frame`, headed)

  const halfW = (L.cardScale * CARD.w) / 2
  const halfH = (L.cardScale * CARD.h) / 2
  check(
    `${vname}: the focus hexagram stays inside the frame`,
    L.cardAt.x - halfW >= left - EPS &&
      L.cardAt.x + halfW <= right + EPS &&
      L.cardAt.y - halfH >= bottom - EPS &&
      L.cardAt.y + halfH <= top + EPS,
  )

  // and never sits on top of what it is being compared against
  const gridLeft = Math.min(...L.seats.map((s) => s.pos.x)) - L.cell / 2
  const gridTop = Math.max(...L.registers.map((r) => r.at.y))
  check(
    `${vname}: the card clears the arrangement`,
    L.stacked ? L.cardAt.y - halfH >= gridTop - EPS : L.cardAt.x + halfW <= gridLeft + EPS,
  )

  // a hexagram is a compact glyph: it is drawn to its cell, never past it
  check(`${vname}: the glyph is no wider than its cell`, L.glyphScale * FIG.width <= L.cell + EPS)
  check(`${vname}: registers share one left margin`, new Set(L.registers.map((r) => r.at.x.toFixed(6))).size === 1)
}

// the arrangement takes the room it is given, rather than a fixed size
{
  const small = focusLayout(BY_KW[41].value, ALL, view(1280, 800))
  const large = focusLayout(BY_KW[41].value, ALL, view(2560, 1600))
  check('a larger window draws larger glyphs', large.cell > small.cell)
}

// opening the study panel narrows the frame: the arrangement fits beside it
{
  const wide = focusLayout(BY_KW[41].value, ALL, view(1440, 900))
  const narrow = focusLayout(BY_KW[41].value, ALL, view(1440, 900, true))
  const rightOf = (l: typeof wide) => Math.max(...l.seats.map((s) => s.pos.x)) + l.cell * 0.5
  check('the panel narrows the arrangement', rightOf(narrow) < rightOf(wide))
  check('the narrowed arrangement still seats everything', narrow.seats.length === wide.seats.length)
  check('the arrangement is set to a narrower measure', narrow.measure < wide.measure)
  // it reflows rather than shrinking: six across become two rows of three, and
  // the glyphs are no smaller for it
  check('the change run wraps instead of being squeezed', narrow.cols < wide.cols)
  check('reflowing does not cost glyph size', narrow.cell >= wide.cell)
}

/*
 * The orientation is chosen by which one reads larger, not by a breakpoint, so
 * these assert the outcome rather than the rule: a landscape window has room
 * to stand the card beside the relations, a phone does not.
 */
{
  const desktop = focusLayout(BY_KW[41].value, ALL, view(1440, 900))
  const phone = focusLayout(BY_KW[41].value, ALL, view(390, 844))
  check('a landscape window stands the card beside the relations', !desktop.stacked)
  check('a landscape window keeps the six changes on one row', desktop.cols === 6)
  check('a phone stands the card above the relations', phone.stacked)
  check('a phone wraps the change run rather than shrinking it away', phone.cols < 6)
  check('wrapping is even — no run breaks to a single trailing seat', phone.cols !== 5)
}

// the layout's idea of the chrome has to match the chrome the CSS actually draws
{
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
  const block = (sel: string) => css.match(new RegExp(`\\${sel}\\s*\\{([^}]*)\\}`))?.[1] ?? ''
  const px = (b: string, prop: string) =>
    Number(b.match(new RegExp(`(?:^|;|\\{)\\s*${prop}\\s*:\\s*([\\d.]+)px`, 'm'))?.[1] ?? NaN)
  const rail = block('.rail')
  const panel = block('.study-panel')
  const sheet = panel.match(/width\s*:\s*min\(\s*([\d.]+)px\s*,\s*([\d.]+)vw/)
  check('CHROME.rail matches .rail width', px(rail, 'width') === CHROME.rail)
  check('CHROME.topBar matches .rail top', px(rail, 'top') === CHROME.topBar)
  check('CHROME.infoStrip matches .rail bottom', px(rail, 'bottom') === CHROME.infoStrip)
  check('CHROME.panelMax matches .study-panel width', Number(sheet?.[1]) === CHROME.panelMax)
  check('CHROME.panelVw matches .study-panel width', Number(sheet?.[2]) / 100 === CHROME.panelVw)
}

// a relation resolving to the hexagram itself takes no seat: hexagram 2 is its
// own inverse and its own nucleus, so only the complement should appear
const kun = focusLayout(BY_KW[2].value, ALL)
check('self-relations take no seat', kun.seats.filter((s) => s.key !== 'change').length === 1)
check('change still seats all six', kun.seats.filter((s) => s.key === 'change').length === 6)

/* --------------------------------------------------------- the yarrow oracle --- */

/*
 * The whole reason to prefer yarrow over three coins is that its odds are
 * asymmetric — a yang line is three times likelier to be the moving one. That
 * only holds if the procedure is implemented as a procedure; anything that
 * quietly evens the remainders out would still produce plausible hexagrams and
 * silently be a coin oracle wearing yarrow's name.
 */
{
  /*
   * The remainders are equally likely only if the pile may be split anywhere
   * in a window whose length divides by four. Asserting that directly is exact
   * and instant; detecting the resulting bias downstream would take millions of
   * draws, because splitting anywhere at all is already accurate to 0.023/16.
   */
  for (const stalks of [49, 44, 40, 36, 32, 28]) {
    const { lo, span } = splitWindow(stalks)
    check(`split window for ${stalks} stalks is a whole number of fours`, span % 4 === 0 && span >= 4)
    check(`split window for ${stalks} stalks leaves both heaps standing`,
      lo >= 1 && lo + span - 1 <= stalks - 2)
  }

  const N = 120_000
  const seen = { 6: 0, 7: 0, 8: 0, 9: 0 } as Record<number, number>
  let badChanges = 0
  for (let i = 0; i < N; i++) {
    const line = yarrowLine()
    seen[line.value] = (seen[line.value] ?? 0) + 1
    // the first division sets aside 5 or 9, the second and third 4 or 8
    if (![5, 9].includes(line.changes[0])) badChanges++
    if (![4, 8].includes(line.changes[1]) || ![4, 8].includes(line.changes[2])) badChanges++
  }
  check('every line drawn is 6, 7, 8 or 9', Object.keys(seen).every((k) => [6, 7, 8, 9].includes(Number(k))))
  check('every division sets aside a lawful number of stalks', badChanges === 0)

  // 1/16, 5/16, 7/16, 3/16 — the classical yarrow distribution
  const expect: Record<number, number> = { 6: 1 / 16, 7: 5 / 16, 8: 7 / 16, 9: 3 / 16 }
  for (const v of [6, 7, 8, 9]) {
    const p = seen[v] / N
    check(`${v} comes up ${(expect[v] * 16).toFixed(0)}/16 of the time (got ${(p * 16).toFixed(2)}/16)`,
      Math.abs(p - expect[v]) < 0.006)
  }
  // and the asymmetry itself, which is what distinguishes yarrow from coins
  check('a moving line is three times likelier to be yang than yin', Math.abs(seen[9] / seen[6] - 3) < 0.25)
}

// a reading is assembled from its lines correctly
{
  const line = (v: 6 | 7 | 8 | 9): CastLine => ({ value: v, changes: [5, 4, 4] })
  // bottom to top: 9 7 8 6 7 8  -> yang yang yin yin yang yin, moving 1 and 4
  const cast = readingFrom([line(9), line(7), line(8), line(6), line(7), line(8)], 'test')
  check('cast reads bottom line first', isYang(cast.lines[0].value) && cast.lines[0].value === 9)
  check('cast primary has the right lines', cast.primary === 0b010011)
  check('cast finds the moving lines', cast.moving.join(',') === '1,4')
  check('old yang and old yin both move', isMoving(9) && isMoving(6) && !isMoving(7) && !isMoving(8))
  // the transformation flips exactly the moving lines
  check('cast transforms to the right hexagram', cast.resulting === (0b010011 ^ 0b001001))
  check('the moving mask marks the same lines', movingMask(cast.moving) === 0b001001)

  const still = readingFrom([line(7), line(8), line(7), line(8), line(7), line(8)], '')
  check('nothing moving means nowhere to go', still.moving.length === 0 && still.resulting === null)
}

// every cast lands on a real hexagram, however the stalks fall
{
  let bad = 0
  for (let i = 0; i < 4000; i++) {
    const c = castYarrow()
    if (c.primary < 0 || c.primary > 63) bad++
    if (c.resulting !== null && (c.resulting < 0 || c.resulting > 63)) bad++
    if (c.lines.length !== 6) bad++
    if (c.resulting !== null && c.resulting === c.primary) bad++
  }
  check('every cast lands on one of the 64, and moves somewhere else when it moves', bad === 0)
}

if (failures === 0)
  console.log(
    `all ${ran} invariants hold — 64 hexagrams, King Wen pairing, relations, nuclear\n` +
      '  attractors, tiers, sovereign cycle, najia moon phases, eight houses, line\n' +
      '  analysis, relations-view band geometry, the fit across nine window shapes,\n' +
      '  and the yarrow oracle\u2019s distribution over 120,000 draws',
  )
process.exit(failures ? 1 : 0)
