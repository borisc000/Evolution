import type { Vec } from '../sim/world.ts'
import { daughterCenters } from './cycle.ts'
import type { Microbe } from './microbe.ts'
import type { CellTools } from './microbeArt.ts'
import { grain } from './metabolicWater.ts'
import { protoplasm } from './divisionArt.ts'
import { aerobe, nucleus } from './symbioticOrganelles.ts'
import { linkReach, nucleusCenters } from './symbiosis.ts'
import { annotateMicrobe, type Label } from './microbeLabels.ts'

export { symbiontMark } from './symbioticOrganelles.ts'
export { symbioticHit } from './symbiosis.ts'

type Brush = CanvasRenderingContext2D
const { sin, cos, PI } = Math
const tau = PI * 2
const amber = '#ffc178',
  blue = '#8dd8ff',
  mint = '#97ffce',
  lilac = '#d0bdff'
const distance = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y)
const smooth = (u: number) => {
  const f = Math.min(1, Math.max(0, u))
  return f * f * (3 - 2 * f)
}

export function symbioticFocus(s: Microbe): Vec {
  const d = s.symbiosis?.daughters
  if (d?.length !== 2) return s.player
  return { x: (d[0].x + d[1].x) / 2, y: (d[0].y + d[1].y) / 2 }
}

function reserves(
  c: Brush,
  rx: number,
  ry: number,
  side: number,
  amount: number,
  t: number,
  originalAtRear: boolean,
) {
  let stock = { x: 0, y: 0 }
  c.beginPath()
  for (const pole of side ? [side] : [-1, 1]) {
    const x = pole * rx * (side ? 0.55 : 0.72)
    const y = ry * (0.04 + 0.032 * sin(2 * t + pole))
    if (pole === (originalAtRear ? -1 : 1) || side) stock = { x, y }
    for (let i = 0; i < Math.min(36, amount * (side ? 12 : 6)); i++) {
      const a = 2.4 * i + 0.48 * t
      const r = 1.3 * Math.sqrt(i)
      grain(c, x + r * cos(a), y + r * sin(a), 0.67 + 0.29 * sin(i) ** 2)
    }
  }
  c.fillStyle = amber
  c.fill()
  return stock
}

// At closure the parent's contour consists of tangent lobes centred at
// ±0.91 radii. Continue from those exact surfaces as the daughters separate.
function host(c: Brush, s: Microbe, t: number, active: number, tools: CellTools) {
  const p = s.player,
    z = s.symbiosis!
  const split = smooth(s.fission / 0.82)
  const released = s.fission >= 0.82
  const spread = smooth((s.fission - 0.82) / 0.18)
  const motion = released ? spread : 1 - split
  const turn = Math.tanh((p.vx * sin(p.angle) - p.vy * cos(p.angle)) / 120)
  const stretch =
    1 +
    (0.043 * Math.min(1, Math.hypot(p.vx, p.vy) / 118) + 0.061 * s.pulse + 0.027 * sin(3.1 * t)) *
      (1 - split)
  const rx = p.r * (released ? 0.91 : 1.11 + 0.71 * split) * stretch
  const ry = (p.r * (0.93 - 0.24 * split)) / stretch
  const centers = daughterCenters(s)
  let stock: Vec = p,
    membrane: Vec = p,
    contact: Vec = p
  for (const side of released ? [-1, 1] : [0]) {
    const index = side > 0 ? 1 : 0
    const child = z.daughters[index]
    const origin = released ? (child ?? centers[index]) : p
    const skin = tools.surface(
      rx,
      ry,
      t + 0.48 * side,
      turn,
      released ? 0 : split,
      true,
      0.77 * motion,
    )
    const world = (a: Vec) => tools.world(a, origin, p.angle)
    c.save()
    if (z.selected && z.selected !== index + 1) c.globalAlpha *= 0.49
    c.translate(origin.x, origin.y)
    c.rotate(p.angle)
    if (side === 1) {
      c.save()
      c.rotate(PI)
      const root = skin.points[0]
      tools.swimFilament(c, { x: -root.x, y: -root.y }, p.r * 1.27 * spread, t + 1.6, turn, false)
      c.restore()
    } else {
      tools.swimFilament(c, skin.points[80], p.r * (2.34 - 1.07 * split), t, turn, false)
    }
    c.fillStyle = '#0d4548f3'
    c.fill(skin.hull)
    c.strokeStyle = '#246668'
    c.lineWidth = 2.7
    c.stroke(skin.hull)
    c.save()
    c.clip(skin.hull)
    protoplasm(c, t, rx, ry, split, side)
    stock = world(reserves(c, rx, ry, side, child?.reserve ?? s.reserve, t, z.replication > 0))
    c.restore()
    membrane = world(skin.points[101])
    const n = released ? 94 : 2.18 * p.r * (1 - split) + 188 * split
    tools.bilayer(c, skin, '#80e8c3', t, n, false, side)
    tools.transport(c, skin, t, active, amber, released ? undefined : split)
    if (!s.reserve) stock = world(skin.points[8])
    if (s.partner && z.linked && s.bond < 1) {
      let nearest = Infinity,
        slot = 0
      for (const [k, point] of skin.points.entries()) {
        const candidate = world(point)
        const d = distance(s.partner, candidate)
        if (d < nearest) {
          contact = candidate
          nearest = d
          slot = k
        }
      }
      const wrap = smooth((s.bond - 0.26) / 0.43)
      if (wrap && s.bond < 0.86) {
        // Two folds of the host membrane advance along the partner's own
        // blue surface. The first bead stays on a moving host lipid.
        const b = s.partner
        const heading = Math.atan2(b.y - p.y, b.x - p.x) - p.angle
        const x = (b.x - p.x) * cos(p.angle) + (b.y - p.y) * sin(p.angle)
        const y = (b.y - p.y) * cos(p.angle) - (b.x - p.x) * sin(p.angle)
        c.globalAlpha *= (1 - smooth((s.bond - 0.67) / 0.19)) * Math.min(1, 4 * wrap)
        c.fillStyle = '#80e8c3'
        c.beginPath()
        for (const flank of [-1, 1]) {
          const root = skin.points[(160 + slot + 11 * flank) % 160]
          for (let i = 0; i < 21 * wrap; i++) {
            const a = heading + flank * (2.22 - 0.092 * i)
            const beta = a + p.angle - b.angle
            const d = 3.3 + b.r / Math.hypot(cos(beta) / 1.26, sin(beta) / 0.73)
            const blend = Math.min(1, i / 7)
            grain(
              c,
              root.x * (1 - blend) + blend * (x + d * cos(a)),
              root.y * (1 - blend) + blend * (y + d * sin(a)),
              0.83,
            )
          }
        }
        c.fill()
      }
    }
    c.restore()
  }
  return { stock, membrane, contact }
}

// Push carbon along one side of the contact and usable energy back along
// the other. Each rate can drop to zero independently (e.g. outside O₂).
function flow(c: Brush, a: Vec, b: Vec, t: number, rate: number, energy: boolean) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const d = Math.max(1, Math.hypot(dx, dy))
  const width = Math.min(9, d * 0.24) * (energy ? -1 : 1)
  const trace = (u: number) => {
    const h = sin(PI * u) * width
    return { x: a.x + dx * u - (dy * h) / d, y: a.y + dy * u + (dx * h) / d }
  }
  const middle = trace(0.5)
  if (!rate || d < 4) return
  c.save()
  const color = energy ? mint : amber
  c.strokeStyle = color + '6e'
  c.lineWidth = 0.82
  c.beginPath()
  for (let i = 0; i <= 22; i++) {
    const v = trace(i / 22)
    c.lineTo(v.x, v.y)
  }
  c.stroke()
  c.beginPath()
  for (let i = 0; i < 7; i++) {
    const x = (t * 0.86 + i * 0.143) % 1
    const v = trace(energy ? 1 - x : x)
    grain(c, v.x, v.y, (0.73 + 0.77 * rate) * sin(PI * x))
  }
  c.fillStyle = color
  c.fill()
  c.translate(middle.x, middle.y)
  c.rotate(Math.atan2(dy, dx) + (energy ? PI : 0))
  c.beginPath()
  c.moveTo(-2.4, -3.1)
  c.lineTo(2, 0)
  c.lineTo(-2.4, 3.1)
  c.lineJoin = c.lineCap = 'round'
  c.lineWidth = 3.2
  c.strokeStyle = '#052631'
  c.stroke()
  c.lineWidth = 1.48
  c.strokeStyle = color
  c.stroke()
  c.restore()
}

function exchange(c: Brush, s: Microbe, shell: ReturnType<typeof host>, t: number) {
  const b = s.partner!,
    z = s.symbiosis!
  const inside = smooth((s.bond - 0.45) / 0.55)
  const a = shell.contact
  // Use the nearest live material point of the host. After integration
  // transfer connects the reserve granules and the endosymbiont instead.
  const start = {
    x: (0.65 * a.x + 0.35 * s.player.x) * (1 - inside) + shell.stock.x * inside,
    y: (0.65 * a.y + 0.35 * s.player.y) * (1 - inside) + shell.stock.y * inside,
  }
  const angle = Math.atan2(start.y - b.y, start.x - b.x)
  const beta = angle - b.angle
  const radius = b.r / Math.hypot(cos(beta) / 1.26, sin(beta) / 0.73)
  const end = { x: b.x + radius * cos(angle), y: b.y + radius * sin(angle) }
  if (inside < 0.55) {
    c.save()
    c.globalAlpha *= 1 - inside / 0.55
    c.strokeStyle = '#8abcd6ac'
    c.lineWidth = 1.25
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.lineTo(end.x, end.y)
    c.stroke()
    c.restore()
  }
  flow(c, start, end, t, z.transfer / 0.14, false)
  flow(c, start, end, t, z.returnRate / 4.6, true)
}

function cue(c: Brush, s: Microbe) {
  const b = s.partner!
  const near = distance(b, s.player) <= linkReach
  const label = near
    ? s.symbiosis!.mode === 'share'
      ? 'E · Enlazar'
      : '2 + E · Enlazar'
    : 'Microbio aerobio'
  const y = b.y + (s.player.y < b.y ? 1 : -1) * 34
  c.save()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '600 13px "Manrope Variable", sans-serif'
  c.strokeStyle = '#041a23ed'
  c.lineWidth = 4
  c.strokeText(label, b.x, y)
  c.fillStyle = near ? '#ceffdf' : blue
  c.fillText(label, b.x, y)
  c.restore()
}

function numbers(c: Brush, s: Microbe) {
  const z = s.symbiosis!
  if (z.selected || !z.daughters.length) return
  const matrix = c.getTransform()
  const ratio = c.canvas.width / (c.canvas.clientWidth || c.canvas.width)
  c.save()
  c.setTransform(ratio, 0, 0, ratio, 0, 0)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'bold 14px "Manrope Variable", sans-serif'
  for (const [i, p] of z.daughters.entries()) {
    const d = (i ? -1 : 1) * 0.75 * p.r
    const x = p.x + d * cos(p.angle),
      y = p.y + d * sin(p.angle)
    const u = (matrix.a * x + matrix.c * y + matrix.e) / ratio
    const v = (matrix.b * x + matrix.d * y + matrix.f) / ratio
    c.beginPath()
    c.arc(u, v, 11.7, 0, tau)
    c.fillStyle = '#07242d'
    c.fill()
    c.lineWidth = 1.2
    c.strokeStyle = mint
    c.stroke()
    c.fillStyle = '#edfffb'
    c.fillText(String(i + 1), u, v)
  }
  c.restore()
}

function microscope(s: Microbe, shell: ReturnType<typeof host>, t: number): Label[] {
  const z = s.symbiosis!,
    b = s.partner!
  const [first, second] = nucleusCenters(s)
  const pct = (x: number) => Math.floor(100 * x + 1e-7) + ' %'
  const theta = 0.11 * t + PI * Math.min(0.31, s.nucleus)
  const dx = 19.3 * cos(theta),
    dy = 15.5 * sin(theta)
  const edge = {
    x: first.x + dx * cos(s.player.angle) - dy * sin(s.player.angle),
    y: first.y + dx * sin(s.player.angle) + dy * cos(s.player.angle),
  }
  const labels: Label[] = [
    {
      point: s.nucleus && s.nucleus < 1 ? edge : first,
      restingPoint: first,
      name: s.nucleus === 1 ? 'Núcleo' : s.nucleus ? 'Envoltura nuclear' : 'ADN',
      note: !s.nucleus
        ? 'Sin envoltura'
        : s.nucleus < 1
          ? 'Formación ' + pct(s.nucleus)
          : z.dna
            ? 'ADN original'
            : 'ADN protegido',
      color: lilac,
    },
    {
      point: b,
      name: z.replication ? 'Original' : z.linked ? 'Simbionte' : 'Microbio aerobio',
      note: z.replication ? 'Un anillo' : z.linked ? 'Oxígeno ' + pct(z.oxygen) : 'Membrana propia',
      color: blue,
    },
    z.dna
      ? {
          point: second,
          name: 'Copia del ADN',
          note: z.dna === 1 ? 'Genoma completo' : 'Replicación ' + pct(z.dna),
          color: lilac,
        }
      : {
          point: shell.stock,
          name: 'Carbono',
          note: z.transfer
            ? 'Cede ' + z.transfer.toFixed(2).replace('.', ',') + '/s'
            : s.reserve
              ? 'Reserva del huésped'
              : 'Sin reserva',
          color: amber,
        },
    z.copy
      ? {
          point: z.copy,
          name: 'Réplica',
          note: z.replication === 1 ? 'Dos anillos' : 'Duplicación ' + pct(z.replication),
          color: blue,
        }
      : {
          point: shell.membrane,
          name: z.linked ? 'Energía' : 'Membrana',
          note: z.linked
            ? z.returnRate
              ? 'Recibe +' + z.returnRate.toFixed(2).replace('.', ',') + '/s'
              : z.oxygen
                ? 'Sin transferencia'
                : 'Falta oxígeno'
            : 'Regula la entrada',
          color: mint,
        },
  ]
  if (z.copy && z.dna) {
    const quarter = (Math.round(s.player.angle / (PI / 2)) * PI) / 2
    for (const [i, label] of labels.entries()) {
      const x = i < 2 ? -60 : 60,
        y = i % 2 === 0 ? -60 : 60
      label.restingPoint = {
        x: s.player.x + x * cos(quarter) - y * sin(quarter),
        y: s.player.y + x * sin(quarter) + y * cos(quarter),
      }
    }
  }
  return labels
}

export function drawSymbioticCells(
  c: Brush,
  s: Microbe,
  t: number,
  observing: boolean,
  active: number,
  tools: CellTools,
  guides = 1,
) {
  const z = s.symbiosis!,
    b = s.partner!
  const shell = host(c, s, t, active, tools)
  const [first, second] = nucleusCenters(s)
  const scale = 1 - 0.11 * z.dna
  c.save()
  if (z.selected === 1) c.globalAlpha *= 0.49
  if (z.dna) {
    nucleus(c, second, t + 2.3, s.player.angle, 1, z.dna, scale * (0.47 + 0.53 * smooth(z.dna)))
  }
  if (z.copy) aerobe(c, z.copy, t + 1, 2, 0, 0)
  c.restore()
  c.save()
  if (z.selected === 2) c.globalAlpha *= 0.49
  nucleus(c, first, t, s.player.angle, s.nucleus, 1, scale)
  if (z.linked) exchange(c, s, shell, t)
  aerobe(c, b, t, 1, z.fuel, 1 - smooth(s.bond / 0.45))
  c.restore()
  c.save()
  c.globalAlpha *= guides
  if (observing) annotateMicrobe(c, symbioticFocus(s), microscope(s, shell, t))
  else if (!z.linked) cue(c, s)
  numbers(c, s)
  c.restore()
}
