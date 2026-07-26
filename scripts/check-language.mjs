/**
 * Guards against shipping text the reader cannot read.
 *
 * Every corpus in this app may carry Chinese, but only ever as a passage's
 * `original`, sitting beside an English `text`. A passage whose `text` is
 * itself Chinese means a corpus was imported without being translated — which
 * is exactly what happened to the base text and to Liu Yiming's commentary,
 * and it reached the interface before anyone caught it.
 *
 * Run this in CI, or before any release.
 *
 * Usage: node scripts/check-language.mjs
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { dirname, resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const CONTENT = resolve(HERE, '../src/content')

/** Proportion of a string that is Han characters. */
function hanRatio(s) {
  const chars = [...s].filter((c) => /\S/.test(c))
  if (!chars.length) return 0
  const han = chars.filter((c) => /[㐀-鿿豈-﫿]/.test(c)).length
  return han / chars.length
}

/** Above this, a string is Chinese rather than English with a stray gloss. */
const THRESHOLD = 0.35

const corpora = existsSync(CONTENT)
  ? readdirSync(CONTENT).filter((f) => f.endsWith('.json'))
  : []

let failures = 0
let checked = 0

for (const file of corpora) {
  const data = JSON.parse(readFileSync(join(CONTENT, file), 'utf8'))
  const entries = Array.isArray(data) ? data : []
  const offenders = []

  for (const entry of entries) {
    // hexagram-keyed corpora carry `passages`; the Yilin is a flat pair list
    const passages = entry.passages ?? [entry]
    for (const p of passages) {
      const text = p.text ?? p.verse
      if (typeof text !== 'string') continue
      checked++
      const ratio = hanRatio(text)
      if (ratio > THRESHOLD) {
        offenders.push({ kw: entry.kw ?? `${entry.from}→${entry.to}`, role: p.role ?? 'verse', ratio })
      }
    }
  }

  if (offenders.length) {
    failures += offenders.length
    console.log(`FAIL  ${file}: ${offenders.length} reader-facing strings are Chinese`)
    for (const o of offenders.slice(0, 4)) {
      console.log(`        ${o.kw} ${o.role} — ${Math.round(o.ratio * 100)}% Han`)
    }
    if (offenders.length > 4) console.log(`        …and ${offenders.length - 4} more`)
  } else {
    console.log(`ok    ${file}`)
  }
}

console.log(`\nchecked ${checked} reader-facing strings across ${corpora.length} corpora`)
if (failures) {
  console.log(`${failures} would reach the interface untranslated`)
  process.exit(1)
}
console.log('nothing untranslated reaches the reader')
