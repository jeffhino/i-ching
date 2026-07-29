import { HEXAGRAMS, trigramsOf } from '../data/hexagrams'
import { relationsOf } from '../data/relations'
import { THEMES } from '../themes/themes'
import { useApp } from '../store'
import { yilinFor } from '../content/sources'

/**
 * The strip names whatever is under the pointer, so all four of its fields swap
 * content on every hover. Sized to their content they resized and shoved each
 * other sideways by 20-30px as the pointer crossed the lattice, which is a bar
 * of text visibly twitching under the cursor.
 *
 * Each field is therefore held at the width of the widest value it will ever
 * show: the widest string is rendered invisibly to set the box, and the real
 * value is laid over it. Measured in the actual font rather than guessed in
 * ch units, and derived from the data below so it cannot drift out of date.
 */
function Field({ widest, className = '', children }: { widest: string; className?: string; children: React.ReactNode }) {
  return (
    <span className={`strip-field ${className}`}>
      <span className="strip-widest" aria-hidden="true">
        {widest}
      </span>
      <span className="strip-value">{children}</span>
    </span>
  )
}

/**
 * The strip's buttons. They belong to every variant of the bar, because the bar
 * swaps variants on hover — it shows the Forest of Changes verse while a change
 * is being explored — and buttons that live in only one variant blink out from
 * under the pointer as the reader moves across the arrangement.
 */
function StripActions() {
  const selected = useApp((s) => s.selected)
  const focus = useApp((s) => s.focus)
  const setFocus = useApp((s) => s.setFocus)
  const setStudyOpen = useApp((s) => s.setStudyOpen)
  if (selected === null) return null
  return (
    <>
      <button className={`studybtn ghost ${focus ? 'on' : ''}`} onClick={() => setFocus(!focus)}>
        {focus ? 'Mountain' : 'Relations'}
      </button>
      <button className="studybtn" onClick={() => setStudyOpen(true)}>
        Study
      </button>
    </>
  )
}

/** The longest each strip field ever gets, over all 64 hexagrams. */
const WIDEST = (() => {
  let hanzi = ''
  let name = ''
  let trigrams = ''
  let relations = ''
  const longer = (a: string, b: string) => (b.length > a.length ? b : a)
  for (const h of HEXAGRAMS) {
    const { lower, upper } = trigramsOf(h)
    const rel = relationsOf(h.value)
    hanzi = longer(hanzi, h.hanzi)
    name = longer(name, `${h.kw} \u00b7 ${h.english}`)
    trigrams = longer(trigrams, `${upper.symbol} ${upper.english} over ${lower.english} ${lower.symbol}`)
    const same = rel.inverse.value === rel.complement.value
    relations = longer(
      relations,
      (same
        ? `inverse & complement ${rel.inverse.kw} \u00b7 ${rel.inverse.english}`
        : `inverse ${rel.inverse.kw} \u00b7 complement ${rel.complement.kw}`) +
        ` \u00b7 nuclear ${rel.nuclear.kw} \u00b7 ${rel.nuclear.english}`,
    )
  }
  return { hanzi, name, trigrams, relations }
})()

export function TopBar() {
  const themeId = useApp((s) => s.themeId)
  const mode = useApp((s) => s.mode)
  const setTheme = useApp((s) => s.setTheme)
  const toggleMode = useApp((s) => s.toggleMode)
  const castOpen = useApp((s) => s.castOpen)
  const setCastOpen = useApp((s) => s.setCastOpen)

  return (
    <header className="topbar">
      <div className="wordmark">
        <span className="yi">易</span>
        <span className="nm">The Mountain of Change</span>
      </div>
      <div className="topbar-right">
        <button className="studybtn ghost consult" onClick={() => setCastOpen(!castOpen)}>
          <span className="cn">蓍</span> Consult
        </button>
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
    { key: 'change' as const, label: 'Change', cn: '變' },
    { key: 'inverse' as const, label: 'Inverse', cn: '綜' },
    { key: 'complement' as const, label: 'Complement', cn: '錯' },
    { key: 'nuclear' as const, label: 'Nuclear', cn: '互' },
  ]

  return (
    <nav className="rail">
      <div className="rail-title">Threads</div>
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
  const cardLine = useApp((s) => s.cardLine)
  const pendingMask = useApp((s) => s.pendingMask)

  // While a change is being explored, the strip carries the Forest of Changes
  // verse for that exact passage — it has the width the 3D label does not.
  const activeMask = pendingMask ^ (cardLine !== null ? 1 << cardLine : 0)
  if (selected !== null && activeMask !== 0) {
    const from = HEXAGRAMS[selected]
    const to = HEXAGRAMS[selected ^ activeMask]
    const y = yilinFor(from.kw, to.kw)
    return (
      <footer className="infostrip verse">
        <span className="strip-hanzi">{from.hanzi}</span>
        <span className="dimtext">
          {from.kw} → {to.kw} · {to.english}
        </span>
        {y ? (
          <span className="yilin-verse">
            {y.verse}
            {y.original && <em className="yilin-cn">{y.original}</em>}
          </span>
        ) : (
          <span className="dimtext">The Forest of Changes has no verse for this passage.</span>
        )}
        <StripActions />
      </footer>
    )
  }

  const value = hovered ?? selected
  if (value === null) {
    return (
      <footer className="infostrip">
        <span className="dimtext">
          Drag to turn the mountain · scroll to approach · click a hexagram to select it
        </span>
        <StripActions />
      </footer>
    )
  }

  const h = HEXAGRAMS[value]
  const { lower, upper } = trigramsOf(h)
  const rel = relationsOf(value)
  const invIsComp = rel.inverse.value === rel.complement.value

  return (
    <footer className="infostrip">
      <Field widest={WIDEST.hanzi} className="strip-hanzi">
        {h.hanzi}
      </Field>
      <Field widest={WIDEST.name} className="strip-name">
        {h.kw} · {h.english}
      </Field>
      <Field widest={WIDEST.trigrams} className="dimtext">
        {upper.symbol} {upper.english} over {lower.english} {lower.symbol}
      </Field>
      <Field widest={WIDEST.relations} className="dimtext">
        {invIsComp
          ? `inverse & complement ${rel.inverse.kw} · ${rel.inverse.english}`
          : `inverse ${rel.inverse.kw} · complement ${rel.complement.kw}`}
        {' · '}nuclear {rel.nuclear.kw} · {rel.nuclear.english}
      </Field>
      <StripActions />
    </footer>
  )
}
