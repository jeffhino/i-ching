/** Data-layer invariants. Run: npx tsx scripts/verify.ts */
import { HEXAGRAMS, BY_KW } from '../src/data/hexagrams'
import { inverse, complement, nuclear, yangCount } from '../src/data/relations'
import { SOVEREIGN, HOUSES, houseOf, analyzeLine, rulingLines, structureOf, MOON_PHASES, LUMINARIES } from '../src/data/structure'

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

if (failures === 0)
  console.log(
    'all invariants hold — 64 hexagrams, King Wen pairing, relations, nuclear attractors, tiers, sovereign cycle, najia moon phases, eight houses, line analysis',
  )
process.exit(failures ? 1 : 0)
