import { useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { easing } from 'maath'
import { FIG } from './focusLayout'

/**
 * A hexagram drawn as geometry rather than a tinted sprite, so each of its six
 * lines can carry its own colour in a single layer.
 *
 * The sprite atlas can only be tinted as a whole, which forced a second plane
 * to be laid over the one line being highlighted — and an overlay can only ever
 * approximate the stroke beneath it. Drawing the strokes means the highlighted
 * line simply IS the colour.
 */
export function HexFigure3D({
  value,
  scale,
  colorFor,
}: {
  value: number
  scale: number
  /** colour for line 1..6 */
  colorFor: (line: number) => string
}) {
  const group = useRef<THREE.Group>(null!)
  const mats = useRef<Map<number, THREE.MeshBasicMaterial[]>>(new Map())
  const camera = useThree((s) => s.camera)
  const scratch = useRef(new THREE.Color()).current

  useFrame((_, dt) => {
    group.current.quaternion.copy(camera.quaternion)
    group.current.scale.setScalar(scale)
    for (const [line, ms] of mats.current) {
      scratch.set(colorFor(line))
      for (const m of ms) easing.dampC(m.color, scratch, 0.25, dt)
    }
  })

  const register = (line: number) => (m: THREE.MeshBasicMaterial | null) => {
    if (!m) return
    const list = mats.current.get(line) ?? []
    if (!list.includes(m)) list.push(m)
    mats.current.set(line, list)
  }

  return (
    <group ref={group}>
      {[1, 2, 3, 4, 5, 6].map((line) => {
        const yang = Boolean(value & (1 << (line - 1)))
        const y = FIG.lineY(line)
        const bar = (w: number, x: number, key: string) => (
          <mesh key={key} position={[x, y, 0]}>
            <planeGeometry args={[w, FIG.thickness]} />
            <meshBasicMaterial ref={register(line)} toneMapped={false} transparent />
          </mesh>
        )
        return yang
          ? bar(FIG.width, 0, `l${line}`)
          : [
              bar(FIG.half, -(FIG.width - FIG.half) / 2, `l${line}a`),
              bar(FIG.half, (FIG.width - FIG.half) / 2, `l${line}b`),
            ]
      })}
    </group>
  )
}
