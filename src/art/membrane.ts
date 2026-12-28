// Kinematics for the microscope view. The simulated gameplay radius is
// unchanged by these local, approximately area-preserving deformations.
import { nodeCount } from './cortex.ts'
import type { Trait, Vec } from '../sim/world.ts'
import { type Brush, tau } from './organelles.ts'

const { cos, sin, exp, PI, sqrt, abs } = Math
export type Response = { turn: number; boost: number; impact: number; pressure?: Float32Array }
export type Motion = Response & {
  seed: number
  t: number
  beat: number
  thrust: number
  wake: number
  bend: number
  scoop: number
  pinch: number
}

type Memory = { last: number; trait: Trait; state: Motion }
const histories = new WeakMap<Brush, Map<number, Memory>>()
const ease = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x))

// Low-pass the root, bend and tip at different rates. A sudden turn travels
// from the insertion point to the free end, then dissipates in the wake.
export function advance(
  c: Brush,
  time: number,
  trait: Trait,
  feeding: number,
  thrust: number,
  seed: number,
  response: Response,
) {
  let cells = histories.get(c)
  if (!cells) {
    cells = new Map()
    histories.set(c, cells)
  }
  const phase = (seed * 2.39996323) % tau
  const t = time + phase
  const speed = trait === 'speed' ? 8 : 5
  const scoop = ease(feeding / 0.26) * ease((1 - feeding) / 0.59)
  const pinch = ease((feeding - 0.22) / 0.28) * ease((1 - feeding) / 0.42)
  const previous = cells.get(seed)
  const dt = previous ? time - previous.last : 0
  if (!previous || previous.trait !== trait || dt < 0 || dt > 0.8) {
    const state = {
      ...response,
      seed: phase,
      t,
      beat: t * speed,
      thrust,
      bend: response.turn,
      wake: response.turn,
      scoop,
      pinch,
    }
    if (cells.size > 32) cells.clear()
    cells.set(seed, { last: time, trait, state })
    return state
  }
  const s = previous.state
  const lag = (value: number, target: number, rate: number) =>
    value + (target - value) * (1 - exp(-dt * rate))
  s.pressure = response.pressure
  s.t = t
  s.turn = lag(s.turn, response.turn, 20)
  s.bend = lag(s.bend, s.turn, 10)
  s.wake = lag(s.wake, s.bend, 6)
  s.boost = lag(s.boost, response.boost, 17)
  s.impact = Math.max(response.impact, s.impact * exp(-dt * 7))
  s.thrust = lag(s.thrust, thrust, 10)
  s.scoop = lag(s.scoop, scoop, 27)
  s.pinch = lag(s.pinch, pinch, 26)
  s.beat += speed * dt * (1 + s.thrust * 0.59 + s.boost * 0.65)
  previous.last = time
  return s
}

type Node = Vec & { nx: number; ny: number; arc: number }

export class Membrane {
  nodes: Node[] = Array.from({ length: nodeCount }, () => ({ x: 0, y: 0, nx: 0, ny: 0, arc: 0 }))
  length = 0

  // Return points in material coordinates. The same coordinate keeps a
  // channel, a cilium or a mineral plate attached through local stretching.
  at(u: number, offset = 0) {
    const a = (u - Math.floor(u)) * nodeCount
    const i = Math.floor(a) % nodeCount
    const f = a - Math.floor(a)
    const p = this.nodes[i]
    const q = this.nodes[(i + 1) % nodeCount]
    const nx = p.nx + (q.nx - p.nx) * f
    const ny = p.ny + (q.ny - p.ny) * f
    return {
      x: p.x + (q.x - p.x) * f + nx * offset,
      y: p.y + (q.y - p.y) * f + ny * offset,
      nx,
      ny,
    }
  }

  update(trait: Trait, s: Motion) {
    const { t, seed, thrust, turn, scoop, pinch, boost, impact } = s
    const armor = trait === 'armor'
    const filter = trait === 'filter'
    const speed = trait === 'speed'
    const compliance = armor ? 0.48 : speed ? 0.75 : 1
    const stretch = 1 + compliance * (0.052 * thrust + 0.095 * boost - 0.11 * impact)
    const rx = (armor ? 94 : speed ? 109 : filter ? 81 : 96) * stretch
    const ry = (armor ? 84 : speed ? 52 : filter ? 89 : 76) / stretch
    const nodes = this.nodes
    for (let i = 0; i < nodeCount; ++i) {
      const a = (i * tau) / nodeCount
      const sx = cos(a)
      const sy = sin(a)
      // Counterpropagating cortical waves have different speeds. Higher
      // harmonics lead to small mobile ridges along the large-scale lobes.
      const r =
        1 +
        compliance *
          (0.074 * sin(2 * a + 1.86 * t) +
            0.064 * sin(3 * a - 1.21 * t + seed) +
            0.041 * cos(4 * a + 2.12 * t + 1.5 * sin(t)) +
            0.023 * sin(6 * a - 2.92 * t) +
            0.012 * sin(9 * a + t * 3 + seed) +
            0.009 * cos(14 * a + 3.6 * t) +
            impact * 0.054 * sin(5 * a - 14 * t))
      const strain = (s.pressure?.[i] ?? 0) * compliance
      let x = (rx * r + strain) * sx
      let y = (ry * r + strain) * sy * (1 + (speed ? 0.05 : 0.1) * sx)
      y += compliance * (13 * turn * (sx * sx - 0.35) + 3.6 * sx * sin(2.8 * t))
      if (speed) {
        x *= 1 + 0.103 * sx ** 8
        y *= 1 - 0.34 * sx ** 4
      } else if (filter) {
        x -= 17 * Math.max(0, sx) ** 10
      }
      if (scoop > 0.0001 && sx > 0) {
        // Two temporary pseudopods reach around a captured particle. The
        // inward fold exists only while the neck of the vesicle closes.
        const angle = Math.min(a, tau - a)
        const offset = angle * (speed ? 0.81 : 1)
        const reach = exp(-(((offset - 0.395) / 0.2) ** 2))
        const cradle = exp(-((offset / 0.186) ** 2))
        const neck = exp(-(((offset - 0.324) / 0.092) ** 2))
        const mask = scoop * (armor ? 0.52 : 1) * ease((0.88 - offset) / 0.39)
        const reachX = 94 * cos(offset) + 44 * reach - 34 * cradle
        const reachY =
          75 * sin(offset) + (5 * cradle - (9 + 9 * pinch) * neck) * ease(offset / 0.115)
        x += mask * (reachX - x)
        y += mask * (Math.sign(sy) * reachY + 5 * turn - y)
      }
      nodes[i].x = x
      nodes[i].y = y
    }

    // Restore the projected area after local bends. This also prevents a
    // strong impulse from stretching the whole membrane into a larger cell.
    let area = 0
    for (let i = 0; i < nodeCount; ++i) {
      const a = nodes[i]
      const b = nodes[(i + 1) % nodeCount]
      area += a.x * b.y - a.y * b.x
    }
    const gain = sqrt((2 * PI * rx * ry) / abs(area))
    for (const p of nodes) {
      p.x *= gain
      if (p.x > 130) p.x = 130 + 22 * Math.tanh((p.x - 130) / 22)
      p.y *= gain
    }
    this.length = 0
    for (let i = 0; i < nodeCount; ++i) {
      const p = nodes[i]
      const a = nodes[(i + nodeCount - 1) % nodeCount]
      const b = nodes[(i + 1) % nodeCount]
      const dx = b.x - a.x,
        dy = b.y - a.y
      const inv = 1 / Math.max(0.01, sqrt(dx * dx + dy * dy))
      p.nx = dy * inv
      p.ny = -dx * inv
      p.arc = this.length
      this.length += Math.hypot(b.x - p.x, b.y - p.y)
    }
  }

  outline(offset = 0) {
    const path = new Path2D()
    for (const n of this.nodes) path.lineTo(n.x + n.nx * offset, n.y + n.ny * offset)
    path.closePath()
    return path
  }
}
