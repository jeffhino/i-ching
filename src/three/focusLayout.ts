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

export interface FocusRegister {
  key: 'change' | 'structure'
  label: string
  hanzi: string
  at: THREE.Vector3
  /** the register's rule: full measure, so a short row still sits on something */
  ruleFrom: THREE.Vector3
  ruleTo: THREE.Vector3
}

export interface FocusLayout {
  seats: FocusSeat[]
  /** the cell size the fit settled on */
  cell: number
  /** the headings, one per band */
  registers: FocusRegister[]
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
  cell: 1,
  registers: [],
  positions: new Map(),
  cardAt: new THREE.Vector3(),
  cardScale: 1,
  glyphScale: 1,
}

/**
 * The frame being filled, in world units at the focus camera distance: the
 * viewport minus the rail, the top bar and the bottom strip, with a margin.
 */
/*
 * At the focus camera (z 12.6, fov 42, 16:10) the visible plane is about
 * 15.5 x 9.7. The rail takes ~1.8 of the width and the two bars ~1.2 of the
 * height; the rest is margin.
 */
const FRAME_W = 13.5
const FRAME_H = 7.9
/** the study panel covers this much of the width when it is open */
const PANEL_W = 4.6
/** the rail sits on the left, so the content's centre shifts right of the origin */
const RAIL_OFFSET = 0.9

/** the focus hexagram takes this share of the width; the grid takes the rest */
const CARD_SHARE = 0.23
/** air between the focus hexagram and the grid */
const GUTTER = 0.75

/**
 * A band's parts, in multiples of the cell width. These are what the band
 * actually occupies — reserving a full cell height for a glyph that only fills
 * three quarters of it opens a dead gap between registers.
 */
const GLYPH_H = 0.76
const LABEL_H = 0.36
/**
 * The head of a band, stacked explicitly: the heading's own height, the air
 * below it, the rule, and the air below that. Positioning the rule relative to
 * the heading's centre instead left the two gaps lopsided.
 */
const HEAD_TEXT = 0.15
const HEAD_TO_RULE = 0.05
const RULE_TO_GLYPH = 0.09
const HEAD_H = HEAD_TEXT + HEAD_TO_RULE + RULE_TO_GLYPH
const BAND_GAP = 0.46
const BAND_H = HEAD_H + GLYPH_H + LABEL_H

/** the band metrics, in multiples of the cell, exposed so they can be tested */
export const METRICS = { GLYPH_H, LABEL_H, HEAD_TEXT, HEAD_TO_RULE, RULE_TO_GLYPH, HEAD_H, BAND_GAP, BAND_H }

const LABELS: Record<RelationKey, { label: string; hanzi: string }> = {
  change: { label: 'Change', hanzi: '變' },
  inverse: { label: 'Inverse', hanzi: '綜' },
  complement: { label: 'Complement', hanzi: '錯' },
  nuclear: { label: 'Nuclear', hanzi: '互' },
}

const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'top']

export function focusLayout(
  selected: number | null,
  filters: ThreadFilters,
  /** the study panel takes the right of the frame; the arrangement fits beside it */
  panelOpen = false,
): FocusLayout {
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

  /* ---- fit ----
   * The relations are not one uniform set: six changes are an ordered run
   * indexed by line, while the structural relations are three singletons of
   * different kinds. Flowing them all through one grid breaks the run across
   * rows and reads as an accident. So each kind gets its own register, laid
   * out as a single row, and both share one cell size so they read as one
   * system rather than two unrelated bands.
   */

  const bands: { key: 'change' | 'structure'; seats: FocusSeat[] }[] = []
  const changes = seats.filter((s) => s.key === 'change')
  const structure = seats.filter((s) => s.key !== 'change')
  if (changes.length) bands.push({ key: 'change', seats: changes })
  if (structure.length) bands.push({ key: 'structure', seats: structure })

  const frameW = FRAME_W - (panelOpen ? PANEL_W : 0)
  const left = -FRAME_W / 2 + RAIL_OFFSET
  const cardBox = frameW * CARD_SHARE
  const gridX = left + cardBox + GUTTER
  const gridW = frameW - cardBox - GUTTER

  const widest = Math.max(...bands.map((b) => b.seats.length))
  const stack = bands.length * BAND_H + (bands.length - 1) * BAND_GAP
  const cell = Math.min(gridW / widest, FRAME_H / stack)

  const bandH = cell * BAND_H
  const totalH = cell * stack
  let cursor = totalH / 2

  const registers: FocusRegister[] = []

  for (const band of bands) {
    // Every register hangs from the same left margin. Centring each row on its
    // own width put the two headings at two different indents, which is what
    // reads as careless more than any single element does.
    const x0 = gridX + cell / 2
    const headY = cursor - (cell * HEAD_TEXT) / 2
    const ruleY = cursor - cell * (HEAD_TEXT + HEAD_TO_RULE)
    // the glyph sits below its heading; its caption is drawn below it in turn
    const glyphY = cursor - cell * HEAD_H - (cell * GLYPH_H) / 2

    band.seats.forEach((s, i) => s.pos.set(x0 + i * cell, glyphY, 0))
    registers.push({
      key: band.key,
      label: band.key === 'change' ? 'One line moves' : 'The whole figure turns',
      hanzi: band.key === 'change' ? '變' : '象',
      at: new THREE.Vector3(gridX, headY, 0),
      // the rule sits clear below the heading rather than running through it,
      // so nothing has to be knocked out of it
      ruleFrom: new THREE.Vector3(gridX, ruleY, 0),
      ruleTo: new THREE.Vector3(gridX + gridW, ruleY, 0),
    })
    cursor -= bandH + cell * BAND_GAP
  }

  const positions = new Map<number, THREE.Vector3>()
  const cardAt = new THREE.Vector3(left + cardBox / 2, 0, 0)
  positions.set(selected, cardAt.clone())
  for (const s of seats) positions.set(s.value, s.pos)

  return {
    seats,
    cell,
    registers,
    positions,
    cardAt,
    // the focus hexagram fills its share of the width, uniformly
    cardScale: (cardBox * 0.95) / 1.5,
    glyphScale: cell * GLYPH_H,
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
 * A hexagram's proportions, normalised to a figure one unit tall. Taken from
 * the glyph atlas so a drawn figure and a sprite figure are the same shape.
 */
const CELL = 128
export const FIG = {
  width: 92 / CELL,
  thickness: 11 / CELL,
  pitch: ((CELL - 36 - 11) / 5) / CELL,
  /** each half of a broken line */
  half: 35 / CELL,
  /** centre of line 1..6, measured from the figure's own centre */
  lineY: (line: number) => (18 + 11 / 2 + (line - 1) * ((CELL - 36 - 11) / 5)) / CELL - 0.5,
}
