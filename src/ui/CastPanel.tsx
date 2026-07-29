import { useEffect, useRef, useState } from 'react'
import { HEXAGRAMS } from '../data/hexagrams'
import { readingRule } from '../data/structure'
import { yilinFor } from '../content/sources'
import { isMoving, isYang, type Cast } from '../data/cast'
import { useApp } from '../store'

const REDUCED =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** How long a line takes to settle, and the pause between them. */
const LINE_MS = 420

/**
 * A hexagram as it was cast: bottom line first in the drawing, top line first
 * on screen. Moving lines carry their mark here rather than in a second layer,
 * the same way the figures in the relations view do.
 */
function CastFigure({ cast, shown }: { cast: Cast; shown: number }) {
  const rows = [...cast.lines].reverse()
  return (
    <div className="cast-figure">
      {rows.map((line, i) => {
        const number = 6 - i
        const visible = number <= shown
        return (
          <div
            key={number}
            className={`cast-line ${isYang(line.value) ? 'yang' : 'yin'} ${
              isMoving(line.value) ? 'moving' : ''
            } ${visible ? 'in' : ''}`}
          >
            {isYang(line.value) ? <span /> : (
              <>
                <span />
                <span />
              </>
            )}
            <em className="cast-num">{line.value}</em>
          </div>
        )
      })}
    </div>
  )
}

function Reading({ cast }: { cast: Cast }) {
  const primary = HEXAGRAMS[cast.primary]
  const resulting = cast.resulting !== null ? HEXAGRAMS[cast.resulting] : null
  const rule = readingRule(cast.primary, cast.moving)
  const verse = resulting ? yilinFor(primary.kw, resulting.kw) : null

  return (
    <div className="cast-reading">
      <div className="cast-outcome">
        <div className="cast-hex">
          <span className="cast-hanzi">{primary.hanzi}</span>
          <span className="cast-name">
            {primary.kw} · {primary.english}
          </span>
        </div>
        {resulting && (
          <>
            <span className="cast-arrow" aria-hidden="true">
              →
            </span>
            <div className="cast-hex">
              <span className="cast-hanzi">{resulting.hanzi}</span>
              <span className="cast-name">
                {resulting.kw} · {resulting.english}
              </span>
            </div>
          </>
        )}
      </div>

      <p className="cast-rule">{rule.rule}</p>

      {rule.readOriginalLines.length > 0 && (
        <p className="cast-lines-to-read">
          Read {rule.readOriginalLines.length === 1 ? 'line' : 'lines'}{' '}
          {rule.readOriginalLines.join(', ')} of {primary.english}
          {rule.readTransformedLines.length > 0 && resulting && (
            <>
              , then {rule.readTransformedLines.length === 1 ? 'line' : 'lines'}{' '}
              {rule.readTransformedLines.join(', ')} of {resulting.english}
            </>
          )}
          .
        </p>
      )}

      {verse && (
        <div className="cast-verse">
          <h4>
            The Forest of Changes <span className="cn">焦氏易林</span>
          </h4>
          <p>{verse.verse}</p>
          {verse.original && <p className="cast-verse-cn">{verse.original}</p>}
        </div>
      )}
    </div>
  )
}

export function CastPanel() {
  const open = useApp((s) => s.castOpen)
  const setOpen = useApp((s) => s.setCastOpen)
  const consult = useApp((s) => s.consult)
  const casts = useApp((s) => s.casts)
  const activeId = useApp((s) => s.activeCast)
  const recall = useApp((s) => s.recallCast)
  const forget = useApp((s) => s.forgetCast)
  const setStudyOpen = useApp((s) => s.setStudyOpen)

  const [question, setQuestion] = useState('')
  const [shown, setShown] = useState(6)
  const [drawing, setDrawing] = useState(false)
  const timers = useRef<number[]>([])

  useEffect(
    () => () => {
      for (const t of timers.current) clearTimeout(t)
    },
    [],
  )

  const active = casts.find((c) => c.id === activeId) ?? null

  const draw = () => {
    consult(question.trim())
    setStudyOpen(false)
    if (REDUCED) {
      setShown(6)
      return
    }
    // eighteen divisions produce the lines from the bottom up, and the reading
    // is built in that order, so it is revealed in that order too
    setDrawing(true)
    setShown(0)
    for (const t of timers.current) clearTimeout(t)
    timers.current = []
    for (let line = 1; line <= 6; line++) {
      timers.current.push(
        window.setTimeout(() => {
          setShown(line)
          if (line === 6) setDrawing(false)
        }, line * LINE_MS),
      )
    }
  }

  if (!open) return null

  return (
    <aside className="study-panel cast-panel">
      <button className="study-close" onClick={() => setOpen(false)} aria-label="Close">
        ×
      </button>

      <div className="cast-head">
        <h3>Consult the oracle</h3>
        <span className="cn">蓍法 · the yarrow stalks</span>
      </div>

      <label className="cast-ask">
        <span>What is being asked?</span>
        <input
          type="text"
          value={question}
          placeholder="optional — a question to remember it by"
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !drawing) draw()
          }}
        />
      </label>

      <button className="studybtn cast-draw" onClick={draw} disabled={drawing}>
        {drawing ? 'Dividing…' : 'Divide the stalks'}
      </button>

      {active && (
        <>
          <CastFigure cast={active} shown={shown} />
          {shown === 6 && <Reading cast={active} />}
        </>
      )}

      {casts.length > 0 && (
        <div className="cast-journal">
          <h4>Earlier readings</h4>
          {casts.map((c) => {
            const h = HEXAGRAMS[c.primary]
            const to = c.resulting !== null ? HEXAGRAMS[c.resulting] : null
            return (
              <div key={c.id} className={`cast-entry ${c.id === activeId ? 'on' : ''}`}>
                <button
                  className="cast-recall"
                  onClick={() => {
                    recall(c.id)
                    setShown(6)
                  }}
                >
                  <span className="ce-when">
                    {new Date(c.at).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                  <span className="ce-hex">
                    {h.kw} · {h.english}
                    {to && ` → ${to.kw} · ${to.english}`}
                  </span>
                  {c.question && <span className="ce-q">{c.question}</span>}
                </button>
                <button className="cast-forget" onClick={() => forget(c.id)} aria-label="Forget this reading">
                  ×
                </button>
              </div>
            )
          })}
        </div>
      )}
    </aside>
  )
}
