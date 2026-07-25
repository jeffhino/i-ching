/** Data-layer invariants. Run: npx tsx scripts/verify.ts */
import { HEXAGRAMS, BY_KW } from '../src/data/hexagrams'
import { inverse, complement, nuclear, yangCount } from '../src/data/relations'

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

if (failures === 0) console.log('all invariants hold — 64 hexagrams, King Wen pairing, relations, tiers')
process.exit(failures ? 1 : 0)
