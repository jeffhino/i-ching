export interface Trigram {
  /** 3-bit value, bit 0 = bottom line, 1 = yang */
  value: number
  pinyin: string
  hanzi: string
  english: string
  symbol: string
}

export const TRIGRAMS: Record<number, Trigram> = {
  7: { value: 7, pinyin: 'Qián', hanzi: '乾', english: 'Heaven', symbol: '☰' },
  0: { value: 0, pinyin: 'Kūn', hanzi: '坤', english: 'Earth', symbol: '☷' },
  1: { value: 1, pinyin: 'Zhèn', hanzi: '震', english: 'Thunder', symbol: '☳' },
  2: { value: 2, pinyin: 'Kǎn', hanzi: '坎', english: 'Water', symbol: '☵' },
  4: { value: 4, pinyin: 'Gèn', hanzi: '艮', english: 'Mountain', symbol: '☶' },
  6: { value: 6, pinyin: 'Xùn', hanzi: '巽', english: 'Wind', symbol: '☴' },
  5: { value: 5, pinyin: 'Lí', hanzi: '離', english: 'Fire', symbol: '☲' },
  3: { value: 3, pinyin: 'Duì', hanzi: '兌', english: 'Lake', symbol: '☱' },
}
