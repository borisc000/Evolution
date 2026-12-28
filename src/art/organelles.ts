import type { Trait } from '../sim/world.ts'
import type { Membrane, Motion } from './membrane.ts'

export type Brush = CanvasRenderingContext2D
export const tau = Math.PI * 2
const { cos, sin } = Math

// Seed the markers once so the same specks remain visible as a strand
// changes shape, even when drawing at a different zoom or frame rate.
function noise(seed: number) {
  let n = seed >>> 0
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296
}

export function dot(c: Brush, x: number, y: number, r: number) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
}

const strands = Array.from({ length: 9 }, (_, i) => {
  const rand = noise(271 + i)
  return Array.from({ length: 77 }, () => ({
    dx: (rand() + rand() - 1) * 4,
    dy: (rand() + rand() - 1) * 3.8,
    size: 0.53 + rand() ** 2 * 0.83,
  }))
})

const violet = ['#b6adf3dc', '#c6c2ffe2', '#aaa6eccc', '#b4adecce']

// The nucleus is described by its folded chromatin alone. Each strand has
// its own orbit and motion, interleaving the markers without a solid outline.
function chromatin(c: Brush, m: Motion, scale: number) {
  const { t, seed } = m
  const angle = -0.15 + 0.17 * sin(0.78 * t) - m.bend * 0.14
  const aspect = 0.87 + 0.038 * sin(1.96 * t)
  const ax = cos(angle) * scale * 1.31,
    ay = sin(angle) * scale * 1.31
  const bx = -sin(angle) * scale * aspect,
    by = cos(angle) * scale * aspect
  for (let i = 0; i < strands.length; ++i) {
    const a = i * 2.4 + 0.21 * t + seed
    const phase = a * 2 + 0.64 * t
    const orbit = i < 7 ? 22 : 8
    const cx = orbit * cos(a),
      cy = orbit * sin(a)
    c.fillStyle = violet[i % violet.length]
    for (let j = 0; j < strands[i].length; j++) {
      const g = strands[i][j]
      const u = j * 0.083
      const x = cx + 11 * cos(u + phase) + 4 * cos(2.7 * u + t + i) + 1.9 * sin(4 * u + seed)
      const y =
        cy + 10 * sin(1.34 * u + phase) + 5 * sin(2.2 * u + 1.2 * t) + 1.9 * cos(4.3 * u + i)
      const size = Math.sqrt(scale) * g.size
      c.fillRect(ax * x + bx * y + g.dx, ay * x + by * y + g.dy, size, size)
    }
  }
}

const random = noise(5151)
const cytosol = Array.from({ length: 370 }, () => ({
  a: random(),
  d: 0.23 + 0.68 * Math.sqrt(random()),
  v: (0.5 + random()) * 0.033,
  r: 0.36 + random() ** 2 * 0.52,
}))

const specks = ['#74e7c17a', '#7bd1cf66', '#6ea7b280', '#7ce9bca3', '#7fd2d763']

export function interior(c: Brush, membrane: Membrane, trait: Trait, m: Motion) {
  const { t, seed, bend, thrust, boost, impact } = m
  const speed = trait === 'speed'
  const nx = 6 * sin(0.91 * t + seed) - 7 * boost + 4 * impact - (trait === 'filter' ? 10 : 1)
  const ny = 4 * cos(1.3 * t) - 8 * bend

  // Flow in body coordinates keeps grains below the moving cell surface.
  for (let i = 0; i < cytosol.length; ++i) {
    const p = cytosol[i]
    const q = membrane.at(p.a + seed + t * p.v * (i % 2 ? 1 : -1))
    const r = p.d + 0.032 * sin(3 * t + i)
    const x = q.x * r + 1.45 * cos(2.2 * t + i) - 2.7 * boost
    const y = q.y * r + 1.32 * sin(2 * t + 3 * i)
    if (i % 9 === 0) {
      c.fillStyle = i % 2 ? '#83ebc9' : '#ffa76e'
      dot(c, x, y, p.r + 0.48)
    } else {
      c.fillStyle = specks[i % specks.length]
      dot(c, x, y, p.r)
    }
  }

  // A few dense inclusions drift together and disperse slightly on turns.
  const count = speed ? 5 : 8
  for (let i = 0; i < count; ++i) {
    const u = (i + 0.47) / count + 0.039 * sin(0.86 * t + i) + 0.033 * cos(seed)
    const q = membrane.at(u)
    const d = 0.69 + 0.067 * sin(1.36 * t + i * 4)
    const x = q.x * d - 3 * boost
    const y = q.y * d - 4 * bend
    c.fillStyle = i % 3 ? '#7ad8cabe' : '#f99f76b8'
    for (let k = 0; k < 7; ++k) {
      const a = k * 2.4 + t * 0.51 + i
      const dx = (k + 1) * (0.91 + 0.24 * sin(1.4 * t + i)) * cos(a)
      const dy = (2.4 + bend) * sin(a)
      dot(c, x + dx * q.ny + dy * q.nx, y - dx * q.nx + dy * q.ny, 0.9 - k * 0.08)
    }
  }
  c.save()
  c.translate(nx, ny)
  chromatin(c, m, (speed ? 0.75 : 1) + 0.045 * sin(t * 1.66) - 0.04 * thrust)
  c.restore()
  return { x: nx, y: ny }
}
