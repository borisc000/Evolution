import { symbiontMark } from '../campaign/symbioticOrganelles.ts'
import type { Cell, Trait } from '../sim/world.ts'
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

// Keep the dotted envelope formed in 1C. It bends and rotates with the
// chromatin, leaving the individual folded strands visible through it.
function chromatin(c: Brush, m: Motion, scale: number) {
  const { t, seed } = m
  const angle = -0.15 + 0.17 * sin(0.78 * t) - m.bend * 0.14
  const aspect = 0.87 + 0.038 * sin(1.96 * t)
  const ax = cos(angle) * scale * 1.31,
    ay = sin(angle) * scale * 1.31
  const bx = -sin(angle) * scale * aspect,
    by = cos(angle) * scale * aspect
  c.fillStyle = '#bfa9ff97'
  for (let i = 0; i < 94; ++i) {
    const a = (tau * i) / 94 + t * 0.06
    const r = 42 + 1.7 * sin(3 * a + t) + 1.25 * cos(5 * a + t * 0.55)
    dot(c, r * (ax * cos(a) + bx * sin(a)), r * (ay * cos(a) + by * sin(a)), 0.65)
  }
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

// As the sealed vacuole moves inward its meal loses its contour. The
// blue grains disperse into smaller amber fragments inside the vesicle.
// Only the simulation can release its contents at the end of digestion.
function foodVacuole(c: Brush, m: Motion, meal: NonNullable<Cell['vacuole']>, compact: boolean) {
  const { t } = m
  const { prey, progress: u } = meal
  const slide = 1 - Math.exp(-9 * u)
  const x = 46 + slide * ((compact ? 50 : 41) - 46 + 3 * sin(t * 1.3))
  const y = slide * ((compact ? -5 : -26) + 3 * sin(t * 0.93) - 3 * m.bend)
  const r = (15 + prey.r * 0.27) * (compact ? 0.83 : 1) * (1 - 0.25 * u)
  c.save()
  c.translate(x, y)
  c.rotate(prey.angle * 0.4 + 0.6 * t)
  c.globalAlpha *= Math.min(1, (1 - u) * 12)
  c.beginPath()
  c.ellipse(0, 0, r * 1.07, r * 0.94, 0, 0, tau)
  c.fillStyle = '#07314de6'
  c.fill()
  c.strokeStyle = '#73dbcd9f'
  c.lineWidth = 1.2
  c.stroke()
  c.fillStyle = '#9df5df'
  for (let i = 0; i < 44; i++) {
    const a = (i * tau) / 44
    dot(c, 1.07 * (r + 1) * cos(a), 0.94 * (r + 1) * sin(a), 0.68)
  }
  c.fillStyle = '#91deff'
  for (let i = 0; i < 48 * (1 - u); i++) {
    const a = (i * tau) / 48
    const d = r * (0.68 + 0.07 * sin(a * 3 + t)) * (1 - 0.52 * u)
    dot(c, d * 1.07 * cos(a), d * 0.9 * sin(a), 0.59)
  }
  for (let i = 0; i < 94; i++) {
    const a = i * 2.39996 + prey.id + sin(i + t) * (0.27 + u)
    const d = r * Math.sqrt((i + 1) / 95) * (0.59 + 0.22 * u + 0.065 * sin(t * 3 + i))
    const amber = ((i * 37) % 97) / 97 < u
    c.fillStyle = amber ? '#ffbe72' : i % 3 ? '#73b3e9' : '#d0ebfa'
    dot(c, d * 1.06 * cos(a), d * 0.93 * sin(a), 0.48 + 0.34 * cos(i + t) ** 2)
  }
  c.restore()
  return { x, y }
}

export type Contents = Pick<Cell, 'symbiont' | 'vacuole'>
export function interior(c: Brush, membrane: Membrane, trait: Trait, m: Motion, cell?: Contents) {
  const { t, seed, bend, thrust, boost, impact } = m
  const speed = trait === 'speed'
  const nx =
    (cell?.vacuole ? -10 : 0) +
    6 * sin(0.91 * t + seed) -
    7 * boost +
    4 * impact -
    (trait === 'filter' ? 10 : 1)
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
  chromatin(c, m, (speed ? 0.63 : 0.85) + 0.045 * sin(t * 1.66) - 0.04 * thrust)
  c.restore()
  // The endosymbiont is carried into the daughters. Drift in membrane
  // coordinates keeps it clear of the pocket that opens during capture.
  const anchor = membrane.at((speed ? 0.425 : 0.35) + 0.027 * sin(t * 0.72 + seed))
  const symbiont = { x: anchor.x * 0.71, y: anchor.y * 0.71 }
  c.save()
  c.translate(symbiont.x, symbiont.y)
  c.rotate(Math.atan2(anchor.nx, -anchor.ny) + 0.13 * sin(t))
  if (speed) c.scale(0.72, 0.72)
  c.beginPath()
  c.ellipse(0, 0, 14, 8, 0, 0, tau)
  c.fillStyle = '#103a60cf'
  c.fill()
  c.fillStyle = '#87cdffc7'
  for (let i = 0; i < 32; ++i) {
    const a = (tau * i) / 32
    dot(c, 14 * cos(a), 8 * sin(a), 0.74)
    dot(c, (i / 31 - 0.5) * 21, 3.4 * sin(i * 0.68 + 0.8 * t), 0.61)
  }
  if (cell?.symbiont) symbiontMark(c, 14, cell.symbiont)
  c.restore()
  const vacuole = cell?.vacuole && foodVacuole(c, m, cell.vacuole, speed || trait === 'filter')
  return { nucleus: { x: nx, y: ny }, symbiont, vacuole }
}
