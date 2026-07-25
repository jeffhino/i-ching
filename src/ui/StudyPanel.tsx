import { useState } from 'react'
import { HEXAGRAMS, trigramsOf } from '../data/hexagrams'
import { relationsOf } from '../data/relations'
import { structureOf, moonPhaseOf, LUMINARIES } from '../data/structure'
import { useApp } from '../store'
import { HexFigure } from './HexFigure'
import { passagesByLens, availableLenses, lensCoverage, sourceForLens, SOURCES } from '../content/sources'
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

function StructureTab({ value, jump }: { value: number; jump: (v: number) => void }) {
  const st = structureOf(value)
  const rel = relationsOf(value)
  const { lower, upper } = trigramsOf(st.hexagram)
  const lowerMoon = moonPhaseOf(lower.value)
  const upperMoon = moonPhaseOf(upper.value)

  return (
    <div className="structure">
      <section>
        <h4>The lines</h4>
        <p className="hint">
          Read bottom to top. A line is <em>correct</em> when a solid line stands in an odd place
          or a broken line in an even one; <em>central</em> in the second or fifth; and it{' '}
          <em>answers</em> when its partner across the figure is of the opposite kind.
        </p>
        {[...st.lines].reverse().map((l) => (
          <div className={`linerow ${l.ruler ? 'ruler' : ''}`} key={l.position}>
            <span className="lnum">{l.position}</span>
            <span className="lname">{l.name}</span>
            <span className="ltags">
              {l.centralAndCorrect && <em className="tag strong">central &amp; correct</em>}
              {l.central && !l.centralAndCorrect && <em className="tag">central</em>}
              {l.correct && !l.centralAndCorrect && <em className="tag">correct</em>}
              {!l.correct && !l.central && <em className="tag faint">out of place</em>}
              {l.hasCorrespondence && <em className="tag">answers {l.correspondent}</em>}
              {l.rides && <em className="tag warn">rides 乘</em>}
              {l.supports && <em className="tag">supports 承</em>}
              {l.ruler && <em className="tag strong">ruling line 卦主</em>}
            </span>
          </div>
        ))}
        <p className="tally">
          {st.correctCount} of 6 lines correctly placed · {st.correspondenceCount} of 3 pairs answering
        </p>
      </section>

      {st.notes.length > 0 && (
        <section>
          <h4>Remarks</h4>
          {st.notes.map((n, i) => (
            <p className="remark" key={i}>{n}</p>
          ))}
        </section>
      )}

      <section>
        <h4>Composition</h4>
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
          <div className="fact">
            <span className="k">King Wen pair</span>
            <button className="v link" onClick={() => jump(st.pair.value)}>
              {st.pair.kw} · {st.pair.english}
            </button>
          </div>
          <div className="fact">
            <span className="k">House 八宮</span>
            <span className="v">
              {st.house.houseName} · {st.house.label} {st.house.labelCn}
            </span>
          </div>
          {st.sovereign && (
            <div className="fact">
              <span className="k">Sovereign 消息</span>
              <span className="v">
                month {st.sovereign.month} {st.sovereign.branch} · {st.sovereign.phase}
              </span>
            </div>
          )}
        </div>
      </section>

      {(lowerMoon || upperMoon || LUMINARIES[lower.value] || LUMINARIES[upper.value]) && (
        <section>
          <h4>Moon 納甲</h4>
          <p className="hint">
            The trigram figures draw the moon: a returning sliver of light is one solid line, half
            is two, full is three, and yin eats it back to dark.
          </p>
          {[
            { t: lower, m: lowerMoon, where: 'below' },
            { t: upper, m: upperMoon, where: 'above' },
          ].map(({ t, m, where }) => (
            <div className="fact" key={where}>
              <span className="k">
                {t.symbol} {where}
              </span>
              <span className="v">
                {m
                  ? `day ${m.day} · ${m.label} · ${m.stem} ${m.direction}`
                  : LUMINARIES[t.value]
                    ? `${LUMINARIES[t.value].body} itself · ${LUMINARIES[t.value].stem}`
                    : '—'}
              </span>
            </div>
          ))}
        </section>
      )}

      <section>
        <h4>Where a single change leads</h4>
        <div className="neighbors">
          {rel.neighbors.map((n, i) => (
            <button className="v link" key={n.value} onClick={() => jump(n.value)}>
              line {i + 1} → {n.kw} · {n.english}
            </button>
          ))}
        </div>
      </section>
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
        {tab === 'structure' && <StructureTab value={selected} jump={jump} />}
        {tab === 'text' && (
          <>
            <PassageList kw={h.kw} lens="confucian" />
            <p className="attrib">{SOURCES['legge-1899'].about}</p>
          </>
        )}
        {tab === 'lenses' && (
          <>
            {lenses
              .filter((l) => l !== 'confucian')
              .map((l) => {
                const cov = lensCoverage(h.kw, l)
                const src = sourceForLens(l)
                return (
                  <div className="lens" key={l}>
                    <div className="lenshead">
                      <span className="lenscn">{LENS_LABELS[l].hanzi}</span>
                      <span className="lensname">{LENS_LABELS[l].label}</span>
                      <span className="lensblurb">{LENS_LABELS[l].blurb}</span>
                    </div>
                    {cov.lines > 0 && cov.lines < 6 && (
                      <p className="thin">
                        {src?.label ?? 'This source'} separates line-by-line commentary for only{' '}
                        {cov.lines} of 6 lines here — the rest reads as continuous commentary.
                      </p>
                    )}
                    <PassageList kw={h.kw} lens={l} />
                    {src && <p className="attrib">{src.about}</p>}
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
