import type { Vec } from '../sim/world.ts'
import type { Cloud, Field, Microbe } from './microbe.ts'
import { grain, metabolicWater } from './metabolicWater.ts'
import { symbioticWater } from './symbioticWater.ts'

type Brush = CanvasRenderingContext2D
const { sin, cos, PI, sqrt } = Math
const tau = 2 * PI
const gold = ['#e49840a6', '#e79439d4', '#ffbf69ec', '#ffd590']
const violet = ['#887eceaf', '#a399eed4', '#c2afffeb', '#e3ccff']
const light = ['#6abfb085', '#78d9c69c', '#9aeecccd', '#dcffdbeb']
const mineral = ['#da6d4b89', '#e88656aa', '#fc9b73de', '#ffce88ed']
const mineralThreshold = 0.34

// Persist a distribution, not a simulation clock. Replaying at the same time
// yields the same tracer positions, independently of the display frame rate.
let seed = 541
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const grains = Array.from({ length: 512 }, () => ({
  a: tau * random(),
  r: random(),
  s: random(),
  rate: 0.62 + random() * 0.83,
  phase: tau * random(),
}))

function point(c: Brush, x: number, y: number, r: number) {
  c.moveTo(x + r, y)
  c.arc(x, y, r, 0, tau)
}

// Nutrient pockets stretch with the current. During uptake, the grains nearest
// the membrane leave the pocket first. Only the model changes its remaining mass.
function cloud(
  c: Brush,
  f: Cloud,
  t: number,
  palette: string[],
  intake: number,
  player: Vec,
  bead = point,
) {
  if (f.remaining <= 0) return
  const dx = player.x - f.x,
    dy = player.y - f.y
  const dist = Math.max(1, Math.hypot(dx, dy))
  const phi = f.id * 2.4 + 0.37 * sin(t * 0.58 + f.id)
  const tx = cos(phi),
    ty = sin(phi)
  for (let band = 0; band < 4; band++) {
    c.beginPath()
    // Preserve a visible core even when only a trace of the cloud is left.
    for (let i = 0; i < 3; i++) {
      const a = (band + i * 4) * 2.4 + phi + sin(i + t)
      const r = (0.11 + 0.09 * i) * f.r
      bead(c, f.x + cos(a) * r, f.y + sin(a) * r, 0.88 + 0.47 * sin(a + t) ** 2)
    }
    for (let i = band; i < 149; i += 4) {
      const p = grains[(i + f.id * 37) % grains.length]
      const q = p.a + t * p.rate * 0.44 + 0.27 * sin(2 * t + p.phase)
      const k = p.r ** 1.28 * 2.96 + 0.12 * cos(t + p.phase) + 0.06
      const x = f.r * k * cos(q),
        y = f.r * k * sin(q) * 0.69 + 2 * sin(p.phase + 2.3 * t)
      const u = x * tx - y * ty,
        v = x * ty + y * tx
      const threshold = 0.5 + (0.29 * (u * dx + v * dy)) / (dist * f.r * 3) + 0.31 * cos(p.phase)
      const amount = Math.min(
        1,
        Math.max(0, (f.remaining - Math.min(0.94, Math.max(0.04, threshold))) * 14 + 0.5),
      )
      if (!amount) continue
      const catchup = intake * (0.25 + 0.15 * cos(p.phase + t * 3))
      const size = (0.44 + p.s ** 2 * 1.45) * amount * (1.18 - 0.41 * p.r)
      bead(c, f.x + u + (dx - u) * catchup, f.y + v + (dy - v) * catchup, size)
    }
    c.fillStyle = palette[band]
    c.fill()
  }
}

// Oblique bands of light travel together through a patch of open water.
function sun(c: Brush, f: Field, t: number) {
  c.save()
  c.rotate(0.3 + 0.12 * sin(f.id + 0.28 * t))
  const r = f.r
  for (let i = -6; i <= 6; i++) {
    const x = r * (i / 7 + 0.023 * sin(t * 0.83 + i + f.id))
    const span = sqrt(r * r - x * x)
    c.fillStyle = i % 2 ? '#83ebc408' : '#80efd10c'
    c.fillRect(x - r * 0.054, -span, r * 0.108, 2 * span)
  }
  for (let band = 0; band < 4; band++) {
    c.beginPath()
    for (let i = band; i < 383; i += 4) {
      const p = grains[i]
      const lane = (i % 13) - 6
      const x = r * (lane / 7 + 0.06 * sin(p.a) + 0.023 * sin(t * 0.83 + lane + f.id))
      const u = (p.r + t * (0.23 + 0.18 * p.rate) + f.id * 0.23) % 1
      const h = sqrt(r * r - x * x)
      const y = (2 * u - 1) * (h + 11 * sin(p.phase + t))
      const size = (0.42 + p.s ** 3 * 1.34) * sin(PI * u) ** 0.42
      point(c, x, y, size)
      if (p.s > 0.8) point(c, x, y - 3.5, size * 0.54)
    }
    c.fillStyle = light[band]
    c.fill()
  }
  c.restore()
}

// A fractured mineral core surrounded by a slowly spreading plume. The
// translucent strata stay fixed as the suspended grains travel outwards.
function vent(c: Brush, f: Field, t: number) {
  const r = f.r
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + f.id * 1.27
    const d = r * (0.09 + i * 0.034)
    const x = d * cos(a),
      y = d * sin(a)
    c.beginPath()
    for (let j = 0; j < 6; j++) {
      const b = a + (j * tau) / 6
      const length = (0.09 + 0.13 * grains[6 * i + j].r) * r
      c.lineTo(x + length * cos(b), y + length * sin(b))
    }
    c.closePath()
    c.fillStyle = i % 2 ? '#622f2e91' : '#854b398c'
    c.strokeStyle = '#e98c5f67'
    c.lineWidth = 0.65
    c.fill()
    c.stroke()
  }
  for (let band = 0; band < 4; band++) {
    c.beginPath()
    for (let i = band; i < 315; i += 4) {
      const p = grains[i]
      const u = (p.r + t * 0.18 * p.rate + f.id * 0.17) % 1
      const a = p.a + 0.39 * sin(t + p.phase) + 0.64 * u
      const d = r * (0.09 + 0.89 * u ** 1.52)
      const x = d * cos(a) + 4 * sin(3 * u + p.phase)
      const y = d * sin(a) - 10 * u
      point(c, x, y, (0.56 + p.s * 1.19) * sin(PI * u) ** 0.5)
    }
    c.fillStyle = mineral[band]
    c.fill()
  }
}

function field(c: Brush, f: Field, t: number, photo: boolean) {
  const palette = photo ? light : mineral
  c.save()
  c.translate(f.x, f.y)
  c.globalAlpha *=
    f.cooldown > 0
      ? 0.14
      : f.level < mineralThreshold
        ? 0.22 + 0.45 * f.level
        : 0.45 + 0.55 * f.level
  const boundary = new Path2D()
  const ring = new Path2D()
  for (let i = 0; i < 90; i++) {
    const a = (tau * i) / 90
    const d = f.r * (1 + 0.054 * sin(3 * a + t + f.id) + 0.039 * cos(5 * a - 0.77 * t))
    const x = d * cos(a),
      y = d * sin(a)
    boundary.lineTo(x, y)
    ring.moveTo(x + 0.82, y)
    ring.arc(x, y, 0.82, 0, tau)
  }
  boundary.closePath()
  c.fillStyle = photo ? '#38897825' : '#ba5f3a16'
  c.fill(boundary)
  c.fillStyle = palette[0]
  c.fill(ring)
  if (photo) sun(c, f, t)
  else vent(c, f, t)
  if (f.progress > 0 && !f.cooldown) {
    c.beginPath()
    c.arc(0, 0, f.r + 7, -PI / 2, tau * f.progress - PI / 2)
    c.lineWidth = 1.65
    c.strokeStyle = palette[3]
    c.stroke()
  }
  c.restore()
}

function exchange(
  c: Brush,
  source: Vec,
  player: Vec,
  t: number,
  palette: string[],
  strength: number,
) {
  const dx = player.x - source.x,
    dy = player.y - source.y
  const d = Math.max(1, Math.hypot(dx, dy))
  c.save()
  c.globalAlpha *= strength
  for (let i = 0; i < 2; i++) {
    c.beginPath()
    for (let j = i; j < 34; j += 2) {
      const p = grains[j]
      const u = (p.r + t * p.rate * 1.23) % 1
      const s = sin(PI * u)
      const bend = (11 * sin(4 * u + t * 2) + 7 * sin(p.phase + 6 * u)) * s
      point(
        c,
        source.x + dx * u + (bend * dy) / d,
        source.y + dy * u - (bend * dx) / d,
        (0.8 + p.s) * s,
      )
    }
    c.fillStyle = palette[palette.length - 2 + i]
    c.fill()
  }
  c.restore()
}

export function drawHabitat(c: Brush, state: Microbe, time: number, observing = false): number {
  const { player, target, route } = state
  const symbiosis = state.stage === '1C' ? state.symbiosis : undefined
  if ((state.stage === '1B' && state.metabolism) || symbiosis) {
    if (symbiosis) symbioticWater(c, state, time, observing)
    else metabolicWater(c, state, time)
    // Carbon is a separate resource in both habitats. Only actual uptake
    // from this pocket drives its exchange stream and transport proteins.
    const uptake = state.fission
      ? 0
      : Math.min(1, symbiosis ? symbiosis.intake / 0.36 : state.metabolism!.intake / 0.3)
    c.save()
    if (symbiosis) c.globalAlpha *= 1 - 0.62 * state.fission
    for (const f of state.food) {
      const intake = f.id === target ? uptake : 0
      cloud(c, f, time, gold, intake, player, grain)
      if (intake) exchange(c, f, player, time, gold, intake)
    }
    c.restore()
    return uptake
  }
  // A dash and active uptake are independent. A dim stream indicates
  // passive feeding or light capture. Mineral vents need an active pulse.
  const mineralVent = state.stage === '1B' && route === 'mineral'
  const available =
    !mineralVent ||
    (state.active && state.fields.some((f) => f.id === target && f.level >= mineralThreshold))
  const active = target === null || !available ? 0 : state.active ? 1 : 0.3
  const palette = state.stage === '1C' ? violet : gold
  for (const f of state.food) {
    const intake = f.id === target ? active : 0
    cloud(c, f, time, palette, intake, player)
    if (intake) exchange(c, f, player, time, palette, intake)
  }
  for (const f of state.fields) {
    field(c, f, time, route === 'light')
    if (active && f.id === target)
      exchange(c, f, player, time, route === 'light' ? light : mineral, active)
  }
  if (state.partner && state.bond > 0 && state.bond < 0.8) {
    const near =
      Math.hypot(state.partner.x - player.x, state.partner.y - player.y) <
      player.r + state.partner.r + 43
    if (state.bond >= 0.75 || (state.active && near)) {
      exchange(c, state.partner, player, time, ['#80d4ff', '#98ebff'], Math.min(1, state.bond * 4))
    }
  }
  return active
}
