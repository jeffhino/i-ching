/**
 * Folds the English translations back into the Taoist and Yilin corpora.
 *
 * Both were imported with Chinese sitting in the reader-facing `text` field,
 * which is how walls of untranslated hanzi reached the interface. This moves
 * the Chinese to `original` — where it belongs, beside its translation — and
 * puts English in `text`.
 *
 * Usage: node scripts/merge-translations.mjs [--write]
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { dirname, resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const C = (p) => resolve(HERE, '..', p)

const problems = []

/* ------------------------------------------------- Liu Yiming (Taoist) --- */

function mergeChanzhen(write) {
  const target = C('src/content/chanzhen.json')
  const dir = C('.cache/chanzhen-en')
  if (!existsSync(dir)) return console.log('chanzhen: no translations yet')

  const corpus = JSON.parse(readFileSync(target, 'utf8'))
  const byKw = new Map(corpus.map((h) => [h.kw, h]))
  let done = 0
  let passages = 0

  for (const f of readdirSync(dir).filter((f) => /^\d+\.json$/.test(f))) {
    const kw = parseInt(f)
    const hex = byKw.get(kw)
    if (!hex) {
      problems.push(`chanzhen: hexagram ${kw} not in corpus`)
      continue
    }
    let doc
    try {
      doc = JSON.parse(readFileSync(join(dir, f), 'utf8'))
    } catch (e) {
      problems.push(`chanzhen ${f}: unparseable — ${e.message}`)
      continue
    }
    const en = new Map((doc.passages ?? []).map((p) => [p.i, p.text]))
    if (en.size !== hex.passages.length) {
      problems.push(`chanzhen ${kw}: ${en.size} translations for ${hex.passages.length} passages`)
    }
    hex.passages.forEach((p, i) => {
      const text = en.get(i)
      if (!text) {
        problems.push(`chanzhen ${kw}: block ${i} untranslated`)
        return
      }
      // the Chinese moves to `original`; English takes its place
      if (!p.original) p.original = p.text
      p.text = text
      passages++
    })
    done++
  }

  console.log(`chanzhen: ${done}/64 hexagrams, ${passages} passages translated`)
  if (write) {
    writeFileSync(target, JSON.stringify(corpus, null, 0) + '\n')
    console.log(`  wrote ${target}`)
  }
}

/* ------------------------------------------------------------- Yilin --- */

function mergeYilin(write) {
  const target = C('src/content/yilin.json')
  const dir = C('.cache/yilin-en')
  if (!existsSync(dir)) return console.log('yilin: no translations yet')

  const corpus = JSON.parse(readFileSync(target, 'utf8'))
  const index = new Map(corpus.map((e) => [e.from * 100 + e.to, e]))
  let hosts = 0
  let verses = 0

  for (const f of readdirSync(dir).filter((f) => /^\d+\.json$/.test(f))) {
    let doc
    try {
      doc = JSON.parse(readFileSync(join(dir, f), 'utf8'))
    } catch (e) {
      problems.push(`yilin ${f}: unparseable — ${e.message}`)
      continue
    }
    const from = doc.from ?? parseInt(f)
    for (const v of doc.verses ?? []) {
      const entry = index.get(from * 100 + v.to)
      if (!entry) {
        problems.push(`yilin: ${from}→${v.to} not in corpus`)
        continue
      }
      if (!entry.original) entry.original = entry.verse
      entry.verse = v.text
      verses++
    }
    hosts++
  }

  console.log(`yilin: ${hosts}/64 hosts, ${verses} verses translated`)
  const untranslated = corpus.filter((e) => !e.original).length
  if (untranslated) console.log(`  ${untranslated} verses still untranslated`)
  if (write) {
    writeFileSync(target, JSON.stringify(corpus, null, 0) + '\n')
    console.log(`  wrote ${target}`)
  }
}

const write = process.argv.includes('--write')
mergeChanzhen(write)
mergeYilin(write)

if (problems.length) {
  console.log(`\n${problems.length} problems:`)
  for (const p of problems.slice(0, 15)) console.log('  ' + p)
  if (problems.length > 15) console.log(`  …and ${problems.length - 15} more`)
}
if (!write) console.log('\n(dry run — pass --write to update the corpora)')
