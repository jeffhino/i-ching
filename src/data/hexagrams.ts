import { TRIGRAMS } from './trigrams'

export interface Hexagram {
  /** 6-bit value, bit 0 = bottom line, 1 = yang */
  value: number
  /** King Wen number 1–64 */
  kw: number
  pinyin: string
  hanzi: string
  english: string
  /** lower trigram value */
  lower: number
  /** upper trigram value */
  upper: number
  /** lines bottom-up, true = yang */
  lines: boolean[]
}

/** King Wen number by `${lowerTrigram},${upperTrigram}` */
const KW: Record<string, number> = {
  '7,7': 1, '0,0': 2, '1,2': 3, '2,4': 4, '7,2': 5, '2,7': 6, '2,0': 7, '0,2': 8,
  '7,6': 9, '3,7': 10, '7,0': 11, '0,7': 12, '5,7': 13, '7,5': 14, '4,0': 15, '0,1': 16,
  '1,3': 17, '6,4': 18, '3,0': 19, '0,6': 20, '1,5': 21, '5,4': 22, '0,4': 23, '1,0': 24,
  '1,7': 25, '7,4': 26, '1,4': 27, '6,3': 28, '2,2': 29, '5,5': 30, '4,3': 31, '6,1': 32,
  '4,7': 33, '7,1': 34, '0,5': 35, '5,0': 36, '5,6': 37, '3,5': 38, '4,2': 39, '2,1': 40,
  '3,4': 41, '1,6': 42, '7,3': 43, '6,7': 44, '0,3': 45, '6,0': 46, '2,3': 47, '6,2': 48,
  '5,3': 49, '6,5': 50, '1,1': 51, '4,4': 52, '4,6': 53, '3,1': 54, '5,1': 55, '4,5': 56,
  '6,6': 57, '3,3': 58, '2,6': 59, '3,2': 60, '3,6': 61, '4,1': 62, '5,2': 63, '2,5': 64,
}

/**
 * [pinyin, hanzi, english] indexed by King Wen number.
 *
 * The English names are plain-sense renderings of the Chinese, deliberately
 * NOT the Wilhelm/Baynes set ("The Creative", "Work on What Has Been
 * Spoiled", "Preponderance of the Great"…), which remains under copyright
 * until 2045-2062. Where an obvious rendering coincides with theirs
 * (Modesty, Waiting, The Well) that is convergence on the plain meaning,
 * not derivation.
 */
const NAMES: Record<number, [string, string, string]> = {
  1: ['Qián', '乾', 'Heaven'],
  2: ['Kūn', '坤', 'Earth'],
  3: ['Zhūn', '屯', 'Sprouting'],
  4: ['Méng', '蒙', 'Youthful Ignorance'],
  5: ['Xū', '需', 'Waiting'],
  6: ['Sòng', '訟', 'Contention'],
  7: ['Shī', '師', 'The Army'],
  8: ['Bǐ', '比', 'Alliance'],
  9: ['Xiǎo Chù', '小畜', 'Small Restraint'],
  10: ['Lǚ', '履', 'Treading'],
  11: ['Tài', '泰', 'Peace'],
  12: ['Pǐ', '否', 'Obstruction'],
  13: ['Tóng Rén', '同人', 'Fellowship'],
  14: ['Dà Yǒu', '大有', 'Great Possession'],
  15: ['Qiān', '謙', 'Modesty'],
  16: ['Yù', '豫', 'Delight'],
  17: ['Suí', '隨', 'Following'],
  18: ['Gǔ', '蠱', 'Decay'],
  19: ['Lín', '臨', 'Approaching'],
  20: ['Guān', '觀', 'Observing'],
  21: ['Shì Kè', '噬嗑', 'Biting Through'],
  22: ['Bì', '賁', 'Adornment'],
  23: ['Bō', '剝', 'Stripping Away'],
  24: ['Fù', '復', 'Returning'],
  25: ['Wú Wàng', '無妄', 'Without Falsehood'],
  26: ['Dà Chù', '大畜', 'Great Restraint'],
  27: ['Yí', '頤', 'The Jaws'],
  28: ['Dà Guò', '大過', 'Great Excess'],
  29: ['Kǎn', '坎', 'The Pit'],
  30: ['Lí', '離', 'Radiance'],
  31: ['Xián', '咸', 'Reciprocity'],
  32: ['Héng', '恆', 'Constancy'],
  33: ['Dùn', '遯', 'Retreat'],
  34: ['Dà Zhuàng', '大壯', 'Great Vigor'],
  35: ['Jìn', '晉', 'Advance'],
  36: ['Míng Yí', '明夷', 'Light Wounded'],
  37: ['Jiā Rén', '家人', 'The Household'],
  38: ['Kuí', '睽', 'Divergence'],
  39: ['Jiǎn', '蹇', 'Lameness'],
  40: ['Xiè', '解', 'Release'],
  41: ['Sǔn', '損', 'Decrease'],
  42: ['Yì', '益', 'Increase'],
  43: ['Guài', '夬', 'Resolution'],
  44: ['Gòu', '姤', 'Encounter'],
  45: ['Cuì', '萃', 'Gathering'],
  46: ['Shēng', '升', 'Ascending'],
  47: ['Kùn', '困', 'Confinement'],
  48: ['Jǐng', '井', 'The Well'],
  49: ['Gé', '革', 'Molting'],
  50: ['Dǐng', '鼎', 'The Cauldron'],
  51: ['Zhèn', '震', 'Thunder'],
  52: ['Gèn', '艮', 'Stillness'],
  53: ['Jiàn', '漸', 'Gradual Advance'],
  54: ['Guī Mèi', '歸妹', 'Marrying the Maiden'],
  55: ['Fēng', '豐', 'Abundance'],
  56: ['Lǚ', '旅', 'The Traveler'],
  57: ['Xùn', '巽', 'Wind'],
  58: ['Duì', '兌', 'Joy'],
  59: ['Huàn', '渙', 'Dispersion'],
  60: ['Jié', '節', 'Articulation'],
  61: ['Zhōng Fú', '中孚', 'Inner Sincerity'],
  62: ['Xiǎo Guò', '小過', 'Small Excess'],
  63: ['Jì Jì', '既濟', 'Already Across'],
  64: ['Wèi Jì', '未濟', 'Not Yet Across'],
}

/** All 64 hexagrams, indexed by 6-bit value */
export const HEXAGRAMS: Hexagram[] = Array.from({ length: 64 }, (_, value) => {
  const lower = value & 7
  const upper = (value >> 3) & 7
  const kw = KW[`${lower},${upper}`]
  const [pinyin, hanzi, english] = NAMES[kw]
  return {
    value,
    kw,
    pinyin,
    hanzi,
    english,
    lower,
    upper,
    lines: Array.from({ length: 6 }, (_, i) => Boolean(value & (1 << i))),
  }
})

/** Hexagrams by King Wen number (1-indexed) */
export const BY_KW: Hexagram[] = []
for (const h of HEXAGRAMS) BY_KW[h.kw] = h

export function trigramsOf(h: Hexagram) {
  return { lower: TRIGRAMS[h.lower], upper: TRIGRAMS[h.upper] }
}
