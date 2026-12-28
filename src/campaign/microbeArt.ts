import type { Vec } from '../sim/world.ts'
import type { Microbe, Swimmer } from './microbe.ts'
import { drawHabitat } from './microbeHabitats.ts'
import { annotateMicrobe, type Label } from './microbeLabels.ts'

type Brush = CanvasRenderingContext2D
type Node = Vec & { nx: number; ny: number; arc: number }
const { cos, sin, PI, sqrt } = Math
const tau = 2 * PI
const mint = '#79e4c3'
const blue = '#83ceff'
const violet = '#c8baff'
const amber = '#ffbc73'
const count = 160

function ease(u: number) {
  u = Math.min(1, Math.max(0, u))
  return u * u * (3 - 2 * u)
}

function dot(c: Brush, x: number, y: number, r: number) {
  c.moveTo(x + r, y)
  c.arc(x, y, r, 0, tau)
}

function world(p: Vec, origin: Vec, angle: number): Vec {
  return {
    x: origin.x + p.x * cos(angle) - p.y * sin(angle),
    y: origin.y + p.x * sin(angle) + p.y * cos(angle),
  }
}

// Material points carry transport proteins and the flagellum. A separate
// arc-length parameterization keeps the lipid spacing uniform through fission.
function surface(
  rx: number,
  ry: number,
  t: number,
  turn: number,
  pinch: number,
  eukaryote: boolean,
  motion = 1,
) {
  const points: Node[] = []
  const hull = new Path2D()
  let length = 0
  for (let i = 0; i < count; i++) {
    const a = (tau * i) / count,
      u = cos(a),
      v = sin(a)
    const amp = (eukaryote ? 1 : 0.56) * motion
    const ripple =
      1 +
      amp *
        (0.067 * sin(3 * a - 1.71 * t) +
          0.052 * cos(2 * a + 2.37 * t) +
          0.036 * cos(6 * a + 1.9 * t) +
          0.02 * sin(8 * a - 3.1 * t))
    // The septum closes continuously. At full constriction the outline is the
    // union of two tangent ellipses, ready to become independent membranes.
    const lobe = Math.sign(v) * sqrt(Math.max(0, 1 - (2 * Math.abs(u) - 1) ** 2))
    const x = rx * u * ripple
    const y =
      ry *
        (v * (1 - pinch) * (1 + motion * (eukaryote ? 0.1 * u : 0.29 * u * u)) + pinch * lobe) *
        ripple +
      ry * motion * (0.19 * turn * (u * u - 0.28) + 0.057 * u * sin(2.89 * t))
    if (i) length += Math.hypot(x - points[i - 1].x, y - points[i - 1].y)
    points.push({ x, y, nx: 0, ny: 0, arc: length })
    hull.lineTo(x, y)
  }
  hull.closePath()
  length += Math.hypot(points[0].x - points[count - 1].x, points[0].y - points[count - 1].y)
  for (let i = 0; i < count; i++) {
    const before = points[(i + count - 1) % count],
      after = points[(i + 1) % count]
    const x = after.x - before.x,
      y = after.y - before.y
    const d = Math.max(0.001, Math.hypot(x, y))
    points[i].nx = y / d
    points[i].ny = -x / d
  }
  return { hull, points, length }
}
type Surface = ReturnType<typeof surface>

function bilayer(c: Brush, skin: Surface, color: string, t: number, n: number, small = false) {
  const { points, length } = skin
  const outer = new Path2D(),
    inner = new Path2D()
  let k = 0
  for (let i = 0; i < n; i++) {
    const d = (length * (i + 0.5 + 0.19 * sin(t + i * 0.31))) / n
    while (k + 1 < count && points[k + 1].arc < d) k++
    const p = points[k],
      q = points[(k + 1) % count]
    const f = (d - p.arc) / Math.max(0.01, (k + 1 < count ? q.arc : length) - p.arc)
    const x = p.x + (q.x - p.x) * f,
      y = p.y + (q.y - p.y) * f
    const h = (small ? 0.59 : 1.22) + 0.1 * sin(i + t * 2.6)
    const r = (small ? 0.59 : 0.86) + 0.083 * sin(i * 2.4 + t * 2.5)
    outer.moveTo(x + p.nx * h + r, y + p.ny * h)
    outer.arc(x + p.nx * h, y + p.ny * h, r, 0, tau)
    inner.moveTo(x - p.nx * h + r, y - p.ny * h)
    inner.arc(x - p.nx * h, y - p.ny * h, r * 0.92, 0, tau)
  }
  c.fillStyle = color
  c.fill(outer)
  c.fillStyle = color + 'a6'
  c.fill(inner)
}

function swimFilament(c: Brush, at: Vec, length: number, t: number, turn: number, tiny: boolean) {
  let { x, y } = at,
    anchor = { x, y }
  c.beginPath()
  for (let i = 0; i <= 90; i++) {
    const u = i / 90
    const a =
      0.68 * sin(8.7 * u - t * 5.9) + 0.16 * sin(4.3 * u - 1.95 * t) + turn * (0.31 + u * 0.38)
    if (i) {
      x -= (cos(a) * length) / 90
      y += (sin(a) * length) / 90
    }
    dot(c, x, y, (tiny ? 0.36 : 0.67) * (1 - 0.59 * u))
    if (i === 51) anchor = { x, y }
  }
  c.fillStyle = tiny ? '#70c9fcbf' : '#6edac1da'
  c.fill()
  return anchor
}

function transport(c: Brush, skin: Surface, t: number, flow: number, color: string) {
  const channels = new Path2D()
  let anchor = skin.points[0]
  for (let i = 0; i < 8; i++) {
    const p = skin.points[(count - 13 + i * 20) % count]
    if (i === 0) anchor = p
    channels.moveTo(p.x + p.nx * 1.7, p.y + p.ny * 1.7)
    channels.lineTo(p.x - p.nx * 5, p.y - p.ny * 5)
    if (flow > 0) {
      c.beginPath()
      const s = (t * 1.53 + i * 0.17) % 1
      const d = 7 - 18 * s
      dot(c, p.x + p.nx * d, p.y + p.ny * d, (0.75 + 0.59 * flow) * sin(PI * s))
      c.fillStyle = color
      c.fill()
    }
  }
  c.strokeStyle = color
  c.lineWidth = 1.74
  c.stroke(channels)
  return anchor
}

// Individual intracellular tracers retain their phase as the surface changes.
function cytoplasm(c: Brush, skin: Surface, t: number, reserve: number, tiny: boolean) {
  const shades = tiny
    ? ['#7abdffaa', '#8abde17a', '#c0d9ff']
    : ['#60bca895', '#59b8bf80', '#86ebceca', '#ed9b63de']
  for (let band = 0; band < shades.length; band++) {
    c.beginPath()
    const total = tiny ? 84 : 165
    for (let i = band; i < total; i += shades.length) {
      const phase = i * 2.39996 + 0.28 * t * sin(i * 1.61)
      const u = (phase / tau - Math.floor(phase / tau)) * count
      const p = skin.points[Math.floor(u)],
        q = skin.points[(Math.floor(u) + 1) % count]
      const k = u % 1
      const r = 0.37 + 0.49 * ((i * 0.83) % 1) + 0.06 * sin(phase + 1.7 * t)
      const x = (p.x + (q.x - p.x) * k) * r,
        y = (p.y + (q.y - p.y) * k) * r
      const size = tiny
        ? 0.34
        : 0.36 + 0.27 * (i % 4 === 2 ? 2 : 1) * (0.5 + 0.5 * sin(i * 1.21 + t))
      dot(c, x, y, size + (band === 3 ? 0.35 * Math.min(1, reserve) : 0))
    }
    c.fillStyle = shades[band]
    c.fill()
  }
}

// The prokaryotic chromosome is exposed to the cytoplasm. In 1C the loops
// compact and an envelope progressively surrounds them as the player gathers.
function chromosome(c: Brush, x: number, scale: number, t: number, nucleus: number, offsetY = 0) {
  const y = offsetY + 1.2 * sin(t)
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  const rx = 21 - 5 * nucleus,
    ry = 10 + 2 * nucleus
  if (nucleus > 0) {
    c.fillStyle = 'rgba(99,83,165,' + 0.23 * nucleus + ')'
    c.beginPath()
    c.ellipse(0, 0, rx + 5, ry + 5, 0, 0, tau)
    c.fill()
    c.beginPath()
    for (let i = 0; i < Math.round(nucleus * 62); i++) {
      const a = (tau * i) / 62 + t * 0.21
      dot(c, (rx + 5) * cos(a), (ry + 5) * sin(a), 0.76)
    }
    c.fillStyle = violet
    c.fill()
  }
  for (let i = 0; i < 3; i++) {
    c.fillStyle = ['#b2adf2b6', '#c3b5ffd7', '#988ce0e3'][i]
    c.beginPath()
    for (let k = 0; k < 79; k++) {
      const a = (tau * k) / 79
      const b = (2 + i) * a - 0.57 * t
      const u = 0.76 * sin(a + 0.53 * t + i * 2.1) + 0.18 * cos(2 * b) + 0.075 * sin(k * 31)
      const v = 0.72 * cos(b + i * 0.43) + 0.21 * sin(5 * a + t) + 0.13 * cos(k * 11)
      dot(c, rx * u, ry * v, 0.29 + 0.29 * (0.5 + 0.5 * cos(k * 8.7 + i)))
    }
    c.fill()
  }
  c.restore()
  return { x, y }
}

function metabolism(c: Brush, skin: Surface, t: number, photo: boolean, activity: number) {
  // Rows of light-harvesting pigments follow the cell perimeter. Enzyme
  // clusters for the mineral route concentrate at discrete membrane sites.
  let anchor: Vec = { x: 0, y: 0 }
  for (const side of [1, -1]) {
    for (let j = 0; j < (photo ? 3 : 5); j++) {
      c.beginPath()
      for (let i = 0; i < (photo ? 21 : 10); i++) {
        const station = photo ? 21 + i * 1.9 : 17 + j * 11 + i * 0.49
        const p = skin.points[(count + side * Math.round(station)) % count]
        const d = photo ? 5 + j * 2.6 + 0.48 * sin(t * 2 + i * 0.26) : 4 + (i % 3) * 1.68
        const x = p.x - p.nx * d,
          y = p.y - p.ny * d
        if (j === 1 && i === 6 && side === -1) anchor = { x, y }
        dot(c, x, y, 0.51 + 0.32 * (0.5 + 0.5 * cos(i - 3 * t + j)) + 0.24 * activity)
      }
      c.fillStyle = photo
        ? ['#8bdda3c6', '#c0ed81ef', '#75d69ee0'][j]
        : j % 2
          ? '#ffad75f2'
          : '#e58a66cf'
      c.fill()
    }
  }
  return anchor
}

function partner(c: Brush, p: Swimmer, t: number, bond: number) {
  const integrated = ease((bond - 0.75) / 0.25)
  const r = p.r * (1 - 0.39 * integrated)
  const skin = surface(1.28 * r, 0.78 * r, t + 2, 0, 0, false)
  c.save()
  c.translate(p.x, p.y)
  c.rotate(p.angle)
  if (integrated < 1)
    swimFilament(c, skin.points[count / 2], r * 2.6 * (1 - integrated), t, 0, true)
  c.fillStyle = '#113f6ef2'
  c.fill(skin.hull)
  cytoplasm(c, skin, t, 0, true)
  c.beginPath()
  for (let i = 0; i < 54; i++) {
    const u = i / 53
    dot(c, r * 1.58 * (u - 0.5), r * 0.31 * sin(7 * PI * u + t * 0.78), 0.58)
  }
  c.fillStyle = '#afdbffbd'
  c.fill()
  bilayer(c, skin, blue, t, Math.round(46 - 17 * integrated), true)
  c.restore()
}

function player(c: Brush, s: Microbe, t: number, active: number): Label[] {
  const { player: p, route, stage, nucleus, fission } = s
  const speed = Math.min(1, Math.hypot(p.vx, p.vy) / 140)
  const angle = p.angle + 0.054 * (1 - speed) * sin(1.63 * t)
  const turn = Math.tanh((p.vx * sin(angle) - p.vy * cos(angle)) / 112)
  const euk = stage === '1C',
    photo = route === 'light'
  const stretch = 1 + 0.05 * speed + 0.088 * s.pulse + 0.024 * sin(3.1 * t)
  const split = ease((fission - 0.12) / 0.7)
  const copies = ease(fission / 0.66)
  const separated = fission >= 0.82
  const r = p.r
  const daughterRadius = 0.91 * r
  const release = ease((fission - 0.82) / 0.18)
  const motion = separated ? release : 1 - split
  const ax = separated
    ? daughterRadius
    : r * (euk ? 1.09 : 1.27 + 0.55 * copies) * (1 + (stretch - 1) * motion)
  const ay = (r * (euk ? 0.91 : 0.764 - 0.125 * split)) / stretch
  const pigment = euk ? mint : route ? (photo ? '#9fe6bb' : '#f2b289') : mint
  // Ordinary flexing preserves the particle count. Only growth or fission
  // adds new lipids, preventing the entire bilayer from jumping each frame.
  const lipids = separated ? 68 : Math.round(1.87 * r + 44 * split)
  const labels: Label[] = []
  c.save()
  c.translate(p.x, p.y)
  c.rotate(angle)
  for (const side of separated ? [-1, 1] : [0]) {
    const dx = side * (daughterRadius + 0.44 * r * release)
    const skin = surface(ax, ay, t + side * 0.15, turn, separated ? 0 : split, euk, motion)
    c.save()
    c.translate(dx, 0)
    const anchor = (v: Vec) => world({ x: v.x + dx, y: v.y }, p, angle)
    // A pointer tracks its live landmark, while the text follows only the
    // swimmer's heading, independent of oscillations in the tail and skin.
    const resting = (x: number, y: number) => world({ x: x * r + dx, y: y * r }, p, p.angle)
    if (side !== 1) {
      const motor = swimFilament(c, skin.points[count / 2], r * 2.34, t, turn, false)
      if (stage === '1A' && !fission)
        labels.push({
          point: anchor(motor),
          restingPoint: resting(-2.4, 0),
          name: 'Flagelo',
          note: 'Propulsa la célula',
          color: '#9ee7ed',
        })
    }
    c.fillStyle = euk ? '#104953eb' : route === 'mineral' ? '#254649ef' : '#104a49ec'
    c.fill(skin.hull)
    c.lineWidth = 2
    c.strokeStyle = '#1c5d60'
    c.stroke(skin.hull)
    c.save()
    c.clip(skin.hull)
    cytoplasm(c, skin, t + side, s.reserve, false)
    // The nucleus moves aside to make room for the incoming symbiont.
    const bearing = s.partner ? Math.atan2(s.partner.y - p.y, s.partner.x - p.x) - angle : 0
    const offset = -16 * ease((s.bond - 0.64) / 0.36)
    const nucleusX = euk ? offset * cos(bearing) : !separated ? -daughterRadius * copies : 0
    const chrom = chromosome(
      c,
      nucleusX,
      euk ? 1.12 : 0.92 - 0.12 * copies,
      t + (side === 1 ? 2 : 0),
      nucleus,
      offset * sin(bearing),
    )
    if (copies > 0 && !separated) {
      const alpha = c.globalAlpha
      c.globalAlpha *= copies
      chromosome(c, daughterRadius * copies, 0.8, t + 2 * copies, 0)
      c.globalAlpha = alpha
    }
    if (side !== 1)
      labels.push({
        point: anchor(chrom),
        name: fission ? 'ADN duplicado' : euk && nucleus > 0 ? 'Núcleo' : 'Nucleoide',
        note: fission
          ? 'Una copia por hija'
          : nucleus >= 1
            ? 'Contiene el ADN'
            : nucleus > 0
              ? 'Forma su envoltura'
              : 'ADN sin envoltura',
        color: violet,
      })
    if (route) {
      const site = metabolism(c, skin, t, photo, active)
      if (!s.partner)
        labels.push({
          point: anchor(site),
          restingPoint: resting(0.2, -0.65),
          name: photo ? 'Pigmentos' : 'Enzimas',
          note: photo ? 'Captan la luz' : 'Oxidan compuestos',
          color: photo ? '#b8f589' : '#ffad75',
        })
    }
    c.restore()
    bilayer(c, skin, pigment, t, lipids)
    const gate = transport(c, skin, t, active, euk && nucleus < 1 ? violet : amber)
    if (side !== -1)
      labels.push({
        point: anchor(gate),
        restingPoint: resting(1, -0.48),
        name: 'Membrana',
        note: 'Regula el intercambio',
        color: pigment,
      })
    c.restore()
  }
  c.restore()
  if (s.partner) {
    partner(c, s.partner, t, s.bond)
    labels.push({
      point: s.partner,
      name: 'Simbionte',
      note: s.bond < 0.75 ? 'Microbio asociado' : 'Se integra en la célula',
      color: blue,
    })
  }
  return labels
}

export function drawMicrobe(
  ctx: CanvasRenderingContext2D,
  state: Microbe,
  time: number,
  observing: boolean,
): void {
  ctx.save()
  ctx.save()
  if (observing) ctx.globalAlpha *= 0.55
  const active = drawHabitat(ctx, state, time)
  ctx.restore()
  const labels = player(ctx, state, time, active)
  if (observing) annotateMicrobe(ctx, state.player, labels)
  ctx.restore()
}
