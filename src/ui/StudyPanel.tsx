import { useState } from 'react'
import { HEXAGRAMS, trigramsOf } from '../data/hexagrams'
import { relationsOf } from '../data/relations'
import { useApp } from '../store'
import { HexFigure } from './HexFigure'
import { passagesByLens, availableLenses, coverageFor, SOURCES } from '../content/sources'
import { LENS_LABELS, type Lens } from '../content/types'

const TABS = [
  { id: 'text', cn: '經', label: 'Text' },
  { id: 'structure', cn: '象', label: 'Structure' },
  { id: 'lenses', cn: '禪', label: 'Lenses' },
  { id: 'oracle', cn: '卜', label: 'Oracle' },
] as const

type TabId = (typeof TABS)[number]['id']

const ROLE_LABELS: Record<string, string> = {
  judgment: 'The Judgment',
  image: 'The Image',
  line: 'The Lines',
  commentary: 'Commentary',
  note: 'Note',
}

function PassageList({ kw, lens }: { kw: number; lens: Lens }) {
  const passages = passagesByLens(kw, lens)
  if (!passages.length)
    return <p className="placeholder">Nothing from this tradition on this hexagram yet.</p>

  const whole = passages.filter((p) => p.role !== 'line')
  const lines = passages.filter((p) => p.role === 'line').sort((a, b) => (a.line ?? 0) - (b.line ?? 0))

  return (
    <div className="passages">
      {whole.map((p, i) => (
        <section className="passage" key={`w${i}`}>
          <h4>{ROLE_LABELS[p.role] ?? p.role}</h4>
          {p.original && <p className="zh">{p.original}</p>}
          <p>{p.text}</p>
        </section>
      ))}
      {lines.length > 0 && (
        <section className="passage">
          <h4>The Lines</h4>
          {lines.map((p, i) => (
            <div className="lineitem" key={`l${i}`}>
              <span className="lineno">{p.line}</span>
              <div>
                {p.original && <p className="zh">{p.original}</p>}
                <p>{p.text}</p>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}

export function StudyPanel() {
  const selected = useApp((s) => s.selected)
  const studyOpen = useApp((s) => s.studyOpen)
  const setStudyOpen = useApp((s) => s.setStudyOpen)
  const select = useApp((s) => s.select)
  const [tab, setTab] = useState<TabId>('structure')

  if (!studyOpen || selected === null) return null

  const h = HEXAGRAMS[selected]
  const { lower, upper } = trigramsOf(h)
  const rel = relationsOf(selected)
  const lenses = availableLenses(h.kw)

  const jump = (value: number) => select(value)

  return (
    <aside className="study-panel">
      <button className="study-close" onClick={() => setStudyOpen(false)} aria-label="Close">
        ×
      </button>
      <div className="study-head">
        <HexFigure value={selected} width={110} graded />
        <div className="sealstamp">{h.hanzi}</div>
        <div className="study-name">{h.english.toUpperCase()}</div>
        <div className="study-sub">
          HEXAGRAM {h.kw} · {h.pinyin.toUpperCase()}
        </div>
      </div>
      <div className="study-tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`study-tab ${tab === t.id ? 'on' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <span className="cn">{t.cn}</span>
            {t.label}
          </button>
        ))}
      </div>
      <div className="study-body">
        {tab === 'structure' && (
          <div className="facts">
            <div className="fact">
              <span className="k">Below</span>
              <span className="v">
                {lower.english}, {lower.pinyin} <span className="tri">{lower.symbol}</span>
              </span>
            </div>
            <div className="fact">
              <span className="k">Above</span>
              <span className="v">
                {upper.english}, {upper.pinyin} <span className="tri">{upper.symbol}</span>
              </span>
            </div>
            <div className="fact">
              <span className="k">Inverse 綜</span>
              <button className="v link" onClick={() => jump(rel.inverse.value)}>
                {rel.inverse.kw} · {rel.inverse.english}
              </button>
            </div>
            <div className="fact">
              <span className="k">Complement 錯</span>
              <button className="v link" onClick={() => jump(rel.complement.value)}>
                {rel.complement.kw} · {rel.complement.english}
              </button>
            </div>
            <div className="fact">
              <span className="k">Nuclear 互</span>
              <button className="v link" onClick={() => jump(rel.nuclear.value)}>
                {rel.nuclear.kw} · {rel.nuclear.english}
              </button>
            </div>
            <div className="fact col">
              <span className="k">Change-neighbors</span>
              <div className="neighbors">
                {rel.neighbors.map((n, i) => (
                  <button className="v link" key={n.value} onClick={() => jump(n.value)}>
                    line {i + 1} → {n.kw} · {n.english}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        {tab === 'text' && (
          <>
            <PassageList kw={h.kw} lens="confucian" />
            <p className="attrib">{SOURCES['legge-1882'].about}</p>
          </>
        )}
        {tab === 'lenses' && (
          <>
            {lenses
              .filter((l) => l !== 'confucian')
              .map((l) => {
                const cov = coverageFor(h.kw, 'chanjie-ouyi')
                return (
                  <div key={l}>
                    <div className="lenshead">
                      <span className="lenscn">{LENS_LABELS[l].hanzi}</span>
                      <span className="lensname">{LENS_LABELS[l].label}</span>
                      <span className="lensblurb">{LENS_LABELS[l].blurb}</span>
                    </div>
                    {l === 'buddhist' && cov.lines < 6 && (
                      <p className="thin">
                        Line-by-line commentary is {cov.lines === 0 ? 'not separated' : `only separated for ${cov.lines} of 6 lines`} in
                        this hexagram — the rest reads as continuous commentary.
                      </p>
                    )}
                    <PassageList kw={h.kw} lens={l} />
                  </div>
                )
              })}
            {lenses.filter((l) => l !== 'confucian').length === 0 && (
              <p className="placeholder">No other tradition has been wired for this hexagram yet.</p>
            )}
          </>
        )}
        {tab === 'oracle' && (
          <p className="placeholder">
            The oracle interprets only when you ask. Provider not yet wired — the interface is in
            <code> src/oracle/provider.ts</code>; the local claude CLI provider is the next
            milestone.
          </p>
        )}
      </div>
    </aside>
  )
}
