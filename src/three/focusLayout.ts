import * as THREE from 'three'
import { changeNeighbors, inverse, complement, nuclear } from '../data/relations'
import type { ThreadFilters } from '../store'

/**
 * The relations view: one hexagram held beside everything it is related to.
 *
 * Three rules this layout exists to respect, all learned the hard way:
 *
 * 1. A hexagram is a compact glyph — six strokes close together, the figure
 *    about as wide as it is tall. It is never stretched. An earlier version
 *    scaled the focus hexagram vertically so its line pitch would align with a
 *    column beside it; the alignment was pretty and the hexagram stopped being
 *    a hexagram. Scale it uniformly or not at all.
 *
 * 2. The arrangement is fitted to the space actually available, which is the
 *    viewport minus the chrome drawn over it. That space is measured, not
 *    assumed: an earlier version hard-coded the world-unit frame for a 16:10
 *    window, so every other window either overflowed it or left it half empty.
 *
 * 3. Nothing here animates. The scene damps toward whatever this returns, so
 *    changing the answer IS the transition — which means a window resize
 *    reflows the arrangement smoothly for free, with no resize handling of its
 *    own anywhere.
 *
 * No connecting lines: six threads fanning from one point into a grid cross
 * each other by construction, and once each cell says what it is the line adds
 * nothing.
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
  /** the register's rule: the full measure, so a short row still sits on something */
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
  /** seats per row the fit chose */
  cols: number
  /** true when the card sits above the grid rather than beside it */
  stacked: boolean
  /** the width the bands are set to, which the rules span */
  measure: number
  /** world-unit height reserved under each figure for its caption */
  labelH: number
}

const EMPTY: FocusLayout = {
  seats: [],
  cell: 1,
  registers: [],
  positions: new Map(),
  cardAt: new THREE.Vector3(),
  cardScale: 1,
  glyphScale: 1,
  cols: 1,
  stacked: false,
  measure: 1,
  labelH: 0,
}

/* --------------------------------------------------------------- the frame */

/**
 * The free rect the arrangement is fitted into, in world units at the focus
 * camera's distance. Centre plus size rather than edges, because everything
 * downstream wants to centre something in it.
 */
export interface Frame {
  cx: number
  cy: number
  w: number
  h: number
  /**
   * World units per CSS pixel. The captions under each figure are screen-space
   * HTML, so they occupy a fixed number of pixels no matter how the fit scales
   * the glyphs — the layout needs this to reserve honest room for them.
   */
  unit: number
}

/** What `frameFor` needs to know about the window it is fitting to. */
export interface Viewport {
  /** canvas size in CSS pixels */
  width: number
  height: number
  /** the camera's vertical field of view, in degrees */
  fov: number
  /** camera-to-subject distance; the plane the arrangement is laid out on */
  distance: number
  panelOpen: boolean
  /**
   * The chrome actually drawn over the canvas, in CSS pixels, when it has been
   * measured. The constants below describe it at a comfortable size, but the
   * bars reflow when the window gets narrow — the info strip wraps to two rows
   * around 820px — and a fit working from the unwrapped heights lays the last
   * row of captions underneath it.
   */
  chrome?: Partial<{ top: number; bottom: number; left: number }>
}

/**
 * The chrome drawn over the canvas, in CSS pixels. These mirror `index.css` —
 * `.topbar`, `.infostrip`, `.rail` and `.study-panel` — and `verify.ts` reads
 * that file and fails if the two ever drift apart, because nothing else would
 * notice: the arrangement would just quietly start sliding under the rail.
 */
export const CHROME = {
  topBar: 61,
  infoStrip: 49,
  rail: 168,
  panelMax: 400,
  panelVw: 0.92,
  /** air between the chrome and the arrangement */
  margin: 28,
}

/** World units the arrangement is fitted into, given the window it is drawn in. */
export function frameFor(v: Viewport): Frame {
  const visH = 2 * Math.tan((v.fov * Math.PI) / 360) * v.distance
  /** world units per CSS pixel — identical on both axes, since the fit is uniform */
  const u = visH / v.height

  /*
   * The study panel is a side panel on a wide window and a near-full-width
   * sheet on a narrow one. A sheet covers the arrangement outright, so
   * shrinking the frame to dodge it would only squeeze everything into the
   * sliver still showing behind it. Past half the width we lay out as though
   * the panel were closed and let it cover what it covers.
   */
  const panelPx = v.panelOpen ? Math.min(CHROME.panelMax, v.width * CHROME.panelVw) : 0
  const panel = panelPx < v.width * 0.5 ? panelPx : 0

  const m = CHROME.margin
  const top = v.chrome?.top ?? CHROME.topBar
  const bottom = v.chrome?.bottom ?? CHROME.infoStrip
  const rail = v.chrome?.left ?? CHROME.rail

  const l = (rail + m - v.width / 2) * u
  const r = (v.width - panel - m - v.width / 2) * u
  const t = (v.height / 2 - top - m) * u
  const b = (v.height / 2 - (v.height - bottom - m)) * u

  return {
    cx: (l + r) / 2,
    cy: (b + t) / 2,
    // a window can be small enough that the chrome overruns the canvas
    w: Math.max(r - l, 0.5),
    h: Math.max(t - b, 0.5),
    unit: u,
  }
}

/** The frame for a 1440x900 window with the panel closed, for tests and defaults. */
export const DEFAULT_FRAME: Frame = frameFor({
  width: 1440,
  height: 900,
  fov: 42,
  distance: 12.6,
  panelOpen: false,
})

/* ------------------------------------------------------------- band metrics */

/**
 * A band's parts, in multiples of the cell width. These are what the band
 * actually occupies — reserving a full cell height for a glyph that only fills
 * three quarters of it opens a dead gap between registers.
 */
const GLYPH_H = 0.76

/**
 * The caption under each figure, in CSS pixels — screen-space HTML, so it is
 * the one part of the arrangement that does not scale with the fit. Four lines
 * is the worst case: the relation, the hanzi and number, and a name long enough
 * to wrap ("The Household" under NUCLEAR). Reserving a share of the cell for it
 * instead worked at desktop sizes and quietly ran the last row of captions off
 * the bottom of a portrait window, where the cells are small and the text is not.
 *
 * Mirrors `.seat-label` in index.css and the font size Mountain sets on it.
 */
const LABEL_LINES = 4
const LABEL_LEADING = 1.3
const LABEL_FONT = 11
const LABEL_MIN = 0.62
const LABEL_MAX = 1.05
const labelPx = (glyphScale: number) =>
  LABEL_LINES * LABEL_LEADING * Math.min(LABEL_MAX, Math.max(LABEL_MIN, glyphScale)) * LABEL_FONT + 4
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
/** between wrapped rows of one band — tighter than between bands, so a wrapped run still reads as one */
const ROW_GAP = 0.16
/** a band's own height, in cell multiples, with the caption counted separately */
const BAND_H = HEAD_H + GLYPH_H

/** the band metrics, in multiples of the cell, exposed so they can be tested */
export const METRICS = {
  GLYPH_H,
  labelPx,
  HEAD_TEXT,
  HEAD_TO_RULE,
  RULE_TO_GLYPH,
  HEAD_H,
  BAND_GAP,
  ROW_GAP,
  BAND_H,
}

/**
 * The selected hexagram's card at scale 1, in world units. It lives here
 * because the fit has to know how large the card is before it can pick a scale
 * for it; Mountain draws the card from these same numbers.
 *
 * A hexagram is drawn slightly wider than it is tall — in the glyph atlas the
 * lines span 92px across and 81px top to bottom.
 */
const CARD_LINE_W = 1.5
const CARD_LINE_H = 0.17
export const CARD = {
  lineW: CARD_LINE_W,
  lineH: CARD_LINE_H,
  gap: CARD_LINE_W / 1.14 / 5,
  w: CARD_LINE_W,
  h: CARD_LINE_W / 1.14 + CARD_LINE_H,
}

/** the focus hexagram's share of the frame: of the width beside it, of the height above it */
const CARD_SHARE = 0.23
const CARD_SHARE_V = 0.28
/** past this a glyph stops gaining from the space and the arrangement just reads as sparse */
const MAX_CELL = 2
/**
 * Below this a glyph stops being readable and the arrangement has to give
 * ground some other way — by wrapping, or by stacking.
 */
const MIN_CELL = 0.55
/**
 * What a wrapped row costs, against the size it buys. The six changes are an
 * ordered run indexed by line, so breaking them across rows costs the reader
 * something real; on a 16:10 window wrapping to five would buy 11% bigger
 * glyphs and it is not worth it. On a 4:3 window the same wrap buys 41%, and
 * then it is. This is the exchange rate between those two, and nothing else
 * decides where the arrangement wraps.
 */
const WRAP_COST = 0.12
/** and a ragged last row costs a little more, so six wrap 3+3 rather than 4+2 */
const RAGGED_COST = 0.06

const LABELS: Record<RelationKey, { label: string; hanzi: string }> = {
  change: { label: 'Change', hanzi: '變' },
  inverse: { label: 'Inverse', hanzi: '綜' },
  complement: { label: 'Complement', hanzi: '錯' },
  nuclear: { label: 'Nuclear', hanzi: '互' },
}

const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'top']

interface Band {
  key: 'change' | 'structure'
  seats: FocusSeat[]
}

/** the rect the bands are laid into, and where the card sits relative to it */
interface Arrangement {
  cell: number
  /** a caption's height in world units — fixed by the viewport, not the fit */
  labelH: number
  /** the whole band stack's height in world units */
  height: number
  cols: number
  stacked: boolean
  cardScale: number
  cardCx: number
  cardCy: number
  gridLeft: number
  gridW: number
  gridCy: number
  unitsH: number
  widest: number
  /** rows beyond one per band, and how short the wrapped rows leave off */
  extraRows: number
  ragged: number
}

/**
 * How large everything comes out at a given orientation and row length. The
 * caller tries every sensible pair and keeps whichever yields the largest
 * cell, which is what makes this fit any window without a table of breakpoints:
 * a portrait phone stacks and wraps because that genuinely reads larger there,
 * not because a media query said so.
 */
function arrange(bands: Band[], frame: Frame, stacked: boolean, cols: number): Arrangement | null {
  const gutter = Math.min(Math.max(Math.min(frame.w, frame.h) * 0.09, 0.3), 1)

  let cardW: number
  let cardH: number
  let gridLeft: number
  let gridW: number
  let gridCy: number
  let gridH: number
  let cardCx: number
  let cardCy: number
  const unit = frame.unit

  if (stacked) {
    cardH = frame.h * CARD_SHARE_V
    cardW = frame.w
    gridLeft = frame.cx - frame.w / 2
    gridW = frame.w
    gridH = frame.h - cardH - gutter
    gridCy = frame.cy + frame.h / 2 - cardH - gutter - gridH / 2
    cardCx = frame.cx
    cardCy = frame.cy + frame.h / 2 - cardH / 2
  } else {
    cardW = frame.w * CARD_SHARE
    cardH = frame.h
    gridLeft = frame.cx - frame.w / 2 + cardW + gutter
    gridW = frame.w - cardW - gutter
    gridH = frame.h
    gridCy = frame.cy
    cardCx = frame.cx - frame.w / 2 + cardW / 2
    cardCy = frame.cy
  }
  if (gridW <= 0 || gridH <= 0) return null

  const widest = Math.max(...bands.map((b) => Math.min(cols, b.seats.length)))
  /** everything that scales with the cell, in cell multiples */
  let unitsH = 0
  /** and the rows of caption, which do not */
  let labelRows = 0
  let extraRows = 0
  let ragged = 0
  bands.forEach((b, i) => {
    const rows = Math.ceil(b.seats.length / cols)
    unitsH += HEAD_H + rows * GLYPH_H + (rows - 1) * ROW_GAP
    if (i) unitsH += BAND_GAP
    labelRows += rows
    extraRows += rows - 1
    if (rows > 1) ragged += (cols - (b.seats.length - (rows - 1) * cols)) / cols
  })

  /*
   * The captions take a fixed height in pixels, but which fixed height depends
   * on the font size, which is pegged to the glyph size we are still solving
   * for. Two passes settle it: the dependence is weak and clamped at both ends.
   */
  let cell = Math.min(gridW / widest, gridH / (unitsH + labelRows * GLYPH_H), MAX_CELL)
  let labelH = 0
  for (let pass = 0; pass < 3; pass++) {
    labelH = labelPx(cell * GLYPH_H) * unit
    const forGlyphs = gridH - labelRows * labelH
    if (forGlyphs <= 0) return null
    cell = Math.min(gridW / widest, forGlyphs / unitsH, MAX_CELL)
  }

  const cardScale = Math.min((cardW * 0.95) / CARD.w, (cardH * 0.9) / CARD.h)

  return {
    cell,
    labelH,
    height: cell * unitsH + labelRows * labelH,
    cols,
    stacked,
    cardScale,
    cardCx,
    cardCy,
    gridLeft,
    gridW,
    gridCy,
    unitsH,
    widest,
    extraRows,
    ragged,
  }
}

export function focusLayout(
  selected: number | null,
  filters: ThreadFilters,
  frame: Frame = DEFAULT_FRAME,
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
   * rows and reads as an accident. So each kind gets its own register, and both
   * share one cell size and one row length so they read as one system rather
   * than two unrelated bands.
   */

  const bands: Band[] = []
  const changes = seats.filter((s) => s.key === 'change')
  const structure = seats.filter((s) => s.key !== 'change')
  if (changes.length) bands.push({ key: 'change', seats: changes })
  if (structure.length) bands.push({ key: 'structure', seats: structure })

  const most = Math.max(...bands.map((b) => b.seats.length))

  /** the best row length for one orientation: largest glyphs, less what wrapping costs */
  const bestAt = (stacked: boolean): Arrangement | null => {
    let best: Arrangement | null = null
    let bestScore = -1
    for (let cols = 1; cols <= most; cols++) {
      const a = arrange(bands, frame, stacked, cols)
      if (!a) continue
      const score =
        a.cell *
        Math.max(0.05, 1 - WRAP_COST * a.extraRows) *
        Math.max(0.05, 1 - RAGGED_COST * a.ragged)
      // ties go to the longer row, which keeps the ordered run of changes intact
      if (score >= bestScore) {
        best = a
        bestScore = score
      }
    }
    return best
  }

  /*
   * The view holds the chosen hexagram beside its relations — that is the
   * design, not one of two equally good options. Stacking it above them is the
   * fallback for a window that cannot honour it, so it is reached for only when
   * the window is actually portrait or when standing them side by side would
   * leave the glyphs too small to read. Scoring the two against each other
   * instead had a full-size desktop stacking, because a card above a single row
   * of six does technically fit larger.
   */
  const side = bestAt(false)
  const stack = bestAt(true)
  const mustStack = !side || side.cell < MIN_CELL || frame.h > frame.w
  const best = (mustStack && stack) || side
  if (!best) return EMPTY

  const { cell, cols, gridCy, widest, labelH } = best
  /** one row of figures plus its captions plus the air below */
  const rowStep = cell * GLYPH_H + labelH + cell * ROW_GAP
  /*
   * The bands are set to their own measure and that block is centred in the
   * grid rect, rather than each row being centred on its own width — two
   * headings at two different indents is what reads as careless, more than any
   * single element does. So every register still hangs from one left margin;
   * the margin just isn't nailed to the frame's edge.
   */
  const measure = widest * cell
  const left = best.gridLeft + (best.gridW - measure) / 2

  const registers: FocusRegister[] = []
  let cursor = gridCy + best.height / 2

  for (const band of bands) {
    const rows = Math.ceil(band.seats.length / cols)
    const headY = cursor - (cell * HEAD_TEXT) / 2
    const ruleY = cursor - cell * (HEAD_TEXT + HEAD_TO_RULE)
    const rowTop = cursor - cell * HEAD_H

    band.seats.forEach((s, i) => {
      const row = Math.floor(i / cols)
      const col = i % cols
      s.pos.set(
        left + cell / 2 + col * cell,
        rowTop - row * rowStep - (cell * GLYPH_H) / 2,
        0,
      )
    })

    registers.push({
      key: band.key,
      label: band.key === 'change' ? 'One line moves' : 'The whole figure turns',
      hanzi: band.key === 'change' ? '變' : '象',
      at: new THREE.Vector3(left, headY, 0),
      // the rule sits clear below the heading rather than running through it,
      // so nothing has to be knocked out of it
      ruleFrom: new THREE.Vector3(left, ruleY, 0),
      ruleTo: new THREE.Vector3(left + measure, ruleY, 0),
    })

    cursor -=
      cell * HEAD_H + rows * (cell * GLYPH_H + labelH) + (rows - 1) * cell * ROW_GAP + cell * BAND_GAP
  }

  const positions = new Map<number, THREE.Vector3>()
  const cardAt = new THREE.Vector3(best.cardCx, best.cardCy, 0)
  positions.set(selected, cardAt.clone())
  for (const s of seats) positions.set(s.value, s.pos)

  return {
    seats,
    cell,
    registers,
    positions,
    cardAt,
    cardScale: best.cardScale,
    glyphScale: cell * GLYPH_H,
    cols,
    stacked: best.stacked,
    measure,
    labelH,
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
