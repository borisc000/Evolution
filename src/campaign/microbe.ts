import type { Vec } from '../sim/world.ts'
import type { EarlyInput, EarlyState, MicrobeId, Readout, Route } from './types.ts'
import {
  canSplit,
  hostCapacity,
  selectSymbioticDaughter,
  symbiosisReadout,
  tickSplit,
  tickSymbiosis,
  type Symbiosis,
} from './symbiosis.ts'
import {
  activeTransport,
  capacity,
  metabolismReadout,
  tickMetabolism,
  type Metabolism,
  type Strategy,
} from './metabolism.ts'
import {
  canDivide,
  currentAt,
  cycleReadout,
  maxReserve,
  respire,
  tickCycle,
  tickFission,
  type Cycle,
} from './cycle.ts'

export {
  canDivide,
  currentAt,
  daughterCenters,
  enableCycle,
  maxReserve,
  minEnergy,
  minReserve,
  shelterAt,
  shelters,
  tideAt,
  tideIn,
  validCycle,
  type Cycle,
  type Daughter,
} from './cycle.ts'

export interface Swimmer extends Vec {
  vx: number
  vy: number
  angle: number
  r: number
}

export interface Cloud extends Vec {
  id: number
  vx: number
  vy: number
  r: number
  remaining: number
}

export interface Field extends Vec {
  id: number
  r: number
  level: number
  progress: number
  cooldown: number
}

export type Microbe = EarlyState & {
  stage: MicrobeId
  player: Swimmer
  energy: number
  biomass: number
  reserve: number
  active: boolean
  pulse: number
  fission: number
  cycle?: Cycle
  strategy?: Strategy
  depleted?: boolean
  metabolism?: Metabolism
  symbiosis?: Symbiosis
  nucleus: number
  bond: number
  partner: Swimmer | null
  food: Cloud[]
  fields: Field[]
  target: number | null
  rng: number
  nextId: number
  cooldown: number
}

const DT = 1 / 60
const X = 400
const Y = 265
const CHARGES = 5
const LIGHT_CENTERS = [
  [60, -12],
  [-177, -86],
  [164, 92],
]
const VENTS = [
  [62, -18],
  [-200, -118],
  [240, 86],
  [-121, 124],
]
const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n))
const distance = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y)

function random(s: Microbe): number {
  s.rng = (Math.imul(1664525, s.rng) + 1013904223) >>> 0
  return s.rng / 4294967296
}

function swimmer(x: number, y: number, r: number): Swimmer {
  return { x, y, r, angle: -0.2, vx: 0, vy: 0 }
}

function addCloud(s: Microbe, x: number, y: number) {
  s.food.push({
    id: s.nextId++,
    x,
    y,
    vx: 0,
    vy: 0,
    r: (s.stage === '1C' ? 20 : 16) + random(s) * 4,
    remaining: 1,
  })
}

// Sample several locations, preferring one outside the occupied patch.
function replenish(s: Microbe) {
  let best = -1
  let x = 0
  let y = 0
  for (let i = 0; i < 10; i++) {
    const point = { x: (random(s) - 0.5) * 610, y: (random(s) - 0.5) * 350 }
    const clearance = Math.min(
      distance(s.player, point) * 0.7,
      ...s.food.map((p) => distance(p, point)),
    )
    if (clearance > best) {
      best = clearance
      x = point.x
      y = point.y
    }
  }
  addCloud(s, x, y)
}

function selectRoute(s: Microbe, route: Route) {
  s.route = route
  s.fields = (route === 'light' ? LIGHT_CENTERS : VENTS).map(([x, y], i) => ({
    id: i + 1,
    x,
    y,
    r: route === 'light' ? 80 : 64,
    level: 1,
    progress: 0,
    cooldown: 0,
  }))
}

export function createMicrobe(
  stage: MicrobeId,
  seed: number,
  route: Route | null,
  previous?: Microbe,
): Microbe {
  const s: Microbe = {
    stage,
    time: 0,
    complete: false,
    route: stage === '1C' ? (route ?? previous?.route ?? 'light') : null,
    player: swimmer(0, 0, stage === '1A' ? 39 : stage === '1B' ? 44 : 52),
    energy: clamp(previous?.energy ?? 58, 45, 85),
    biomass: 0,
    reserve: 0,
    active: false,
    pulse: 0,
    fission: 0,
    nucleus: 0,
    bond: 0,
    partner: null,
    food: [],
    fields: [],
    target: null,
    rng: seed >>> 0,
    nextId: 1,
    cooldown: 0,
  }
  if (stage === '1B') {
    const cycle = previous?.cycle
    if (cycle?.selected) {
      const daughter = cycle.daughters[cycle.selected - 1]
      const { x, y, angle, energy, reserve } = daughter
      Object.assign(s.player, { x, y, angle })
      s.energy = energy
      s.reserve = reserve
    }
    if (route) selectRoute(s, route)
  } else {
    const start =
      stage === '1A'
        ? [
            [78, -14],
            [200, -74],
            [248, 80],
            [-145, -106],
            [-265, 65],
            [-80, 145],
            [53, -165],
            [95, 113],
          ]
        : [
            [81, -23],
            [215, 122],
            [-225, 74],
            [-161, -138],
          ]
    for (const [x, y] of start) addCloud(s, x, y)
  }
  return s
}

export function microbeFocus(s: Microbe): Vec {
  return s.player
}

function activeRate(s: Microbe): number {
  if (s.bonus !== 'focus' || !s.active) return 1
  return s.stage === '1A' ? 1.3 : 1.25
}

function swim(s: Microbe, input: EarlyInput) {
  const p = s.player
  let dx = input.x
  let dy = input.y
  if (!dx && !dy && input.aim) {
    dx = input.aim.x - p.x
    dy = input.aim.y - p.y
    const scale = Math.max(26, Math.hypot(dx, dy))
    dx /= scale
    dy /= scale
  }
  const amount = Math.hypot(dx, dy)
  const moving = amount > 0.04
  const angle = moving ? Math.atan2(dy, dx) : p.angle
  const turn = Math.atan2(Math.sin(angle - p.angle), Math.cos(angle - p.angle))
  p.angle += clamp(turn * 8, -6, 6) * DT

  s.cooldown = Math.max(0, s.cooldown - DT)
  s.pulse = Math.max(0, s.pulse - DT * 2.7)
  if (input.dash && !s.cooldown && s.energy >= 5) {
    s.cooldown = (s.route === 'mineral' ? 1.45 : 2) * (s.bonus === 'mobility' ? 0.7 : 1)
    s.pulse = 1
    s.energy -= 5
    p.vx += 510 * Math.cos(angle)
    p.vy += 510 * Math.sin(angle)
  }
  const speed = (s.energy > 5 ? 140 : 110) / Math.max(1, amount)
  const flow = s.cycle ? currentAt(p, s.time) : null
  p.vx += (speed * dx + (flow?.x ?? 0) - p.vx) * 7 * DT
  p.vy += (speed * dy + (flow?.y ?? 0) - p.vy) * 7 * DT
  p.x = clamp(p.x + p.vx * DT, p.r - X, X - p.r)
  p.y = clamp(p.y + p.vy * DT, p.r - Y, Y - p.r)

  // Diffuse light in the 1C habitat can supply maintenance while resting.
  // Works only before division, without feeding, active swimming or a dash.
  if (s.symbiosis && s.route === 'light' && !moving && !input.feed && !s.pulse) {
    s.energy = Math.min(100, s.energy + DT * 0.55)
    return
  }
  if (s.cycle || s.metabolism || s.symbiosis) {
    s.energy = Math.max(0, s.energy - DT * (moving ? 1.2 : 0.58))
    return
  }
  // Basal recovery keeps resources accessible even after repeated boosts.
  // The inherited light route replenishes reserves more quickly at rest.
  const resting = s.route === 'light' ? 3 : 1.4
  s.energy = clamp(s.energy + DT * (moving ? -1.65 : resting), 0, 100)
  if (s.stage === '1B' && moving && s.reserve > 0 && s.energy < 20) respire(s, 20, 0.15)
}

function approach(p: Swimmer | Cloud, dx: number, dy: number) {
  p.vx += (dx - p.vx) * 4 * DT
  p.vy += (dy - p.vy) * 4 * DT
  p.x = clamp(p.x + p.vx * DT, -X + p.r, X - p.r)
  p.y = clamp(p.y + p.vy * DT, -Y + p.r, Y - p.r)
}

function gather(s: Microbe, input: EarlyInput, canAbsorb = true) {
  const prokaryote = s.stage === '1A'
  const m = s.metabolism
  const z = s.symbiosis
  if (m) m.intake = 0
  if (z) z.intake = 0
  const limit = z ? hostCapacity : m ? capacity(s) : s.cycle ? maxReserve : Infinity
  const p = s.player
  let best = Infinity
  let selected: Cloud | null = null
  const last = s.target
  for (const f of s.food) {
    const t = s.time * 0.7 + f.id * 2.4
    const vx = Math.sin(t) * 9 + Math.cos(t * 1.8) * 3
    const vy = Math.cos(t) * 11 + Math.sin(t * 0.7) * 2
    const flow = s.cycle ? currentAt(f, s.time) : null
    approach(f, vx + (flow?.x ?? 0), vy + (flow?.y ?? 0))
    if (!canAbsorb || s.reserve >= limit) continue
    const d = distance(p, f)
    // Hold on through small oscillations of an already contacted cloud.
    const reach = p.r + f.r + (input.feed ? (f.id === last ? 38 : 26) : 0)
    if (d > reach || (!input.feed && !prokaryote && !m)) continue
    const score = f.id === last ? -1 : input.aim ? distance(f, input.aim) : d
    if (score < best) {
      best = score
      selected = f
    }
  }
  s.target = selected?.id ?? null
  if (!selected) return
  const pump = s.cycle && s.strategy === 'active' && input.feed && s.energy > 15
  let rate: number
  if (z) rate = 0.36
  else if (m) rate = input.feed ? (activeTransport(s) ? 0.3 : 0.2) : 0.03
  else if (s.cycle) rate = input.feed ? (pump ? 0.39 : 0.26) : 0.06
  else if (prokaryote) rate = input.feed ? 0.9 : 0.29
  else rate = activeRate(s) / 3.6
  // Take the final, nearly invisible grains in the last bite so that a
  // partially cleared precursor can never become an invisible objective.
  const bite =
    selected.remaining <= rate * DT + (m || z ? 1e-10 : 0.025) ? selected.remaining : rate * DT
  const uptake = Math.min(bite, limit - s.reserve)
  selected.remaining -= uptake
  if (prokaryote || m || z) {
    s.reserve += uptake
    if (m) m.intake = uptake / DT
    if (z) z.intake = uptake / DT
    if (pump) s.energy -= uptake
  } else {
    s.nucleus = clamp(s.nucleus + uptake / 4)
  }
  if (selected.remaining === 0) {
    s.food.splice(s.food.indexOf(selected), 1)
    s.target = null
    if (s.cycle) s.depleted = true
    if (prokaryote || m || z) replenish(s)
  }
}

function divide(s: Microbe, input: EarlyInput) {
  if (s.biomass < 100) {
    gather(s, input)
    // Membrane transport fills a substrate reserve. Conversion to new cell
    // material continues even while the player is between food clouds.
    const used = Math.min(s.reserve, DT * 0.47 * activeRate(s))
    s.reserve -= used
    s.energy = Math.min(100, s.energy + used * 6)
    s.biomass = Math.min(100, s.biomass + used * 7.5)
    s.player.r = 39 + s.biomass / 10
    if (s.biomass < 100) return
    s.target = null
    s.player.vx = 0
    s.player.vy = 0
  }
  s.pulse = 0
  s.active = false
  s.fission = clamp(s.fission + DT / 2)
  s.complete = s.fission >= 1
}

function specialize(s: Microbe, input: EarlyInput) {
  const light = s.route === 'light'
  let nearest = Infinity
  let chosen: Field | null = null
  for (const f of s.fields) {
    const t = s.time
    if (light) {
      const phase = (f.id - 1) * 2.1
      const [x, y] = LIGHT_CENTERS[f.id - 1]
      f.x = x + 105 * Math.sin(0.52 * t + phase)
      f.y = y + 69 * Math.sin(0.64 * t - phase)
      f.level = 0.87 + 0.13 * Math.cos(0.7 * t + phase)
    } else {
      f.level = 0.5 + 0.5 * Math.cos(1.48 * t + ((f.id - 1) * Math.PI) / 2)
    }
    if (f.cooldown > 0) {
      f.cooldown = Math.max(0, f.cooldown - DT)
      if (!f.cooldown) f.progress = 0
      else continue
    }
    const d = distance(s.player, f)
    if (d <= f.r + s.player.r / 4 && d < nearest) {
      chosen = f
      nearest = d
    }
  }

  s.target = chosen?.id ?? null
  if (!chosen || (!light && chosen.level < 0.34)) return
  // A patch can sustain a resting cell. Only deliberate harvesting
  // spends the patch and advances specialization on either pathway.
  if (!input.feed) {
    if (light) s.energy = Math.min(100, s.energy + chosen.level * 0.07 * DT * 14)
    return
  }
  const rate = light ? chosen.level * 0.22 : 0.32
  const gain = Math.min(1 - chosen.progress, rate * DT * activeRate(s))
  chosen.progress += gain
  s.energy = Math.min(100, s.energy + gain * 14)
  s.biomass = Math.min(100, s.biomass + (gain * 100) / CHARGES)
  if (chosen.progress >= 1) {
    chosen.cooldown = 12
    s.target = null
  }
  if (s.biomass > 100 - 1e-8) {
    s.biomass = 100
    s.complete = true
  }
}

function symbiosis(s: Microbe, input: EarlyInput) {
  if (s.nucleus < 1) {
    gather(s, input)
    if (s.food.length) return
    s.nucleus = 1
  }
  const p = s.player
  const b = (s.partner ??= swimmer(p.x > 0 ? -120 : 120, p.y > 0 ? -59 : 59, 17))
  const d = distance(p, b)
  const attached = s.bond >= 0.75
  const contact = d < p.r + b.r + 43
  if (attached || (contact && input.feed)) {
    s.bond = clamp(s.bond + (DT / 10) * activeRate(s))
    const inside = clamp((s.bond - 0.75) * 4)
    const radius = 71 - 50 * inside
    const a = p.angle + 0.65
    const dx = p.x + radius * Math.cos(a) - b.x
    const dy = p.y + radius * Math.sin(a) - b.y
    approach(b, p.vx + 4 * dx, p.vy + 4 * dy)
    // A boost can stretch a forming link. Once internalized, the symbiont
    // must stay inside the membrane, even during a last-second boost.
    const limit = (1 - inside) * 112 + inside * (p.r - b.r - 5)
    const separation = distance(p, b)
    if (separation > limit) {
      b.x = p.x + ((b.x - p.x) * limit) / separation
      b.y = p.y + ((b.y - p.y) * limit) / separation
    }
  } else {
    const phase = s.time * 0.91
    approach(b, Math.cos(phase) * 42 - b.x * 0.06, Math.sin(phase * 1.3) * 38 - b.y * 0.08)
  }
  const a = Math.atan2(b.vy, b.vx)
  b.angle += Math.atan2(Math.sin(a - b.angle), Math.cos(a - b.angle)) * 6 * DT
  s.complete = s.bond >= 1
}

export function tickMicrobe(s: Microbe, input: EarlyInput): void {
  if (s.complete) return
  if (s.symbiosis?.daughters.length) {
    selectSymbioticDaughter(s, input)
    return
  }
  if (s.cycle?.daughters.length) {
    if (input.choice) {
      s.cycle.selected = input.choice
      s.complete = true
    }
    return
  }
  if (s.stage === '1B' && !s.route) {
    if (!input.choice) return
    const route = input.choice === 1 ? 'light' : 'mineral'
    if (s.metabolism) s.route = route
    else selectRoute(s, route)
  }
  s.time += DT
  s.active = input.feed
  if (s.symbiosis) {
    const splitting = s.fission > 0 || (input.divide && canSplit(s))
    if (!splitting) swim(s, input)
    gather(s, input, !splitting)
    if (splitting) tickSplit(s, input)
    else tickSymbiosis(s, input, activeRate(s))
    return
  }
  if (s.metabolism) {
    const energy = s.energy
    swim(s, input)
    gather(s, input)
    tickMetabolism(s, energy)
    return
  }
  if (s.cycle) {
    const splitting = s.fission > 0 || (input.divide && canDivide(s))
    if (!splitting) swim(s, input)
    gather(s, input, !splitting)
    if (splitting) tickFission(s)
    else tickCycle(s, input, activeRate(s))
    return
  }
  if (s.fission === 0) swim(s, input)
  if (s.stage === '1A') divide(s, input)
  else if (s.stage === '1B') specialize(s, input)
  else symbiosis(s, input)
}

export function microbeReadout(s: Microbe): Readout {
  if (s.symbiosis) return symbiosisReadout(s)
  if (s.cycle) return cycleReadout(s)
  if (s.metabolism) return metabolismReadout(s)
  const energy = { name: 'Energía', value: s.energy, max: 100 }
  if (s.stage === '1A') {
    return {
      meters: [energy, { name: 'Biomasa', value: s.biomass, max: 100 }],
      status: s.fission ? 'Fisión binaria' : 'Crece hasta dividirte',
      hint: s.fission
        ? 'Las dos células se separan'
        : s.biomass + s.reserve * 7.5 >= 100
          ? 'Tu célula transforma las últimas reservas'
          : 'Mantén E junto a las nubes doradas para absorberlas',
      progress: (s.biomass / 100) * 0.95 + s.fission * 0.05,
    }
  }
  if (s.stage === '1B') {
    const light = s.route === 'light'
    const near = s.fields.find((f) => f.id === s.target)
    return {
      meters: [energy, { name: 'Especialización', value: s.biomass, max: 100 }],
      status: !s.route ? 'Elige tu metabolismo' : light ? 'Fototrofía' : 'Quimiotrofía',
      hint: !s.route
        ? '1 · Luz      2 · Minerales'
        : light
          ? 'Sigue las manchas de luz y mantén E para captar energía'
          : near && near.level < 0.34
            ? 'Mantén E hasta el próximo pulso mineral'
            : 'Mantén E en las fuentes minerales cuando brillan',
      progress: s.biomass / 100,
    }
  }
  return {
    meters: [
      { name: 'Núcleo', value: s.nucleus * 100, max: 100 },
      { name: 'Simbiosis', value: s.bond * 100, max: 100 },
    ],
    status: s.nucleus < 1 ? 'Organiza el núcleo' : 'Establece una simbiosis',
    hint:
      s.nucleus < 1
        ? s.food.length === 1
          ? 'Mantén E junto a la última nube violeta.'
          : 'Mantén E junto a las nubes violetas. Quedan ' + s.food.length + '.'
        : s.bond < 0.75
          ? 'Mantén E junto al microbio azul para vincularte'
          : 'El simbionte se integra en tu célula',
    progress: 0.62 * s.nucleus + 0.38 * s.bond,
  }
}
