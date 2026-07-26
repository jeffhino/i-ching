/**
 * Pairs the canonical Chinese with Legge's English.
 *
 * The Chinese base text and Legge's translation are the same work in two
 * languages: both carry one judgment and six line statements per hexagram, in
 * the same order. So rather than showing the Chinese on its own — which is
 * unreadable to anyone who does not read classical Chinese — we attach it to
 * Legge's passages as their `original`, and the study panel renders the two
 * together.
 *
 * This retires the standalone Chinese-only corpus. Nothing in the app should
 * ever display text in a language without its translation beside it.
 *
 * Usage: node scripts/align-chinese.mjs [--write]
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const LEGGE = resolve(HERE, '../src/content/legge-authoritative.json')
const CHINESE = resolve(HERE, '../src/content/zhouyi-chinese.json')

const legge = JSON.parse(readFileSync(LEGGE, 'utf8'))
const chinese = JSON.parse(readFileSync(CHINESE, 'utf8'))
const cnByKw = new Map(chinese.map((h) => [h.kw, h.passages]))

let pairedJudgments = 0
let pairedLines = 0
const unpaired = []

for (const hex of legge) {
  const cn = cnByKw.get(hex.kw)
  if (!cn) {
    unpaired.push(`hexagram ${hex.kw}: no Chinese`)
    continue
  }
  const cnJudgment = cn.find((p) => p.role === 'judgment')
  const cnLine = (n) => cn.find((p) => p.role === 'line' && p.line === n)

  // Legge sometimes splits the judgment across paragraphs; the Chinese
  // judgment attaches to the first of them only.
  let judgmentDone = false
  for (const p of hex.passages) {
    if (p.role === 'judgment' && !judgmentDone && cnJudgment) {
      p.original = cnJudgment.text
      judgmentDone = true
      pairedJudgments++
    } else if (p.role === 'line') {
      const c = cnLine(p.line)
      if (c) {
        p.original = c.text
        pairedLines++
      } else {
        unpaired.push(`hexagram ${hex.kw} line ${p.line}: no Chinese`)
      }
    }
  }
  if (!judgmentDone) unpaired.push(`hexagram ${hex.kw}: no judgment paired`)
}

console.log(`paired ${pairedJudgments}/64 judgments and ${pairedLines}/384 line statements`)
if (unpaired.length) {
  console.log(`\n${unpaired.length} unpaired:`)
  for (const u of unpaired.slice(0, 12)) console.log('  ' + u)
} else {
  console.log('every Chinese passage now sits beside its English')
}

if (process.argv.includes('--write')) {
  writeFileSync(LEGGE, JSON.stringify(legge, null, 0) + '\n')
  console.log(`\nwrote ${LEGGE}`)
} else {
  console.log('\n(dry run — pass --write to update legge-authoritative.json)')
}
