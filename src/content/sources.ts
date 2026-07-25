import type { HexagramContent, Lens, Passage, Source } from './types'
import leggeRaw from './legge-authoritative.json'
import chanjieRaw from './chanjie.json'
import chanzhenRaw from './chanzhen.json'
import zhouyiRaw from './zhouyi-chinese.json'

/**
 * The source registry. Adding a tradition to the app means adding an entry
 * here plus its corpus — nothing else in the app needs to know about it.
 */
export const SOURCES: Record<string, Source> = {
  'legge-1899': {
    id: 'legge-1899',
    label: 'Legge',
    lens: 'confucian',
    about:
      'James Legge’s translation (Sacred Books of the East XVI, 2nd ed. 1899) — the first full scholarly English Yijing. Literal to a fault, thick with the bracketed interpolations he used to mark what he supplied, and shaped by his mission-field Confucianism; but public domain, and precise about what the Chinese actually says.',
    provenance: {
      sourceId: 'legge-1899',
      license: 'public-domain',
      method: 'transcription',
      originalWork: '周易 Zhouyi, with the Ten Wings',
      retrievedFrom: 'github.com/88-degrees/Book-of-Changes (Unlicense)',
    },
  },
  'zhouyi-chinese': {
    id: 'zhouyi-chinese',
    label: '周易',
    lens: 'oracle',
    about:
      'The received Chinese text itself — the judgment 卦辭 and the six line statements 爻辭 for each hexagram, plus 用九 and 用六. Western Zhou in origin; what the diviner wrote down, before anyone explained it.',
    provenance: {
      sourceId: 'zhouyi-chinese',
      license: 'public-domain',
      method: 'transcription',
      originalWork: '周易',
      retrievedFrom: 'zh.wikisource.org',
    },
  },
  'chanzhen-liu': {
    id: 'chanzhen-liu',
    label: 'Liu Yiming',
    lens: 'taoist',
    about:
      'Liu Yiming’s 周易闡真 (1798). An eleventh-generation Longmen Daoist who denies the book is a divination manual at all — 「易非卜筮之書」 — and reads every hexagram as a phase in refining the precelestial yang back out of the postcelestial. Public domain; the English glosses are ours.',
    provenance: {
      sourceId: 'chanzhen-liu',
      license: 'public-domain',
      method: 'transcription',
      originalWork: '周易闡真',
      retrievedFrom: 'zh.wikisource.org',
    },
  },
  'chanjie-ouyi': {
    id: 'chanjie-ouyi',
    label: 'Ouyi Zhixu',
    lens: 'buddhist',
    about:
      'Ouyi Zhixu’s 周易禪解 (c. 1640), which reads every hexagram three times over — as worldly conduct, as Buddhist dharma, and as a state of one’s own mind. The Chinese is public domain; this English is our own translation of it.',
    provenance: {
      sourceId: 'chanjie-ouyi',
      license: 'ours',
      method: 'machine-translation',
      originalWork: '周易禪解 Zhouyi Chanjie',
      retrievedFrom: 'ctext.org',
    },
  },
}

interface RawEntry {
  kw: number
  passages: (Omit<Passage, 'role'> & { role: string; kind?: string; needsReview?: string })[]
}

function index(raw: RawEntry[]): Map<number, Passage[]> {
  const m = new Map<number, Passage[]>()
  for (const entry of raw) {
    m.set(
      entry.kw,
      entry.passages
        // a passage flagged by the provenance audit never reaches the reader
        .filter((p) => !p.needsReview)
        .map((p) => ({ ...p, role: p.role as Passage['role'] })),
    )
  }
  return m
}

const CORPORA: Record<string, Map<number, Passage[]>> = {
  'legge-1899': index(leggeRaw as RawEntry[]),
  'chanjie-ouyi': index(chanjieRaw as RawEntry[]),
  'chanzhen-liu': index(chanzhenRaw as RawEntry[]),
  'zhouyi-chinese': index(zhouyiRaw as RawEntry[]),
}

export function contentFor(kw: number): HexagramContent {
  const passages: Passage[] = []
  for (const corpus of Object.values(CORPORA)) {
    passages.push(...(corpus.get(kw) ?? []))
  }
  return { kw, passages }
}

export function passagesByLens(kw: number, lens: Lens): Passage[] {
  return contentFor(kw).passages.filter((p) => SOURCES[p.sourceId]?.lens === lens)
}

/**
 * Reading order for the lenses: the bare text first, then the tradition that
 * canonised it, then the two that read it against the grain, then the user's
 * own notes. Anything unlisted falls to the end.
 */
const LENS_ORDER: Lens[] = ['oracle', 'confucian', 'structural', 'taoist', 'buddhist', 'transformation', 'personal']

/** Which lenses actually have something to say about this hexagram */
export function availableLenses(kw: number): Lens[] {
  const seen = new Set<Lens>()
  for (const p of contentFor(kw).passages) {
    const lens = SOURCES[p.sourceId]?.lens
    if (lens) seen.add(lens)
  }
  return [...seen].sort((a, b) => LENS_ORDER.indexOf(a) - LENS_ORDER.indexOf(b))
}

/** The source that speaks for a lens, if one is registered. */
export function sourceForLens(lens: Lens): Source | null {
  return Object.values(SOURCES).find((s) => s.lens === lens) ?? null
}

/**
 * How complete a lens is for a hexagram. Used to tell the reader plainly when
 * a tradition has little or nothing to say here, rather than showing less and
 * letting them assume that is all there is.
 */
export function lensCoverage(kw: number, lens: Lens): { passages: number; lines: number } {
  const src = sourceForLens(lens)
  if (!src) return { passages: 0, lines: 0 }
  return coverageFor(kw, src.id)
}

/** Coverage report, used by the study UI to be honest about thin material */
export function coverageFor(kw: number, sourceId: string): { passages: number; lines: number } {
  const ps = CORPORA[sourceId]?.get(kw) ?? []
  return {
    passages: ps.length,
    lines: new Set(ps.filter((p) => p.role === 'line').map((p) => p.line)).size,
  }
}

/* ------------------------------------------------------------------- 焦氏易林 */

import yilinRaw from './yilin.json'

export interface YilinEntry {
  /** King Wen number of the hexagram cast */
  from: number
  /** King Wen number of the hexagram it changes into */
  to: number
  verse: string
  /** the anonymous Qing commentary printed with this edition */
  note?: string
  /** the received text is damaged; this verse also appears elsewhere */
  duplicated?: boolean
}

/**
 * 焦氏易林 — a verse for every ordered pair of hexagrams. Unlike every other
 * source here it speaks about a *passage*, not a state, which is exactly what
 * this app is built to show.
 */
export const YILIN_SOURCE: Source = {
  id: 'yilin',
  label: 'Forest of Changes',
  lens: 'transformation',
  about:
    '焦氏易林, compiled around the turn of the first century — a verse for every one of the 4,096 ways one hexagram may become another. Traditionally ascribed to Jiao Yanshou, though the work is absent from the Han bibliography and Cui Zhuan (fl. 9–23) is the better candidate. The received text is damaged: many verses were duplicated to patch losses, and entries that repeat elsewhere are marked as such.',
  provenance: {
    sourceId: 'yilin',
    license: 'public-domain',
    method: 'transcription',
    originalWork: '焦氏易林 (四部叢刊本, from a Yuan printing)',
    retrievedFrom: 'zh.wikisource.org',
  },
}
SOURCES.yilin = YILIN_SOURCE

const YILIN: Map<number, YilinEntry> = (() => {
  const m = new Map<number, YilinEntry>()
  for (const e of yilinRaw as YilinEntry[]) m.set(e.from * 100 + e.to, e)
  return m
})()

/** The verse for changing from one hexagram into another. */
export function yilinFor(fromKw: number, toKw: number): YilinEntry | null {
  return YILIN.get(fromKw * 100 + toKw) ?? null
}

export function yilinCoverage(): { entries: number; unique: number } {
  const verses = new Set([...YILIN.values()].map((e) => e.verse))
  return { entries: YILIN.size, unique: verses.size }
}
