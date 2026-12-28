import { FIXED_DT as dt, type Vec } from '../sim/world.ts'
import type { Microbe } from './microbe.ts'
import type { EarlyInput, Readout } from './types.ts'

export type Daughter = Vec & {
  r: number
  angle: number
  energy: number
  reserve: number
  dna: 1
}

export type Cycle = {
  mode: 'growth' | 'reserve'
  dna: number
  segregation: number
  daughters: Daughter[]
  selected?: 1 | 2
}

export const maxReserve = 6
export const minReserve = 2
export const minEnergy = 40
const replicationMass = 55
export const yieldPerCarbon = 5.15
const energyPerCarbon = 26
const growthPerSecond = 0.12
const copySeconds = 72
const copyCost = 58
const splitSeconds = 11

export const shelters = [
  { x: -189, y: -83, r: 78 },
  { x: 188, y: 89, r: 78 },
] as const
const period = 32
const stillWater = 22
const currentSpeed = 61

function ease(x: number) {
  const u = Math.max(0, Math.min(1, x))
  return u * u * (3 - 2 * u)
}

export function tideIn(time: number) {
  return Math.max(0, stillWater - (time % period))
}

export function tideAt(time: number) {
  const phase = time % period
  return ease((phase - stillWater) / 2.5) * ease((period - phase) / 2.5)
}

function bankDistance(p: Vec) {
  let closest = Infinity
  for (const b of shelters) closest = Math.min(closest, Math.hypot(b.x - p.x, b.y - p.y) - b.r)
  return closest
}

export function shelterAt(p: Vec) {
  return bankDistance(p) <= 0
}

// The same alternating current moves food, the cell and the water tracers.
// A gradual boundary avoids a jump in velocity at the edge of a refuge.
export function currentAt(p: Vec, time: number): Vec {
  const strength = tideAt(time)
  if (!strength) return { x: 0, y: 0 }
  const flow = strength * ease(bankDistance(p) / 35)
  const side = Math.floor(time / period) % 2 ? -1 : 1
  return { x: side * currentSpeed * flow, y: 21 * flow * Math.sin(p.x / 90 + time * 0.45) }
}

export function enableCycle(s: Microbe): void {
  if (s.stage !== '1A' || s.cycle || s.complete) return
  // Old saves can be partway through the original automatic constriction.
  // Preserve that progress, with the fuel to finish both daughters.
  const splitting = s.fission > 0
  if (splitting) {
    s.energy = Math.max(minEnergy, s.energy)
    s.reserve = Math.max(minReserve, s.reserve)
  }
  if (s.reserve > maxReserve) {
    s.energy = Math.min(100, s.energy + (s.reserve - maxReserve) * energyPerCarbon)
    s.reserve = maxReserve
  }
  s.cycle = {
    mode: 'growth',
    dna: splitting ? 1 : 0,
    segregation: splitting ? 1 : 0,
    daughters: [],
  }
}

export function canDivide(s: Microbe) {
  return !!(
    s.cycle &&
    !s.complete &&
    !s.fission &&
    s.biomass >= 100 &&
    s.cycle.dna === 1 &&
    s.cycle.segregation === 1 &&
    s.reserve >= minReserve &&
    s.energy >= minEnergy
  )
}

export function daughterCenters(s: Microbe): [Vec, Vec] {
  const { x, y, r, angle } = s.player
  const offset = r * (0.91 + 0.54 * ease((s.fission - 0.82) / 0.18))
  const dx = offset * Math.cos(angle)
  const dy = offset * Math.sin(angle)
  return [
    { x: x - dx, y: y - dy },
    { x: x + dx, y: y + dy },
  ]
}

export function tickFission(s: Microbe) {
  const p = s.player
  const flow = currentAt(p, s.time)
  const exposure = Math.abs(flow.x) / currentSpeed
  s.active = false
  s.target = null
  s.pulse = 0
  s.cooldown = Math.max(0, s.cooldown - dt)
  // The septum advances more slowly in rough water. Once committed, the
  // cell has enough energy to split even through an entire surge.
  s.fission = Math.min(1, s.fission + (dt / splitSeconds) * (1 - 0.76 * exposure))
  s.energy -= dt * (0.48 + 0.35 * exposure)
  // Make room for both cells gradually if the player chose a map edge.
  const drift = (n: number, velocity: number, bound: number) =>
    0.28 * velocity + 4 * (Math.max(-bound, Math.min(bound, n)) - n)
  p.vx = drift(p.x, flow.x, 278)
  p.vy = drift(p.y, flow.y, 143)
  p.x += p.vx * dt
  p.y += p.vy * dt
  if (s.fission < 1) return
  p.vx = p.vy = 0
  // Uneven partition creates a choice between immediate energy and stored
  // carbon. Each side receives one copy and together they keep the pools.
  s.cycle!.daughters = daughterCenters(s).map((center, i) => ({
    ...center,
    angle: p.angle,
    r: 37,
    energy: s.energy * (i === 0 ? 0.57 : 0.43),
    reserve: s.reserve * (i === 0 ? 0.43 : 0.57),
    dna: 1,
  }))
}

// The same conversion powers the parent and a swimming daughter in 1B.
export function respire(s: Microbe, targetEnergy: number, rate: number) {
  const fuel = Math.min(
    s.reserve,
    dt * rate,
    Math.max(0, targetEnergy - s.energy) / energyPerCarbon,
  )
  s.energy += energyPerCarbon * fuel
  s.reserve -= fuel
}

export function tickCycle(s: Microbe, input: EarlyInput, activeRate: number) {
  const c = s.cycle!
  if (input.choice) c.mode = input.choice === 1 ? 'growth' : 'reserve'
  const storing = c.mode === 'reserve'
  // Respiration and synthesis compete for the same carbon. Respiration
  // takes priority at low energy so that the player can always recover.
  respire(s, storing || s.biomass === 100 ? 100 : 66, storing || s.energy < 25 ? 0.15 : 0.09)
  if (!storing && s.biomass < 100) {
    const used = Math.min(
      s.reserve,
      dt * growthPerSecond * activeRate * (s.strategy === 'storage' ? 0.88 : 1),
      (100 - s.biomass) / yieldPerCarbon,
    )
    s.reserve -= used
    s.biomass = Math.min(100, s.biomass + used * yieldPerCarbon)
    s.player.r = 39 + s.biomass / 10
  }
  if (s.biomass < replicationMass) return
  if (c.dna < 1) {
    // Preserve a small energy buffer for movement. A shortage pauses
    // replication without erasing the already copied material.
    const copied = Math.min(1 - c.dna, dt / copySeconds, Math.max(0, s.energy - 12) / copyCost)
    c.dna += copied
    s.energy -= copyCost * copied
  } else {
    c.segregation = Math.min(1, c.segregation + dt / 9)
  }
}

export function cycleReadout(s: Microbe): Readout {
  const c = s.cycle!
  const ready = canDivide(s)
  const energy = { name: 'Energía', value: s.energy, max: 100 }
  const carbon = { name: 'Reserva', value: s.reserve, max: maxReserve }
  const progress = s.complete
    ? 1
    : (0.49 * s.biomass) / 100 + 0.26 * c.dna + 0.1 * c.segregation + 0.13 * s.fission
  const info = (status: string, hint: string, meter = carbon): Readout => ({
    status,
    hint,
    progress,
    meters: [energy, meter],
  })
  if (s.complete)
    return info('Hija ' + c.selected, 'La hija elegida conserva su ADN y parte de las reservas.')
  if (c.daughters.length)
    return info('Elige una hija', '1 para más energía inmediata o 2 para más carbono de reserva.')
  if (s.fission) {
    const rough = !shelterAt(s.player) && tideAt(s.time) > 0.1
    return info(
      s.fission < 0.82 ? 'Se forma el tabique' : 'Se separan las hijas',
      rough ? 'La corriente ralentiza la separación.' : 'Cada mitad contiene una copia del ADN.',
      { name: 'Fisión', value: 100 * s.fission, max: 100 },
    )
  }
  if (ready) {
    const calm = shelterAt(s.player)
    return info(
      'Lista para la fisión',
      calm
        ? 'Estás en un refugio. Pulsa F para dividirte.'
        : tideIn(s.time) < splitSeconds
          ? 'Busca un refugio o pulsa F para dividirte más despacio.'
          : 'Elige dónde dividirte y pulsa F antes de que llegue la corriente.',
    )
  }
  if (s.energy < 15 || (s.energy < minEnergy && c.segregation === 1))
    return info(
      'Falta energía',
      c.mode === 'growth'
        ? 'Pulsa 2 para reservar carbono. Evita los impulsos hasta recuperar energía.'
        : 'Mantén E sobre el carbono dorado y evita los impulsos para recuperar energía.',
    )
  if (c.mode === 'reserve' && s.biomass < 100)
    return info(
      'Reserva de carbono',
      s.reserve >= minReserve
        ? 'Pulsa 1 para invertir la reserva en crecimiento.'
        : 'Mantén E en las nubes doradas. Pulsa 1 para volver a crecer.',
    )
  if (s.biomass < replicationMass)
    return info(
      'Crecimiento',
      s.reserve > maxReserve - 0.2
        ? 'La reserva alimenta el crecimiento. Explora los refugios.'
        : 'Mantén E junto a las nubes doradas. Con 55 de biomasa comienza la copia del ADN.',
      { name: 'Biomasa', value: s.biomass, max: 100 },
    )
  if (c.dna < 1)
    return info(
      'Copia del ADN',
      s.reserve > maxReserve - 0.2
        ? 'La reserva cubre el coste de copiar el ADN. Elige un refugio.'
        : 'Sigue captando carbono. Copiar el ADN consume energía.',
      { name: 'ADN', value: c.dna * 100, max: 100 },
    )
  if (c.segregation < 1)
    return info('Reparto del ADN', 'Las copias se separan. Busca un refugio y guarda carbono.', {
      name: 'Reparto',
      value: c.segregation * 100,
      max: 100,
    })
  if (s.biomass < 100)
    return info(
      'Completa el crecimiento',
      'Mantén E junto al carbono hasta alcanzar 100 de biomasa.',
      { name: 'Biomasa', value: s.biomass, max: 100 },
    )
  return info('Prepara la fisión', 'Capta carbono hasta tener 2 de reserva y 40 de energía.')
}

export function validCycle(s: Microbe) {
  const c = s.cycle
  const within = (n: number, max = 1) => Number.isFinite(n) && n >= 0 && n <= max
  return !!(
    s.stage === '1A' &&
    c &&
    within(s.energy, 100) &&
    within(s.biomass, 100) &&
    within(s.reserve, maxReserve) &&
    (c.mode === 'growth' || c.mode === 'reserve') &&
    within(c.dna) &&
    within(c.segregation) &&
    within(s.fission) &&
    (!c.segregation || c.dna === 1) &&
    (!s.fission || (c.segregation === 1 && s.reserve >= minReserve && s.energy > 0)) &&
    Array.isArray(c.daughters) &&
    c.daughters.length === (s.fission === 1 ? 2 : 0) &&
    (s.complete
      ? (c.selected === 1 || c.selected === 2) && s.fission === 1
      : c.selected === undefined) &&
    c.daughters.every(
      (d) =>
        d.dna === 1 &&
        d.energy > 0 &&
        d.reserve > 0 &&
        d.r > 0 &&
        Number.isFinite(d.x + d.y + d.r + d.angle + d.energy + d.reserve),
    )
  )
}
