/**
 * Content model.
 *
 * The app draws on many sources — classical Chinese, public-domain
 * translations, sectarian commentary, and the user's own notes. They are not
 * interchangeable: they differ in authority, in age, and critically in
 * LICENSE. So every fragment of text carries its provenance, and nothing can
 * enter the app without declaring where it came from and whether we may ship
 * it.
 */

export type License =
  /** ancient or pre-1929: free to reproduce */
  | 'public-domain'
  /** we generated it (e.g. our own translation of a public-domain original) */
  | 'ours'
  /** the user's own writing */
  | 'personal'
  /** under copyright — may be referenced and cited, never reproduced */
  | 'restricted'

export interface Provenance {
  /** stable id of the source, e.g. 'legge-1882', 'chanjie-ouyi' */
  sourceId: string
  license: License
  /** if this is a translation, the work being translated */
  originalWork?: string
  /** how the text was produced, when it isn't simply transcribed */
  method?: 'transcription' | 'machine-translation' | 'authored'
  /** URL or file the text was taken from */
  retrievedFrom?: string
}

export interface Source {
  id: string
  /** display name, e.g. "Legge (1882)" */
  label: string
  /** the tradition or lens this source speaks from */
  lens: Lens
  provenance: Provenance
  /** short note shown in the UI when the reader asks "what am I reading?" */
  about: string
}

/**
 * A lens is a way of reading, not a book. Several sources may share a lens
 * (Cheng Yi and Legge are both broadly Confucian/moral), and the app's core
 * move is letting the reader hold one hexagram under several lenses at once.
 */
export type Lens =
  /** the oracle of transformations — a verse per hexagram pair */
  | 'transformation'
  /** the bare Zhou oracle, before philosophy */
  | 'oracle'
  /** the Ten Wings and the Confucian moral reading */
  | 'confucian'
  /** structure, image-and-number, divinatory technique */
  | 'structural'
  /** internal alchemy, the refinement of the primordial */
  | 'taoist'
  /** mind-only, the stages of practice */
  | 'buddhist'
  /** the user's own study notes */
  | 'personal'

export const LENS_LABELS: Record<Lens, { label: string; hanzi: string; blurb: string }> = {
  transformation: {
    label: 'Transformation',
    hanzi: '林',
    blurb: 'The Forest of Changes: a verse not for a hexagram but for a passage between two.',
  },
  oracle: {
    label: 'Oracle',
    hanzi: '占',
    blurb: 'The bare Zhou text: what the diviner wrote down, before anyone explained it.',
  },
  confucian: {
    label: 'Confucian',
    hanzi: '儒',
    blurb: 'The Ten Wings and their heirs: the hexagram as a lesson in conduct and timing.',
  },
  structural: {
    label: 'Structure',
    hanzi: '象',
    blurb: 'Image and number: what the figure says through its own shape.',
  },
  taoist: {
    label: 'Taoist',
    hanzi: '道',
    blurb: 'Internal alchemy: the hexagram as a phase in refining the primordial yang.',
  },
  buddhist: {
    label: 'Buddhist',
    hanzi: '禪',
    blurb: 'Mind-only: the hexagram as a stage and a state of the practitioner’s own mind.',
  },
  personal: {
    label: 'Notes',
    hanzi: '筆',
    blurb: 'Your own study — what you have made of this hexagram.',
  },
}

/** A single addressable piece of text about a hexagram or one of its lines */
export interface Passage {
  /** original-language text, when we have it */
  original?: string
  /** English */
  text: string
  sourceId: string
  /** 1–6 when the passage concerns a specific line; absent for whole-hexagram text */
  line?: number
  /** what part of the hexagram this speaks to */
  role: 'judgment' | 'image' | 'line' | 'commentary' | 'note'
}

export interface HexagramContent {
  kw: number
  passages: Passage[]
}

/** Sources whose text we may render in full */
export function isShippable(source: Source): boolean {
  return source.provenance.license !== 'restricted'
}
