import * as THREE from 'three'
import { changeNeighbors, inverse, complement, nuclear } from '../data/relations'
import type { ThreadFilters } from '../store'

/**
 * The relations view: one hexagram held on the left, everything it is related
 * to arranged on the right.
 *
 * The arrangement is recomputed whenever the filters change. Nothing here
 * animates — the scene damps every node toward whatever this returns, so
 * changing the answer IS the transition.
 */

export const FOCUS_POS = new THREE.Vector3(-5.6, 0, 0)

const COL_X = 0.6
const COL_GAP = 2.15
const ROW_GAP = 1.75
const GROUP_GAP = 0.85
/** widest a band may run before it wraps */
const PER_ROW = 3

export type RelationKey = 'change' | 'inverse' | 'complement' | 'nuclear'

export interface FocusGroup {
  key: RelationKey
  label: string
  hanzi: string
  /** hexagram values, in the order they should read */
  members: number[]
  /** where the band's caption sits */
  captionAt: THREE.Vector3
}

export interface FocusLayout {
  /** hexagram value → where it belongs, for everything participating */
  positions: Map<number, THREE.Vector3>
  groups: FocusGroup[]
  /** vertical extent of the right-hand arrangement, for framing the camera */
  height: number
}

const EMPTY: FocusLayout = { positions: new Map(), groups: [], height: 0 }

/**
 * A relation may resolve to the hexagram itself — every hexagram is its own
 * double nucleus in four cases, eight are their own inverse. Showing a node
 * pointing at itself is noise, so those drop out of the arrangement.
 */
function membersFor(key: RelationKey, value: number): number[] {
  switch (key) {
    case 'change':
      return changeNeighbors(value)
    case 'inverse': {
      const v = inverse(value)
      return v === value ? [] : [v]
    }
    case 'complement':
      return [complement(value)]
    case 'nuclear': {
      const v = nuclear(value)
      return v === value ? [] : [v]
    }
  }
}

const LABELS: Record<RelationKey, { label: string; hanzi: string }> = {
  change: { label: 'Change', hanzi: '變' },
  inverse: { label: 'Inverse', hanzi: '綜' },
  complement: { label: 'Complement', hanzi: '錯' },
  nuclear: { label: 'Nuclear', hanzi: '互' },
}

const ORDER: RelationKey[] = ['change', 'inverse', 'complement', 'nuclear']

export function focusLayout(selected: number | null, filters: ThreadFilters): FocusLayout {
  if (selected === null) return EMPTY

  const active = ORDER.filter((k) => filters[k])
    .map((key) => ({ key, members: membersFor(key, selected) }))
    .filter((g) => g.members.length > 0)

  if (!active.length) return { positions: new Map(), groups: [], height: 0 }

  // measure first: each band is as tall as the rows it needs
  const bands = active.map((g) => ({ ...g, rows: Math.ceil(g.members.length / PER_ROW) }))
  const height =
    bands.reduce((h, b) => h + b.rows * ROW_GAP, 0) + GROUP_GAP * (bands.length - 1)

  const positions = new Map<number, THREE.Vector3>()
  positions.set(selected, FOCUS_POS.clone())

  const groups: FocusGroup[] = []
  let cursor = height / 2

  for (const band of bands) {
    const bandHeight = band.rows * ROW_GAP
    const top = cursor - ROW_GAP / 2

    band.members.forEach((m, i) => {
      const row = Math.floor(i / PER_ROW)
      const col = i % PER_ROW
      // a short final row centres itself under the ones above
      const inRow = Math.min(PER_ROW, band.members.length - row * PER_ROW)
      const rowWidth = (inRow - 1) * COL_GAP
      const fullWidth = (Math.min(PER_ROW, band.members.length) - 1) * COL_GAP
      const x = COL_X + (fullWidth - rowWidth) / 2 + col * COL_GAP
      positions.set(m, new THREE.Vector3(x, top - row * ROW_GAP, 0))
    })

    groups.push({
      key: band.key,
      ...LABELS[band.key],
      members: band.members,
      captionAt: new THREE.Vector3(COL_X - COL_GAP * 0.78, top, 0),
    })

    cursor -= bandHeight + GROUP_GAP
  }

  return { positions, groups, height }
}

/**
 * Where a node goes when it takes no part in the arrangement: straight back
 * from where it stood on the mountain. It recedes in place rather than sliding
 * across the view, so the mountain reads as falling away behind the pair.
 */
export function exileFor(home: THREE.Vector3, target: THREE.Vector3): THREE.Vector3 {
  return target.copy(home).setZ(home.z - 34)
}
