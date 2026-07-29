import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Html, Line, OrbitControls } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { easing } from 'maath'
import { HEXAGRAMS } from '../data/hexagrams'
import { yangCount, inverse, complement, nuclear } from '../data/relations'
import { useApp, useTokens } from '../store'
import { buildGlyphTextures, buildHaloTexture } from './glyphs'
import { HexFigure3D } from './HexFigure3D'
import { focusLayout, exileFor, frameFor, CARD, CHROME } from './focusLayout'
import { phys, body } from './physics'

const REDUCED =
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/* ------------------------------------------------------------------ layout */

const TIER_RADIUS = [0, 3.7, 5.7, 6.5, 5.7, 3.7, 0]
const TIER_HEIGHT = 2.6

/**
 * Where the camera settles in the relations view. Its distance is what turns
 * the window's pixels into world units, so the layout needs it long before the
 * camera rig does.
 */
const FOCUS_EYE = new THREE.Vector3(0, 0, 12.6)
const FOCUS_TARGET = new THREE.Vector3(0, 0, 0)

export const POSITIONS: THREE.Vector3[] = (() => {
  const tiers: number[][] = [[], [], [], [], [], [], []]
  for (let v = 0; v < 64; v++) tiers[yangCount(v)].push(v)
  const out: THREE.Vector3[] = new Array(64)
  tiers.forEach((row, t) => {
    row.sort((a, b) => a - b)
    row.forEach((v, i) => {
      const angle = (i / row.length) * Math.PI * 2 + t * 0.42
      const r = TIER_RADIUS[t]
      out[v] = new THREE.Vector3(
        Math.cos(angle) * r,
        (t - 3) * TIER_HEIGHT,
        Math.sin(angle) * r,
      )
    })
  })
  return out
})()

/** Live node positions: layout anchor + spring offset, written each frame */
export const LIVE_POS: THREE.Vector3[] = POSITIONS.map((p) => p.clone())

/**
 * How much room the chrome actually takes, measured rather than assumed. The
 * bars reflow when the window narrows — the info strip wraps to two rows around
 * 820px — so the constants that describe them at a comfortable size stop being
 * true exactly when space is tightest, and the last row of captions ends up
 * underneath the strip.
 */
function useChromeInsets() {
  const [insets, setInsets] = useState<{ top: number; bottom: number; left: number }>()
  useEffect(() => {
    const read = () => {
      const box = (sel: string) => document.querySelector(sel)?.getBoundingClientRect()
      /*
       * Quantised, because the chrome's exact height is partly noise. The strip
       * names whatever is under the pointer and swaps to a wider variant when a
       * line is marked as moving, and those states differ by half a pixel of
       * text metrics — enough, once rounded, to change the frame by a pixel and
       * shift every hexagram in the arrangement. A real reflow is not subtle:
       * when the strip wraps to two rows it gains some thirty pixels. So the
       * measurement is taken in steps of four, which passes reflow through and
       * stops content from reaching the layout at all.
       */
      const step = (px: number) => Math.round(px / 4) * 4
      const next = {
        top: step(box('.topbar')?.height ?? CHROME.topBar),
        bottom: step(box('.infostrip')?.height ?? CHROME.infoStrip),
        left: step(box('.rail')?.width ?? CHROME.rail),
      }
      // Only when it genuinely changed. Handing back a fresh object every time
      // re-rendered every node and recomputed the whole arrangement, which is a
      // lot of work to arrive at the same answer.
      setInsets((prev) =>
        prev && prev.top === next.top && prev.bottom === next.bottom && prev.left === next.left
          ? prev
          : next,
      )
    }
    read()
    const ro = new ResizeObserver(read)
    for (const sel of ['.topbar', '.infostrip', '.rail']) {
      const el = document.querySelector(sel)
      if (el) ro.observe(el)
    }
    return () => ro.disconnect()
  }, [])
  return insets
}

/**
 * The free space the relations view is fitted into, measured from the window
 * rather than assumed. r3f re-renders on canvas resize, so this re-runs then;
 * the arrangement damps to its new places, which is the whole of the resize
 * handling.
 */
function useFocusFrame() {
  const size = useThree((s) => s.size)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const studyOpen = useApp((s) => s.studyOpen)
  const castOpen = useApp((s) => s.castOpen)
  const chrome = useChromeInsets()
  const fov = camera.isPerspectiveCamera ? camera.fov : 42
  return useMemo(
    () =>
      frameFor({
        width: size.width,
        height: size.height,
        fov,
        distance: FOCUS_EYE.z,
        // either panel sits in the same place and takes the same width
        panelOpen: studyOpen || castOpen,
        chrome,
      }),
    [size.width, size.height, fov, studyOpen, castOpen, chrome],
  )
}

/** The relations arrangement, recomputed only when its inputs change. */
function useFocus() {
  const focus = useApp((s) => s.focus)
  const selected = useApp((s) => s.selected)
  const threads = useApp((s) => s.threads)
  const frame = useFocusFrame()
  return useMemo(
    () => (focus && selected !== null ? focusLayout(selected, threads, frame) : null),
    [focus, selected, threads, frame],
  )
}

/**
 * Smoothing time for a move: brisk while there is distance to cover, easing out
 * as it arrives, so a fly-in is quick without banging to a stop.
 */
function landing(distance: number, quick = 0.34, gentle = 0.85) {
  const near = Math.min(1, Math.max(0, 1 - distance / 2.2))
  return quick + (gentle - quick) * near * near
}

/** Steps the coupled spring network once per frame, before nodes render */
function PhysicsStepper() {
  useFrame((state, dt) => {
    phys.step(dt, state.clock.elapsedTime, !REDUCED)
  }, -1)
  return null
}

/** The mountain as one swaying body: soft rigid offset + faint pendulum tilt */
function BodySway({ children }: { children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null!)
  useFrame(() => {
    ref.current.position.copy(body.offset)
    ref.current.rotation.x = body.rotX
    ref.current.rotation.z = body.rotZ
  })
  return <group ref={ref}>{children}</group>
}

/* --------------------------------------------------------------- atmosphere */

function Atmosphere() {
  const tokens = useTokens()
  const scene = useThree((s) => s.scene)
  const target = useMemo(() => new THREE.Color(), [])
  useMemo(() => {
    if (!(scene.background instanceof THREE.Color)) scene.background = new THREE.Color(tokens.void)
    if (!scene.fog) scene.fog = new THREE.Fog(tokens.void, 11, 34)
  }, [scene, tokens.void])
  useFrame((_, dt) => {
    target.set(tokens.void)
    easing.dampC(scene.background as THREE.Color, target, 0.6, dt)
    if (scene.fog) easing.dampC(scene.fog.color, target, 0.6, dt)
  })
  return null
}

/** Slow-drifting motes, visible in proportion to the theme's glow budget */
function Dust() {
  const tokens = useTokens()
  const group = useRef<THREE.Points>(null!)
  const mat = useRef<THREE.PointsMaterial>(null!)
  const geometry = useMemo(() => {
    const n = 420
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const r = 4 + Math.random() * 11
      const a = Math.random() * Math.PI * 2
      pos[i * 3] = Math.cos(a) * r
      pos[i * 3 + 1] = (Math.random() - 0.5) * 17
      pos[i * 3 + 2] = Math.sin(a) * r
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    return g
  }, [])
  useFrame((state, dt) => {
    if (!REDUCED) group.current.rotation.y = state.clock.elapsedTime * 0.008
    easing.dampC(mat.current.color, colorScratch.set(tokens.yang), 0.6, dt)
    easing.damp(mat.current, 'opacity', 0.07 + tokens.glow * 0.16, 0.6, dt)
  })
  return (
    <points ref={group} geometry={geometry}>
      <pointsMaterial ref={mat} size={0.028} sizeAttenuation transparent depthWrite={false} />
    </points>
  )
}
const colorScratch = new THREE.Color()
const springScratch = new THREE.Vector3()

/** Seven faint tier rings — the mountain's contour lines */
function TierRings() {
  const tokens = useTokens()
  const focus = useApp((s) => s.focus)
  const rings = useMemo(
    () =>
      TIER_RADIUS.map((r, t) => {
        if (r === 0) return null
        const pts: [number, number, number][] = []
        for (let i = 0; i <= 96; i++) {
          const a = (i / 96) * Math.PI * 2
          pts.push([Math.cos(a) * r, (t - 3) * TIER_HEIGHT, Math.sin(a) * r])
        }
        return pts
      }),
    [],
  )
  return (
    <group>
      {rings.map(
        (pts, t) =>
          pts && (
            <Line
              key={t}
              points={pts}
              color={tokens.dim}
              transparent
              opacity={focus ? 0 : 0.07}
              lineWidth={0.6}
            />
          ),
      )}
    </group>
  )
}

/* ------------------------------------------------------------------ lattice */

function Lattice() {
  const tokens = useTokens()
  const focus = useApp((s) => s.focus)
  const mat = useRef<THREE.LineBasicMaterial>(null!)
  const { geometry, edges } = useMemo(() => {
    const pairs: [number, number][] = []
    for (let a = 0; a < 64; a++) {
      for (let bit = 0; bit < 6; bit++) {
        const b = a ^ (1 << bit)
        if (b > a) pairs.push([a, b])
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(pairs.length * 6), 3))
    return { geometry: g, edges: pairs }
  }, [])
  useFrame((_, dt) => {
    // edges follow the springing nodes so the web deforms as one fabric
    const attr = geometry.attributes.position as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    for (let i = 0; i < edges.length; i++) {
      const [a, b] = edges[i]
      const pa = LIVE_POS[a]
      const pb = LIVE_POS[b]
      arr[i * 6] = pa.x
      arr[i * 6 + 1] = pa.y
      arr[i * 6 + 2] = pa.z
      arr[i * 6 + 3] = pb.x
      arr[i * 6 + 4] = pb.y
      arr[i * 6 + 5] = pb.z
    }
    attr.needsUpdate = true
    easing.dampC(
      mat.current.color,
      colorScratch.set(tokens.field).lerp(new THREE.Color(tokens.yang), 0.6),
      0.5,
      dt,
    )
    easing.damp(mat.current, 'opacity', focus ? 0 : 0.14, 0.5, dt)
  })
  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial ref={mat} transparent opacity={0.14} depthWrite={false} />
    </lineSegments>
  )
}

const SWAY_SEGMENTS = 14
const swayA = new THREE.Vector3()
const swayB = new THREE.Vector3()
const swayMid = new THREE.Vector3()
const swayPerp = new THREE.Vector3()
const swayPt = new THREE.Vector3()

interface SwayThreadProps {
  a: number
  b: number
  seed: number
  color: string
  lineWidth: number
  opacity?: number
  dashed?: boolean
  dashSize?: number
  gapSize?: number
  trimStart?: number
  trimEnd?: number
}

/** A living thread: quadratic curve whose midpoint sways on a slow breeze,
 *  endpoints tracking the spring-displaced nodes. */
function SwayThread({ a, b, seed, color, lineWidth, opacity = 1, dashed, dashSize, gapSize, trimStart = 0, trimEnd = 0 }: SwayThreadProps) {
  const ref = useRef<import('three-stdlib').Line2>(null!)
  useFrame((state) => {
    const line = ref.current
    if (!line) return
    const t = state.clock.elapsedTime
    // both ends track live positions, so a thread follows its hexagrams
    // whether they are springing on the mountain or seated in the relations view
    swayB.copy(LIVE_POS[b])
    swayA.copy(LIVE_POS[a])
    if (trimStart > 0) {
      swayPerp.copy(swayB).sub(swayA)
      const len = swayPerp.length()
      if (len > 0.001) swayA.addScaledVector(swayPerp.normalize(), Math.min(trimStart, len * 0.45))
    }
    if (trimEnd > 0) {
      swayPerp.copy(swayA).sub(swayB)
      const len = swayPerp.length()
      if (len > 0.001) swayB.addScaledVector(swayPerp.normalize(), Math.min(trimEnd, len * 0.3))
    }
    swayMid.copy(swayA).add(swayB).multiplyScalar(0.5)
    if (!REDUCED) {
      const span = swayA.distanceTo(swayB)
      const amp = Math.min(0.05 + span * 0.02, 0.22)
      swayPerp.set(swayB.z - swayA.z, 0, -(swayB.x - swayA.x)).normalize()
      swayMid.addScaledVector(swayPerp, Math.sin(t * 0.55 + seed * 2.1) * amp)
      swayMid.y += Math.sin(t * 0.42 + seed * 3.7) * amp * 0.6 - span * 0.02
    }
    const pts: number[] = []
    for (let i = 0; i <= SWAY_SEGMENTS; i++) {
      const u = i / SWAY_SEGMENTS
      const w = 1 - u
      swayPt.set(
        w * w * swayA.x + 2 * w * u * swayMid.x + u * u * swayB.x,
        w * w * swayA.y + 2 * w * u * swayMid.y + u * u * swayB.y,
        w * w * swayA.z + 2 * w * u * swayMid.z + u * u * swayB.z,
      )
      pts.push(swayPt.x, swayPt.y, swayPt.z)
    }
    line.geometry.setPositions(pts)
    if (dashed) line.computeLineDistances()
  })
  return (
    <Line
      ref={ref}
      points={[POSITIONS[a], POSITIONS[b]]}
      color={color}
      lineWidth={lineWidth}
      transparent
      opacity={opacity}
      dashed={dashed}
      dashSize={dashSize}
      gapSize={gapSize}
    />
  )
}

/**
 * The seats in the relations view, drawn as geometry so the one line that
 * differs is simply that colour — no bar laid over the top of it.
 */
function FocusFigures() {
  const tokens = useTokens()
  const layout = useFocus()
  const selected = useApp((s) => s.selected)
  const cardLine = useApp((s) => s.cardLine)
  const pendingMask = useApp((s) => s.pendingMask)
  const hovered = useApp((s) => s.hovered)
  if (!layout || selected === null) return null
  const activeMask = pendingMask ^ (cardLine !== null ? 1 << cardLine : 0)
  const changing = activeMask !== 0 ? selected ^ activeMask : null

  return (
    <group>
      {layout.registers.map((r) => (
        <Line
          key={`rule-${r.key}`}
          points={[r.ruleFrom, r.ruleTo]}
          color={tokens.yang}
          transparent
          opacity={0.13}
          lineWidth={0.8}
        />
      ))}
      {layout.registers.map((r) => (
        <Html
          key={`reg-${r.key}`}
          position={[r.at.x, r.at.y, r.at.z]}
          zIndexRange={[8, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className="register">
            <span className="rg-cn">{r.hanzi}</span>
            <span className="rg-label">{r.label}</span>
          </div>
        </Html>
      ))}
      {layout.seats.map((seat) => {
        const lit = changing === seat.value || hovered === seat.value
        return (
          <group key={`fig${seat.value}`} position={seat.pos}>
            <HexFigure3D
              value={seat.value}
              scale={layout.glyphScale}
              colorFor={(line) =>
                // the line that differs carries the mark colour; the rest is ink
                seat.line === line
                  ? tokens.mark
                  : lit
                    ? tokens.text
                    : seat.key === 'nuclear'
                      ? tokens.yang
                      : tokens.yang
              }
            />
          </group>
        )
      })}
    </group>
  )
}

function Threads() {
  const tokens = useTokens()
  const selected = useApp((s) => s.selected)
  const threads = useApp((s) => s.threads)
  const cardLine = useApp((s) => s.cardLine)
  const pendingMask = useApp((s) => s.pendingMask)
  const focus = useApp((s) => s.focus)
  if (selected === null || focus) return null
  // the change being explored right now: shift-marked lines XOR the hovered line
  const activeMask = pendingMask ^ (cardLine !== null ? 1 << cardLine : 0)
  const nodes: React.ReactNode[] = []
  if (threads.change) {
    for (let bit = 0; bit < 6; bit++) {
      const nb = selected ^ (1 << bit)
      nodes.push(
        <SwayThread
          key={`c${nb}`}
          a={selected}
          b={nb}
          seed={bit}
          color={tokens.yang}
          lineWidth={1}
          opacity={activeMask !== 0 ? 0.12 : 0.24}
          trimStart={1.55}
          trimEnd={0.55}
        />,
      )
    }
  }
  if (activeMask !== 0) {
    nodes.push(
      <SwayThread
        key={`active-${activeMask}`}
        a={selected}
        b={selected ^ activeMask}
        seed={11}
        color={tokens.mark}
        lineWidth={2}
        opacity={0.75}
        trimStart={1.55}
        trimEnd={0.55}
      />,
    )
  }
  const inv = inverse(selected)
  if (threads.inverse && inv !== selected)
    nodes.push(
      <SwayThread key="inv" a={selected} b={inv} seed={7} color={tokens.yin} lineWidth={1.2} opacity={0.55} dashed dashSize={0.3} gapSize={0.2} trimStart={1.55} trimEnd={0.5} />,
    )
  const comp = complement(selected)
  if (threads.complement)
    nodes.push(
      <SwayThread key="comp" a={selected} b={comp} seed={8} color={tokens.yin} lineWidth={1.2} opacity={0.55} dashed dashSize={0.07} gapSize={0.18} trimStart={1.55} trimEnd={0.5} />,
    )
  const nuc = nuclear(selected)
  if (threads.nuclear && nuc !== selected)
    nodes.push(
      <SwayThread key="nuc" a={selected} b={nuc} seed={9} color={tokens.mark} lineWidth={1.8} opacity={0.4} trimStart={1.55} trimEnd={0.5} />,
    )
  return <group>{nodes}</group>
}

/* -------------------------------------------------------------------- nodes */

function Nodes({ textures, halo }: { textures: THREE.Texture[]; halo: THREE.Texture }) {
  const selected = useApp((s) => s.selected)
  return (
    <group>
      {HEXAGRAMS.map((h) => (
        <GlyphNode
          key={h.value}
          value={h.value}
          texture={textures[h.value]}
          halo={halo}
          hidden={selected === h.value}
        />
      ))}
    </group>
  )
}

/**
 * A node rests as a soft point of light; its glyph resolves out of the halo
 * by relevance — camera proximity, hover, neighborhood of the selection, or
 * being the destination of a hovered changing line.
 */
function GlyphNode({
  value,
  texture,
  halo,
  hidden,
}: {
  value: number
  texture: THREE.Texture
  halo: THREE.Texture
  hidden: boolean
}) {
  const tokens = useTokens()
  const glyphRef = useRef<THREE.Sprite>(null!)
  const haloRef = useRef<THREE.Sprite>(null!)
  const glyphMat = useRef<THREE.SpriteMaterial>(null!)
  const haloMat = useRef<THREE.SpriteMaterial>(null!)
  const select = useApp((s) => s.select)
  const hover = useApp((s) => s.hover)
  const setCardLine = useApp((s) => s.setCardLine)
  const hovered = useApp((s) => s.hovered) === value
  const selected = useApp((s) => s.selected)
  const cardLine = useApp((s) => s.cardLine)
  const pendingMask = useApp((s) => s.pendingMask)
  const activeMask = pendingMask ^ (cardLine !== null ? 1 << cardLine : 0)
  const isNeighbor = selected !== null && yangCount(selected ^ value) === 1
  const isChangeTarget = selected !== null && activeMask !== 0 && value === (selected ^ activeMask)

  const tier = yangCount(value)
  const phase = value * 2.399963
  const target = useMemo(() => new THREE.Color(), [])
  const groupRef = useRef<THREE.Group>(null!)
  const layout = useFocus()
  const exile = useMemo(() => new THREE.Vector3(), [])
  const seat = layout?.seats.find((s) => s.value === value) ?? null
  const dragging = useRef(false)
  const dragPlane = useMemo(() => new THREE.Plane(), [])
  const dragPoint = useMemo(() => new THREE.Vector3(), [])
  const camera = useThree((st) => st.camera)
  const controls = useThree((st) => st.controls) as unknown as { enabled: boolean } | null

  // a selection plucks its own node; the network carries the ripple outward
  useEffect(() => {
    if (REDUCED || selected !== value) return
    phys.impulse(value, springScratch.set(0, 0.9, 0))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected])

  useFrame((state, dt) => {
    if (layout) {
      // In the relations view the node glides to its place in the arrangement.
      // Because it damps toward whatever the layout says, changing a filter
      // and so changing the layout IS the reorganisation — nothing else needed.
      const seat = layout.positions.get(value)
      const goal = seat ?? exileFor(POSITIONS[value], exile)
      easing.damp3(
        groupRef.current.position,
        goal,
        seat ? landing(groupRef.current.position.distanceTo(goal)) : 0.9,
        dt,
      )
    } else {
      groupRef.current.position.copy(POSITIONS[value]).add(phys.offset[value])
    }
    LIVE_POS[value].copy(groupRef.current.position)

    // shared tint: tier-graded ink, overridden by attention states
    if (isChangeTarget) target.set(tokens.mark)
    else if (hovered) target.set(tokens.text)
    // in the relations view these are the subject, not distant scenery, so
    // they read at full strength rather than graded by height on the mountain
    else if (layout && layout.positions.has(value)) {
      // the kind of relation is carried by the hexagram's own colour, not by a
      // line drawn to it: change keeps the figure's own ink, the structural
      // relations take the yin and mark tones they wear on the mountain
      if (seat?.key === 'nuclear') target.set(tokens.yang).lerp(colorScratch.set(tokens.mark), 0.45)
      else if (seat?.key === 'inverse' || seat?.key === 'complement')
        target.set(tokens.yang).lerp(colorScratch.set(tokens.yin), 0.55)
      else target.set(tokens.yang)
    }
    else target.set(tokens.field).lerp(colorScratch.set(tokens.yang), 0.38 + (tier / 6) * 0.62)
    easing.dampC(glyphMat.current.color, target, 0.3, dt)
    easing.dampC(haloMat.current.color, target, 0.3, dt)

    // relevance: how much the glyph has resolved out of the light
    const inLayout = layout ? layout.positions.has(value) : true
    const d = state.camera.position.distanceTo(POSITIONS[value])
    const proximity = Math.min(1, Math.max(0, (11 - d) / 4.5))
    const relevance = hidden || !inLayout
      ? 0
      : layout
        ? 1
        : Math.max(proximity * 0.9, isNeighbor ? 0.9 : 0, hovered || isChangeTarget ? 1 : 0)

    const breath = REDUCED || layout ? 0 : Math.sin(state.clock.elapsedTime * 0.5 + phase) * 0.07
    /*
     * Every node stands at the size it will ever be. Hover used to swell the
     * node to 1.3x, its neighbours to 1.12x and its change targets to 1.5x, so
     * pointing at one hexagram resized a dozen — the lattice pulsed under the
     * cursor, and because the sprite is also the hit target, the edge you were
     * pointing at moved as you crossed it. Emphasis is carried entirely by
     * brightness and colour now; nothing about hovering changes a size.
     *
     * The resting size is the swollen one, so the mountain reads as it did
     * with a node lit rather than shrinking back to the old idle size.
     */
    const base = layout ? layout.glyphScale : tier === 0 || tier === 6 ? 1.05 : 0.8

    // glyph: fades and swells in as it resolves
    const present = layout ? (layout.positions.has(value) ? 1 : 0) : 1
    // in the relations view the figure is drawn as geometry; the sprite stays
    // only as the click target
    const isSeat = Boolean(layout && seat)
    easing.damp(
      glyphMat.current,
      'opacity',
      isSeat ? 0 : relevance * (layout ? 1 : 0.45 + (tier / 6) * 0.55),
      0.22,
      dt,
    )
    easing.damp3(
      glyphRef.current.scale,
      layout ? base : base * (0.9 + proximity * 0.1) * (1 + breath * 0.1),
      0.18,
      dt,
    )

    // halo: the resting form; dims as the glyph takes over, breathes when idle
    const haloBase =
      layout ? (seat && seat.key !== 'change' ? 0.78 : 0.62) : tier === 0 || tier === 6 ? 0.58 : 0.46
    easing.damp3(haloRef.current.scale, haloBase * (1 + breath * 0.5), 0.2, dt)
    easing.damp(
      haloMat.current,
      'opacity',
      hidden || !present || (layout && seat)
        ? 0
        : layout
          ? (seat && seat.key !== 'change' ? 0.5 : 0.26) + breath
          : (0.72 + (tier / 6) * 0.26 + breath) * (1 - relevance * 0.55),
      0.22,
      dt,
    )
  })

  return (
    <group
      ref={groupRef}
      position={POSITIONS[value]}
      onClick={(e) => {
        e.stopPropagation()
        if (e.delta > 5) return
        select(value)
      }}
      onPointerDown={(e) => {
        if (REDUCED) return
        e.stopPropagation()
        dragging.current = true
        phys.beginDrag(value)
        if (controls) controls.enabled = false
        camera.getWorldDirection(springScratch)
        dragPlane.setFromNormalAndCoplanarPoint(springScratch, POSITIONS[value])
        ;(e.target as Element).setPointerCapture?.(e.pointerId)
        document.body.style.cursor = 'grabbing'
      }}
      onPointerMove={(e) => {
        if (!dragging.current) return
        e.stopPropagation()
        if (e.ray.intersectPlane(dragPlane, dragPoint)) {
          phys.dragTo(value, dragPoint.sub(POSITIONS[value]).sub(body.offset))
        }
      }}
      onPointerUp={(e) => {
        if (!dragging.current) return
        dragging.current = false
        phys.endDrag()
        if (controls) controls.enabled = true
        ;(e.target as Element).releasePointerCapture?.(e.pointerId)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        hover(value)
        // the link runs both ways: pointing at a neighbour lights the line on
        // the focus hexagram that produces it, so no connector is needed
        if (seat?.line) setCardLine(seat.line - 1)
        /*
         * Pointing at a hexagram does not touch it. This used to kick the node
         * along the view ray, which plucked the coupled network and moved the
         * figure and its caption by about 1.5px, wobbling for two seconds
         * afterwards and carrying into every neighbour — so merely reading the
         * arrangement made it twitch. Plucking is still there, on drag, where
         * it is something the reader chose to do.
         */
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        hover(null)
        if (seat?.line) setCardLine(null)
        if (!dragging.current) document.body.style.cursor = ''
      }}
    >
      <sprite ref={haloRef}>
        <spriteMaterial ref={haloMat} map={halo} transparent depthWrite={false} toneMapped={false} />
      </sprite>
      <sprite ref={glyphRef}>
        <spriteMaterial ref={glyphMat} map={texture} transparent depthWrite={false} toneMapped={false} />
      </sprite>
      {/* in the relations view every hexagram on show is named, since the
          whole point is knowing what it is related to */}
      {layout && layout.positions.has(value) && !hidden && (
        <Html
          // the gap under the figure is a share of the cell, so it holds at any
          // size rather than swallowing the label on a small one
          position={[0, -(layout.glyphScale * 0.5 + layout.cell * 0.07), 0]}
          zIndexRange={[9, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div
            className={`seat-label ${hovered ? 'on' : ''}`}
            style={{ fontSize: `${Math.max(0.62, Math.min(1.05, layout.glyphScale)) * 11}px` }}
          >
            <span className={`sl-rel ${seat?.key ?? ''}`}>{seat?.caption}</span>
            <span className="sl-name">
              <em>{HEXAGRAMS[value].hanzi}</em> {HEXAGRAMS[value].kw} · {HEXAGRAMS[value].english}
            </span>
          </div>
        </Html>
      )}
      {hovered && !hidden && !layout && (
        <Html position={[0, -0.75, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div className="node-tip">
            <span className="nl-hanzi">{HEXAGRAMS[value].hanzi}</span>
            <span className="nl-name">
              {HEXAGRAMS[value].kw} · {HEXAGRAMS[value].english}
            </span>
          </div>
        </Html>
      )}
    </group>
  )
}

/* ----------------------------------------------------- selected hexagram card */

/**
 * The card's proportions live with the layout, which has to know how large the
 * card is at scale 1 before it can choose a scale that fits the window. Drawing
 * from a second set of numbers here let the two drift.
 */
const LINE_W = CARD.lineW
const LINE_H = CARD.lineH
const LINE_D = 0.05
const LINE_GAP = CARD.gap
const HALF_W = (LINE_W - 0.34) / 2

function HexCard() {
  const tokens = useTokens()
  const selected = useApp((s) => s.selected)
  const select = useApp((s) => s.select)
  const camera = useThree((s) => s.camera)
  const group = useRef<THREE.Group>(null!)
  const hoverLine = useApp((s) => s.cardLine)
  const setHoverLine = useApp((s) => s.setCardLine)
  const pendingMask = useApp((s) => s.pendingMask)
  const togglePendingLine = useApp((s) => s.togglePendingLine)
  const spawnRef = useRef(0)
  const layout = useFocus()
  const cardScale = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    spawnRef.current = performance.now() / 1000
  }, [selected])

  useFrame((state, dt) => {
    if (!group.current) return
    // in the relations view the card is held on the left rather than in place
    const goal = layout ? layout.cardAt : POSITIONS[selected ?? 0]
    easing.damp3(group.current.position, goal, landing(group.current.position.distanceTo(goal)), dt)
    group.current.quaternion.copy(camera.quaternion)
    // in the relations view the chosen hexagram is the subject, so it outsizes
    // everything arranged around it
    // uniform: a stretched hexagram is not a hexagram
    easing.damp3(group.current.scale, cardScale.setScalar(layout ? layout.cardScale : 1), 0.5, dt)
    if (!REDUCED) {
      const t = state.clock.elapsedTime
      group.current.rotateZ(Math.sin(t * 0.45) * 0.006)
    }
  })

  if (selected === null) return null
  const h = HEXAGRAMS[selected]
  const activeMask = pendingMask ^ (hoverLine !== null ? 1 << hoverLine : 0)
  const previewTarget = activeMask !== 0 ? HEXAGRAMS[selected ^ activeMask] : null
  const movingCount = yangCount(pendingMask)

  return (
    <group ref={group}>
      {Array.from({ length: 6 }, (_, i) => {
        const yang = Boolean(selected & (1 << i))
        const pending = Boolean(pendingMask & (1 << i))
        const y = (i - 2.5) * LINE_GAP
        return (
          <LineBar
            key={`${selected}-${i}`}
            index={i}
            yang={yang}
            y={y}
            spawnRef={spawnRef}
            color={pending || hoverLine === i ? tokens.mark : tokens.yang}
            onClick={(shift) => {
              if (shift || pendingMask !== 0) togglePendingLine(i)
              else select(selected ^ (1 << i))
            }}
            onHover={(on) => {
              setHoverLine(on ? i : null)
              document.body.style.cursor = on ? 'pointer' : ''
            }}
          />
        )
      })}
      <Html
        position={[0, layout ? -0.95 : -1.55, 0]}
        center
        zIndexRange={[10, 0]}
        style={{ pointerEvents: 'none' }}
      >
        <div className="node-label">
          <span className="nl-hanzi">{h.hanzi}</span>
          <span className="nl-name">
            {h.kw} · {h.english}
          </span>
          {previewTarget ? (
            <>
              <span className="nl-hint">
                {movingCount > 0 ? `${movingCount} moving` : `line ${(hoverLine ?? 0) + 1}`} → {previewTarget.kw} ·{' '}
                {previewTarget.english}
              </span>

            </>
          ) : (
            <span className="nl-hint">click a line to change it · shift-click to move several</span>
          )}
          {pendingMask !== 0 && (
            <button
              className="nl-travel"
              style={{ pointerEvents: 'auto' }}
              onClick={() => select(selected ^ pendingMask)}
            >
              travel ⟶ {HEXAGRAMS[selected ^ pendingMask].english}
            </button>
          )}
        </div>
      </Html>
    </group>
  )
}

interface LineBarProps {
  index: number
  yang: boolean
  y: number
  color: string
  spawnRef: React.RefObject<number>
  onClick: (shift: boolean) => void
  onHover: (on: boolean) => void
}

function LineBar({ index, yang, y, color, spawnRef, onClick, onHover }: LineBarProps) {
  const group = useRef<THREE.Group>(null!)
  const mats = useRef<THREE.MeshBasicMaterial[]>([])
  mats.current = []

  useFrame((_, dt) => {
    const t = performance.now() / 1000 - spawnRef.current
    const p = REDUCED ? 1 : Math.min(1, Math.max(0, (t - index * 0.06) / 0.28))
    const ease = 1 - Math.pow(1 - p, 3)
    group.current.scale.x = 0.01 + ease * 0.99
    for (const m of mats.current) {
      easing.dampC(m.color, colorScratch.set(color), 0.15, dt)
      m.opacity = ease
    }
  })

  const bar = (w: number, x: number, key: string) => (
    <mesh key={key} position={[x, 0, 0]}>
      <boxGeometry args={[w, LINE_H, LINE_D]} />
      <meshBasicMaterial
        ref={(m) => {
          if (m) mats.current.push(m)
        }}
        transparent
        toneMapped={false}
      />
    </mesh>
  )

  return (
    <group
      ref={group}
      position={[0, y, 0]}
      onClick={(e) => {
        e.stopPropagation()
        onClick(e.nativeEvent.shiftKey)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        onHover(true)
      }}
      onPointerOut={() => onHover(false)}
    >
      {/* invisible hit area spanning the full line, easier to click */}
      <mesh visible={false}>
        <boxGeometry args={[LINE_W + 0.3, LINE_GAP * 0.9, 0.3]} />
      </mesh>
      {yang
        ? [bar(LINE_W, 0, 'full')]
        : [bar(HALF_W, -(LINE_W - HALF_W) / 2, 'l'), bar(HALF_W, (LINE_W - HALF_W) / 2, 'r')]}
      {/* no plate behind the line: the line itself carries the colour */}
    </group>
  )
}

/* ------------------------------------------------------------------- camera */

function CameraRig({ controls }: { controls: React.RefObject<OrbitControlsImpl | null> }) {
  const layout = useFocus()
  const cam = useThree((s) => s.camera)
  useEffect(() => {
    ;(window as unknown as Record<string, unknown>).__cam = cam
  }, [cam])
  const selected = useApp((s) => s.selected)
  const camera = useThree((s) => s.camera)
  const flying = useRef(false)
  const desired = useMemo(() => new THREE.Vector3(), [])
  const targetV = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    if (selected !== null) flying.current = true
  }, [selected])

  const focusMode = useApp((s) => s.focus)
  useEffect(() => {
    flying.current = true
  }, [focusMode])

  useEffect(() => {
    const ctrl = controls.current
    if (!ctrl) return
    const stop = () => {
      flying.current = false
    }
    ctrl.addEventListener('start', stop)
    return () => ctrl.removeEventListener('start', stop)
  }, [controls])

  useFrame((_, dt) => {
    const ctrl = controls.current
    if (!ctrl) return

    if (layout) {
      // Settle into the framing once, then stop driving the camera. Forcing it
      // every frame made the view feel dead — nothing the user did survived to
      // the next frame.
      if (flying.current) {
        const st = landing(camera.position.distanceTo(FOCUS_EYE), 0.4, 0.95)
        easing.damp3(camera.position, FOCUS_EYE, st, dt)
        easing.damp3(ctrl.target, FOCUS_TARGET, st, dt)
        if (camera.position.distanceTo(FOCUS_EYE) < 0.06) flying.current = false
      }
      ctrl.update()
      return
    }

    targetV.copy(selected !== null ? POSITIONS[selected] : ORIGIN)
    easing.damp3(ctrl.target, targetV, 0.5, dt)

    if (selected !== null && flying.current) {
      const p = POSITIONS[selected]
      const out = desired.set(p.x, 0, p.z)
      if (out.lengthSq() < 0.01) out.set(camera.position.x, 0, camera.position.z)
      out.normalize().multiplyScalar(5.2)
      desired.set(p.x + out.x, p.y + 0.4, p.z + out.z)
      easing.damp3(camera.position, desired, landing(camera.position.distanceTo(desired), 0.42, 0.98), dt)
      if (camera.position.distanceTo(desired) < 0.08) flying.current = false
    }
    ctrl.update()
  })
  return null
}
const ORIGIN = new THREE.Vector3(0, 0, 0)

/* ------------------------------------------------------------------ effects */

function Effects() {
  const tokens = useTokens()
  const isDarkish = useMemo(() => new THREE.Color(tokens.void).getHSL({ h: 0, s: 0, l: 0 }).l < 0.5, [tokens.void])
  return (
    <EffectComposer multisampling={4}>
      <Bloom
        intensity={isDarkish ? 0.4 + tokens.glow * 0.6 : 0.12}
        luminanceThreshold={isDarkish ? 0.38 : 0.8}
        luminanceSmoothing={0.35}
        mipmapBlur
        radius={0.6}
      />
      <Vignette eskil={false} offset={0.22} darkness={isDarkish ? 0.62 : 0.22} />
    </EffectComposer>
  )
}

/* --------------------------------------------------------------------- root */

export function Mountain() {
  const select = useApp((s) => s.select)
  const selected = useApp((s) => s.selected)
  const focusMode = useApp((s) => s.focus)
  const controls = useRef<OrbitControlsImpl>(null)
  const textures = useMemo(() => buildGlyphTextures(), [])
  const halo = useMemo(() => buildHaloTexture(), [])

  // dev hooks for the screenshot harness
  const setStudyOpen = useApp((s) => s.setStudyOpen)
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>
    w.__select = select
    w.__study = setStudyOpen
    w.__line = useApp.getState().setCardLine
    w.__focus = useApp.getState().setFocus
    w.__filter = useApp.getState().toggleThread
    // the spring network, so how agitated the scene is can be measured rather
    // than eyeballed
    w.__phys = phys
    w.__body = body
    w.__app = useApp
    w.__live = LIVE_POS
  }, [select, setStudyOpen])

  return (
    <group onPointerMissed={() => select(null)}>
      <PhysicsStepper />
      <Atmosphere />
      <Dust />
      <BodySway>
        <TierRings />
        <Lattice />
        <Threads />
        <FocusFigures />
        <Nodes textures={textures} halo={halo} />
        <HexCard />
      </BodySway>
      <OrbitControls
        ref={controls}
        makeDefault
        enableDamping
        dampingFactor={0.045}
        rotateSpeed={0.55}
        zoomSpeed={0.65}
        enablePan={false}
        autoRotate={!REDUCED && selected === null && !focusMode}
        minPolarAngle={focusMode ? Math.PI / 2 - 0.5 : 0}
        maxPolarAngle={focusMode ? Math.PI / 2 + 0.5 : Math.PI}
        minAzimuthAngle={focusMode ? -0.55 : -Infinity}
        maxAzimuthAngle={focusMode ? 0.55 : Infinity}
        autoRotateSpeed={0.25}
        minDistance={3.2}
        maxDistance={30}
      />
      <CameraRig controls={controls} />
      <Effects />
    </group>
  )
}
