import { FIXED_DT as dt, type Vec } from '../sim/world.ts'
import { daughterCenters, respire, type Daughter } from './cycle.ts'
import type { Field, Microbe, Swimmer } from './microbe.ts'
import type { EarlyInput, Readout } from './types.ts'

export type EukDaughter = Daughter & { symbiont: 'original' | 'copy' }
export type Symbiosis = {
  mode: 'keep' | 'share'
  linked: boolean
  oxygen: number
  fuel: number
  // Actual rates per second. The partner keeps its own small carbon pool.
  intake: number
  transfer: number
  respiration: number
  returnRate: number
  dna: number
  replication: number
  copy: Swimmer | null
  daughters: EukDaughter[]
  selected?: 1 | 2
  releasePointer?: boolean
}

export const hostCapacity = 7
export const splitEnergy = 20
export const splitCarbon = 1
export const linkReach = 110
const { cos, sin, hypot, atan2 } = Math

function smooth(n: number) {
  const u = Math.max(0, Math.min(1, n))
  return u * u * (3 - 2 * u)
}

function water(s: Microbe) {
  const t = s.time
  const patch = (id: number, x: number, y: number, r: number): Field => ({
    id,
    x,
    y,
    r,
    level: 0.9 + 0.1 * sin(0.35 * t + id * 3),
    progress: 0,
    cooldown: 0,
  })
  s.fields = [
    patch(1, -146 + 95 * sin(t * 0.19), -62 + 88 * cos(t * 0.23), 105),
    patch(2, 145 + 84 * cos(t * 0.24), 48 + 103 * sin(t * 0.21), 111),
  ]
}

export function oxygenAt(s: Microbe, p: Vec) {
  let level = 0
  for (const f of s.fields) {
    const q = ((p.x - f.x) ** 2 + (p.y - f.y) ** 2) / (f.r * f.r)
    if (q <= 1) level = Math.max(level, f.level * (1 - 0.45 * q))
  }
  return level
}

export function enableSymbiosis(s: Microbe) {
  if (s.stage !== '1C' || s.complete || s.symbiosis) return
  // A v0.6 save may have consumed some or all of the old precursor clouds.
  // Keep earned nucleus/bond progress and the individual already encountered.
  const pockets = [
    [-86, 103],
    [223, -94],
    [41, -143],
    [-264, 62],
    [126, 89],
    [-110, -75],
    [284, 56],
  ]
  while (s.food.length < pockets.length) {
    const [x, y] = pockets[pockets.length - 1 - s.food.length]
    s.food.push({ x, y, r: 20, id: s.nextId++, remaining: 1, vx: 0, vy: 0 })
  }
  const p = s.player
  p.r = 52 + 4 * (s.nucleus + s.bond)
  const partner = (s.partner ??= {
    x: p.x > 0 ? -138 : 138,
    y: p.y > 0 ? -45 : 45,
    vx: 0,
    vy: 0,
    r: 15,
    angle: 0,
  })
  water(s)
  s.symbiosis = {
    mode: s.nucleus >= 0.5 && s.bond < 0.5 ? 'share' : 'keep',
    linked: s.bond > 0,
    oxygen: oxygenAt(s, partner),
    fuel: 0,
    intake: 0,
    transfer: 0,
    respiration: 0,
    returnRate: 0,
    dna: 0,
    replication: 0,
    copy: null,
    daughters: [],
  }
}

export function canSplit(s: Microbe) {
  const z = s.symbiosis
  return !!(
    z &&
    !s.complete &&
    !s.fission &&
    s.nucleus === 1 &&
    s.bond === 1 &&
    z.linked &&
    z.dna === 1 &&
    z.replication === 1 &&
    z.copy &&
    s.energy >= splitEnergy &&
    s.reserve >= splitCarbon
  )
}

// Orient both pairs along the same division axis. The first pole always
// inherits the original partner, even as the swimmer turns around.
function organelles(s: Microbe, progress: number, height: number): [Vec, Vec] {
  const p = s.player
  const centers = daughterCenters(s)
  const separation = smooth(s.fission / 0.82)
  const dx = (1 - separation) * 0.42 * p.r * smooth(progress)
  const point = (i: 0 | 1) => ({
    x:
      p.x +
      (centers[i].x - p.x) * separation +
      (i ? dx : -dx) * cos(p.angle) -
      height * sin(p.angle),
    y:
      p.y +
      (centers[i].y - p.y) * separation +
      (i ? dx : -dx) * sin(p.angle) +
      height * cos(p.angle),
  })
  return [point(0), point(1)]
}

export function nucleusCenters(s: Microbe): [Vec, Vec] {
  return organelles(s, s.symbiosis?.dna ?? 0, -17 * smooth((s.bond - 0.45) / 0.55))
}

function movePartner(s: Microbe) {
  const p = s.player,
    b = s.partner!,
    z = s.symbiosis!
  const dx = b.x - p.x,
    dy = b.y - p.y
  if (!z.linked && z.mode === 'share' && s.active && hypot(dx, dy) <= linkReach) z.linked = true
  if (!z.linked) {
    const phase = 0.62 * s.time
    const repel = (Math.max(0, 78 - hypot(dx, dy)) * 8) / Math.max(1, hypot(dx, dy))
    b.vx += (33 * cos(phase) - b.x * 0.06 + repel * dx - b.vx) * 4 * dt
    b.vy += (31 * sin(phase * 1.37) - b.y * 0.06 + repel * dy - b.vy) * 4 * dt
    b.x = Math.max(-365, Math.min(365, b.x + b.vx * dt))
    b.y = Math.max(-230, Math.min(230, b.y + b.vy * dt))
    const turn = atan2(b.vy, b.vx) - b.angle
    b.angle += atan2(sin(turn), cos(turn)) * 5 * dt
  } else {
    const inside = smooth((s.bond - 0.45) / 0.55)
    const bearing = atan2(dy, dx)
    const error = p.angle + Math.PI / 2 - bearing
    const a = bearing + atan2(sin(error), cos(error)) * 6 * dt
    const radius = p.r + 19 + 3 * sin(2 * s.time)
    const [first, second] = organelles(s, z.replication, 20)
    const x = first.x * inside + (p.x + radius * cos(a)) * (1 - inside)
    const y = first.y * inside + (p.y + radius * sin(a)) * (1 - inside)
    b.vx = (x - b.x) / dt
    b.vy = (y - b.y) / dt
    b.x = x
    b.y = y
    b.r = 15 - 3 * inside
    const turn = p.angle - b.angle
    b.angle += atan2(sin(turn), cos(turn)) * 6 * dt
    if (z.replication > 0) {
      const copy = (z.copy ??= { ...b })
      Object.assign(copy, second, {
        angle: b.angle,
        r: 4 + 8 * smooth(z.replication),
        vx: p.vx,
        vy: p.vy,
      })
    }
  }
  z.oxygen = oxygenAt(s, b)
}

function exchange(s: Microbe, share: boolean) {
  const z = s.symbiosis!
  // A linked partner can store carbon even in poor water. It only repays
  // energy when its own membrane is in an oxygenated patch.
  const carbon = z.linked && share ? Math.min(0.14 * dt, s.reserve, 1 - z.fuel) : 0
  z.transfer = carbon / dt
  s.reserve -= carbon
  z.fuel += carbon
  const oxidized = z.oxygen > 0 ? Math.min(z.fuel, dt * 0.12 * (0.65 + 0.35 * z.oxygen)) : 0
  z.fuel -= oxidized
  z.respiration = oxidized / dt
  const energy = Math.min(100 - s.energy, oxidized * 38)
  z.returnRate = energy / dt
  s.energy += energy
}

function build(s: Microbe, rate: number) {
  const z = s.symbiosis!
  const copying = s.nucleus === 1 && s.bond === 1
  // Focus speeds up formation of the two structures, not replication.
  const speed = copying ? 1 : rate
  if (z.mode === 'keep') {
    const seconds = copying ? 51 : 76
    // Neither structure can pass its first half without the other.
    const room = copying ? 1 - z.dna : Math.max(0, (s.bond >= 0.5 ? 1 : 0.5) - s.nucleus)
    const work = Math.min(room * seconds, dt * speed, s.reserve / 0.145, s.energy / 0.85)
    s.energy = Math.max(0, s.energy - work * 0.85)
    s.reserve = Math.max(0, s.reserve - work * 0.145)
    if (copying) z.dna = Math.min(1, z.dna + work / seconds)
    else s.nucleus += work / seconds
  } else if (z.linked) {
    const work = (speed * dt * z.respiration) / 0.12
    if (copying) {
      z.replication = Math.min(1, z.replication + work / 51)
      if (z.replication > 0 && !z.copy) z.copy = { ...s.partner!, r: 4 }
    } else if (s.bond < (s.nucleus >= 0.5 ? 1 : 0.5))
      s.bond = Math.min(s.nucleus >= 0.5 ? 1 : 0.5, s.bond + work / 74)
  }
  s.player.r = 52 + 4 * (s.nucleus + s.bond)
}

export function tickSymbiosis(s: Microbe, input: EarlyInput, rate: number) {
  const z = s.symbiosis!
  if (input.choice) z.mode = input.choice === 1 ? 'keep' : 'share'
  water(s)
  movePartner(s)
  // The host has a low-yield fallback. A depleted swimmer can always
  // reach a new cloud, eat and restart a paused build or association.
  if (s.energy < 26) respire(s, 26, 0.11)
  exchange(s, z.mode === 'share' && s.active)
  if (s.active) build(s, rate)
}

export function tickSplit(s: Microbe, input: EarlyInput) {
  const z = s.symbiosis!,
    p = s.player
  s.active = false
  s.target = null
  s.pulse = 0
  s.cooldown = Math.max(0, s.cooldown - dt)
  z.transfer = z.returnRate = z.respiration = 0
  // Make room for two distinct daughters even against a map boundary.
  p.vx = 3 * (Math.max(-260, Math.min(260, p.x)) - p.x)
  p.vy = 3 * (Math.max(-125, Math.min(125, p.y)) - p.y)
  p.x += p.vx * dt
  p.y += p.vy * dt
  s.fission = Math.min(1, s.fission + dt / 11)
  s.energy -= 0.5 * dt
  s.reserve -= 0.015 * dt
  water(s)
  movePartner(s)
  if (s.fission < 1) return
  p.vx = p.vy = 0
  z.daughters = daughterCenters(s).map((center, index) => ({
    ...center,
    angle: p.angle,
    r: 44,
    dna: 1,
    energy: s.energy * (index ? 0.44 : 0.56),
    reserve: s.reserve * (index ? 0.56 : 0.44),
    symbiont: index ? 'copy' : 'original',
  }))
  // Do not turn the last held feeding gesture into an accidental selection.
  if (input.feed && input.aim) z.releasePointer = true
}

// Match the rotated contours in the renderer, with a small margin for
// their animated membranes. The same predicate handles hover and click.
export function symbioticHit(s: Microbe, p: Vec): 1 | 2 | undefined {
  const z = s.symbiosis
  if (!z || s.complete) return
  const index = z.daughters.findIndex((d) => {
    const dx = p.x - d.x,
      dy = p.y - d.y
    const x = dx * cos(d.angle) + dy * sin(d.angle)
    const y = dy * cos(d.angle) - dx * sin(d.angle)
    return (x / (0.91 * s.player.r + 6)) ** 2 + (y / (0.69 * s.player.r + 6)) ** 2 <= 1
  })
  if (index !== -1) return index === 0 ? 1 : 2
}

export function selectSymbioticDaughter(s: Microbe, input: EarlyInput) {
  const z = s.symbiosis!
  if (!input.feed || !input.aim) delete z.releasePointer
  let selected = input.choice
  if (!selected && input.feed && input.aim && !z.releasePointer) {
    selected = symbioticHit(s, input.aim)
  }
  if (selected) {
    z.selected = selected
    s.complete = true
  }
}

export function symbiosisReadout(s: Microbe): Readout {
  const z = s.symbiosis!
  const info = (status: string, hint: string): Readout => ({
    status,
    hint,
    meters: [
      { name: 'Energía', value: s.energy, max: 100 },
      { name: 'Carbono', value: s.reserve, max: hostCapacity },
    ],
    progress: s.complete
      ? 1
      : 0.24 * (s.nucleus + s.bond) + 0.19 * (z.dna + z.replication) + 0.12 * s.fission,
  })
  if (s.complete)
    return info(
      'Hija ' + z.selected,
      z.selected === 1 ? 'Conserva al simbionte original.' : 'Conserva la copia del simbionte.',
    )
  if (z.daughters.length)
    return info('Elige una hija', 'Pulsa 1 para seguir al original o 2 para seguir a la copia.')
  if (s.fission) return info('División celular', 'Cada hija recibe ADN y un simbionte.')
  if (canSplit(s))
    return info('Lista para dividirse', 'Elige una posición y pulsa F para iniciar la división.')
  if (s.reserve < 0.25 || (z.replication === 1 && z.dna === 1 && s.reserve < splitCarbon))
    return info(
      'Recoge carbono',
      'Mantén E en una nube dorada. El carbono sostiene a las dos células.',
    )
  if (z.dna === 1 && z.replication === 1)
    return info('Recupera energía', 'Mantén E en una nube dorada hasta recuperar 20 de energía.')
  const keep = z.mode === 'keep'
  const integrated = s.bond === 1 && s.nucleus === 1
  const needHost = s.nucleus < 0.5 || (s.nucleus < 1 && s.bond >= 0.5) || (integrated && z.dna < 1)
  const needPartner =
    s.bond < 0.5 || (s.bond < 1 && s.nucleus >= 0.5) || (integrated && z.replication < 1)
  if (keep && !needHost)
    return info(
      'Comparte carbono',
      'Pulsa 2 para alimentar al asociado y avanza hacia una zona con oxígeno.',
    )
  if (!keep && !needPartner)
    return info('Guarda carbono', 'Pulsa 1 y mantén E para invertir en el hospedador.')
  if (keep)
    return info(
      integrated ? 'Copia el ADN' : 'Organiza el núcleo',
      'Mantén E para usar la reserva. Busca más carbono en las nubes doradas.',
    )
  if (!z.linked)
    return info('Enlaza al asociado', 'Mantén E junto al microbio azul para establecer el vínculo.')
  if (!z.oxygen)
    return info(
      'Busca oxígeno',
      'Lleva al asociado a una zona de O₂ y mantén E para obtener energía.',
    )
  return info(
    integrated ? 'Duplica el simbionte' : 'Integra al asociado',
    'Mantén E y sigue la zona con oxígeno. El asociado devuelve energía.',
  )
}

export function validSymbiosis(s: Microbe) {
  const z = s.symbiosis
  const within = (n: number, max = 1) => Number.isFinite(n) && n >= 0 && n <= max
  const swimmer = (b: Swimmer | null) =>
    !!b && Number.isFinite(b.x + b.y + b.angle + b.vx + b.vy + b.r) && b.r > 0
  return !!(
    s.stage === '1C' &&
    z &&
    (z.mode === 'keep' || z.mode === 'share') &&
    typeof z.linked === 'boolean' &&
    swimmer(s.partner) &&
    (z.linked || !s.bond) &&
    [s.nucleus, s.bond, s.fission, z.dna, z.replication, z.fuel, z.oxygen].every((n) =>
      within(n),
    ) &&
    within(s.reserve, hostCapacity) &&
    within(s.energy, 100) &&
    [z.transfer, z.respiration, z.returnRate, z.intake].every(
      (n) => Number.isFinite(n) && n >= 0,
    ) &&
    (!(z.dna || z.replication) || (s.nucleus === 1 && s.bond === 1)) &&
    (z.replication ? swimmer(z.copy) : z.copy === null) &&
    (!s.fission || (z.dna === 1 && z.replication === 1)) &&
    Array.isArray(s.fields) &&
    s.fields.length === 2 &&
    s.fields.every((f) => f && Number.isFinite(f.x + f.y + f.r) && f.r > 0 && within(f.level)) &&
    Array.isArray(s.food) &&
    s.food.length &&
    s.food.every(
      (f) =>
        f &&
        Number.isFinite(f.id + f.x + f.y + f.vx + f.vy + f.r) &&
        f.r > 0 &&
        f.remaining > 0 &&
        within(f.remaining),
    ) &&
    Array.isArray(z.daughters) &&
    z.daughters.length === (s.fission === 1 ? 2 : 0) &&
    z.daughters.every(
      (d, i) =>
        d &&
        d.dna === 1 &&
        d.symbiont === (i ? 'copy' : 'original') &&
        d.energy > 0 &&
        d.reserve > 0 &&
        d.r > 0 &&
        Number.isFinite(d.x + d.y + d.angle + d.r + d.reserve + d.energy),
    ) &&
    (s.complete
      ? s.fission === 1 && (z.selected === 1 || z.selected === 2)
      : z.selected === undefined)
  )
}
