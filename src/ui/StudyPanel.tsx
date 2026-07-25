import { useState } from 'react'
import { HEXAGRAMS, trigramsOf } from '../data/hexagrams'
import { relationsOf } from '../data/relations'
import { useApp } from '../store'
import { HexFigure } from './HexFigure'
import { getStudyText } from '../content/source'

const TABS = [
  { id: 'text', cn: '經', label: 'Text' },
  { id: 'structure', cn: '象', label: 'Structure' },
  { id: 'notes', cn: '筆', label: 'Notes' },
  { id: 'oracle', cn: '卜', label: 'Oracle' },
] as const

type TabId = (typeof TABS)[number]['id']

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
  const text = getStudyText(h.kw)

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
          <p className="placeholder">
            {text
              ? text.judgment
              : 'The classical text arrives with the content milestone (public-domain translation plus original hanzi).'}
          </p>
        )}
        {tab === 'notes' && (
          <p className="placeholder">
            Reserved for your own study notes. The notes source is pluggable — the vault importer
            lands here when you're ready to wire it.
          </p>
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
