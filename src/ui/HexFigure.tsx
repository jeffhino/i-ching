import { HEXAGRAMS } from '../data/hexagrams'

interface Props {
  value: number
  /** px width of the figure */
  width?: number
  /** ink-grade the lines (Ink theme signature); otherwise yang/yin tokens */
  graded?: boolean
}

/** Six lines, top line first in the DOM, bottom line = line 1 */
export function HexFigure({ value, width = 96, graded = false }: Props) {
  const h = HEXAGRAMS[value]
  const rows = [...h.lines].reverse() // render top-down
  return (
    <div className="hexfig" style={{ width }}>
      {rows.map((yang, i) => {
        const lineIndex = 6 - i // 6 at top … 1 at bottom
        const grade = graded
          ? { opacity: 0.45 + ((lineIndex - 1) / 5) * 0.55 }
          : undefined
        return (
          <div className={`hexline ${yang ? 'yang' : 'yin'}`} key={lineIndex} style={grade}>
            {yang ? <span /> : (
              <>
                <span />
                <span />
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}
