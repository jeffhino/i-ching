import { create } from 'zustand'
import { DEFAULT_THEME_ID, themeById } from './themes/themes'
import type { Mode, ModeTokens } from './themes/types'

export interface ThreadFilters {
  change: boolean
  inverse: boolean
  complement: boolean
  nuclear: boolean
}

interface AppState {
  themeId: string
  mode: Mode
  /** 6-bit hexagram value, or null when nothing is selected */
  selected: number | null
  hovered: number | null
  threads: ThreadFilters
  studyOpen: boolean
  /** 0-5 while the user hovers a line of the laid-out hexagram card */
  cardLine: number | null
  /** bitmask of lines shift-marked as moving — a multi-line change in progress */
  pendingMask: number
  /** the relations view: one hexagram held left, its relatives arranged right */
  focus: boolean

  setTheme: (id: string) => void
  toggleMode: () => void
  select: (value: number | null) => void
  hover: (value: number | null) => void
  toggleThread: (key: keyof ThreadFilters) => void
  setStudyOpen: (open: boolean) => void
  setCardLine: (line: number | null) => void
  togglePendingLine: (bit: number) => void
  setFocus: (on: boolean) => void
}

const prefersLight =
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-color-scheme: light)').matches

export const useApp = create<AppState>((set) => ({
  themeId: DEFAULT_THEME_ID,
  mode: prefersLight ? 'light' : 'dark',
  selected: null,
  hovered: null,
  threads: { change: true, inverse: false, complement: false, nuclear: false },
  studyOpen: false,
  cardLine: null,
  pendingMask: 0,
  focus: false,

  setTheme: (id) => set({ themeId: id }),
  toggleMode: () => set((s) => ({ mode: s.mode === 'dark' ? 'light' : 'dark' })),
  select: (value) =>
    set((s) => ({
      selected: value,
      cardLine: null,
      pendingMask: 0,
      focus: value === null ? false : s.focus,
      studyOpen: value === null ? false : s.studyOpen,
    })),
  hover: (value) => set({ hovered: value }),
  toggleThread: (key) =>
    set((s) => ({ threads: { ...s.threads, [key]: !s.threads[key] } })),
  setStudyOpen: (open) => set({ studyOpen: open }),
  setCardLine: (line) => set({ cardLine: line }),
  togglePendingLine: (bit) => set((s) => ({ pendingMask: s.pendingMask ^ (1 << bit) })),
  setFocus: (on) => set({ focus: on }),
}))

export function useTokens(): ModeTokens {
  const themeId = useApp((s) => s.themeId)
  const mode = useApp((s) => s.mode)
  return themeById(themeId)[mode]
}
