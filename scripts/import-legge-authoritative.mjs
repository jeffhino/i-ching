/**
 * Imports James Legge's Yi King (1899) from the 88-degrees/Book-of-Changes
 * markdown edition, which is released under the Unlicense (public-domain
 * dedication, commercial use explicitly permitted).
 *
 * This is the AUTHORITATIVE Legge — unlike the corpus carried over from the
 * earlier apps, which is a lightly-cleaned paraphrase of unclear provenance
 * containing at least one Wilhelm/Baynes passage. We import this to verify
 * that corpus and to serve as the citable base text.
 *
 * Files are identified by the Unicode hexagram glyph in their title, and the
 * Unicode block U+4DC0–U+4DFF runs in King Wen order, so the glyph gives us
 * the hexagram number directly with no name-matching required.
 *
 * Usage: node scripts/import-legge-authoritative.mjs <repo-dir> [--write]
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const SRC = process.argv[2]
const OUT = resolve(HERE, '../src/content/legge-authoritative.json')

if (!SRC) {
  console.error('usage: node scripts/import-legge-authoritative.mjs <repo-dir> [--write]')
  process.exit(1)
}

/**
 * Pinyin names by King Wen number. The source edition substitutes the Unicode
 * hexagram glyph wherever Legge wrote a romanised name, which reads badly
 * mid-sentence ("In ䷊ we see the little gone and the great come"), so we put a
 * name back.
 */
const PINYIN = {
  1:'Qián',2:'Kūn',3:'Zhūn',4:'Méng',5:'Xū',6:'Sòng',7:'Shī',8:'Bǐ',9:'Xiǎo Chù',10:'Lǚ',
  11:'Tài',12:'Pǐ',13:'Tóng Rén',14:'Dà Yǒu',15:'Qiān',16:'Yù',17:'Suí',18:'Gǔ',19:'Lín',20:'Guān',
  21:'Shì Kè',22:'Bì',23:'Bō',24:'Fù',25:'Wú Wàng',26:'Dà Chù',27:'Yí',28:'Dà Guò',29:'Kǎn',30:'Lí',
  31:'Xián',32:'Héng',33:'Dùn',34:'Dà Zhuàng',35:'Jìn',36:'Míng Yí',37:'Jiā Rén',38:'Kuí',39:'Jiǎn',40:'Xiè',
  41:'Sǔn',42:'Yì',43:'Guài',44:'Gòu',45:'Cuì',46:'Shēng',47:'Kùn',48:'Jǐng',49:'Gé',50:'Dǐng',
  51:'Zhèn',52:'Gèn',53:'Jiàn',54:'Guī Mèi',55:'Fēng',56:'Lǚ',57:'Xùn',58:'Duì',59:'Huàn',60:'Jié',
  61:'Zhōng Fú',62:'Xiǎo Guò',63:'Jì Jì',64:'Wèi Jì',
}

/** Put hexagram names back where the edition substituted glyphs. */
function restoreNames(text) {
  return text.replace(/[\u4DC0-\u4DFF]/g, (ch) => {
    const kw = ch.codePointAt(0) - 0x4dc0 + 1
    return PINYIN[kw] ?? ch
  })
}

/** U+4DC0 is hexagram 1; the block runs in King Wen order. */
function kwFromGlyph(text) {
  for (const ch of text) {
    const cp = ch.codePointAt(0)
    if (cp >= 0x4dc0 && cp <= 0x4dff) return cp - 0x4dc0 + 1
  }
  return null
}

/**
 * Split a markdown body into its ## / ### sections. The heading text is
 * normalised to its leading run of capitals, because the source is not
 * uniform — hexagram 47's reads "JUDGMENT ATTRIBUTED TO KING WAN)", stray
 * parenthesis and all.
 */
function sections(md) {
  const out = {}
  const re = /^#{2,3}\s+([A-Z][A-Z ]*[A-Z])\b.*$/gm
  const marks = [...md.matchAll(re)]
  marks.forEach((m, i) => {
    const start = m.index + m[0].length
    const end = i + 1 < marks.length ? marks[i + 1].index : md.length
    const key = m[1].trim()
    // keep the first block for a heading; "JUDGMENT ATTRIBUTED TO…" normalises
    // to JUDGMENT and must not be clobbered by a later heading
    const norm = key.startsWith('JUDGMENT') ? 'JUDGMENT' : key
    if (!out[norm]) out[norm] = md.slice(start, end).trim()
  })
  return out
}

/** Body paragraphs, dropping Legge's commentary blockquotes. */
function paragraphs(block) {
  return block
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith('>'))
}

/** Legge's own commentary, i.e. the blockquotes. */
function notes(block) {
  return block
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.startsWith('>'))
    .map((p) => p.replace(/^>\s?/gm, '').trim())
}

/** Strip a leading enumeration ("1. ") from list-shaped text. */
const denumber = (s) => s.replace(/^\d+\s*\.\s*/, '').trim()

const files = readdirSync(SRC).filter((f) => f.endsWith('.md'))
const byKw = new Map()
const problems = []

for (const f of files) {
  const md = readFileSync(join(SRC, f), 'utf8')
  const title = md.split('\n')[0] ?? ''
  const kw = kwFromGlyph(title)
  if (!kw) continue // appendixes and front matter carry no hexagram glyph
  if (byKw.has(kw)) {
    problems.push(`hexagram ${kw} appears in more than one file (${f})`)
    continue
  }

  const sec = sections(md)
  const passages = []
  const push = (role, text, extra = {}) => {
    const t = restoreNames(String(text ?? '')).trim()
    if (t) passages.push({ role, text: t, sourceId: 'legge-1899', ...extra })
  }

  for (const p of paragraphs(sec.JUDGMENT ?? '')) push('judgment', p)
  for (const p of paragraphs(sec.SYMBOLISM ?? '')) push('image', p)

  // COMMENTS are Legge's rendering of the 彖 Tuan commentary
  for (const p of paragraphs(sec.COMMENTS ?? '')) {
    push('commentary', denumber(p), { kind: 'tuan' })
  }

  // LINE STATEMENTS are an enumerated list, one entry per line
  const lineParas = paragraphs(sec['LINE STATEMENTS'] ?? '')
  lineParas.forEach((p) => {
    const m = p.match(/^(\d+)\s*\.\s*/)
    const n = m ? Number(m[1]) : null
    if (n && n >= 1 && n <= 7) {
      // a 7th entry is Legge's 用九/用六 note for hexagrams 1 and 2
      if (n === 7) push('commentary', denumber(p), { kind: 'all-lines' })
      else push('line', denumber(p), { line: n })
    }
  })

  // Legge's discursive notes, kept separate from the text he is translating
  for (const key of ['JUDGMENT', 'SYMBOLISM', 'COMMENTS', 'LINE STATEMENTS']) {
    for (const n of notes(sec[key] ?? '')) push('note', n, { kind: 'legge-note' })
  }

  const lines = new Set(passages.filter((p) => p.role === 'line').map((p) => p.line))
  if (lines.size !== 6) problems.push(`hexagram ${kw}: ${lines.size}/6 line statements`)
  if (!passages.some((p) => p.role === 'judgment')) problems.push(`hexagram ${kw}: no judgment`)
  if (!passages.some((p) => p.role === 'image')) problems.push(`hexagram ${kw}: no image`)

  byKw.set(kw, passages)
}

const missing = []
for (let k = 1; k <= 64; k++) if (!byKw.has(k)) missing.push(k)

const total = [...byKw.values()].reduce((n, ps) => n + ps.length, 0)
const roleCounts = {}
for (const ps of byKw.values()) for (const p of ps) roleCounts[p.kind ?? p.role] = (roleCounts[p.kind ?? p.role] ?? 0) + 1

console.log(`parsed ${files.length} files → ${byKw.size}/64 hexagrams, ${total} passages`)
console.log('by role:', roleCounts)
if (missing.length) console.log(`MISSING hexagrams: ${missing.join(', ')}`)
if (problems.length) {
  console.log(`\n${problems.length} structural problems:`)
  for (const p of problems.slice(0, 20)) console.log('  ' + p)
  if (problems.length > 20) console.log(`  …and ${problems.length - 20} more`)
} else {
  console.log('\nno structural problems')
}

if (process.argv.includes('--write')) {
  const out = [...byKw.keys()].sort((a, b) => a - b).map((kw) => ({ kw, passages: byKw.get(kw) }))
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n')
  console.log(`\nwrote ${OUT}`)
} else {
  console.log('\n(dry run — pass --write to emit src/content/legge-authoritative.json)')
}
