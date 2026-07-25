import { HEXAGRAMS, trigramsOf } from '../data/hexagrams'
import { relationsOf } from '../data/relations'
import { THEMES } from '../themes/themes'
import { useApp } from '../store'

export function TopBar() {
  const themeId = useApp((s) => s.themeId)
  const mode = useApp((s) => s.mode)
  const setTheme = useApp((s) => s.setTheme)
  const toggleMode = useApp((s) => s.toggleMode)

  return (
    <header className="topbar">
      <div className="wordmark">
        <span className="yi">易</span>
        <span className="nm">The Mountain of Change</span>
      </div>
      <div className="topbar-right">
        <select
          className="theme-select"
          value={themeId}
          onChange={(e) => setTheme(e.target.value)}
          aria-label="Theme"
        >
          {THEMES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.hanzi} {t.name}
            </option>
          ))}
        </select>
        <button className="mode-toggle" onClick={toggleMode} aria-label="Toggle light/dark">
          {mode === 'dark' ? '☾' : '☀'}
        </button>
      </div>
    </header>
  )
}

export function Rail() {
  const threads = useApp((s) => s.threads)
  const toggleThread = useApp((s) => s.toggleThread)
  const selected = useApp((s) => s.selected)

  const items = [
    { key: 'inverse' as const, label: 'Inverse', cn: '綜' },
    { key: 'complement' as const, label: 'Complement', cn: '錯' },
    { key: 'nuclear' as const, label: 'Nuclear', cn: '互' },
  ]

  return (
    <nav className="rail">
      <div className="rail-title">Threads</div>
      <div className="rail-item on">
        <span className="rail-label">Change</span>
        <span className="rail-cn">變</span>
      </div>
      {items.map((it) => (
        <button
          key={it.key}
          className={`rail-item ${threads[it.key] ? 'on' : 'off'}`}
          onClick={() => toggleThread(it.key)}
          disabled={selected === null}
          title={selected === null ? 'Select a hexagram first' : undefined}
        >
          <span className="rail-label">{it.label}</span>
          <span className="rail-cn">{it.cn}</span>
        </button>
      ))}
    </nav>
  )
}

export function InfoStrip() {
  const selected = useApp((s) => s.selected)
  const hovered = useApp((s) => s.hovered)
  const setStudyOpen = useApp((s) => s.setStudyOpen)

  const value = hovered ?? selected
  if (value === null) {
    return (
      <footer className="infostrip">
        <span className="dimtext">
          Drag to turn the mountain · scroll to approach · click a hexagram to select it
        </span>
      </footer>
    )
  }

  const h = HEXAGRAMS[value]
  const { lower, upper } = trigramsOf(h)
  const rel = relationsOf(value)
  const invIsComp = rel.inverse.value === rel.complement.value

  return (
    <footer className="infostrip">
      <span className="strip-hanzi">{h.hanzi}</span>
      <span className="strip-name">
        {h.kw} · {h.english}
      </span>
      <span className="dimtext">
        {upper.symbol} {upper.english} over {lower.english} {lower.symbol}
      </span>
      <span className="dimtext">
        {invIsComp
          ? `inverse & complement ${rel.inverse.kw} · ${rel.inverse.english}`
          : `inverse ${rel.inverse.kw} · complement ${rel.complement.kw}`}
        {' · '}nuclear {rel.nuclear.kw} · {rel.nuclear.english}
      </span>
      {selected === value && (
        <button className="studybtn" onClick={() => setStudyOpen(true)}>
          Study
        </button>
      )}
    </footer>
  )
}
