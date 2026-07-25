/**
 * Fetches 焦氏易林 Jiaoshi Yilin (Western Han / Xin, 1st c. BCE–1st c. CE) from
 * Chinese Wikisource and segments it into hexagram-to-hexagram entries.
 *
 * The Yilin is the classical text shaped most like this app: it gives a verse
 * for EVERY ordered pair of hexagrams — all 64 x 64 = 4,096 transformations,
 * self-transitions included. Cast a reading, take the original and the
 * transformed hexagram, and look up the pair.
 *
 * Public domain (Han text; the Wikisource transcription is of the 四部叢刊
 * edition, itself from a Yuan printing). Wikisource is used rather than ctext
 * because ctext's terms prohibit automated bulk download.
 *
 * Two honest caveats carried into the data:
 *  - The received text is damaged. Only roughly 1,500 of the 4,096 verses are
 *    unique; the rest are full or partial duplicates introduced when losses
 *    were patched in transmission. We detect and mark duplicates rather than
 *    hiding them.
 *  - Authorship is traditionally 焦延壽, but the work is absent from the Han
 *    shu bibliography; 崔篆 (fl. 9-23 CE) is the better candidate.
 *
 * Usage: node scripts/fetch-yilin.mjs [--write]
 */
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(HERE, '../src/content/yilin.json')
const CACHE = resolve(HERE, '../.cache/yilin')

/** Canonical hexagram names by King Wen number. */
const NAMES = {
  1: '乾', 2: '坤', 3: '屯', 4: '蒙', 5: '需', 6: '訟', 7: '師', 8: '比',
  9: '小畜', 10: '履', 11: '泰', 12: '否', 13: '同人', 14: '大有', 15: '謙', 16: '豫',
  17: '隨', 18: '蠱', 19: '臨', 20: '觀', 21: '噬嗑', 22: '賁', 23: '剝', 24: '復',
  25: '無妄', 26: '大畜', 27: '頤', 28: '大過', 29: '坎', 30: '離', 31: '咸', 32: '恆',
  33: '遯', 34: '大壯', 35: '晉', 36: '明夷', 37: '家人', 38: '睽', 39: '蹇', 40: '解',
  41: '損', 42: '益', 43: '夬', 44: '姤', 45: '萃', 46: '升', 47: '困', 48: '井',
  49: '革', 50: '鼎', 51: '震', 52: '艮', 53: '漸', 54: '歸妹', 55: '豐', 56: '旅',
  57: '巽', 58: '兌', 59: '渙', 60: '節', 61: '中孚', 62: '小過', 63: '既濟', 64: '未濟',
}

/**
 * Variant graphs used by this edition. A Yuan printing spells a good many
 * hexagrams differently from the modern standard, and a missed variant
 * silently strands the rest of a section.
 */
const VARIANTS = {
  1: ['乹'], 4: ['𫎇'], 9: ['小蓄'], 17: ['随'], 23: ['剥'], 24: ['複'],
  25: ['无妄'], 26: ['大蓄'], 27: ['頥'], 28: ['大过'], 29: ['習坎'],
  30: ['离'], 32: ['恒', '𢘆'], 33: ['遁'], 34: ['大壮'], 38: ['聧'],
  40: ['觧'], 44: ['遘'], 54: ['歸妺', '归妹'], 55: ['豊'], 58: ['兊', '兑'],
  62: ['小过'], 63: ['既济', '旣濟'], 64: ['未济'],
}

const formsOf = (kw) => [...new Set([NAMES[kw], ...(VARIANTS[kw] ?? [])])]

const JUAN = [
  '一', '二', '三', '四', '五', '六', '七', '八',
  '九', '十', '十一', '十二', '十三', '十四', '十五', '十六',
]

async function fetchJuan(i) {
  const title = `焦氏易林 (四部叢刊本)/卷第${JUAN[i]}`
  const cacheFile = resolve(CACHE, `juan${i + 1}.txt`)
  if (existsSync(cacheFile)) return readFileSync(cacheFile, 'utf8')

  const url =
    'https://zh.wikisource.org/w/api.php?' +
    new URLSearchParams({ action: 'parse', page: title, prop: 'text', format: 'json', formatversion: '2' })

  // Wikisource throttles bursts; back off rather than hammering it.
  let json = null
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'iching-study-app/0.1 (research; personal study project)' },
    })
    const body = await res.text()
    try {
      json = JSON.parse(body)
    } catch {
      const wait = 20000 * (attempt + 1)
      console.log(`  throttled on juan ${i + 1}; waiting ${wait / 1000}s`)
      await new Promise((r) => setTimeout(r, wait))
      continue
    }
    break
  }
  if (!json) throw new Error(`${title}: gave up after repeated throttling`)
  if (json.error) throw new Error(`${title}: ${json.error.info}`)

  // The edition marks its layers by indentation with ideographic spaces:
  // one leading 　 for the oracle verse, two for the Qing commentary, none
  // for a hexagram heading. Preserve that — it is the only discriminator.
  // Rare graphs are rendered as images whose alt text carries the character.
  let text = json.parse.text
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<span class="pagenum[\s\S]*?<\/span><\/span><\/span>/g, '')
    .replace(/<img[^>]*\balt="([^"]*)"[^>]*>/g, '$1')
    .replace(/<\/p>/g, '\n')
    .replace(/<[^>]+>/g, '')
  text = text
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, '')
    .replace(/\u200b/g, '')
  const lines = text
    .split('\n')
    .map((l) => l.replace(/[ \t\r]+/g, '').replace(/\n/g, ''))
    .filter((l) => l.replace(/\u3000/g, '').length > 0)
  const body = lines.join('\n')
  mkdirSync(CACHE, { recursive: true })
  writeFileSync(cacheFile, body)
  await new Promise((r) => setTimeout(r, 3500)) // be polite to Wikisource
  return body
}

/** Indent level: 0 = heading, 1 = oracle verse, 2 = commentary. */
function indentOf(line) {
  const m = line.match(/^\u3000*/)
  return m ? m[0].length : 0
}

const bare = (line) => line.replace(/\u3000/g, '').trim()

/**
 * Which hexagram, if any, does this line name?
 *
 * Headings are unindented; verse and commentary are not. That is the reliable
 * signal — the order of destinations is NOT dependable (one section lists 离
 * before 坎, another after), so we match by name and track what we have
 * already seen rather than scanning forward through King Wen order.
 */
const NAME_TO_KW = (() => {
  const m = new Map()
  for (let kw = 1; kw <= 64; kw++) for (const f of formsOf(kw)) m.set(f, kw)
  return m
})()

function headingKw(line) {
  if (indentOf(line) !== 0) return null
  const t = bare(line).replace(/[·「」（）()]/g, '')
  return NAME_TO_KW.get(t) ?? NAME_TO_KW.get(t.replace(/^之/, '')) ?? null
}

/** U+4DC0 is hexagram 1; the block runs in King Wen order. */
function glyphKw(line) {
  for (const ch of bare(line)) {
    const cp = ch.codePointAt(0)
    if (cp >= 0x4dc0 && cp <= 0x4dff) return cp - 0x4dc0 + 1
  }
  return null
}

const entries = []
const perHost = new Map()
const glyphErrors = []
let expectedHost = 0

for (let j = 0; j < JUAN.length; j++) {
  const body = await fetchJuan(j)
  const lines = body.split('\n')

  let host = null
  let dest = null
  let verse = []
  let note = []
  let seen = new Set()

  const flush = () => {
    if (host === null || dest === null) return
    const v = verse.join('').replace(/無註|无註|无注|無注/g, '').trim()
    if (v) {
      const n = note.join('').replace(/無註|无註|无注|無注/g, '').trim()
      entries.push({ from: host, to: dest, verse: v, ...(n ? { note: n } : {}) })
      perHost.set(host, (perHost.get(host) ?? 0) + 1)
    }
    verse = []
    note = []
  }

  for (const line of lines) {
    // a host section opens with its Unicode hexagram glyph
    const g = glyphKw(line)
    if (g && indentOf(line) === 0) {
      flush()
      expectedHost++
      // Hosts run in strict King Wen order, four to a juan. Two glyphs in the
      // source are simply wrong (juan 10 prints hexagram 48's glyph where 39
      // belongs; juan 11 prints hexagram 1's where 43 belongs), so trust the
      // sequence over the glyph and record the discrepancy.
      if (g !== expectedHost) glyphErrors.push(`juan ${j + 1}: glyph says ${g}, sequence says ${expectedHost}`)
      host = expectedHost
      dest = host // the section opens with the self-transition
      seen = new Set([host])
      continue
    }
    if (host === null) continue

    const named = headingKw(line)
    if (named && !seen.has(named)) {
      flush()
      dest = named
      seen.add(named)
      continue
    }
    if (named) continue // a repeat heading, e.g. a running header

    // skip the 〈trigram下 / trigram上〉 header block
    const t = bare(line)
    if (/^[〈〉]$/.test(t) || /[下上]$/.test(t) && t.length <= 3) continue

    if (dest === null) continue
    if (indentOf(line) >= 2) note.push(t)
    else verse.push(t)
  }
  flush()
  console.log(`juan ${j + 1}: cumulative ${entries.length} entries, hosts seen ${perHost.size}`)
}

// duplicate analysis — the transmission damage, measured rather than assumed
const byVerse = new Map()
for (const e of entries) byVerse.set(e.verse, (byVerse.get(e.verse) ?? 0) + 1)
const unique = byVerse.size
for (const e of entries) e.duplicated = byVerse.get(e.verse) > 1

if (glyphErrors.length) {
  console.log(`\n${glyphErrors.length} incorrect hexagram glyphs in the source, corrected by sequence:`)
  for (const e of glyphErrors) console.log('  ' + e)
}
console.log(`\ntotal entries: ${entries.length} / 4096`)
console.log(`hosts covered: ${perHost.size} / 64`)
console.log(`unique verses: ${unique} (${((unique / entries.length) * 100).toFixed(1)}% of entries)`)
const thin = [...perHost].filter(([, n]) => n < 60).sort((a, b) => a[1] - b[1])
if (thin.length) console.log(`hosts with <60 entries: ${thin.map(([h, n]) => `${h}:${n}`).join(' ')}`)

if (process.argv.includes('--write')) {
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, JSON.stringify(entries, null, 0) + '\n')
  console.log(`\nwrote ${OUT}`)
} else {
  console.log('\n(dry run — pass --write to emit src/content/yilin.json)')
}
