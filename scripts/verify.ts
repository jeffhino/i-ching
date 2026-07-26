/** Data-layer invariants. Run: npx tsx scripts/verify.ts */
import { HEXAGRAMS, BY_KW } from '../src/data/hexagrams'
import { inverse, complement, nuclear, yangCount } from '../src/data/relations'
import { SOVEREIGN, HOUSES, houseOf, analyzeLine, rulingLines, structureOf, MOON_PHASES, LUMINARIES } from '../src/data/structure'
import { focusLayout, METRICS } from '../src/three/focusLayout'

let failures = 0
function check(name: string, ok: boolean) {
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
    check(`${name}: ${r.key} rule spans the measure`, r.ruleTo.x - r.ruleFrom.x > cell * 3)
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

// opening the study panel narrows the frame: the arrangement fits beside it
{
  const wide = focusLayout(BY_KW[41].value, ALL, false)
  const narrow = focusLayout(BY_KW[41].value, ALL, true)
  const right = (l: typeof wide) => Math.max(...l.seats.map((s) => s.pos.x)) + (l.cell * 0.5)
  check('the panel narrows the arrangement', right(narrow) < right(wide))
  check('the narrowed arrangement still seats everything', narrow.seats.length === wide.seats.length)
  check('cells shrink rather than overflow', narrow.cell < wide.cell)
}

// a relation resolving to the hexagram itself takes no seat: hexagram 2 is its
// own inverse and its own nucleus, so only the complement should appear
const kun = focusLayout(BY_KW[2].value, ALL)
check('self-relations take no seat', kun.seats.filter((s) => s.key !== 'change').length === 1)
check('change still seats all six', kun.seats.filter((s) => s.key === 'change').length === 6)

if (failures === 0)
  console.log(
    'all invariants hold — 64 hexagrams, King Wen pairing, relations, nuclear attractors,\n' +
      '  tiers, sovereign cycle, najia moon phases, eight houses, line analysis,\n' +
      '  relations-view band geometry',
  )
process.exit(failures ? 1 : 0)
