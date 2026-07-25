import type { Theme } from './types'

/**
 * The theme library — every chord from the round-three mood board.
 * Add new themes here; nothing else needs to change.
 */
export const THEMES: Theme[] = [
  {
    id: 'ink-five-colors',
    name: 'Ink Holds Five Colors',
    hanzi: '墨',
    dark: {
      void: '#0E0D0B', field: '#16140F', panel: '#1D1B18',
      yang: '#E9E4D8', yin: '#9C9486', mark: '#C13A21',
      text: '#E9E4D8', dim: '#9C9486', glow: 0.25,
    },
    light: {
      void: '#F6F3EA', field: '#F0ECDE', panel: '#EFEAD9',
      yang: '#14130F', yin: '#5C574E', mark: '#B33418',
      text: '#14130F', dim: '#6B655A', glow: 0.1,
    },
  },
  {
    id: 'two-powers',
    name: 'The Two Powers',
    hanzi: '儀',
    dark: {
      void: '#17191C', field: '#1C1F23', panel: '#212429',
      yang: '#E5A83C', yin: '#6E93AD', mark: '#E5A83C',
      text: '#EAE5DA', dim: '#8E8A80', glow: 0.5,
    },
    light: {
      void: '#F3F1EC', field: '#EDEAE2', panel: '#E8E5DC',
      yang: '#B07818', yin: '#3E6B85', mark: '#B07818',
      text: '#1B1D20', dim: '#6E6A5F', glow: 0.15,
    },
  },
  {
    id: 'five-phases',
    name: 'Five Phases',
    hanzi: '行',
    dark: {
      void: '#0D1219', field: '#10161F', panel: '#151C26',
      yang: '#C29245', yin: '#4F7A5E', mark: '#D9402E',
      text: '#EDEAE0', dim: '#8B95A1', glow: 0.4,
    },
    light: {
      void: '#F2F0E8', field: '#ECE9DD', panel: '#E6E2D3',
      yang: '#8A6A2F', yin: '#3E6247', mark: '#A8461F',
      text: '#1A2028', dim: '#6B7280', glow: 0.12,
    },
  },
  {
    id: 'azurite-orpiment',
    name: 'Azurite & Orpiment',
    hanzi: '青',
    dark: {
      void: '#14263F', field: '#182D49', panel: '#1B3252',
      yang: '#EFC23A', yin: '#3D8A6B', mark: '#EFC23A',
      text: '#EFE6D0', dim: '#7E93AE', glow: 0.55,
    },
    light: {
      void: '#F2EAD8', field: '#EDE3CC', panel: '#EAE0C8',
      yang: '#A8821E', yin: '#2A6B4F', mark: '#A8821E',
      text: '#1C2B42', dim: '#5E6E85', glow: 0.15,
    },
  },
  {
    id: 'underglaze-blue',
    name: 'Underglaze Blue',
    hanzi: '花',
    dark: {
      void: '#101C48', field: '#132158', panel: '#16276B',
      yang: '#F2F1E9', yin: '#7C93D6', mark: '#B23A24',
      text: '#DDE2F2', dim: '#7C93D6', glow: 0.6,
    },
    light: {
      void: '#F4F3EB', field: '#EFEDE1', panel: '#ECEADD',
      yang: '#1E3A8C', yin: '#5C74C4', mark: '#B23A24',
      text: '#1E3A8C', dim: '#6B7699', glow: 0.15,
    },
  },
  {
    id: 'sky-after-rain',
    name: 'Sky After Rain',
    hanzi: '汝',
    dark: {
      void: '#14201E', field: '#182723', panel: '#1D2C29',
      yang: '#9EC4B8', yin: '#6E8F85', mark: '#8A5A3C',
      text: '#DCE5E0', dim: '#7B948C', glow: 0.15,
    },
    light: {
      void: '#E9EEE9', field: '#E2E9E2', panel: '#DFE7DF',
      yang: '#2E4A44', yin: '#6E8F85', mark: '#7A4E33',
      text: '#22332F', dim: '#667671', glow: 0.08,
    },
  },
  {
    id: 'first-green',
    name: 'First Green',
    hanzi: '雷',
    dark: {
      void: '#101408', field: '#151B0B', panel: '#1A2110',
      yang: '#C6D93B', yin: '#7A6248', mark: '#C6D93B',
      text: '#E4E6D8', dim: '#8A8D7C', glow: 0.7,
    },
    light: {
      void: '#F2F3E6', field: '#EDEFDD', panel: '#E9EBD8',
      yang: '#6B7A14', yin: '#7A6248', mark: '#6B7A14',
      text: '#1C2210', dim: '#71755F', glow: 0.18,
    },
  },
  {
    id: 'smalt-madder',
    name: 'Smalt & Madder',
    hanzi: '胭',
    dark: {
      void: '#171A36', field: '#1C2040', panel: '#22264C',
      yang: '#D9D2C8', yin: '#8A85B0', mark: '#D94F66',
      text: '#D9D2C8', dim: '#8A85B0', glow: 0.45,
    },
    light: {
      void: '#F4F0EA', field: '#EFEAE1', panel: '#ECE7DD',
      yang: '#20233F', yin: '#6A669A', mark: '#A83248',
      text: '#20233F', dim: '#6E6A80', glow: 0.12,
    },
  },
  {
    id: 'four-emblems',
    name: 'Four Emblems',
    hanzi: '象',
    dark: {
      void: '#15131E', field: '#1A1726', panel: '#201C2E',
      yang: '#DFA640', yin: '#8E7CC0', mark: '#D0687A',
      text: '#E9E4DA', dim: '#8F8A97', glow: 0.5,
    },
    light: {
      void: '#F4F1EC', field: '#EFECE4', panel: '#EBE7DF',
      yang: '#A87718', yin: '#5C4E85', mark: '#A84858',
      text: '#1E1B28', dim: '#6E6A75', glow: 0.14,
    },
  },
  {
    id: 'mist-shadow',
    name: 'Mist & Shadow',
    hanzi: '霧',
    dark: {
      void: '#171B17', field: '#1A171D', panel: '#212123',
      yang: '#D9C285', yin: '#8B8A85', mark: '#D9C285',
      text: '#E5E1D6', dim: '#8B8A85', glow: 0.3,
    },
    light: {
      void: '#F2F0EA', field: '#EDEBE3', panel: '#EAE8E0',
      yang: '#8A7434', yin: '#7A796F', mark: '#8A7434',
      text: '#1B1B18', dim: '#6F6E66', glow: 0.1,
    },
  },
]

export const DEFAULT_THEME_ID = 'ink-five-colors'

export function themeById(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}
