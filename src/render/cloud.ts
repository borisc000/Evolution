import type { Food, Cell, Vec } from '../sim/world.ts'
import { rng } from './random.ts'

type Grain = Vec & {
  vx: number
  vy: number
  r: number
  alpha: number
  phase: number
  orbit: number
  density: number
  affinity: number
}

// A tuft follows one nutrient. Resolve the small-scale motion in its own
// coordinates so crossing the camera or changing zoom never stretches it.
export function seedCloud(id: number) {
  const random = rng(Math.imul(id, 7937))
  return Array.from({ length: 94 }, (_, i): Grain => {
    const a = random() * 2 * Math.PI
    const orbit = 5 + random() ** 1.37 * 92
    return {
      x: orbit * Math.cos(a),
      y: orbit * Math.sin(a) * 0.68,
      vx: 0,
      vy: 0,
      r: 0.75 + random() ** 1.6 * 1.93,
      alpha: (0.44 + random() * 0.56) * (1 - orbit * 0.005),
      phase: random() * 6.283,
      orbit,
      density: 0,
      affinity: i % 4 ? 1 : 0.45,
    }
  })
}

// Positions stay fixed between the density and force passes. Cache only
// nearby pairs and keep their original order for identical impulses.
let neighbours = new Uint16Array(0)
export function driftCloud(points: Grain[], b: Food, c: Cell, time: number, dt: number) {
  // Estimate crowding in a compact neighbourhood. Sparse grains
  // cohere, crowded ones disperse. Lighter grains follow the denser
  // component more than it follows them. Never alter edible mass here.
  const capacity = points.length * (points.length - 1)
  if (neighbours.length < capacity) neighbours = new Uint16Array(capacity)
  let end = 0
  for (const p of points) p.density = 0
  for (let i = 0; i < points.length; i++) {
    const p = points[i]
    for (let j = 0; j < i; j++) {
      const q = points[j],
        dx = q.x - p.x
      if (Math.abs(dx) > 20) continue
      const d2 = dx * dx + (q.y - p.y) ** 2
      if (d2 >= 400) continue
      neighbours[end++] = i
      neighbours[end++] = j
      const weight = (1 - d2 / 400) ** 2
      p.density += weight
      q.density += weight
    }
  }
  for (let i = 0; i < end; i += 2) {
    const p = points[neighbours[i]],
      q = points[neighbours[i + 1]]
    const dx = q.x - p.x,
      dy = q.y - p.y,
      d2 = dx * dx + dy * dy
    const d = Math.sqrt(d2 + 0.001)
    const k = dt * (1 - d / 20)
    const core = (Math.min(0, d - 5) * 32) / d
    const attraction = 1.8 - 0.33 * (p.density + q.density)
    const a = k * (core + attraction * q.affinity)
    const b = k * (core + attraction * p.affinity)
    p.vx += dx * a
    p.vy += dy * a
    q.vx -= dx * b
    q.vy -= dy * b
  }
  const damping = Math.exp(-3 * dt)
  const t = time * 0.85 + b.id
  const rx = c.x - b.x,
    ry = c.y - b.y
  const reach = c.r + (c.feeding ? 145 : 93) + (c.trait === 'filter' ? 28 : 0)
  for (const p of points) {
    const x = p.x,
      y = p.y
    const phase = p.phase + t * 1.48
    const d = Math.sqrt(1 + x * x + y * y)
    const k = (1 - p.orbit / d) * 6
    const spin = 42 / (12 + d) + 0.56 * Math.sin(t + x * 0.052)
    let ax = -x * k - y * spin + 32 * Math.sin(phase + y * 0.1)
    let ay = -y * k + x * spin + 30 * Math.cos(phase + x * 0.11)
    const dx = rx - x,
      dy = ry - y
    const suction = 1 - Math.sqrt(dx * dx + dy * dy) / reach
    if (suction > 0) {
      const force = suction ** 2 * ((c.trait === 'filter' ? 39 : 24) + 21 * c.feeding)
      ax += dx * force
      ay += dy * force
    }
    p.vx = (p.vx + ax * dt) * damping
    p.vy = (p.vy + ay * dt) * damping
    p.x += p.vx * dt
    p.y += p.vy * dt
  }
}
