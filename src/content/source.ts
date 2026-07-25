/**
 * Pluggable study-content source.
 *
 * Design decision (2026-07-25): personal vault notes are NOT imported yet,
 * but the app must support them later without restructuring. Anything that
 * can answer these questions can be a source; sources are consulted in
 * order and the first answer wins.
 *
 * Planned sources:
 *  - BuiltinSource   — public-domain classical text + hanzi (content milestone)
 *  - VaultSource     — "A Warrior's Guide to the I Ching" notes (user-authored, later)
 */
export interface StudyText {
  judgment: string
  image?: string
  lines?: string[]
  /** where this text came from, shown in the UI */
  source: string
}

export interface ContentSource {
  getStudyText(kw: number): StudyText | null
}

const sources: ContentSource[] = []

export function registerSource(source: ContentSource) {
  sources.push(source)
}

export function getStudyText(kw: number): StudyText | null {
  for (const s of sources) {
    const t = s.getStudyText(kw)
    if (t) return t
  }
  return null
}
