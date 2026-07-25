import { HEXAGRAMS, type Hexagram } from './hexagrams'

export function yangCount(value: number): number {
  let c = 0
  let v = value
  while (v) {
    c += v & 1
    v >>= 1
  }
  return c
}

/** The six hexagrams reachable by flipping one line */
export function changeNeighbors(value: number): number[] {
  return Array.from({ length: 6 }, (_, i) => value ^ (1 << i))
}

/** 錯卦 — every line flipped */
export function complement(value: number): number {
  return value ^ 0b111111
}

/** 綜卦 — the hexagram turned upside down */
export function inverse(value: number): number {
  let out = 0
  for (let i = 0; i < 6; i++) {
    if (value & (1 << i)) out |= 1 << (5 - i)
  }
  return out
}

/** 互卦 — lower trigram from lines 2–4, upper from lines 3–5 */
export function nuclear(value: number): number {
  const lower = (value >> 1) & 7
  const upper = (value >> 2) & 7
  return lower | (upper << 3)
}

/** Transformation target for a set of moving lines (1-indexed line numbers) */
export function transform(value: number, movingLines: number[]): number {
  return movingLines.reduce((v, line) => v ^ (1 << (line - 1)), value)
}

export interface Relations {
  neighbors: Hexagram[]
  inverse: Hexagram
  complement: Hexagram
  nuclear: Hexagram
}

export function relationsOf(value: number): Relations {
  return {
    neighbors: changeNeighbors(value).map((v) => HEXAGRAMS[v]),
    inverse: HEXAGRAMS[inverse(value)],
    complement: HEXAGRAMS[complement(value)],
    nuclear: HEXAGRAMS[nuclear(value)],
  }
}
