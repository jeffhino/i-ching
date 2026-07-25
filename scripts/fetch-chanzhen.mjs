/**
 * Fetches 周易闡真 Zhouyi Chanzhen (Liu Yiming 劉一明, 1798) from Chinese
 * Wikisource — the Taoist internal-alchemy reading of the Yijing.
 *
 * Liu Yiming was an 11th-generation master of the Longmen branch of Quanzhen
 * Daoism. He denies outright that the Yi is a divination manual — 「易非卜筮之
 * 書，乃窮理、盡性、至命之學也」 — and reads every hexagram as a phase, a
 * danger, or an operation in refining the precelestial yang. Unlike Ouyi's
 * Chan commentary, which thins out badly after hexagram 46, he covers all 64.
 *
 * Public domain (author died 1821). Wikisource's transcription layer is
 * CC BY-SA 4.0, which permits commercial use with attribution.
 *
 * The page yields two distinct corpora, and this script emits both:
 *  - the CANONICAL CHINESE base text (卦辭 judgment and 爻辭 line statements),
 *    which the edition sets in bold and which we did not otherwise have
 *  - Liu Yiming's commentary, segmented into general remarks and the per-line
 *    readings he opens with a line marker (初九, 六二, …)
 *
 * Usage: node scripts/fetch-chanzhen.mjs [--write]
 */
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT_TAOIST = resolve(HERE, '../src/content/chanzhen.json')
const OUT_ZHOUYI = resolve(HERE, '../src/content/zhouyi-chinese.json')
const CACHE = resolve(HERE, '../.cache/chanzhen')

const SUBPAGES = ['1', '2', '3', '4']

/** 初九/初六 = line 1 … 上九/上六 = line 6; 用九/用六 apply to all lines. */
const LINE_MARKERS = [
  [/^初[九六]/, 1], [/^[九六]二/, 2], [/^[九六]三/, 3],
  [/^[九六]四/, 4], [/^[九六]五/, 5], [/^上[九六]/, 6],
]
const lineOf = (t) => LINE_MARKERS.find(([re]) => re.test(t))?.[1] ?? null
const isAllLines = (t) => /^用[九六]/.test(t)

async function fetchPage(sub) {
  const cacheFile = resolve(CACHE, `${sub}.txt`)
  if (existsSync(cacheFile)) return readFileSync(cacheFile, 'utf8')
  const url =
    'https://zh.wikisource.org/w/api.php?' +
    new URLSearchParams({ action: 'parse', page: `周易闡真/${sub}`, prop: 'wikitext', format: 'json', formatversion: '2' })
  let json = null
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': 'iching-study-app/0.1 (research; personal study project)' } })
    const body = await res.text()
    try {
      json = JSON.parse(body)
      break
    } catch {
      const wait = 15000 * (attempt + 1)
      console.log(`  throttled on /${sub}; waiting ${wait / 1000}s`)
      await new Promise((r) => setTimeout(r, wait))
    }
  }
  if (!json) throw new Error(`/${sub}: gave up after repeated throttling`)
  if (json.error) throw new Error(`/${sub}: ${json.error.info}`)
  const wt = json.parse.wikitext
  mkdirSync(CACHE, { recursive: true })
  writeFileSync(cacheFile, wt)
  await new Promise((r) => setTimeout(r, 3000))
  return wt
}

/** Strip wiki markup from a line of body text. */
function clean(s) {
  return s
    .replace(/'''/g, '')
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1')
    .replace(/\[\[([^\]]*)\]\]/g, '$1')
    .replace(/\{\{[^}]*\}\}/g, '')
    .replace(/<[^>]+>/g, '')
    .trim()
}

const taoist = new Map()
const zhouyi = new Map()

for (const sub of SUBPAGES) {
  const wt = await fetchPage(sub)
  // Headings carry the hexagram's own diagram file, which names its number.
  const parts = wt.split(/^==+\s*(?=\[\[File:Iching-hexagram-)/m)
  for (const part of parts) {
    const m = part.match(/Iching-hexagram-(\d+)\.svg/)
    if (!m) continue
    const kw = Number(m[1])
    const lines = part.split('\n').map((l) => l.trim()).filter(Boolean)

    const base = []
    const commentary = []
    for (const raw of lines) {
      if (/Iching-hexagram-/.test(raw)) continue // the heading itself
      const bold = raw.startsWith("'''")
      const t = clean(raw)
      if (!t) continue
      if (bold) base.push(t)
      else commentary.push(t)
    }

    // canonical Chinese: the first bold block is the judgment, the rest lines
    const zPassages = []
    for (const t of base) {
      const ln = lineOf(t)
      if (ln) zPassages.push({ role: 'line', line: ln, text: t, sourceId: 'zhouyi-chinese' })
      else if (isAllLines(t)) zPassages.push({ role: 'commentary', kind: 'all-lines', text: t, sourceId: 'zhouyi-chinese' })
      else zPassages.push({ role: 'judgment', text: t, sourceId: 'zhouyi-chinese' })
    }
    if (zPassages.length) zhouyi.set(kw, zPassages)

    // Liu Yiming: paragraphs opening with a line marker are his per-line
    // reading; everything else is his general commentary on the hexagram
    const tPassages = []
    for (const t of commentary) {
      const ln = lineOf(t)
      if (ln) tPassages.push({ role: 'line', line: ln, text: t, sourceId: 'chanzhen-liu' })
      else if (isAllLines(t)) tPassages.push({ role: 'commentary', kind: 'all-lines', text: t, sourceId: 'chanzhen-liu' })
      else tPassages.push({ role: 'commentary', text: t, sourceId: 'chanzhen-liu' })
    }
    if (tPassages.length) taoist.set(kw, tPassages)
  }
  console.log(`/${sub}: cumulative ${taoist.size} hexagrams`)
}

function report(name, map) {
  const missing = []
  for (let k = 1; k <= 64; k++) if (!map.has(k)) missing.push(k)
  const total = [...map.values()].reduce((n, ps) => n + ps.length, 0)
  const withAllLines = [...map.values()].filter(
    (ps) => new Set(ps.filter((p) => p.role === 'line').map((p) => p.line)).size === 6,
  ).length
  console.log(`\n${name}: ${map.size}/64 hexagrams, ${total} passages`)
  console.log(`  with all six lines: ${withAllLines}`)
  if (missing.length) console.log(`  MISSING: ${missing.join(', ')}`)
  return missing.length === 0
}

const okT = report('Liu Yiming (Taoist)', taoist)
const okZ = report('Zhouyi canonical Chinese', zhouyi)

if (process.argv.includes('--write')) {
  const dump = (file, map) =>
    writeFileSync(
      file,
      JSON.stringify([...map.keys()].sort((a, b) => a - b).map((kw) => ({ kw, passages: map.get(kw) })), null, 0) + '\n',
    )
  mkdirSync(dirname(OUT_TAOIST), { recursive: true })
  dump(OUT_TAOIST, taoist)
  dump(OUT_ZHOUYI, zhouyi)
  console.log(`\nwrote ${OUT_TAOIST}\nwrote ${OUT_ZHOUYI}`)
} else {
  console.log('\n(dry run — pass --write to emit the corpora)')
}
if (!okT || !okZ) process.exitCode = 1
