import type { Vec } from '../sim/world.ts'
import type { Microbe, Swimmer } from './microbe.ts'
import { daughterCenters, maxReserve } from './cycle.ts'
import { nucleoids, stores, septum, protoplasm } from './divisionArt.ts'
import { divisionWater, daughterNumbers } from './divisionWater.ts'
import { drawHabitat } from './microbeHabitats.ts'
import { annotateMicrobe, type Label } from './microbeLabels.ts'
import { intakeArrow, metabolicCell } from './metabolicCell.ts'
import { drawSymbioticCells } from './symbioticArt.ts'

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
    // Move vertices towards the neck while its radius shrinks. Blend squared
    // cross-sections so the two lobes become tangent ellipses at closure.
    const axis = u * (1 - pinch + pinch * Math.abs(u))
    let height = v * (1 + motion * (eukaryote ? 0.1 * u : 0.29 * u * u))
    if (pinch) {
      const waist = (1 - pinch) ** 2
      const lobe = 4 * Math.abs(axis) * (1 - Math.abs(axis))
      height = Math.sign(v) * sqrt(waist * height ** 2 + (1 - waist) * lobe)
    }
    const x = rx * axis * ripple
    const y =
      ry * height * ripple +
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

function bilayer(
  c: Brush,
  skin: Surface,
  color: string,
  t: number,
  n: number,
  small = false,
  daughter = 0,
) {
  const { points, length } = skin
  const outer = new Path2D(),
    inner = new Path2D()
  let k = 0
  for (let i = 0; i < Math.floor(n); i++) {
    // The rear daughter inherits the middle half of the mother’s perimeter.
    // The front daughter inherits its outer quarters. Keep their phases too.
    const id = daughter < 0 ? i + n / 2 : daughter > 0 && i >= n / 2 ? i + n : i
    const d = (length * (i + 0.5 + 0.19 * sin(t + id * 0.31))) / n
    while (k + 1 < count && points[k + 1].arc < d) k++
    const p = points[k],
      q = points[(k + 1) % count]
    const f = (d - p.arc) / Math.max(0.01, (k + 1 < count ? q.arc : length) - p.arc)
    const x = p.x + (q.x - p.x) * f,
      y = p.y + (q.y - p.y) * f
    const h = (small ? 0.59 : 1.22) + 0.1 * sin(id + t * 2.6)
    const r = (small ? 0.59 : 0.86) + 0.083 * sin(id * 2.4 + t * 2.5)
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

function swimFilament(
  c: Brush,
  at: Vec,
  length: number,
  t: number,
  turn: number,
  tiny: boolean,
  bias = 0,
) {
  let { x, y } = at,
    anchor = { x, y }
  c.beginPath()
  for (let i = 0; i <= 90; i++) {
    const u = i / 90
    const a =
      bias +
      0.68 * sin(8.7 * u - t * 5.9) +
      0.16 * sin(4.3 * u - 1.95 * t) +
      turn * (0.31 + u * 0.38)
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

function transport(
  c: Brush,
  skin: Surface,
  t: number,
  flow: number,
  color: string,
  duplication?: number,
) {
  const channels = new Path2D()
  const extra = new Path2D()
  // The constricting contour covers one half-turn per daughter. Interleave
  // a new set of transporters now so each membrane inherits eight on release.
  const paired = duplication !== undefined
  const step = paired ? 10 : 20
  let anchor = skin.points[0]
  for (let i = 0; i < count / step; i++) {
    const p = skin.points[(count - step * 0.6 + i * step) % count]
    const added = paired && i % 2 === 1
    const path = added ? extra : channels
    if (i === 0) anchor = p
    path.moveTo(p.x + p.nx * 1.7, p.y + p.ny * 1.7)
    path.lineTo(p.x - p.nx * 5, p.y - p.ny * 5)
    if (flow > 0 && !added) {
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
  if (duplication) {
    c.save()
    c.globalAlpha *= duplication
    c.stroke(extra)
    c.restore()
  }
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

function prokaryote(c: Brush, s: Microbe, t: number, active: number): Label[] {
  const { player: p, cycle, fission } = s
  const dna = cycle?.dna ?? ease(fission / 0.36)
  const segregation = ease(cycle?.segregation ?? fission / 0.65)
  // At closure the two paths meet at exactly the daughter centres'
  // initial separation in cycle.ts. The final phase drifts them apart.
  const closure = 0.82
  const split = ease(fission / closure)
  const released = fission >= closure
  const release = ease((fission - closure) / (1 - closure))
  const motion = released ? release : 1 - split
  const speed = Math.min(1, Math.hypot(p.vx, p.vy) / 140)
  const angle = p.angle + 0.054 * (1 - speed) * (1 - split) * sin(1.63 * t)
  const turn = Math.tanh((p.vx * sin(angle) - p.vy * cos(angle)) / 112)
  const stretch = 1 + (0.05 * speed + 0.088 * s.pulse + 0.023 * sin(3.1 * t)) * (1 - split)
  const centers = daughterCenters(s)
  const labels: Label[] = []
  // Growth adds membrane area before constriction. Each radius approaches
  // the same value on both sides of the change from one path to two paths.
  const rx =
    p.r * (released ? 0.91 : 1.27 + 0.15 * dna + 0.17 * segregation + 0.23 * split) * stretch
  const ry = (p.r * (0.764 - 0.055 * segregation - 0.056 * split - 0.046 * release)) / stretch
  const mature = 1.87 * p.r + 10 * dna + 13 * segregation
  const lipids = released ? 68 : mature + (136 - mature) * split
  for (const side of released ? [-1, 1] : [0]) {
    const index = side === 1 ? 1 : 0
    const child = cycle?.daughters[index]
    const origin = released ? (child ?? centers[index]) : p
    const reserve = (child?.reserve ?? s.reserve * (released ? 0.5 : 1)) / maxReserve
    const skin = surface(rx, ry, t + side * 0.24, turn, released ? 0 : split, false, motion)
    const anchor = (v: Vec) => world(v, origin, angle)
    const resting = (x: number, y: number) => world({ x: x * p.r, y: y * p.r }, origin, p.angle)
    c.save()
    if (cycle?.selected && cycle.selected !== index + 1) c.globalAlpha *= 0.31
    c.translate(origin.x, origin.y)
    c.rotate(angle)
    if (side === 1) {
      // The new flagellum grows away from the sister's membrane.
      swimFilament(c, skin.points[(count * 3) / 8], 1.76 * p.r * release, t + 1, turn, false, 0.82)
    } else {
      const motor = swimFilament(
        c,
        skin.points[count / 2],
        p.r * (2.34 - 0.58 * split),
        t,
        turn,
        false,
      )
      if (!fission && !dna)
        labels.push({
          point: anchor(motor),
          restingPoint: resting(-2.4, 0),
          name: 'Flagelo',
          note: 'Propulsa la célula',
          color: '#9ee7ed',
        })
    }
    c.fillStyle = '#104a49ec'
    c.fill(skin.hull)
    c.strokeStyle = '#1c5d60'
    c.lineWidth = 2
    c.stroke(skin.hull)
    c.save()
    c.clip(skin.hull)
    protoplasm(c, t, rx, ry, split, side)
    const granules = stores(c, t, rx, ry, reserve, side)
    const chrom = nucleoids(c, t, dna, segregation, p.r, side)
    if (!released && fission) {
      const wall = septum(
        c,
        skin.points[(count * 3) / 4],
        skin.points[count / 4],
        t,
        fission / closure,
      )
      labels.push({
        point: anchor(wall),
        restingPoint: resting(0, -0.8),
        name: 'Tabique',
        note: 'Separa el citoplasma',
        color: '#c8f6b0',
      })
    }
    c.restore()
    bilayer(c, skin, mint, t, lipids, false, side)
    const gate = transport(c, skin, t, active, amber, released ? undefined : segregation)
    if (!cycle?.selected || cycle.selected === index + 1) {
      const copying = dna > 0 && dna < 1
      if (side !== 1 || cycle?.selected)
        labels.push({
          point: anchor(chrom),
          name: copying ? 'Replicación' : dna === 1 && !released ? 'ADN duplicado' : 'Nucleoide',
          note: copying
            ? 'Se copia el ADN'
            : dna === 1
              ? 'Una copia por hija'
              : 'ADN sin envoltura',
          color: violet,
        })
      if ((side !== -1 || cycle?.selected) && reserve > 0.04 && (dna || cycle?.mode === 'reserve'))
        labels.push({
          point: anchor(granules),
          restingPoint: resting(side ? 0 : 0.68, 0.53),
          name: 'Reserva',
          note: 'Carbono almacenado',
          color: amber,
        })
      if (!fission || (released && (side === 1 || cycle?.selected)))
        labels.push({
          point: anchor(gate),
          restingPoint: resting(1, -0.48),
          name: 'Membrana',
          note: 'Regula el intercambio',
          color: mint,
        })
    }
    c.restore()
  }
  return labels
}

function player(c: Brush, s: Microbe, t: number, active: number, observing: boolean): Label[] {
  if (s.stage === '1A') return prokaryote(c, s, t, active)
  const { player: p, route, stage, nucleus } = s
  const speed = Math.min(1, Math.hypot(p.vx, p.vy) / 140)
  const angle = p.angle + 0.054 * (1 - speed) * sin(1.63 * t)
  const turn = Math.tanh((p.vx * sin(angle) - p.vy * cos(angle)) / 112)
  const euk = stage === '1C',
    photo = route === 'light'
  const stretch = 1 + 0.05 * speed + 0.088 * s.pulse + 0.024 * sin(3.1 * t)
  const ax = p.r * (euk ? 1.09 : 1.27) * stretch
  const ay = (p.r * (euk ? 0.91 : 0.764)) / stretch
  const pigment = euk ? mint : route ? (photo ? '#9fe6bb' : '#f2b289') : mint
  const labels: Label[] = []
  c.save()
  c.translate(p.x, p.y)
  c.rotate(angle)
  const skin = surface(ax, ay, t, turn, 0, euk)
  const anchor = (v: Vec) => world(v, p, angle)
  const resting = (x: number, y: number) => world({ x: x * p.r, y: y * p.r }, p, p.angle)
  swimFilament(c, skin.points[count / 2], p.r * 2.34, t, turn, false)
  c.fillStyle = euk ? '#104953eb' : route === 'mineral' ? '#254649ef' : '#104a49ec'
  c.fill(skin.hull)
  c.lineWidth = 2
  c.strokeStyle = '#1c5d60'
  c.stroke(skin.hull)
  c.save()
  c.clip(skin.hull)
  if (stage === '1B' && s.metabolism) {
    const local = metabolicCell(c, s, t, skin.points, ax, ay)
    c.restore()
    bilayer(c, skin, photo ? pigment : mint, t, Math.round(1.87 * p.r))
    transport(c, skin, t, active, amber)
    if (observing) intakeArrow(c, s, skin.points, angle)
    c.restore()
    // Keep the four callouts in cyclic order while turning. Their lines
    // track the material points continuously, including during a dash.
    const quarter = Math.round(p.angle / (PI / 2)) * (PI / 2)
    return local.map((label) => {
      const { x, y } = label.point
      const corner = { x: Math.sign(x) * p.r, y: Math.sign(y) * p.r }
      return {
        ...label,
        point: anchor(label.point),
        restingPoint: route ? world(corner, p, quarter) : world(label.point, p, p.angle),
      }
    })
  }
  cytoplasm(c, skin, t, s.reserve, false)
  // The nucleus moves aside to make room for the incoming symbiont.
  const bearing = s.partner ? Math.atan2(s.partner.y - p.y, s.partner.x - p.x) - angle : 0
  const offset = -16 * ease((s.bond - 0.64) / 0.36)
  const chrom = chromosome(
    c,
    offset * cos(bearing),
    euk ? 1.12 : 0.92,
    t,
    nucleus,
    offset * sin(bearing),
  )
  labels.push({
    point: anchor(chrom),
    name: euk && nucleus > 0 ? 'Núcleo' : 'Nucleoide',
    note:
      nucleus >= 1 ? 'Contiene el ADN' : nucleus > 0 ? 'Forma su envoltura' : 'ADN sin envoltura',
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
  bilayer(c, skin, pigment, t, Math.round(1.87 * p.r))
  const gate = transport(c, skin, t, active, euk && nucleus < 1 ? violet : amber)
  labels.push({
    point: anchor(gate),
    restingPoint: resting(1, -0.48),
    name: 'Membrana',
    note: 'Regula el intercambio',
    color: pigment,
  })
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

// All stages share the same lipid spacing, carrier sites and flagellar motion.
const cellTools = { surface, bilayer, transport, swimFilament, world }
export type CellTools = typeof cellTools

export function drawMicrobe(
  ctx: CanvasRenderingContext2D,
  state: Microbe,
  time: number,
  observing: boolean,
  guides = 1,
): void {
  ctx.save()
  ctx.save()
  const symbiosis = state.stage === '1C' && state.symbiosis && state.partner
  if (observing)
    ctx.globalAlpha *= (state.stage === '1B' && state.metabolism) || symbiosis ? 0.79 : 0.55
  if (state.stage === '1A' && state.cycle)
    divisionWater(ctx, state, time, observing || guides < 0.5)
  const active = drawHabitat(ctx, state, time, observing || guides < 0.5)
  ctx.restore()
  if (symbiosis) {
    drawSymbioticCells(ctx, state, time, observing, active, cellTools, guides)
    ctx.restore()
    return
  }
  const labels = player(ctx, state, time, active, observing)
  ctx.globalAlpha *= guides
  if (observing) annotateMicrobe(ctx, state.player, labels)
  if (state.stage === '1A') daughterNumbers(ctx, state)
  ctx.restore()
}
