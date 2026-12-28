import type { Vec } from '../sim/world.ts'

type Brush = CanvasRenderingContext2D
const { PI, sin, cos } = Math
const tau = PI * 2

function bead(path: Path2D, x: number, y: number, r: number) {
  path.moveTo(x + r, y)
  path.arc(x, y, r, 0, tau)
}

// Partition the same two clouds of tracers into the nascent lobes. At
// closure each cloud is already moving about its own daughter centre.
export function protoplasm(
  c: Brush,
  t: number,
  rx: number,
  ry: number,
  split: number,
  daughter: number,
) {
  const shades = ['#60bca895', '#59b8bf92', '#86ebceba', '#9ccdc994']
  const clouds = shades.map(() => new Path2D())
  for (const side of daughter ? [daughter] : [-1, 1]) {
    const origin = daughter ? 0 : side * rx * (0.26 + 0.24 * split)
    const width = daughter ? rx : rx * (0.71 - 0.21 * split)
    for (let i = 0; i < 126; i++) {
      const phase = i * 2.39996 + side + 0.28 * t * sin(i * 1.61 + side)
      const r = 0.28 + 0.55 * ((i * 0.83) % 1) + 0.065 * sin(phase + 1.7 * t)
      const x = origin + width * r * cos(phase)
      const y = ry * r * sin(phase)
      bead(clouds[i % 4], x, y, 0.36 + 0.47 * sin(i * 0.91 + 0.63 * t) ** 2)
    }
  }
  for (const [i, path] of clouds.entries()) {
    c.fillStyle = shades[i]
    c.fill(path)
  }
}

// Two fronts advance in opposite directions around one folded chromosome.
// Only the copied arcs can separate. Their particle indices survive the
// transition from the mother's coordinate system to the two daughters'.
export function nucleoids(
  c: Brush,
  t: number,
  dna: number,
  segregation: number,
  r: number,
  daughter: number,
): Vec {
  const distance = r * (0.23 * dna + 0.68 * segregation)
  const lift = 4.4 * dna * (1 - segregation)
  const size = 0.95 + 0.08 * sin(t * 0.7) + 0.09 * (1 - dna)
  const steps = 184
  const forks = new Path2D()
  for (const side of daughter ? [daughter] : [-1, 1]) {
    const strand = new Path2D()
    const beads = new Path2D()
    const dust = new Path2D()
    for (let i = 0; i <= steps; i++) {
      const u = i / steps
      const d = Math.abs(2 * u - 1)
      const z = Math.min(1, Math.max(0, (dna - d * 0.86) / 0.14))
      if (side === 1 && !z) continue
      const copy = z * z * (3 - 2 * z)
      const phase = t * 0.6 + side * copy
      const a = tau * u
      const twist = 7 * a + phase + 0.84 * sin(2 * a - phase * 0.47)
      const x =
        (daughter ? 0 : side * distance * copy) +
        size * (13.7 * cos(a) + 4.3 * cos(twist) + 1.5 * sin(3 * a + phase * 0.57))
      const y =
        side * lift * copy +
        size * (5.4 * sin(a) + 3.9 * sin(twist) + 2.8 * cos(2 * a - phase * 0.69))
      strand.lineTo(x, y)
      const radius = 0.36 + 0.22 * sin(i * 0.67 + 1.4 * t) ** 2
      bead(beads, x, y, radius)
      bead(dust, x + 2.8 * sin(i * 23 + t), y + 2.5 * cos(i * 41 - t), 0.43)
      if (side === -1 && dna > 0 && dna < 1 && Math.abs(d - dna) < 1 / steps)
        bead(forks, x, y, 1.35 + 0.31 * sin(t * 4))
    }
    c.strokeStyle = '#c6bcff87'
    c.lineWidth = 0.44
    c.stroke(strand)
    c.fillStyle = side === -1 ? '#cab1ff' : '#b4c0ff'
    c.fill(beads)
    c.fillStyle = '#caa8ff96'
    c.fill(dust)
  }
  c.fillStyle = '#fff4cf'
  c.fill(forks)
  return { x: daughter ? 0 : -distance, y: -lift }
}

// Amber granules represent the reserve pool. The amount is shared by
// clusters on opposite sides of the future septum before division.
export function stores(
  c: Brush,
  t: number,
  rx: number,
  ry: number,
  amount: number,
  daughter: number,
) {
  const clusters = new Path2D()
  let anchor: Vec = { x: 0, y: 0 }
  for (const side of daughter ? [daughter] : [-1, 1]) {
    for (const pole of [-1, 1]) {
      const x = (daughter ? 0 : 0.5 * side * rx) + 1.6 * cos(t + pole)
      const y = ry * pole * 0.59 + 1.25 * sin(t + side)
      if (pole === 1) anchor = { x, y }
      const particles = Math.min(23, amount * 22 * (daughter ? 2 : 1))
      for (let i = 0; i < particles; i++) {
        const a = i * 2.4 + t * 0.36 + side
        const d = 1.16 * Math.sqrt(i)
        bead(
          clusters,
          x + d * cos(a),
          y + d * sin(a),
          Math.min(1, particles - i) * (0.67 + 0.24 * sin(a) ** 2),
        )
      }
    }
  }
  c.fillStyle = '#ffbf6eed'
  c.fill(clusters)
  return anchor
}

// Lay down opposing rows from the live membrane towards the midline.
export function septum(c: Brush, upper: Vec, lower: Vec, t: number, progress: number) {
  const ring = new Path2D()
  const reach = Math.min(1, progress * 1.64)
  const middle = (upper.y + lower.y) / 2
  const top = upper.y + (middle - upper.y) * reach
  for (const p of [upper, lower]) {
    const depth = (middle - p.y) * reach
    const n = Math.max(1, Math.ceil(Math.abs(depth) / 2.2))
    for (let i = 0; i <= n; i++) {
      const u = i / n
      const x = p.x + 0.43 * sin(4 * u + t)
      const y = p.y + depth * u
      const width = 1.33 + 1.8 * (1 - u) ** 3
      bead(ring, x - width, y, 0.94)
      bead(ring, x + width, y, 0.94)
      if (i === n) bead(ring, x, y, 1.24)
    }
  }
  c.save()
  c.globalAlpha *= Math.min(1, progress * 8)
  c.fillStyle = '#c8f6b0'
  c.fill(ring)
  c.restore()
  return { x: upper.x, y: top }
}
