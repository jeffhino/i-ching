import * as THREE from 'three'

/**
 * Runtime-generated texture atlas: all 64 hexagram glyphs drawn as ink lines,
 * white on transparent, tinted per-node by sprite material color.
 */
export function buildGlyphTextures(): THREE.Texture[] {
  const CELL = 128
  const canvas = document.createElement('canvas')
  canvas.width = CELL * 8
  canvas.height = CELL * 8
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.shadowColor = 'rgba(255,255,255,0.9)'
  ctx.shadowBlur = 3

  const margin = 18
  const w = CELL - margin * 2
  const thickness = 11
  const spacing = (CELL - margin * 2 - thickness) / 5
  const gap = 22
  const half = (w - gap) / 2

  for (let v = 0; v < 64; v++) {
    const col = v % 8
    const row = Math.floor(v / 8)
    const x0 = col * CELL
    const y0 = row * CELL
    for (let i = 0; i < 6; i++) {
      const y = y0 + CELL - margin - thickness - i * spacing
      const yang = Boolean(v & (1 << i))
      if (yang) {
        ctx.fillRect(x0 + margin, y, w, thickness)
      } else {
        ctx.fillRect(x0 + margin, y, half, thickness)
        ctx.fillRect(x0 + margin + w - half, y, half, thickness)
      }
    }
  }

  const base = new THREE.CanvasTexture(canvas)
  base.colorSpace = THREE.SRGBColorSpace
  base.anisotropy = 4

  return Array.from({ length: 64 }, (_, v) => {
    const t = base.clone()
    t.repeat.set(1 / 8, 1 / 8)
    t.offset.set((v % 8) / 8, 1 - (Math.floor(v / 8) + 1) / 8)
    t.needsUpdate = true
    return t
  })
}

/**
 * One texture per (line, kind): the same stroke the glyph atlas draws for that
 * line, alone on a transparent field. Laid over a glyph at the same scale it
 * repaints exactly that one stroke, so a highlighted line can be coloured
 * rather than having a bar drawn near it — a separate bar can only ever
 * approximate the geometry, and the mismatch is visible.
 */
export function buildLineTextures(): Map<string, THREE.Texture> {
  const CELL = 128
  const margin = 18
  const thickness = 11
  const w = CELL - margin * 2
  const spacing = (CELL - margin * 2 - thickness) / 5
  const gap = 22
  const half = (w - gap) / 2

  const out = new Map<string, THREE.Texture>()
  for (let line = 1; line <= 6; line++) {
    for (const yang of [true, false]) {
      const canvas = document.createElement('canvas')
      canvas.width = CELL
      canvas.height = CELL
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#ffffff'
      const y = CELL - margin - thickness - (line - 1) * spacing
      if (yang) {
        ctx.fillRect(margin, y, w, thickness)
      } else {
        ctx.fillRect(margin, y, half, thickness)
        ctx.fillRect(margin + w - half, y, half, thickness)
      }
      const t = new THREE.CanvasTexture(canvas)
      t.colorSpace = THREE.SRGBColorSpace
      out.set(`${line}-${yang ? 'y' : 'n'}`, t)
    }
  }
  return out
}

/** Soft radial glow dot — the node's resting form; the glyph resolves inside it */
export function buildHaloTexture(): THREE.Texture {
  const S = 128
  const canvas = document.createElement('canvas')
  canvas.width = S
  canvas.height = S
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)')
  g.addColorStop(0.6, 'rgba(255,255,255,0.12)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, S, S)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
