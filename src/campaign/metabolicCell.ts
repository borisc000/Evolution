import type { Vec } from '../sim/world.ts'
import type { Microbe } from './microbe.ts'
import { capacity, growthThreshold } from './metabolism.ts'
import { reagent, grain } from './metabolicWater.ts'
import { nucleoids, protoplasm, stores } from './divisionArt.ts'
import type { Label } from './microbeLabels.ts'

type Brush = CanvasRenderingContext2D
type Node = Vec & { nx: number; ny: number }
const { sin, cos, PI } = Math
const amber = '#ffbf6e'
const mint = '#8ceccb'
const donor = '#ffa18a'
const acceptor = '#90e4ff'
const rate = (n: number) => n.toFixed(2).replace('.', ',') + '/s'

// Place the net-flux arrow on the transporter facing the actual carbon cloud.
// Ambient light and reagent capture never draw a carbon arrow by themselves.
export function intakeArrow(c: Brush, s: Microbe, points: Node[], angle: number) {
  if (!s.metabolism?.intake) return
  const target = s.food.find((f) => f.id === s.target)
  if (!target) return
  const direction = Math.atan2(target.y - s.player.y, target.x - s.player.x) - angle
  const step = points.length / 8
  const station = Math.round((8 * direction) / (2 * PI) + 0.6) % 8
  const p = points[(2 * points.length + step * station - step * 0.6) % points.length]
  c.save()
  c.translate(p.x, p.y)
  c.rotate(Math.atan2(p.ny, p.nx))
  c.beginPath()
  c.moveTo(14 + 20 * s.metabolism.intake, 0)
  c.lineTo(4, 0)
  c.moveTo(9, -3)
  c.lineTo(4, 0)
  c.lineTo(9, 3)
  c.lineJoin = c.lineCap = 'round'
  c.strokeStyle = '#10232a'
  c.lineWidth = 2.8
  c.stroke()
  c.strokeStyle = amber
  c.lineWidth = 1.16
  c.stroke()
  c.restore()
}

// Follow individual membrane sites through a turn. Pigments brighten with
// incident light, but the particles moving inward depend on actual output.
function sites(c: Brush, s: Microbe, t: number, points: Node[]) {
  const m = s.metabolism!
  const photo = s.route === 'light'
  const activity = Math.min(1, m.output / 6)
  const anchors: Vec[] = []
  const alpha = c.globalAlpha
  c.save()
  for (const left of [true, false]) {
    const color = photo ? '#bcff9b' : left ? donor : acceptor
    const available = photo ? m.light : left ? m.donor : m.acceptor
    c.beginPath()
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const k = 15 + i * 7
        const index = (left ? points.length / 2 : points.length) + (left ? -side : side) * k
        const p = points[index % points.length]
        const d = 6.3 + 0.56 * sin(1.76 * t + i * 1.2 + side)
        const x = p.x - p.nx * d
        const y = p.y - p.ny * d
        if (side < 0 && i === 1) anchors.push({ x, y })
        if (photo) {
          // Each pigment patch is a curved row of light-harvesting beads.
          for (let j = -2; j <= 2; j++) {
            const q = points[(index + j + points.length) % points.length]
            const bend = d + 0.29 * j ** 2
            grain(c, q.x - q.nx * bend, q.y - q.ny * bend, 0.66 + 0.33 * available)
            grain(c, q.x - q.nx * (bend + 2.42), q.y - q.ny * (bend + 2.42), 0.63)
          }
        } else {
          reagent(c, x, y, 1.22 + available * 0.35, left)
          grain(c, x - p.nx * 3, y - p.ny * 3, 0.86)
        }
      }
    }
    c.fillStyle = color
    c.globalAlpha = alpha * (0.41 + 0.59 * available)
    c.fill()
  }
  c.restore()
  if (activity > 0) {
    c.beginPath()
    for (let i = 0; i < 28; i++) {
      const p = points[Math.floor(((i + 0.5) * points.length) / 28)]
      const u = (t * 1.17 + i * 0.617) % 1
      const k = 0.78 - 0.28 * u
      grain(c, p.x * k, p.y * k, (0.58 + 0.84 * activity) * sin(PI * u))
    }
    c.fillStyle = '#e5ffcb'
    c.fill()
  }
  return anchors
}

// A growing cell incorporates material into its moving contour. During the
// shadow the same granules can also supply energy instead of building mass.
function growth(c: Brush, s: Microbe, t: number, points: Node[], reserve: Vec) {
  const m = s.metabolism!
  if (m.growth > 0) {
    c.beginPath()
    for (let i = 0; i < 32; i++) {
      const p = points[Math.floor((points.length * i) / 32)]
      const u = (t * 0.69 + i * 0.618) % 1
      const r = 0.76 + 0.23 * u
      grain(c, p.x * r, p.y * r, (0.5 + 1.6 * m.growth) * sin(PI * u))
    }
    c.fillStyle = '#baffdc'
    c.fill()
  }
  if (m.burn > 0) {
    c.beginPath()
    for (let i = 0; i < 19; i++) {
      const u = (1.04 * t + i * 0.381) % 1
      const a = 2.4 * i + t * 0.89
      grain(c, reserve.x + 13 * u * cos(a), reserve.y + 13 * u * sin(a), 1.13 * sin(PI * u))
    }
    c.fillStyle = '#ffde9c'
    c.fill()
  }
}

// All labels are in cell coordinates until the common player transform is
// applied. Separate the local source from actual uptake and biomass formed.
export function metabolicCell(
  c: Brush,
  s: Microbe,
  t: number,
  points: Node[],
  rx: number,
  ry: number,
): Label[] {
  const m = s.metabolism!
  const photo = s.route === 'light'
  protoplasm(c, t, rx, ry, 0, 0)
  const dna = nucleoids(c, t, 0, 0, s.player.r, 0)
  const reserve = stores(c, t, rx, ry * 0.69, s.reserve / capacity(s), 0)
  const labels: Label[] = []
  const membrane = points[Math.floor(points.length * 0.39)]
  if (s.route) {
    const [left, right] = sites(c, s, t, points)
    growth(c, s, t, points, reserve)
    labels.push(
      {
        point: left,
        name: photo ? 'Pigmentos' : 'Donador',
        note: photo
          ? m.light
            ? 'Luz local ' + Math.round(100 * m.light) + ' %'
            : 'Sin luz'
          : m.donor
            ? 'Presente · ' + Math.round(100 * m.donor) + ' %'
            : 'Fuera de la trama',
        color: photo ? '#bcff9b' : donor,
      },
      {
        point: right,
        name: photo ? 'Energía' : 'Aceptor',
        note: photo
          ? m.burn
            ? 'Usa la reserva'
            : m.output
              ? 'De la luz +' + rate(m.output)
              : 'Sin captación'
          : m.acceptor
            ? 'Presente · ' + Math.round(100 * m.acceptor) + ' %'
            : 'Fuera de la trama',
        color: photo ? '#ddffcd' : acceptor,
      },
      {
        point: membrane,
        name: 'Crecimiento',
        note:
          s.biomass >= 100
            ? 'Biomasa completa'
            : m.growth
              ? '+' + rate(m.growth) + ' de biomasa'
              : s.energy <= growthThreshold
                ? 'Falta energía'
                : s.reserve
                  ? 'En espera'
                  : 'Falta carbono',
        color: mint,
      },
    )
  } else {
    labels.push(
      { point: dna, name: 'Nucleoide', note: 'ADN sin envoltura', color: '#cab1ff' },
      { point: membrane, name: 'Membrana', note: 'Regula el intercambio', color: mint },
    )
  }
  labels.push({
    point: s.reserve > 0 || m.burn ? reserve : points[Math.floor(points.length * 0.175)],
    name: 'Carbono',
    note: m.intake
      ? 'Entra +' + rate(m.intake)
      : m.burn
        ? 'Consumo ' + rate(m.burn)
        : s.reserve
          ? 'Reserva ' + s.reserve.toFixed(2).replace('.', ',') + ' de ' + capacity(s)
          : 'Sin reserva',
    color: amber,
  })
  return labels
}
