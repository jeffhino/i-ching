/**
 * A theme is a set of semantic roles, not a bag of colors.
 * Every theme must fill every role in BOTH modes or it doesn't ship.
 * Extension discipline lives in how roles are used, not in the values:
 * grounds ~70% of any view, figures ~20%, mark under 5%.
 */
export interface ModeTokens {
  /** deepest ground — the space itself */
  void: string
  /** mid ground — panels floating in the void */
  field: string
  /** raised ground — chrome, cards */
  panel: string
  /** solid (yang) lines and primary figures */
  yang: string
  /** broken (yin) lines and secondary figures (may equal yang) */
  yin: string
  /** selection, changing lines, the seal — the rarest, hottest role */
  mark: string
  /** primary text */
  text: string
  /** secondary text */
  dim: string
  /** luminosity budget 0–1 — Ru whispers, Jade burns */
  glow: number
}

export interface Theme {
  id: string
  name: string
  hanzi: string
  dark: ModeTokens
  light: ModeTokens
}

export type Mode = 'dark' | 'light'
