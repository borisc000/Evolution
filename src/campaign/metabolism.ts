import { FIXED_DT as dt, type Vec } from '../sim/world.ts'
import type { Field, Microbe } from './microbe.ts'
import type { Readout, Route } from './types.ts'

export type Strategy = 'active' | 'storage'
type Source = { light: number; donor: number; acceptor: number; source: number }
export type Metabolism = Source & {
  strategy: Strategy
  phase: 'normal' | 'warning' | 'crisis' | 'passed'
  remaining: number
  survival: number
  tide: number
  // Actual transfers per second, including any capacity limits.
  output: number
  intake: number
  burn: number
  growth: number
  cost: number
  limited: boolean
  observation?: {
    time: number
    energy: number
    reserve: number
    biomass: number
    source: number
    output: number
  }
}

// Game units. Organic carbon spent on respiration cannot also form biomass.
export const biomassYield = 6
export const growthCost = 3
export const growthThreshold = 12
export const warningSeconds = 18
export const crisisSeconds = 20
const finalEnergy = 20
const sourceOff = { light: 0, donor: 0, acceptor: 0, source: 0 }

export function capacity(s: Microbe) {
  return s.metabolism?.strategy === 'storage' ? 7 : 4
}

export function energyYield(s: Microbe) {
  return s.metabolism?.strategy === 'storage' ? 26 : 16
}

export function activeTransport(s: Microbe) {
  return s.metabolism?.strategy === 'active' && s.active && s.energy >= 0.65 * dt
}

function field(id: number, x: number, y: number, r: number, level: number): Field {
  return { id, x, y, r, level, cooldown: 0, progress: 0 }
}

// The artwork and the model share these two moving, circular footprints.
// A plume is one reagent, not a source of energy on its own.
export function sourceFields(route: Route, t = 0, shadow = false): Field[] {
  const { cos, sin } = Math
  if (route === 'light') {
    return [
      field(1, -106 + 132 * cos(0.23 * t), 96 * sin(0.28 * t), 84, shadow ? 0 : 0.9 + 0.1 * cos(t)),
      field(
        2,
        153 + 92 * sin(0.27 * t),
        -119 * cos(0.21 * t),
        92,
        shadow ? 0 : 0.86 + 0.14 * sin(t),
      ),
    ]
  }
  const x = 174 * sin(0.173 * t)
  const y = 95 * sin(0.27 * t)
  const angle = 0.63 * cos(0.21 * t)
  const dx = 66 * cos(angle)
  const dy = 66 * sin(angle)
  return [field(1, x - dx, y - dy, 112, 1), field(2, x + dx, y + dy, 112, 1)]
}

function intensity(f: Field, p: Vec) {
  const d2 = ((p.x - f.x) ** 2 + (p.y - f.y) ** 2) / (f.r * f.r)
  return d2 > 1 ? 0 : f.level * (1 - 0.45 * d2)
}

export function sampleSource(s: Microbe, p: Vec): Source {
  if (!s.route || s.fields.length < 2) return { ...sourceOff }
  const a = intensity(s.fields[0], p)
  const b = intensity(s.fields[1], p)
  if (s.route === 'light') {
    const light = Math.max(a, b)
    return { ...sourceOff, light, source: light }
  }
  return { light: 0, donor: a, acceptor: b, source: Math.min(a, b) }
}

function moveSource(s: Microbe) {
  const m = s.metabolism!
  s.fields = s.route ? sourceFields(s.route, m.tide, m.phase === 'crisis') : []
  Object.assign(m, sampleSource(s, s.player))
}

export function enableMetabolism(s: Microbe, strategy: Strategy) {
  if (s.stage !== '1B' || s.metabolism || s.complete) return
  s.strategy = strategy
  s.metabolism = {
    strategy,
    phase: 'normal',
    remaining: 0,
    survival: 0,
    tide: s.time,
    ...sourceOff,
    output: 0,
    intake: 0,
    burn: 0,
    cost: 0,
    growth: 0,
    limited: false,
  }
  // Old 1B saves have no carbon clouds. Keep the inherited cargo and all
  // growth already earned, including when the route was selected before.
  s.target = null
  s.player.r = 44 + s.biomass * 0.08
  if (!s.food.length) {
    const pockets = [
      [-88, 38],
      [104, 56],
      [-207, -149],
      [-261, 105],
      [41, -157],
      [250, -83],
      [186, 162],
    ]
    for (const [x, y] of pockets) {
      s.food.push({ x, y, r: 18, id: s.nextId++, vx: 0, vy: 0, remaining: 1 })
    }
  }
  moveSource(s)
}

export function changeStrategy(s: Microbe, strategy: Strategy) {
  if (s.stage !== '1B' || !s.metabolism || s.route || s.complete) return false
  s.strategy = s.metabolism.strategy = strategy
  return true
}

function advanceFront(s: Microbe) {
  const m = s.metabolism!
  if (m.phase === 'normal' && s.biomass >= 45) {
    m.phase = 'warning'
    m.remaining = warningSeconds
  } else if (m.phase === 'warning') {
    m.remaining = Math.max(0, m.remaining - dt)
    if (m.remaining <= 1e-9) {
      m.phase = 'crisis'
      m.remaining = crisisSeconds
    }
  } else if (m.phase === 'crisis' && m.survival === 1) {
    m.phase = 'passed'
  }
  // The same front blocks light or sweeps the chemical overlap downstream.
  // The plumes keep moving even when the player misses the intersection.
  m.tide += dt * (m.phase === 'crisis' && s.route === 'mineral' ? 2.4 : 1)
  moveSource(s)
}

export function tickMetabolism(s: Microbe, energyBeforeSwim: number) {
  const m = s.metabolism!
  advanceFront(s)
  const photo = s.route === 'light'
  const pump = activeTransport(s)
  if (pump) s.energy = Math.max(0, s.energy - 0.65 * dt)
  const upkeep = energyBeforeSwim - s.energy
  const rate = s.active ? (photo ? 4.6 : 5.55) : photo ? 0.85 : 0
  const amplification = (pump ? 1.3 : 1) * (s.active && s.bonus === 'focus' ? 1.25 : 1)
  m.output = Math.min(rate * m.source * amplification, (100 - s.energy) / dt)
  s.energy += m.output * dt

  // During the shadow, mobilize stored organic carbon for energy. Uptake
  // remains possible at zero energy, so even an empty cell can recover.
  const shadow = photo && m.phase === 'crisis'
  const yieldPerUnit = energyYield(s)
  const burned = shadow ? Math.min(0.16 * dt, s.reserve, (100 - s.energy) / yieldPerUnit) : 0
  m.burn = burned / dt
  s.energy += yieldPerUnit * burned
  s.reserve -= burned

  const built = Math.min(
    0.415 * dt * (m.strategy === 'storage' ? 0.88 : 1),
    s.reserve * biomassYield,
    Math.max(0, s.energy - growthThreshold) / growthCost,
    100 - s.biomass,
  )
  s.reserve = Math.max(0, s.reserve - built / biomassYield)
  s.energy -= built * growthCost
  s.biomass += built
  s.player.r = 44 + s.biomass * 0.08
  m.growth = built / dt
  m.cost = (upkeep + built * growthCost) / dt
  if (
    !m.limited &&
    m.output > 0 &&
    !s.reserve &&
    !built &&
    s.energy > growthThreshold &&
    s.biomass < 100
  ) {
    m.limited = true
    m.observation = {
      time: s.time,
      energy: s.energy,
      reserve: s.reserve,
      biomass: s.biomass,
      source: m.source,
      output: m.output,
    }
  }

  // Only seconds supported by the relevant route count. Losing the source
  // pauses the challenge and never erases previously demonstrated progress.
  if (m.phase === 'crisis' && s.energy >= growthThreshold && (photo ? m.burn > 0 : m.output > 0)) {
    m.remaining = Math.max(0, m.remaining - dt)
    if (m.remaining < 1e-9) m.remaining = 0
    m.survival = 1 - m.remaining / crisisSeconds
  }
  s.complete = m.phase === 'passed' && s.biomass >= 100 && s.energy >= finalEnergy
}

export function metabolismReadout(s: Microbe): Readout {
  const m = s.metabolism!
  const photo = s.route === 'light'
  const energy = photo
    ? 'Busca luz y mantén E para recuperar energía.'
    : 'Mantén E donde se solapen el donador y el aceptor.'
  const info = (status: string, hint: string): Readout => ({
    status,
    hint,
    meters: [
      { name: 'Energía', value: s.energy, max: 100 },
      { name: 'Biomasa', value: s.biomass, max: 100 },
    ],
    progress: s.complete ? 1 : (0.77 * s.biomass) / 100 + 0.21 * m.survival,
  })
  if (!s.route) return info('Elige tu metabolismo', '1 · Fototrofía      2 · Quimiolitotrofía')
  if (s.complete)
    return info(
      'Especialización completa',
      'La célula ha crecido y superado el cambio de corriente.',
    )
  if (m.phase === 'warning')
    return info(
      photo ? 'Se acerca la sombra' : 'La interfaz se moverá',
      photo
        ? 'Guarda carbono dorado. La sombra va a tapar las dos manchas de luz.'
        : 'Acércate al solapamiento. La corriente desplazará ambos reactivos.',
    )
  if (m.phase === 'crisis' && s.energy < growthThreshold)
    return info(
      'Resistencia en pausa',
      photo
        ? 'Capta carbono dorado. La reserva debe recuperar 12 de energía.'
        : 'Mantén E donde coincidan ambos reactivos para recuperar 12 de energía.',
    )
  if (m.phase === 'crisis')
    return info(
      photo ? 'Sombra' : 'Interfaz en movimiento',
      photo
        ? 'Mantén E junto al carbono dorado. La reserva sostiene la célula en la oscuridad.'
        : 'Sigue el cruce de las dos tramas y mantén E. Fuera de él se pausa el contador.',
    )
  if (s.energy < finalEnergy) return info('Recupera energía', energy)
  if (s.reserve < 0.25)
    return info(
      'Falta carbono',
      'Mantén E junto a una nube dorada. La energía sola no produce biomasa.',
    )
  if (s.energy < 47) return info('Recarga energía', energy)
  if (s.energy >= 70 && s.reserve >= capacity(s) / 2) {
    return info(
      'Crecimiento sostenido',
      m.strategy === 'active' && s.active
        ? 'Suelta E para ahorrar energía. La célula sigue creciendo con la reserva.'
        : 'La reserva permite seguir creciendo. Explora antes de volver a captar.',
    )
  }
  return info(
    photo ? 'Fototrofía' : 'Quimiolitotrofía',
    'Alterna entre la fuente de energía y el carbono dorado para formar biomasa.',
  )
}

function validFront(m: Metabolism) {
  if (m.phase === 'normal') return m.remaining === 0 && m.survival === 0
  if (m.phase === 'warning')
    return m.remaining > 0 && m.remaining <= warningSeconds && m.survival === 0
  if (m.phase === 'crisis')
    return (
      m.remaining >= 0 &&
      m.remaining <= crisisSeconds &&
      Math.abs(m.survival + m.remaining / crisisSeconds - 1) < 1e-9
    )
  return m.phase === 'passed' && m.remaining === 0 && m.survival === 1
}

export function validMetabolism(s: Microbe) {
  const m = s.metabolism
  const range = (n: number, max = 1) => Number.isFinite(n) && n >= 0 && n <= max
  return !!(
    s.stage === '1B' &&
    m &&
    (m.strategy === 'active' || m.strategy === 'storage') &&
    s.strategy === m.strategy &&
    (s.route === null || s.route === 'light' || s.route === 'mineral') &&
    Array.isArray(s.fields) &&
    s.fields.length === (s.route ? 2 : 0) &&
    s.fields.every((f) => f && Number.isFinite(f.x + f.y + f.r) && f.r > 0 && range(f.level)) &&
    Array.isArray(s.food) &&
    s.food.length &&
    s.food.every(
      (f) =>
        f &&
        Number.isFinite(f.id + f.x + f.y + f.vx + f.vy + f.r) &&
        f.r > 0 &&
        range(f.remaining) &&
        f.remaining > 0,
    ) &&
    range(s.reserve, capacity(s)) &&
    range(s.biomass, 100) &&
    range(s.energy, 100) &&
    Number.isFinite(m.remaining) &&
    validFront(m) &&
    [m.light, m.donor, m.acceptor, m.source, m.survival].every((n) => range(n)) &&
    [m.tide, m.cost, m.output, m.intake, m.growth, m.burn].every(
      (n) => Number.isFinite(n) && n >= 0,
    ) &&
    m.limited === !!m.observation &&
    (!m.observation ||
      (range(m.observation.time, s.time) &&
        range(m.observation.energy, 100) &&
        range(m.observation.reserve, capacity(s)) &&
        range(m.observation.biomass, 100) &&
        range(m.observation.source) &&
        Number.isFinite(m.observation.output))) &&
    (!s.complete || (m.phase === 'passed' && s.biomass === 100 && s.energy >= finalEnergy))
  )
}
