import type { Trait, Vec } from '../sim/world.ts'
import { advance, Membrane, type Motion, type Response } from './membrane.ts'
import { type Brush, type Contents, dot, interior } from './organelles.ts'

const { sin, cos, PI } = Math
const palette = {
  base: { centre: '#174e51d1', edge: '#0c3843d1', band: '#134f59', lipid: '#78e5c4' },
  speed: { centre: '#144758d1', edge: '#093348d1', band: '#134e62', lipid: '#74cbe1' },
  filter: { centre: '#174f49d1', edge: '#0c393bd1', band: '#145451', lipid: '#86dfb4' },
  armor: { centre: '#194552d1', edge: '#10353ed1', band: '#27535b', lipid: '#8ecfc6' },
}

function body(c: Brush, skin: Membrane, trait: Trait, m: Motion) {
  const shape = skin.outline()
  const color = palette[trait]
  const gel = c.createRadialGradient(0, 0, 8, 0, 0, 86)
  gel.addColorStop(0, color.centre)
  gel.addColorStop(1, color.edge)
  c.fillStyle = gel
  c.fill(shape)
  c.lineWidth = 3.9
  c.strokeStyle = m.impact > 0.3 ? '#995b56' : color.band
  c.stroke(shape)
  return shape
}

// Equal arc-length sampling keeps the two rows of lipid heads apart
// through local stretching, including the folds during phagocytosis.
function bilayer(c: Brush, skin: Membrane, trait: Trait, m: Motion) {
  const { nodes, length } = skin
  const count = trait === 'speed' ? 86 : 98
  const alpha = c.globalAlpha
  c.fillStyle = palette[trait].lipid
  let j = 0
  for (let i = 0; i < count; i++) {
    const fraction = (i + 0.5 + 0.41 * sin(0.9 * m.t + i * 0.22)) / count
    const d = length * fraction
    while (j + 1 < nodes.length && nodes[j + 1].arc < d) j++
    const a = nodes[j]
    const b = nodes[(j + 1) % nodes.length]
    const u = (d - a.arc) / Math.max(0.01, (j + 1 === nodes.length ? length : b.arc) - a.arc)
    const slide = 0.21 * sin(3.4 * m.t + i * 2.9)
    const x = a.x + (b.x - a.x) * u - a.ny * slide
    const y = a.y + (b.y - a.y) * u + a.nx * slide
    const h = 2.13 + 0.14 * sin(i * 0.36 + 2 * m.t)
    const phase = sin(i * 2.7 + m.t * 2.9)
    c.globalAlpha = alpha * (0.84 + 0.14 * phase)
    dot(c, x + a.nx * h, y + a.ny * h, 1.06)
    c.globalAlpha = alpha * (0.73 - 0.15 * phase)
    dot(c, x - a.nx * h, y - a.ny * h, 0.96)
  }
  c.globalAlpha = alpha
}

function transport(c: Brush, skin: Membrane, trait: Trait, m: Motion): Vec {
  const alpha = c.globalAlpha
  const count = trait === 'filter' ? 14 : 9
  let label = { x: 0, y: 0 }
  const channels = new Path2D()
  c.fillStyle = '#ffbf70'
  for (let i = 0; i < count; ++i) {
    const phi = i / count - 0.135 + 0.011 * sin(m.t * 1.42 + i * 2.5)
    const p = skin.at(phi)
    if (i === 0) label = { x: p.x, y: p.y }
    const cycle = m.t * 0.62 + i * 0.618
    const phase = cycle - Math.floor(cycle)
    const x = p.x + 2.3 * p.nx,
      y = p.y + 2.3 * p.ny
    channels.moveTo(x, y)
    channels.lineTo(p.x - 7.3 * p.nx, p.y - 7.3 * p.ny)
    c.globalAlpha = alpha
    dot(c, x, y, 1.78)
    const d = 5 - 23 * phase
    c.globalAlpha = alpha * sin(PI * phase)
    dot(c, p.x + p.nx * d, p.y + p.ny * d, 0.96)
  }
  c.globalAlpha = alpha
  c.lineCap = 'butt'
  c.lineWidth = 2.28
  c.strokeStyle = '#ffbf70'
  c.stroke(channels)
  return label
}

function flagella(c: Brush, skin: Membrane, m: Motion, speed: boolean): Vec {
  let motor = { x: 0, y: 0 }
  const alpha = c.globalAlpha
  c.fillStyle = palette[speed ? 'speed' : 'base'].lipid
  for (const side of speed ? [-1, 1] : [0]) {
    const root = skin.at(0.5 - 0.024 * side, -1.6)
    const length = Math.min(speed ? 147 : 166, 272 + root.x)
    let x = root.x,
      y = root.y
    // Integrating the tangent preserves filament length through each beat.
    for (let i = 0; i <= 108; i++) {
      const u = i / 108
      const lag = m.turn * (1 - u) ** 2 + m.bend * 2 * u * (1 - u) + m.wake * u ** 2
      const theta =
        (0.55 + 0.27 * m.thrust) * sin(8.7 * u - m.beat + side * 0.52) +
        0.23 * sin(4.6 * u - 2.3 * m.t + side) +
        0.19 * side +
        0.83 * lag
      if (i > 0) {
        x -= (cos(theta) * length) / 108
        y += (sin(theta) * length) / 108
      }
      c.globalAlpha = alpha * (0.94 - 0.31 * u)
      dot(c, x, y, 0.39 + (1 - u) ** 1.3 * 0.52)
      if (i === 58) motor = { x, y }
    }
  }
  c.globalAlpha = alpha
  return motor
}

function cilia(c: Brush, skin: Membrane, m: Motion): Vec {
  let motor = { x: 0, y: 0 }
  c.fillStyle = '#80dcbabf'
  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; ++i) {
      const u = i / 15
      const root = skin.at(side * (0.037 + 0.192 * u))
      const a = m.beat - u * 5.8 + 0.3 * side
      const beat = sin(a) + 0.29 * sin(2 * a)
      let x = root.x,
        y = root.y
      const len = (28 + 12 * sin(PI * u)) * (1 - 0.31 * m.scoop)
      for (let j = 1; j <= 18; j++) {
        const v = j / 18
        const angle =
          side * (-0.72 + 1.5 * u + 1.2 * v ** 2 + 0.51 * beat + 0.16 * cos(a - 3.7 * v)) +
          m.bend * 0.29
        x += (len / 18) * cos(angle)
        y += (len / 18) * sin(angle)
        dot(c, x, y, 0.75 - 0.22 * v)
        if (i === 10 && side > 0 && j === 12) motor = { x, y }
      }
    }
  }
  return motor
}

// Short mineral segments follow the same body coordinates as the membrane.
// Gaps between adjacent plates open as the surface flexes.
function carapace(c: Brush, skin: Membrane, m: Motion): Vec {
  let motor = { x: 0, y: 0 }
  const plates = new Path2D()
  for (let i = 0; i < 22; ++i) {
    const depth = 7.8 + sin(7.5 * i + m.t * 1.94) + 1.5 * m.impact
    const u = (i + 0.5) / 22
    for (let j = -4; j <= 4; j++) {
      const p = skin.at(u + j / 220, depth - j ** 2 * 0.065)
      if (j === -4) plates.moveTo(p.x, p.y)
      else plates.lineTo(p.x, p.y)
      if (i === 13 && j === 0) motor = { x: p.x, y: p.y }
    }
  }
  c.lineWidth = 3.7
  c.strokeStyle = '#c6b988cf'
  c.stroke(plates)
  return motor
}

// Landmarks returned to the microscope are independent point copies.
const skin = new Membrane()

export function drawCell(
  ctx: CanvasRenderingContext2D,
  time: number,
  trait: Trait,
  feeding: number,
  thrust: number,
  seed = 0,
  response: Response = { turn: 0, boost: 0, impact: 0 },
  cell?: Contents,
  outline?: Float32Array,
) {
  const motion = advance(ctx, time, trait, feeding, thrust, seed, response)
  skin.update(trait, motion)
  if (outline) {
    // Keep this frame's exact perimeter for attachments. The next draw
    // reuses the same membrane solver for another cell.
    for (let i = 0; i < skin.nodes.length; i++) {
      outline[i * 2] = skin.nodes[i].x
      outline[i * 2 + 1] = skin.nodes[i].y
    }
  }
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const shape = body(ctx, skin, trait, motion)
  ctx.save()
  if (motion.scoop > 0.01 || cell?.vacuole) ctx.clip(shape)
  const { nucleus, symbiont, vacuole } = interior(ctx, skin, trait, motion, cell)
  ctx.restore()
  bilayer(ctx, skin, trait, motion)
  const motor =
    trait === 'filter'
      ? cilia(ctx, skin, motion)
      : trait === 'armor'
        ? carapace(ctx, skin, motion)
        : flagella(ctx, skin, motion, trait === 'speed')
  const membrane = transport(ctx, skin, trait, motion)
  ctx.restore()
  return { nucleus, symbiont, membrane, motor, vacuole }
}
