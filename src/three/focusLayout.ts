import * as THREE from 'three'
import { changeNeighbors, inverse, complement, nuclear } from '../data/relations'
import type { ThreadFilters } from '../store'

/**
 * The relations view: one hexagram held on the left, everything it is related
 * to arranged on the right.
 *
 * Two rules this layout exists to respect, both learned the hard way:
 *
 * 1. A hexagram is a compact glyph — six strokes close together, the figure
 *    about as wide as it is tall. It is never stretched. An earlier version
 *    scaled the focus hexagram vertically so its line pitch would align with a
 *    column beside it; the alignment was pretty and the hexagram stopped being
 *    a hexagram. Scale it uniformly or not at all.
 *
 * 2. The frame is landscape. Tall thin columns fight it and leave the width
 *    empty, so the relations flow into a grid whose column count is chosen for
 *    the shape of the space, and the arrangement is scaled to fill it.
 *
 * No connecting lines: six threads fanning from one point into a grid cross
 * each other by construction, and once each cell says what it is the line adds
 * nothing. Nothing here animates — the scene damps toward whatever this
 * returns, so changing the answer IS the transition, scale included.
 */

export type RelationKey = 'change' | 'inverse' | 'complement' | 'nuclear'

export interface FocusSeat {
  value: number
  key: RelationKey
  /** for a change, the line (1–6) that differs */
  line?: number
  /** what this relation is called, for the cell */
  caption: string
  hanzi: string
  pos: THREE.Vector3
}

export interface FocusLayout {
  seats: FocusSeat[]
  positions: Map<number, THREE.Vector3>
  /** where the chosen hexagram sits */
  cardAt: THREE.Vector3
  /** uniform scale for the focus hexagram — never non-uniform */
  cardScale: number
  /** how large a relation glyph is drawn */
  glyphScale: number
}

const EMPTY: FocusLayout = {
  seats: [],
  positions: new Map(),
  cardAt: new THREE.Vector3(),
  cardScale: 1,
  glyphScale: 1,
}

/**
 * The frame being filled, in world units at the focus camera distance: the
 * viewport minus the rail, the top bar and the bottom strip, with a margin.
 */
const FRAME_W = 13.0
const FRAME_H = 7.2
/** the rail sits on the left, so the content's centre shifts right of the origin */
const RAIL_OFFSET = 0.9

/** the focus hexagram takes this share of the width; the grid takes the rest */
const CARD_SHARE = 0.28
/** air between the focus hexagram and the grid */
const GUTTER = 0.9

/** a cell is a glyph plus the room its caption needs beneath */
const CELL_LABEL = 0.6

const LABELS: Record<RelationKey, { label: string; hanzi: string }> = {
  change: { label: 'Change', hanzi: '變' },
  inverse: { label: 'Inverse', hanzi: '綜' },
  complement: { label: 'Complement', hanzi: '錯' },
  nuclear: { label: 'Nuclear', hanzi: '互' },
}

const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'top']

/**
 * How many columns best fill a box of this shape with n cells? Try every
 * column count and keep whichever makes the cells largest — which is what
 * "fills the space" actually means.
 */
function bestColumns(n: number, boxW: number, boxH: number): number {
  let best = 1
  let bestSize = 0
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols)
    const size = Math.min(boxW / cols, boxH / rows / (1 + CELL_LABEL))
    if (size > bestSize) {
      bestSize = size
      best = cols
    }
  }
  return best
}

export function focusLayout(selected: number | null, filters: ThreadFilters): FocusLayout {
  if (selected === null) return EMPTY

  const seats: FocusSeat[] = []

  if (filters.change) {
    changeNeighbors(selected).forEach((v, i) => {
      seats.push({
        value: v,
        key: 'change',
        line: i + 1,
        caption: `${ORDINAL[i]} line`,
        hanzi: LABELS.change.hanzi,
        pos: new THREE.Vector3(),
      })
    })
  }
  const add = (key: RelationKey, v: number) => {
    // a relation resolving to the hexagram itself does not deserve a cell
    if (v === selected) return
    seats.push({ value: v, key, caption: LABELS[key].label, hanzi: LABELS[key].hanzi, pos: new THREE.Vector3() })
  }
  if (filters.inverse) add('inverse', inverse(selected))
  if (filters.complement) add('complement', complement(selected))
  if (filters.nuclear) add('nuclear', nuclear(selected))

  if (!seats.length) return EMPTY

  /* ---- fit ---- */

  const left = -FRAME_W / 2 + RAIL_OFFSET
  const cardBox = FRAME_W * CARD_SHARE
  const gridX = left + cardBox + GUTTER
  const gridW = FRAME_W - cardBox - GUTTER

  const cols = bestColumns(seats.length, gridW, FRAME_H)
  const rows = Math.ceil(seats.length / cols)
  const cell = Math.min(gridW / cols, FRAME_H / rows / (1 + CELL_LABEL))
  const pitchY = cell * (1 + CELL_LABEL)

  // centre the grid within its box, both ways
  const x0 = gridX + (gridW - cols * cell) / 2 + cell / 2
  const y0 = (rows * pitchY) / 2 - pitchY / 2

  seats.forEach((s, i) => {
    const r = Math.floor(i / cols)
    const c = i % cols
    // a short final row centres under the ones above it
    const inRow = Math.min(cols, seats.length - r * cols)
    const indent = ((cols - inRow) * cell) / 2
    s.pos.set(x0 + indent + c * cell, y0 - r * pitchY + cell * CELL_LABEL * 0.4, 0)
  })

  const positions = new Map<number, THREE.Vector3>()
  const cardAt = new THREE.Vector3(left + cardBox / 2, 0, 0)
  positions.set(selected, cardAt.clone())
  for (const s of seats) positions.set(s.value, s.pos)

  return {
    seats,
    positions,
    cardAt,
    // the focus hexagram fills its share of the width, uniformly — HexCard's
    // own drawn width is 1.5 units
    cardScale: (cardBox * 0.92) / 1.5,
    glyphScale: cell * 0.74,
  }
}

/**
 * Where a node goes when it takes no part: straight back from where it stood
 * on the mountain, so the mountain reads as falling away behind the pair.
 */
export function exileFor(home: THREE.Vector3, target: THREE.Vector3): THREE.Vector3 {
  return target.copy(home).setZ(home.z - 34)
}

/**
 * Vertical offset of a line's centre within a hexagram glyph, as a fraction of
 * the sprite's height. Mirrors the geometry in glyphs.ts.
 */
export function lineOffsetInGlyph(line: number): number {
  const CELL = 128
  const margin = 18
  const thickness = 11
  const spacing = (CELL - margin * 2 - thickness) / 5
  return (margin + thickness / 2 + (line - 1) * spacing) / CELL - 0.5
}
