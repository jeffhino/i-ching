/**
 * Merges the re-translated Chan commentary for hexagrams 43–64 into
 * src/content/chanjie.json.
 *
 * Why this exists: the original translation of these hexagrams was truncated.
 * Measuring English characters per Chinese character across the work, the
 * ratio holds at 6.4–8.1 for hexagrams 1–42 and then collapses to 4.95 and
 * 4.32 for 43–64 — while the Chinese for those volumes is undiminished. Ouyi
 * wrote a full commentary; a token limit cut the English short. These files
 * are the repair, translated one hexagram at a time so nothing can be cut off.
 *
 * Usage: node scripts/merge-chanjie.mjs [--write]
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { dirname, resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const EN = resolve(HERE, '../.cache/chanjie-en')
const TARGET = resolve(HERE, '../src/content/chanjie.json')

const existing = JSON.parse(readFileSync(TARGET, 'utf8'))
const byKw = new Map(existing.map((h) => [h.kw, h.passages]))

const before = new Map([...byKw].map(([k, ps]) => [k, ps.length]))
const files = existsSync(EN) ? readdirSync(EN).filter((f) => /^\d+\.json$/.test(f)) : []
if (!files.length) {
  console.error(`no translations found in ${EN}`)
  process.exit(1)
}

const problems = []
let replaced = 0

for (const f of files.sort((a, b) => parseInt(a) - parseInt(b))) {
  const kw = parseInt(f)
  let doc
  try {
    doc = JSON.parse(readFileSync(join(EN, f), 'utf8'))
  } catch (e) {
    problems.push(`${f}: unparseable — ${e.message}`)
    continue
  }
  if (doc.kw !== kw) problems.push(`${f}: declares kw ${doc.kw}`)
  // Two source files (57, 58) open with material belonging to other
  // hexagrams — our segmenter matched 巽木本柔 and 兌金之質 on their leading
  // character even though they discuss hexagrams 46 and 49. The translators
  // flagged that material rather than silently absorbing it, so drop it here;
  // 46 and 49 are re-sourced from the complete edition anyway.
  const stray = (p) => /^\[The source file opens with material belonging to/.test(p.text ?? '')
  const kept = (doc.passages ?? []).filter((p) => {
    if (stray(p)) {
      problems.push(`hexagram ${kw}: dropped a passage belonging to another hexagram`)
      return false
    }
    return true
  })
  const passages = kept.map((p) => ({
    role: p.role,
    ...(p.line ? { line: p.line } : {}),
    ...(p.kind ? { kind: p.kind } : {}),
    ...(p.original ? { original: p.original } : {}),
    text: p.text,
    sourceId: 'chanjie-ouyi',
  }))
  if (!passages.length) {
    problems.push(`${f}: no passages`)
    continue
  }
  const lines = new Set(passages.filter((p) => p.role === 'line').map((p) => p.line))
  if (lines.size !== 6) problems.push(`hexagram ${kw}: ${lines.size}/6 line passages`)
  byKw.set(kw, passages)
  replaced++
}

// report the recovery
const rows = []
for (const kw of [...byKw.keys()].sort((a, b) => a - b)) {
  if (kw < 43) continue
  const ps = byKw.get(kw)
  const lines = new Set(ps.filter((p) => p.role === 'line').map((p) => p.line)).size
  const chars = ps.reduce((n, p) => n + p.text.length, 0)
  rows.push({ kw, was: before.get(kw) ?? 0, now: ps.length, lines, chars })
}
console.log('hexagram  passages(was→now)  lines  english chars')
for (const r of rows) {
  console.log(
    `   ${String(r.kw).padStart(2)}       ${String(r.was).padStart(3)} → ${String(r.now).padEnd(3)}       ${r.lines}/6    ${r.chars}`,
  )
}

const fullLines = rows.filter((r) => r.lines === 6).length
console.log(`\nreplaced ${replaced} hexagrams; ${fullLines}/${rows.length} now carry all six lines`)
if (problems.length) {
  console.log(`\n${problems.length} problems:`)
  for (const p of problems) console.log('  ' + p)
}

if (process.argv.includes('--write')) {
  const out = [...byKw.keys()].sort((a, b) => a - b).map((kw) => ({ kw, passages: byKw.get(kw) }))
  writeFileSync(TARGET, JSON.stringify(out, null, 0) + '\n')
  console.log(`\nwrote ${TARGET}`)
} else {
  console.log('\n(dry run — pass --write to update src/content/chanjie.json)')
}
