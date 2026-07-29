import { transform } from './relations'

/**
 * The yarrow-stalk oracle (蓍法).
 *
 * This is the procedure, not a lookup of its outcomes. Fifty stalks, one set
 * aside and never used again, and the remaining forty-nine divided three times
 * to produce one line; eighteen divisions in all for a hexagram. The
 * probabilities fall out of the arithmetic rather than being written down:
 *
 *   9  old yang, moving   3/16
 *   8  young yin          7/16
 *   7  young yang         5/16
 *   6  old yin, moving    1/16
 *
 * That asymmetry is the point of yarrow, and the reason it is not
 * interchangeable with three coins — coins give old yang and old yin 2/16
 * each, so under coins yin and yang change equally often, and under yarrow a
 * yang line is three times more likely to be the one that moves. Some of the
 * oldest recorded readings only make sense under these odds.
 */

/** 6 old yin, 7 young yang, 8 young yin, 9 old yang */
export type LineValue = 6 | 7 | 8 | 9

export interface CastLine {
  value: LineValue
  /** what each of the three divisions set aside: 5 or 9, then 4 or 8, then 4 or 8 */
  changes: [number, number, number]
}

export interface Cast {
  id: string
  /** ISO 8601, so a reading can be found again by when it was asked */
  at: string
  question: string
  method: 'yarrow'
  /** bottom line first, as a hexagram is built and read */
  lines: CastLine[]
  /** 6-bit value of the hexagram cast */
  primary: number
  /** line numbers 1–6 that are moving */
  moving: number[]
  /** where it is going, or null when nothing moves */
  resulting: number | null
}

export type Rand = () => number

/** Uniform in [0,1). Uses the platform CSPRNG where there is one. */
export const defaultRand: Rand = () => {
  const c = globalThis.crypto
  if (c?.getRandomValues) {
    const b = new Uint32Array(1)
    c.getRandomValues(b)
    return b[0] / 0x100000000
  }
  return Math.random()
}

/**
 * Where the pile may be split: a window of whole fours centred on the halfway
 * point. Halving by eye is what a hand does, and a window whose length is a
 * multiple of four makes each remainder exactly equally likely — which is the
 * assumption the classical odds above are derived under.
 *
 * Drawing the split across the whole pile instead is very nearly as good; it
 * biases the distribution by about 0.023/16 at worst, against 0.004/16 of
 * sampling noise in a three-million-draw comparison. So this is correctness
 * rather than a bug fixed. It is exact and costs nothing, and the property that
 * makes it exact — a span divisible by four — is asserted in verify.ts, which
 * is cheaper and far more sensitive than trying to detect a bias that small
 * downstream.
 */
export function splitWindow(stalks: number): { lo: number; span: number } {
  const span = 4 * Math.max(1, Math.floor((stalks / 2 - 2) / 4))
  return { lo: Math.floor(stalks / 2) - span / 2, span }
}

/**
 * One division: the pile is split in two, a single stalk is taken from the
 * right heap and held, then each heap is counted off in fours and its
 * remainder set aside. A heap that divides evenly yields four, not none.
 */
function divide(stalks: number, rand: Rand): number {
  const { lo, span } = splitWindow(stalks)
  const left = lo + Math.floor(rand() * span)
  // one stalk from the right heap, held between the fingers
  const right = stalks - left - 1
  const remainder = (heap: number) => ((heap - 1) % 4) + 1
  return 1 + remainder(left) + remainder(right)
}

/** Three divisions of forty-nine stalks: one line. */
export function yarrowLine(rand: Rand = defaultRand): CastLine {
  let stalks = 49
  const changes: number[] = []
  for (let i = 0; i < 3; i++) {
    const setAside = divide(stalks, rand)
    stalks -= setAside
    changes.push(setAside)
  }
  return { value: (stalks / 4) as LineValue, changes: changes as [number, number, number] }
}

/** Whether a line value stands as yang. 7 and 9 are yang; 6 and 8 are yin. */
export const isYang = (v: LineValue) => v === 7 || v === 9
/** 6 and 9 are old, and old lines move. */
export const isMoving = (v: LineValue) => v === 6 || v === 9

/**
 * Assembles a reading from six line values. Kept separate from the drawing so
 * a cast can be rebuilt from storage, or constructed in a test, without
 * pretending to have drawn it.
 */
export function readingFrom(lines: CastLine[], question = '', id?: string, at?: string): Cast {
  let primary = 0
  const moving: number[] = []
  lines.forEach((l, i) => {
    if (isYang(l.value)) primary |= 1 << i
    if (isMoving(l.value)) moving.push(i + 1)
  })
  return {
    id: id ?? `${Date.now().toString(36)}-${Math.floor(defaultRand() * 1e6).toString(36)}`,
    at: at ?? new Date().toISOString(),
    question,
    method: 'yarrow',
    lines,
    primary,
    moving,
    resulting: moving.length ? transform(primary, moving) : null,
  }
}

/** Eighteen divisions: a whole hexagram, bottom line first. */
export function castYarrow(question = '', rand: Rand = defaultRand): Cast {
  return readingFrom(
    Array.from({ length: 6 }, () => yarrowLine(rand)),
    question,
  )
}

/* ------------------------------------------------------------- the journal */

const KEY = 'iching.casts.v1'
/** Readings are small, but a journal should not grow without bound. */
const KEEP = 500

/** True when a parsed value is actually a cast, since storage can hold anything. */
function looksLikeCast(c: unknown): c is Cast {
  const x = c as Cast
  return (
    !!x &&
    typeof x.id === 'string' &&
    typeof x.at === 'string' &&
    Array.isArray(x.lines) &&
    x.lines.length === 6 &&
    x.lines.every((l) => [6, 7, 8, 9].includes(l?.value)) &&
    typeof x.primary === 'number' &&
    Array.isArray(x.moving)
  )
}

export function loadCasts(): Cast[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(looksLikeCast) : []
  } catch {
    // a corrupt journal is not worth taking the app down for
    return []
  }
}

export function saveCasts(casts: Cast[]): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(KEY, JSON.stringify(casts.slice(0, KEEP)))
  } catch {
    // storage full or blocked; the reading still stands for this session
  }
}

/** The moving lines as the bitmask the rest of the app marks changes with. */
export function movingMask(moving: number[]): number {
  return moving.reduce((m, line) => m | (1 << (line - 1)), 0)
}
