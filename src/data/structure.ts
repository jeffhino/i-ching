import { HEXAGRAMS, BY_KW, type Hexagram } from './hexagrams'
import { TRIGRAMS } from './trigrams'
import { yangCount, nuclear } from './relations'

/**
 * Classical structural analysis — everything the tradition reads off a
 * hexagram's shape before any commentary is consulted. All of it is computed
 * from the 6-bit line structure, so it is exact and needs no source text.
 *
 * Line numbering follows the tradition: line 1 is the BOTTOM line, line 6 the
 * top. (Internally bit 0 = line 1.)
 */

/* ------------------------------------------------------------- line analysis */

export interface LineAnalysis {
  /** 1–6, bottom to top */
  position: number
  yang: boolean
  /** 當位 — yang in an odd place or yin in an even place */
  correct: boolean
  /** 中 — line 2 (center of the lower trigram) or 5 (center of the upper) */
  central: boolean
  /** 中正 — both central and correct: the tradition's ideal */
  centralAndCorrect: boolean
  /** 應 — the partner line (1↔4, 2↔5, 3↔6) */
  correspondent: number
  /** 有應 — partner is of the opposite kind, so the two resonate */
  hasCorrespondence: boolean
  /** 承 — a yin line directly supporting the yang line above it */
  supports: boolean
  /** 乘 — a yin line riding immediately above a yang line (improper) */
  rides: boolean
  /** classical name of the line, e.g. "nine in the second place" */
  name: string
  /** 卦主 — a ruling line of the hexagram */
  ruler: boolean
}

const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'top']

export function lineName(position: number, yang: boolean): string {
  const kind = yang ? 'nine' : 'six'
  if (position === 1) return `${kind} at the beginning`
  if (position === 6) return `${kind} at the top`
  return `${kind} in the ${ORDINALS[position - 1]} place`
}

/**
 * 卦主 ruling lines — HEURISTIC, not canonical.
 *
 * The tradition distinguishes 成卦之主 (the line that makes the hexagram what
 * it is, regardless of position or virtue) from 主卦之主 (the line that
 * governs it, which must be well-placed — almost always the fifth). The
 * authoritative list is Li Guangdi's 周易折中 (1715), it is contested for
 * several hexagrams, and it genuinely cannot be derived from the figure.
 *
 * What follows are the two rules that hold most reliably — a lone line of its
 * kind rules the hexagram it distinguishes, and an occupied fifth place
 * governs — and they should be replaced by the 折中 table as data.
 */
export function rulingLines(value: number): number[] {
  const rulers = new Set<number>()
  const yangs = yangCount(value)

  if (yangs === 1) {
    for (let i = 0; i < 6; i++) if (value & (1 << i)) rulers.add(i + 1)
  } else if (yangs === 5) {
    for (let i = 0; i < 6; i++) if (!(value & (1 << i))) rulers.add(i + 1)
  }

  // the fifth place is the seat of governance when it is properly occupied
  if (value & (1 << 4)) rulers.add(5)

  return [...rulers].sort((a, b) => a - b)
}

export function analyzeLine(value: number, position: number): LineAnalysis {
  const bit = position - 1
  const yang = Boolean(value & (1 << bit))
  const correct = yang === (position % 2 === 1)
  const central = position === 2 || position === 5
  const correspondent = position <= 3 ? position + 3 : position - 3
  const partnerYang = Boolean(value & (1 << (correspondent - 1)))
  const below = position > 1 ? Boolean(value & (1 << (bit - 1))) : null
  const above = position < 6 ? Boolean(value & (1 << (bit + 1))) : null

  return {
    position,
    yang,
    correct,
    central,
    centralAndCorrect: central && correct,
    correspondent,
    hasCorrespondence: yang !== partnerYang,
    supports: !yang && above === true,
    rides: !yang && below === true,
    name: lineName(position, yang),
    ruler: rulingLines(value).includes(position),
  }
}

export function analyzeLines(value: number): LineAnalysis[] {
  return Array.from({ length: 6 }, (_, i) => analyzeLine(value, i + 1))
}

/* -------------------------------------------------- twelve sovereign hexagrams */

export interface SovereignPhase {
  kw: number
  /** lunar month number, 1–12 */
  month: number
  /** earthly branch of the month */
  branch: string
  /** waxing yang (息) or waning yang (消) */
  phase: 'waxing' | 'waning'
  note: string
}

/**
 * 十二消息卦 — the twelve "sovereign" hexagrams, yang waxing from the winter
 * solstice to pure Qian, then waning to pure Kun. The backbone of the Taoist
 * alchemical calendar and of 卦氣 hexagram-energy theory.
 */
export const SOVEREIGN: SovereignPhase[] = [
  { kw: 24, month: 11, branch: '子', phase: 'waxing', note: 'winter solstice — one yang returns' },
  { kw: 19, month: 12, branch: '丑', phase: 'waxing', note: 'yang approaches' },
  { kw: 11, month: 1, branch: '寅', phase: 'waxing', note: 'heaven and earth in exchange' },
  { kw: 34, month: 2, branch: '卯', phase: 'waxing', note: 'spring equinox — the great grows strong' },
  { kw: 43, month: 3, branch: '辰', phase: 'waxing', note: 'the last yin is broken through' },
  { kw: 1, month: 4, branch: '巳', phase: 'waxing', note: 'pure yang' },
  { kw: 44, month: 5, branch: '午', phase: 'waning', note: 'summer solstice — one yin comes to meet' },
  { kw: 33, month: 6, branch: '未', phase: 'waning', note: 'yang retreats' },
  { kw: 12, month: 7, branch: '申', phase: 'waning', note: 'heaven and earth cease to exchange' },
  { kw: 20, month: 8, branch: '酉', phase: 'waning', note: 'autumn equinox — contemplation' },
  { kw: 23, month: 9, branch: '戌', phase: 'waning', note: 'the last yang is stripped away' },
  { kw: 2, month: 10, branch: '亥', phase: 'waning', note: 'pure yin' },
]

export function sovereignOf(kw: number): SovereignPhase | null {
  return SOVEREIGN.find((s) => s.kw === kw) ?? null
}

/* ------------------------------------------------------------- najia moon phases */

export interface MoonPhase {
  /** trigram value */
  trigram: number
  /** heavenly stem 天干 */
  stem: string
  /** day of the lunar month */
  day: number
  /** compass direction the moon is seen in */
  direction: string
  label: string
}

/**
 * 納甲 — the lunar-phase scheme of the 周易參同契 (聖人上觀章第四).
 *
 * The trigrams are matched to the moon across a synodic month, and the match
 * is not arbitrary: the figures draw the moon. 震 ☳ has one yang at the bottom
 * — a sliver of light returning. 兌 ☱ has two — half lit. 乾 ☰ has three — full.
 * Then yin enters from below and eats the light back: 巽 ☴ one, 艮 ☶ two,
 * 坤 ☷ dark. Kan and Li stand outside the cycle, being the moon and sun
 * themselves.
 */
export const MOON_PHASES: MoonPhase[] = [
  { trigram: 1, stem: '庚', day: 3, direction: 'west', label: 'first crescent' },
  { trigram: 3, stem: '丁', day: 8, direction: 'south', label: 'first quarter 上弦' },
  { trigram: 7, stem: '甲', day: 15, direction: 'east', label: 'full moon' },
  { trigram: 6, stem: '辛', day: 16, direction: 'dawn', label: 'waning begins' },
  { trigram: 4, stem: '丙', day: 23, direction: 'south', label: 'last quarter 下弦' },
  { trigram: 0, stem: '乙', day: 30, direction: 'northeast', label: 'dark moon 晦' },
]

/** 坎 and 離 sit outside the lunar cycle, being moon and sun themselves. */
export const LUMINARIES: Record<number, { stem: string; body: string }> = {
  2: { stem: '戊', body: 'the moon' },
  5: { stem: '己', body: 'the sun' },
}

export function moonPhaseOf(trigram: number): MoonPhase | null {
  return MOON_PHASES.find((m) => m.trigram === trigram) ?? null
}

/* ------------------------------------------------------ Jing Fang eight houses */

export interface HousePlacement {
  /** trigram value of the house head (its doubled pure hexagram) */
  house: number
  /** 0 = 本宮 pure, 1–5 = generations, 6 = 遊魂, 7 = 歸魂 */
  rank: number
  label: string
  labelCn: string
}

const RANK_LABELS: [string, string][] = [
  ['pure', '本宮'],
  ['first generation', '一世'],
  ['second generation', '二世'],
  ['third generation', '三世'],
  ['fourth generation', '四世'],
  ['fifth generation', '五世'],
  ['wandering soul', '遊魂'],
  ['returning soul', '歸魂'],
]

/**
 * 京房八宮 — Jing Fang's eight houses. Each pure hexagram heads a house whose
 * members are produced by changing lines 1→5 in turn, then reverting line 4
 * (遊魂 wandering soul), then restoring the original lower trigram
 * (歸魂 returning soul).
 */
export const HOUSES: Map<number, HousePlacement> = (() => {
  const map = new Map<number, HousePlacement>()
  for (const t of [7, 3, 5, 1, 6, 2, 4, 0]) {
    const head = t | (t << 3)
    let v = head
    map.set(v, { house: t, rank: 0, label: RANK_LABELS[0][0], labelCn: RANK_LABELS[0][1] })
    for (let gen = 1; gen <= 5; gen++) {
      v ^= 1 << (gen - 1)
      map.set(v, { house: t, rank: gen, label: RANK_LABELS[gen][0], labelCn: RANK_LABELS[gen][1] })
    }
    const wandering = v ^ (1 << 3)
    map.set(wandering, { house: t, rank: 6, label: RANK_LABELS[6][0], labelCn: RANK_LABELS[6][1] })
    const returning = (wandering & 0b111000) | t
    map.set(returning, { house: t, rank: 7, label: RANK_LABELS[7][0], labelCn: RANK_LABELS[7][1] })
  }
  return map
})()

export function houseOf(value: number): HousePlacement & { houseName: string } {
  const p = HOUSES.get(value)!
  return { ...p, houseName: `${TRIGRAMS[p.house].hanzi} ${TRIGRAMS[p.house].english}` }
}

/* --------------------------------------------------------- reading the change */

export interface ReadingRule {
  movingCount: number
  /** what the tradition says to read */
  guidance: string
}

/**
 * Zhu Xi's rules (易學啟蒙, 1186) for which text governs a cast.
 *
 * Two honest caveats. Zhu Xi's three-line rule defers to a chart rather than a
 * formula (「有圖在後」), so what we give for that case is a summary, not his
 * full procedure. And the rules are contested: 韓邦奇's 啟蒙意見 inverts the
 * two- and four-line primacy. They are also a 12th-century systematisation —
 * the ~22 divinations recorded in the 左傳 and 國語 do not obey them once
 * more than one line moves.
 */
export function readingRule(value: number, movingLines: number[]): {
  rule: string
  /** line numbers (1–6) of the ORIGINAL hexagram to read, in priority order */
  readOriginalLines: number[]
  /** line numbers of the TRANSFORMED hexagram to read */
  readTransformedLines: number[]
  /** whether to read the judgment of the original / transformed hexagram */
  readOriginalJudgment: boolean
  readTransformedJudgment: boolean
} {
  const n = movingLines.length
  const sorted = [...movingLines].sort((a, b) => a - b)
  const still = [1, 2, 3, 4, 5, 6].filter((l) => !movingLines.includes(l))

  switch (n) {
    case 0:
      return {
        rule: 'No lines move: the situation is stable. Read the judgment of the hexagram alone.',
        readOriginalLines: [],
        readTransformedLines: [],
        readOriginalJudgment: true,
        readTransformedJudgment: false,
      }
    case 1:
      return {
        rule: 'One line moves: that line speaks. Read its text, with the transformed hexagram as the direction of travel.',
        readOriginalLines: sorted,
        readTransformedLines: [],
        readOriginalJudgment: true,
        readTransformedJudgment: false,
      }
    case 2:
      return {
        rule: 'Two lines move: read both, the upper line taking precedence.',
        readOriginalLines: [...sorted].reverse(),
        readTransformedLines: [],
        readOriginalJudgment: false,
        readTransformedJudgment: true,
      }
    case 3:
      return {
        rule: 'Three lines move: the change is balanced between the two hexagrams. Read both judgments, the original governing.',
        readOriginalLines: [sorted[1]],
        readTransformedLines: [],
        readOriginalJudgment: true,
        readTransformedJudgment: true,
      }
    case 4:
      return {
        rule: 'Four lines move: the transformed hexagram now speaks. Read its two still lines, the lower governing.',
        readOriginalLines: [],
        readTransformedLines: still,
        readOriginalJudgment: false,
        readTransformedJudgment: true,
      }
    case 5:
      return {
        rule: 'Five lines move: read the one still line in the transformed hexagram.',
        readOriginalLines: [],
        readTransformedLines: still,
        readOriginalJudgment: false,
        readTransformedJudgment: true,
      }
    default:
      if (value === 0b111111)
        return {
          rule: 'All six lines move in the Creative: read 用九 "there appears a flight of dragons without heads — good fortune."',
          readOriginalLines: [],
          readTransformedLines: [],
          readOriginalJudgment: true,
          readTransformedJudgment: true,
        }
      if (value === 0)
        return {
          rule: 'All six lines move in the Receptive: read 用六 "lasting perseverance furthers."',
          readOriginalLines: [],
          readTransformedLines: [],
          readOriginalJudgment: true,
          readTransformedJudgment: true,
        }
      return {
        rule: 'All six lines move: the situation turns wholly into its opposite. Read the transformed hexagram’s judgment.',
        readOriginalLines: [],
        readTransformedLines: [],
        readOriginalJudgment: false,
        readTransformedJudgment: true,
      }
  }
}

/* ------------------------------------------------------------ full assessment */

export interface Structure {
  hexagram: Hexagram
  lines: LineAnalysis[]
  rulers: number[]
  nuclear: Hexagram
  house: ReturnType<typeof houseOf>
  sovereign: SovereignPhase | null
  /** King Wen pair partner (hexagrams are traditionally read in 32 pairs) */
  pair: Hexagram
  /** count of lines standing in their correct places */
  correctCount: number
  /** how many of the three correspondence pairs resonate */
  correspondenceCount: number
  /** short structural remarks worth surfacing in the UI */
  notes: string[]
}

export function structureOf(value: number): Structure {
  const hexagram = HEXAGRAMS[value]
  const lines = analyzeLines(value)
  const rulers = rulingLines(value)
  const correctCount = lines.filter((l) => l.correct).length
  const correspondenceCount = [1, 2, 3].filter((p) => lines[p - 1].hasCorrespondence).length
  const pair = BY_KW[hexagram.kw % 2 === 1 ? hexagram.kw + 1 : hexagram.kw - 1]

  const notes: string[] = []
  if (correctCount === 6) notes.push('Every line stands in its correct place — the only such hexagram besides its partner.')
  if (correctCount === 0) notes.push('No line stands in its correct place.')
  if (correspondenceCount === 3) notes.push('All three pairs of lines correspond: the hexagram resonates throughout.')
  if (correspondenceCount === 0) notes.push('No line finds its correspondent: nothing in this situation answers to anything else.')
  const l2 = lines[1]
  const l5 = lines[4]
  if (l2.centralAndCorrect && l5.centralAndCorrect)
    notes.push('Both central places are correctly occupied — the strongest structural position in the book.')
  if (nuclear(value) === value) notes.push('Its nuclear hexagram is itself: the situation contains only itself.')
  // taking the nucleus twice lands every hexagram in {1, 2, 63, 64}
  const nn = HEXAGRAMS[nuclear(nuclear(value))].kw
  if ([1, 2, 63, 64].includes(hexagram.kw))
    notes.push('One of the four hexagrams every other one drains into when its nucleus is taken twice.')
  else notes.push(`Its nucleus taken twice gives ${nn} — as it must, for every hexagram.`)
  const sov = sovereignOf(hexagram.kw)
  if (sov) notes.push(`One of the twelve sovereign hexagrams — the ${sov.note}.`)

  return {
    hexagram,
    lines,
    rulers,
    nuclear: HEXAGRAMS[nuclear(value)],
    house: houseOf(value),
    sovereign: sov,
    pair,
    correctCount,
    correspondenceCount,
    notes,
  }
}
