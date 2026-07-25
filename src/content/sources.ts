import type { HexagramContent, Lens, Passage, Source } from './types'
import leggeRaw from './legge-authoritative.json'
import chanjieRaw from './chanjie.json'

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

/** Which lenses actually have something to say about this hexagram */
export function availableLenses(kw: number): Lens[] {
  const seen = new Set<Lens>()
  for (const p of contentFor(kw).passages) {
    const lens = SOURCES[p.sourceId]?.lens
    if (lens) seen.add(lens)
  }
  return [...seen]
}

/** Coverage report, used by the study UI to be honest about thin material */
export function coverageFor(kw: number, sourceId: string): { passages: number; lines: number } {
  const ps = CORPORA[sourceId]?.get(kw) ?? []
  return {
    passages: ps.length,
    lines: new Set(ps.filter((p) => p.role === 'line').map((p) => p.line)).size,
  }
}
