/**
 * Imports the Legge (1882) hexagram corpus into our content schema.
 *
 * Source: the user's own earlier I Ching apps, which carry a corpus labelled
 * "James Legge translation (1882, public domain)". Spot-checking shows it is
 * predominantly Legge with his bracketed interpolations removed — but at least
 * one entry (hexagram 1's Great Image) is verbatim Wilhelm/Baynes, which is
 * still under copyright. So this importer does not trust the label: it flags
 * every entry whose phrasing lacks Legge's characteristic markers for manual
 * review before the text may ship.
 *
 * Usage: node scripts/import-legge.mjs [--write]
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const SRC = '/Users/eru/erusterm/CommandCenter/Sources/CommandCenter/Resources/hexagrams.json'
const OUT = resolve(HERE, '../src/content/legge.json')

/**
 * Phrases distinctive to Legge. Note "the superior man" is NOT here: both
 * translators use it, and treating it as a Legge marker masked a real
 * Wilhelm intrusion in hexagram 1's Great Image.
 */
const LEGGE_MARKERS = [
  'in accordance with this',
  'indicates that',
  'shows its subject',
  'its subject',
  'we see',
  'presupposes',
]

/**
 * Phrasings distinctive to Wilhelm/Baynes (still under copyright).
 * Shared vocabulary like "the great man" and "no blame" is deliberately
 * excluded — Legge uses both, so they only produce noise.
 */
const WILHELM_MARKERS = [
  'the image of',
  'thus the superior man',
  'thus the ruler',
  'full of power',
  'strong and untiring',
  'perseverance furthers',
  'furthers one',
  'brings order out of confusion',
  'fosters his character',
  'supreme success',
]

const raw = JSON.parse(readFileSync(SRC, 'utf8'))
if (!Array.isArray(raw) || raw.length !== 64) {
  console.error(`expected 64 hexagrams, got ${raw.length}`)
  process.exit(1)
}

const flags = []
const out = []

for (const h of raw) {
  const passages = []
  const add = (role, text, line) => {
    if (!text || !String(text).trim()) return
    passages.push({ role, text: String(text).trim(), sourceId: 'legge-1882', ...(line ? { line } : {}) })
  }
  add('judgment', h.judgment)
  add('image', h.image)
  for (let i = 1; i <= 6; i++) {
    add('line', h.lines?.[String(i)]?.text, i)
  }

  // completeness
  const lineCount = passages.filter((p) => p.role === 'line').length
  if (lineCount !== 6) flags.push({ kw: h.number, issue: `only ${lineCount} line texts` })
  if (!h.judgment) flags.push({ kw: h.number, issue: 'missing judgment' })
  if (!h.image) flags.push({ kw: h.number, issue: 'missing image' })

  // provenance suspicion
  for (const p of passages) {
    const low = p.text.toLowerCase()
    const hasLegge = LEGGE_MARKERS.some((m) => low.includes(m))
    const wilhelmHits = WILHELM_MARKERS.filter((m) => low.includes(m))
    if (wilhelmHits.length && !hasLegge) {
      // mark it in the emitted data so the app can refuse to render it
      p.needsReview = `suspect non-Legge phrasing: "${wilhelmHits.join('", "')}"`
      flags.push({
        kw: h.number,
        issue: `suspect non-Legge phrasing in ${p.role}${p.line ? ' ' + p.line : ''}: "${wilhelmHits.join('", "')}"`,
        text: p.text,
      })
    }
  }

  out.push({ kw: h.number, passages })
}

const totalPassages = out.reduce((n, h) => n + h.passages.length, 0)
console.log(`imported ${out.length} hexagrams, ${totalPassages} passages`)
console.log(`expected 64 × 8 = 512 passages; ${totalPassages === 512 ? 'complete' : 'INCOMPLETE'}`)

if (flags.length) {
  console.log(`\n${flags.length} entries flagged for manual review before shipping:\n`)
  for (const f of flags) {
    console.log(`  hexagram ${f.kw}: ${f.issue}`)
    if (f.text) console.log(`    "${f.text}"`)
  }
} else {
  console.log('\nno provenance flags')
}

if (process.argv.includes('--write')) {
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n')
  console.log(`\nwrote ${OUT}`)
} else {
  console.log('\n(dry run — pass --write to emit src/content/legge.json)')
}
