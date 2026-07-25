import * as THREE from 'three'

/**
 * One coupled spring network for the whole mountain.
 *
 * Each node is a mass tethered to its layout anchor, AND coupled to its six
 * change-neighbors through the lattice edges themselves — so plucking one node
 * pulls on everything it is connected to, and disturbances propagate through
 * the web and die out with distance. Integrated once per frame (semi-implicit
 * Euler) before any node reads its position.
 */

/** anchor spring: pull back toward layout position */
export const K_ANCHOR = 10
/** edge spring: how strongly neighbors drag each other */
export const K_EDGE = 12
/** velocity damping (lower = bouncier, waves travel farther) */
export const DAMPING = 1.6
/** max displacement from anchor */
export const MAX_OFFSET = 0.7
/** ambient breeze force */
export const BREEZE = 0.05
/** whole-body sway: one very soft spring for the mountain as a single mass */
export const K_BODY = 3.5
export const DAMPING_BODY = 1.1
/** how strongly net node momentum excites the whole-body sway */
export const BODY_COUPLE = 1.4
export const MAX_BODY = 0.4

export const NEIGHBORS: number[][] = Array.from({ length: 64 }, (_, v) =>
  Array.from({ length: 6 }, (_, bit) => v ^ (1 << bit)),
)

const offset: THREE.Vector3[] = Array.from({ length: 64 }, () => new THREE.Vector3())
const vel: THREE.Vector3[] = Array.from({ length: 64 }, () => new THREE.Vector3())
const acc = new THREE.Vector3()
const scratch = new THREE.Vector3()

let dragIndex = -1

const bodyOffset = new THREE.Vector3()
const bodyVel = new THREE.Vector3()
const netVel = new THREE.Vector3()

/** rigid-body sway of the whole mountain, read by the scene root each frame */
export const body = { offset: bodyOffset, rotX: 0, rotZ: 0 }

export const phys = {
  offset,
  vel,

  /** instantaneous kick (brush, ripple) */
  impulse(i: number, v: THREE.Vector3) {
    vel[i].add(v)
  },

  beginDrag(i: number) {
    dragIndex = i
  },

  /** kinematic drive while held: the network feels it through the edges */
  dragTo(i: number, target: THREE.Vector3) {
    scratch.copy(target)
    if (scratch.length() > MAX_OFFSET) scratch.setLength(MAX_OFFSET)
    vel[i].copy(scratch).sub(offset[i]).multiplyScalar(9)
    offset[i].copy(scratch)
  },

  endDrag() {
    dragIndex = -1
  },

  step(dt: number, t: number, breeze: boolean) {
    const h = Math.min(dt, 0.05)
    netVel.set(0, 0, 0)
    for (let i = 0; i < 64; i++) {
      netVel.add(vel[i])
      if (i === dragIndex) continue
      const o = offset[i]
      const v = vel[i]
      acc.copy(o).multiplyScalar(-K_ANCHOR)
      for (const j of NEIGHBORS[i]) {
        acc.addScaledVector(scratch.copy(offset[j]).sub(o), K_EDGE)
      }
      if (breeze) {
        const p = i * 2.399963
        acc.x += Math.sin(t * 0.37 + p) * BREEZE
        acc.y += Math.sin(t * 0.29 + p * 1.7) * BREEZE * 0.8
        acc.z += Math.cos(t * 0.41 + p * 0.6) * BREEZE
      }
      v.addScaledVector(acc, h)
      v.multiplyScalar(Math.max(0, 1 - DAMPING * h))
      if (v.lengthSq() > 9) v.setLength(3)
      o.addScaledVector(v, h)
      if (o.lengthSq() > MAX_OFFSET * MAX_OFFSET) o.setLength(MAX_OFFSET)
    }
    // the mountain as one mass: excited by the net momentum of its nodes,
    // returning on a much softer spring than any individual node
    netVel.divideScalar(64)
    bodyVel.addScaledVector(bodyOffset, -K_BODY * h)
    bodyVel.addScaledVector(netVel, BODY_COUPLE * h * 64 * 0.06)
    bodyVel.multiplyScalar(Math.max(0, 1 - DAMPING_BODY * h))
    bodyOffset.addScaledVector(bodyVel, h)
    if (bodyOffset.lengthSq() > MAX_BODY * MAX_BODY) bodyOffset.setLength(MAX_BODY)
    body.rotZ = -bodyOffset.x * 0.035
    body.rotX = bodyOffset.z * 0.035
  },
}
