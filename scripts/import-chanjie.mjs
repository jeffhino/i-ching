/**
 * Imports the Buddhist commentary — 周易禪解 Zhouyi Chanjie by Ouyi Zhixu
 * (蕅益智旭, 1599–1655) — into our content schema.
 *
 * The Chinese original is Ming-dynasty and public domain; the English is the
 * user's own machine translation of it, so both layers are ours to ship. But
 * the corpus arrives as 11 volumes of flat [chinese, english] pairs with no
 * hexagram keys, so this script reconstructs the structure.
 *
 * Segmentation: each volume covers a known span of hexagrams in King Wen
 * order, so we walk the entries looking for the next expected hexagram's name
 * at the head of a passage. Constraining the search to the expected hexagram
 * makes it robust against names appearing incidentally in commentary.
 *
 * Usage: node scripts/import-chanjie.mjs [source-dir] [--write]
 *        CHANJIE_DIR=/path/to/ChanJie node scripts/import-chanjie.mjs --write
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
/**
 * Where the already-translated Chan commentary lives. This came from an
 * earlier project of the author's rather than from the network, so the path is
 * a machine-local default and can be overridden on the command line.
 */
const SRC = process.argv[2] ?? process.env.CHANJIE_DIR ?? '../CommandCenter/Resources/ChanJie'
const OUT = resolve(HERE, '../src/content/chanjie.json')

/** Hexagram hanzi names by King Wen number. */
const NAMES = {
  1: '乾', 2: '坤', 3: '屯', 4: '蒙', 5: '需', 6: '訟', 7: '師', 8: '比',
  9: '小畜', 10: '履', 11: '泰', 12: '否', 13: '同人', 14: '大有', 15: '謙', 16: '豫',
  17: '隨', 18: '蠱', 19: '臨', 20: '觀', 21: '噬嗑', 22: '賁', 23: '剝', 24: '復',
  25: '無妄', 26: '大畜', 27: '頤', 28: '大過', 29: '習坎', 30: '離', 31: '咸', 32: '恆',
  33: '遯', 34: '大壯', 35: '晉', 36: '明夷', 37: '家人', 38: '睽', 39: '蹇', 40: '解',
  41: '損', 42: '益', 43: '夬', 44: '姤', 45: '萃', 46: '升', 47: '困', 48: '井',
  49: '革', 50: '鼎', 51: '震', 52: '艮', 53: '漸', 54: '歸妹', 55: '豐', 56: '旅',
  57: '巽', 58: '兌', 59: '渙', 60: '節', 61: '中孚', 62: '小過', 63: '既濟', 64: '未濟',
}
/**
 * Variant and simplified forms seen in the scraped source. The text mixes
 * orthographies (e.g. hexagram 24 appears as 複, not 復), and a missed variant
 * silently drops the rest of a volume, so this table is load-bearing.
 */
const ALIASES = {
  2: ['坤'], 3: ['屯'], 9: ['小畜'], 13: ['同人'], 22: ['賁'],
  24: ['復', '複'], 25: ['无妄', '無妄'], 26: ['大畜'], 28: ['大過', '大过'],
  29: ['坎', '習坎', '习坎'], 33: ['遯', '遁'], 34: ['大壯', '大壮'],
  36: ['明夷'], 37: ['家人'], 44: ['姤', '遘'], 54: ['歸妹', '归妹'],
  58: ['兌', '兑'], 61: ['中孚'], 62: ['小過', '小过'],
  63: ['既濟', '既济'], 64: ['未濟', '未济'],
}

/** volume → [firstKw, lastKw]; volumes outside this map are prefaces/Ten Wings */
const VOL_RANGE = {
  1: [1, 2], 2: [3, 10], 3: [11, 20], 4: [21, 30],
  5: [31, 42], 6: [43, 54], 7: [55, 64],
}

const LINE_MARKERS = [
  [/^初[九六]/, 1], [/^[九六]二/, 2], [/^[九六]三/, 3],
  [/^[九六]四/, 4], [/^[九六]五/, 5], [/^上[九六]/, 6],
]

function lineOf(cn) {
  for (const [re, n] of LINE_MARKERS) if (re.test(cn)) return n
  return null
}

function roleOf(cn) {
  const line = lineOf(cn)
  if (line) return { role: 'line', line }
  if (/^彖曰/.test(cn)) return { role: 'commentary', kind: 'tuan' }
  if (/^象曰/.test(cn)) return { role: 'image' }
  if (/^用[九六]/.test(cn)) return { role: 'commentary', kind: 'all-lines' }
  if (/總論|总论/.test(cn)) return { role: 'commentary', kind: 'general' }
  // Ouyi reads every hexagram on three levels, and labels the sections
  if (/觀心|观心/.test(cn)) return { role: 'commentary', kind: 'mind-observation' }
  if (/佛法/.test(cn)) return { role: 'commentary', kind: 'dharma' }
  if (/世道/.test(cn)) return { role: 'commentary', kind: 'worldly' }
  return { role: 'commentary' }
}

/**
 * Does this passage open a section for the given hexagram?
 *
 * Normally the judgment heads its own passage, but the punctuation is
 * inconsistent — the name may be followed by 。 (賁。亨。) or run straight into
 * the text (謙亨。君子有終。 / 艮其背。 / 否之匪人。), so we cannot require a
 * separator. For a few hexagrams the judgment passage is missing from the
 * source entirely and the section effectively begins at the 彖 commentary, so
 * that form opens a section too.
 *
 * Over-matching is held in check by the caller: hexagrams are sought in King
 * Wen order and each opens at most once.
 */
function opensHexagram(cn, kw) {
  if (lineOf(cn)) return false
  const names = [NAMES[kw], ...(ALIASES[kw] ?? [])]
  if (!/^[彖象]曰/.test(cn) && names.some((n) => cn.startsWith(n))) return true
  // The 彖 form must name the hexagram and then break: 「彖曰。師。眾也。」 opens
  // hexagram 7, but 「彖曰。頤中有物」 — the commentary on 21 — must NOT open 27
  // merely because it happens to begin with that hexagram's character.
  const tuan = cn.match(/^彖曰[。．]?([^。．]{1,4})[。．]/)
  return Boolean(tuan && names.includes(tuan[1]))
}

const byKw = new Map()
const volumeReport = []

for (const vol of Object.keys(VOL_RANGE)) {
  const [first, last] = VOL_RANGE[vol]
  let data
  try {
    data = JSON.parse(readFileSync(resolve(SRC, `vol${vol}_translated.json`), 'utf8'))
  } catch (e) {
    console.error(`vol${vol}: unreadable — ${e.message}`)
    continue
  }
  const entries = data.translation ?? []
  let current = null
  let next = first
  let assigned = 0

  for (const pair of entries) {
    if (!Array.isArray(pair) || pair.length < 2) continue
    const [cn, en] = pair.map((x) => String(x ?? '').trim())
    if (!cn || !en) continue

    // Advance when a passage opens any hexagram still ahead of us in this
    // volume — scanning forward rather than demanding the immediate next, so
    // a hexagram missing from the source doesn't strand the rest of the volume.
    for (let cand = next; cand <= last; cand++) {
      if (opensHexagram(cn, cand)) {
        current = cand
        next = cand + 1
        break
      }
    }
    if (current === null) continue

    const { role, line, kind } = roleOf(cn)
    if (!byKw.has(current)) byKw.set(current, [])
    byKw.get(current).push({
      role,
      ...(line ? { line } : {}),
      ...(kind ? { kind } : {}),
      original: cn,
      text: en,
      sourceId: 'chanjie-ouyi',
    })
    assigned++
  }

  const found = []
  for (let k = first; k <= last; k++) if (byKw.has(k)) found.push(k)
  const missing = []
  for (let k = first; k <= last; k++) if (!byKw.has(k)) missing.push(k)
  volumeReport.push({ vol, range: `${first}-${last}`, entries: entries.length, assigned, found: found.length, missing })
}

console.log('volume    range    entries  assigned  hexagrams  missing')
for (const r of volumeReport) {
  console.log(
    `vol${String(r.vol).padEnd(2)}    ${r.range.padEnd(7)}  ${String(r.entries).padStart(6)}  ${String(r.assigned).padStart(8)}  ${String(r.found).padStart(9)}  ${r.missing.join(',') || '—'}`,
  )
}

const covered = [...byKw.keys()].sort((a, b) => a - b)
const allMissing = []
for (let k = 1; k <= 64; k++) if (!byKw.has(k)) allMissing.push(k)

console.log(`\ncoverage: ${covered.length}/64 hexagrams`)
if (allMissing.length) console.log(`missing:  ${allMissing.join(', ')}`)

// depth report — how many passages per hexagram, and how many carry line texts
const thin = []
for (const [kw, ps] of [...byKw].sort((a, b) => a[0] - b[0])) {
  const lines = new Set(ps.filter((p) => p.role === 'line').map((p) => p.line))
  if (lines.size < 6) thin.push(`${kw} (${lines.size}/6 lines, ${ps.length} passages)`)
}
console.log(`\nhexagrams without all six line commentaries: ${thin.length}`)
if (thin.length) console.log('  ' + thin.join('\n  '))

const total = [...byKw.values()].reduce((n, ps) => n + ps.length, 0)
console.log(`\ntotal passages assigned: ${total}`)

if (process.argv.includes('--write')) {
  const out = covered.map((kw) => ({ kw, passages: byKw.get(kw) }))
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n')
  console.log(`\nwrote ${OUT}`)
} else {
  console.log('\n(dry run — pass --write to emit src/content/chanjie.json)')
}
