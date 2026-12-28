import type { Vec } from '../sim/world.ts'
import type { EarlyInput, EarlyState, OriginId, Readout } from './types.ts'

const dt = 1 / 60
const tau = 2 * Math.PI
const { cos, sin, hypot } = Math
export const aggregates = 6
export const partsPerColor = 4
export const aggregateSize = partsPerColor * 2
export const sectors = 20
export const cargo = 10
const initialSectors = 6
const leakThreshold = 2.5
export const stabilization = 1.6
export const retention = 3
export const pulseDuration = 1.4
export const pulseCooldown = 4

type Moving = Vec & { vx: number; vy: number }
export type Mote = Moving & {
  id: number
  kind: 'mint' | 'amber'
  phase: 'free' | 'loose' | 'bond' | 'wall' | 'store'
  slot: number
}

export type Origin = EarlyState & {
  stage: OriginId
  player: Moving
  motes: Mote[]
  bonds: number
  lipids: number
  nutrients: number
  active: boolean
  flow: number
  target: Vec | null
  cooldown: number
  pulse: number
  intake: number
  leak: number
  held: number
  wall: { r: number; v: number }[]
}

function clamp(x: number, limit: number) {
  return Math.max(-limit, Math.min(limit, x))
}

export function createOrigin(stage: OriginId, seed: number, previous?: Origin): Origin {
  const proto = stage === '0B'
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const player = {
    x: clamp(previous?.player.x ?? 0, 273),
    y: clamp(previous?.player.y ?? 0, 146),
    vx: 0,
    vy: 0,
  }
  const motes: Mote[] = []
  const add = (x: number, y: number, kind: Mote['kind'], phase: Mote['phase'], slot = -1) => {
    motes.push({ id: motes.length, x, y, vx: 0, vy: 0, kind, phase, slot })
  }

  const s: Origin = {
    stage,
    player,
    motes,
    time: 0,
    complete: false,
    route: null,
    active: false,
    flow: 0,
    target: null,
    cooldown: 0,
    pulse: 0,
    intake: 0,
    held: 0,
    leak: 0,
    bonds: proto ? aggregates : 0,
    lipids: proto ? initialSectors : 0,
    nutrients: 0,
    wall: proto
      ? Array.from({ length: sectors * 3 }, (_, i) => ({
          r: 59 + 4 * sin((i * tau) / 20) + 2 * cos((i * tau) / 30),
          v: 0,
        }))
      : [],
  }
  if (proto) {
    // The products of 0A become the interior of the vesicle. Six short
    // membrane segments are already attached when the new view opens.
    const products = previous?.motes.filter((p) => p.phase === 'bond') ?? []
    for (let slot = 0; slot < aggregates * aggregateSize; ++slot) {
      const p = products.find((p) => p.slot === slot)
      add(
        player.x + (p && previous ? p.x - previous.player.x : 0),
        player.y + (p && previous ? p.y - previous.player.y : 0),
        slot % 2 ? 'amber' : 'mint',
        'bond',
        slot,
      )
    }
    for (let i = 0; i < s.lipids; i++) add(player.x, player.y, 'mint', 'wall', i)
    for (const p of motes) if (p.phase === 'wall' || !products.length) follow(s, p, 1)
  }

  // Mixed shoals guarantee a local starting opportunity. The outer clouds
  // have opposite biases, so each recipe is easier if the player moves.
  const shoals = [
    [-75, 47],
    [73, -41],
    [-305, -167],
    [-152, -125],
    [51, -185],
    [246, -141],
    [319, -11],
    [245, 157],
    [35, 175],
    [-178, 158],
    [-324, 80],
    [-284, -39],
    [166, 39],
    [-72, -189],
  ]
  for (let i = 0; i < shoals.length; ++i) {
    const [cx, cy] = shoals[i]
    const count = proto ? (i < 2 || i === 12 ? 4 : 6) : 9
    for (let j = 0; j < count; ++j) {
      const angle = (tau * j) / count + rand() * 0.38
      const r = 15 + rand() * 47
      const mint = i < 2 ? (i + j) % 2 === 0 : i % 2 ? j > 1 : j <= 1
      let x = cx + r * cos(angle),
        y = cy + r * sin(angle)
      if (hypot(x - player.x, y - player.y) < 78) {
        const a = Math.atan2(y - player.y, x - player.x)
        x = player.x + 78 * cos(a)
        y = player.y + 78 * sin(a)
      }
      add(clamp(x, 383), clamp(y, 243), mint ? 'mint' : 'amber', 'free')
    }
  }
  return s
}

export function originFocus(s: Origin): Vec {
  return { x: s.player.x, y: s.player.y }
}

export function reach(s: Origin) {
  const proto = s.stage === '0B'
  const range = (proto ? 130 : 118) + (proto ? 42 : 73) * Math.min(1, s.pulse * 4)
  return !proto && s.active && s.bonus === 'focus' ? range * 1.25 : range
}

export function pulseSpan(s: Origin) {
  return s.bonus === 'mobility' ? 2 * pulseDuration : pulseDuration
}

export function intakeInterval(s: Origin) {
  if (s.stage === '0A') return 0.45
  return s.bonus === 'focus' ? 1.05 * 0.7 : 1.05
}

export function loose(s: Origin) {
  let mint = 0,
    amber = 0
  for (const p of s.motes) {
    if (p.phase === 'loose') {
      if (p.kind === 'mint') mint++
      else amber++
    }
  }
  return { mint, amber }
}

function steer(s: Origin, input: EarlyInput) {
  const p = s.player
  s.active = input.feed
  if (s.active) s.flow += dt * 0.36
  s.target = input.feed && input.aim ? { x: input.aim.x, y: input.aim.y } : null
  const dx = s.target ? s.target.x - p.x : input.x
  const dy = s.target ? s.target.y - p.y : input.y
  const speed = s.stage === '0A' ? 157 : 129
  const k = speed / Math.max(hypot(dx, dy), s.target ? 28 : 1)
  p.vx += (dx * k - p.vx) * 7.5 * dt
  p.vy += (dy * k - p.vy) * 7.5 * dt
  p.x = clamp(p.x + p.vx * dt, s.stage === '0A' ? 341 : 317)
  p.y = clamp(p.y + p.vy * dt, s.stage === '0A' ? 207 : 183)
  // Remove floating-point residue on the last tick of a 2.8 s pulse.
  s.pulse = s.pulse <= dt + 1e-10 ? 0 : s.pulse - dt
  s.cooldown = Math.max(0, s.cooldown - dt)
  s.intake = Math.max(0, s.intake - dt)
  if (input.dash && !s.cooldown) {
    s.pulse = pulseSpan(s)
    s.cooldown = pulseCooldown
  }
}

// A short-range repulsion avoids collapse, a longer attraction creates
// mixed clusters. Both neighbours receive equal and opposite impulses.
function interact(free: Mote[]) {
  for (let i = 0; i < free.length; ++i) {
    const a = free[i]
    for (let j = i + 1; j < free.length; ++j) {
      const b = free[j]
      const x = b.x - a.x,
        y = b.y - a.y
      const d2 = x * x + y * y
      if (d2 > 52 * 52 || !d2) continue
      const d = Math.sqrt(d2)
      const strength = a.kind === b.kind ? -5 : 21
      const f = d < 17 ? (d - 17) * 15 : strength * (1 - Math.abs(d - 34.5) / 17.5)
      const scale = (f * dt) / d
      a.vx += x * scale
      a.vy += y * scale
      b.vx -= x * scale
      b.vy -= y * scale
    }
  }
}

export function wanted(s: Origin) {
  if (s.stage === '0B') return { mint: s.lipids < sectors, amber: s.nutrients < cargo }
  const counts = loose(s)
  return { mint: counts.mint < partsPerColor, amber: counts.amber < partsPerColor }
}

function drift(s: Origin) {
  const free = s.motes.filter((p) => p.phase === 'free')
  interact(free)
  const needs = wanted(s)
  const range = reach(s)
  let nearest: Mote | undefined
  let best = Infinity
  for (const p of free) {
    const dx = s.player.x - p.x,
      dy = s.player.y - p.y
    const d = Math.max(0.01, hypot(dx, dy))
    const pull = s.active && needs[p.kind] && d < range
    const surface = s.stage === '0A' ? 65 : d < 105 ? wallAt(s, Math.atan2(-dy, -dx)) + 5 : 0
    // Free molecules circulate on the outer edge until taken in.
    if (d < surface) {
      const push = (surface - d) / d
      p.x -= dx * push
      p.y -= dy * push
    }
    const spin = s.time * 1.03 + p.id * 2.4
    const currentX = 9 * sin(s.time * 0.39 + p.y / 94) + 13 * cos(spin)
    const currentY = 9 * cos(s.time * 0.4 - p.x / 94) + 13 * sin(1.23 * spin)
    const force = pull ? (s.pulse ? 990 : 590) / d : 0
    const damping = pull ? 5.6 : 2.2
    p.vx += (currentX + force * (dx + dy * 0.22) - p.vx * damping) * dt
    p.vy += (currentY + force * (dy - dx * 0.22) - p.vy * damping) * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (Math.abs(p.x) > 387) p.vx *= -0.7
    if (Math.abs(p.y) > 251) p.vy *= -0.7
    p.x = clamp(p.x, 387)
    p.y = clamp(p.y, 251)
    if (pull && d < best && d < surface + 4) {
      nearest = p
      best = d
    }
  }
  if (!nearest || s.intake > 0) return
  s.intake = intakeInterval(s)
  if (s.stage === '0A') {
    nearest.slot = loose(s)[nearest.kind] * 2 + Number(nearest.kind === 'amber')
    nearest.phase = 'loose'
  } else if (nearest.kind === 'mint') {
    nearest.slot = s.lipids++
    nearest.phase = 'wall'
  } else {
    nearest.slot = s.nutrients++
    nearest.phase = 'store'
  }
}

function bind(s: Origin) {
  const counts = loose(s)
  if (s.active && counts.amber === partsPerColor && counts.mint === partsPerColor) {
    s.held += dt
    if (s.held >= stabilization) {
      for (const p of s.motes) {
        if (p.phase !== 'loose') continue
        p.phase = 'bond'
        p.slot += s.bonds * aggregateSize
      }
      s.bonds++
      s.held = 0
      s.complete = s.bonds === aggregates
    }
  }
}

// Pairs of sectors grow from the back, closing the remaining gap at +X.
export function sectorAngle(slot: number) {
  const offset = ((Math.floor(slot / 2) + 0.5) * tau) / sectors
  return Math.PI + (slot % 2 ? offset : -offset)
}

export function wallAt(s: Origin, angle: number) {
  const u = (((angle % tau) / tau + 1) % 1) * s.wall.length
  const i = Math.floor(u)
  const a = s.wall[i],
    b = s.wall[(i + 1) % s.wall.length]
  return a.r + (b.r - a.r) * (u - i)
}

function envelope(s: Origin) {
  const nodes = s.wall
  const radius = 55 + s.lipids * 0.69
  const nearby = s.motes.filter(
    (p) => p.phase === 'free' && hypot(p.x - s.player.x, p.y - s.player.y) < 123,
  )
  for (let i = 0; i < nodes.length; ++i) {
    const a = (i * tau) / nodes.length
    const n = nodes[i]
    const neighbors =
      nodes[(i + nodes.length - 1) % nodes.length].r + nodes[(i + 1) % nodes.length].r
    const wave = 6 * sin(a * 3 - s.time * 1.52) + 4 * cos(a * 2 + s.time * 1.93)
    const drag = -0.051 * (s.player.vx * cos(a) + s.player.vy * sin(a))
    // A smooth density kernel lets a few nearby particles pull the wall
    // outwards. Crowded regions press back on the same elastic nodes.
    const x = s.player.x + n.r * cos(a),
      y = s.player.y + n.r * sin(a)
    let density = 0
    for (const p of nearby) {
      const d2 = (x - p.x) ** 2 + (y - p.y) ** 2
      if (d2 < 34 ** 2) density += (1 - d2 / 34 ** 2) ** 2
    }
    const reaction = clamp(7 * density * (1 - density / 3), 6)
    // A longer pulse keeps the seal in place without squeezing it harder.
    const pressure = radius + wave + drag + reaction - 4 * Math.min(s.pulse, pulseDuration) - n.r
    n.v += (62 * pressure + 118 * (neighbors - 2 * n.r) - 11 * n.v) * dt
  }
  for (const n of nodes) n.r += n.v * dt
  if (s.lipids === sectors) s.leak = 0
  if (s.lipids < sectors && s.nutrients > 0 && !s.pulse) {
    s.leak += (1 - (0.78 * s.lipids) / sectors) * dt
    if (s.leak >= leakThreshold) {
      const lost = s.motes.find((p) => p.phase === 'store' && p.slot === s.nutrients - 1)!
      lost.phase = 'free'
      lost.slot = -1
      lost.x = clamp(s.player.x + wallAt(s, 0) + 4, 387)
      lost.y = s.player.y
      lost.vx = 114
      lost.vy = 24 * sin(s.time)
      s.nutrients--
      s.leak = 0
    }
  }
  if (s.lipids === sectors && s.nutrients === cargo && s.active) {
    s.held += dt
    s.complete = s.held >= retention
  }
}

function follow(s: Origin, p: Mote, rate: number) {
  let x = s.player.x,
    y = s.player.y
  if (p.phase === 'wall') {
    const a = sectorAngle(p.slot)
    x += wallAt(s, a) * cos(a)
    y += wallAt(s, a) * sin(a)
  } else if (p.phase === 'store') {
    const a = p.slot * 2.4 - s.time * 0.49
    const escape = p.slot === s.nutrients - 1 ? Math.max(0, 1 - (leakThreshold - s.leak) / 0.65) : 0
    const r = wallAt(s, a) * 0.72
    x += (1 - escape) * r * cos(a) + escape * wallAt(s, 0)
    y += (1 - escape) * r * sin(a)
  } else {
    const proto = s.stage === '0B'
    const fixed = p.phase === 'bond'
    const group = fixed ? Math.floor(p.slot / aggregateSize) : s.bonds
    const orbit = (group * tau) / aggregates + s.time * 0.32
    const forming = fixed ? 1 : Math.max(0, (s.held / stabilization - 0.6) / 0.4)
    const r = proto ? 22 + 7 * cos(orbit * 2 + s.time * 0.52) : forming * 44
    const phase = -0.53 * s.time
    const a = (p.slot * tau) / aggregateSize + phase + (1 - forming) * 2.13 * sin(s.time)
    const size = proto ? 7 + 2.8 * sin(2 * a + orbit) : fixed ? 10 : 18 - s.held * 5
    x += r * cos(orbit) + size * cos(a)
    y += r * sin(orbit) + size * sin(a)
  }
  p.x += rate * (x - p.x)
  p.y += rate * (y - p.y)
}

export function tickOrigin(s: Origin, input: EarlyInput) {
  if (s.complete) return
  s.time += dt
  steer(s, input)
  drift(s)
  if (s.stage === '0A') bind(s)
  else envelope(s)
  for (const p of s.motes) if (p.phase !== 'free') follow(s, p, 0.23)
}

export function originReadout(s: Origin): Readout {
  if (s.stage === '0A') {
    const { mint, amber } = loose(s)
    const full = mint + amber === aggregateSize
    return {
      meters: [
        { name: 'Turquesa', value: s.complete ? partsPerColor : mint, max: partsPerColor },
        { name: 'Ámbar', value: s.complete ? partsPerColor : amber, max: partsPerColor },
      ],
      status: 'Agregados ' + s.bonds + '/' + aggregates,
      hint: s.complete
        ? 'Los agregados ya son estables.'
        : full
          ? 'Mantén E para fijar los enlaces.'
          : mint === partsPerColor
            ? 'Acércate al ámbar y mantén E.'
            : amber === partsPerColor
              ? 'Acércate al turquesa y mantén E.'
              : 'Mantén E cerca de partículas de ambos colores.',
      progress:
        (s.bonds + ((mint + amber) * 0.8) / aggregateSize + (0.2 * s.held) / stabilization) /
        aggregates,
    }
  }
  const closed = s.lipids === sectors
  const full = s.nutrients === cargo
  return {
    meters: [
      { name: 'Membrana', value: s.lipids, max: sectors },
      { name: 'Reserva', value: s.nutrients, max: cargo },
    ],
    status: !closed
      ? 'Membrana abierta'
      : !full
        ? 'Membrana cerrada'
        : 'Retención ' + Math.min(retention, Math.floor(s.held)) + '/' + retention + ' s',
    hint: s.complete
      ? 'La vesícula retiene su reserva.'
      : !closed
        ? 'Mantén E cerca de los lípidos turquesa para cerrar la membrana.'
        : !full
          ? 'Mantén E para atraer nutrientes ámbar.'
          : 'Mantén E tres segundos para conservar la reserva.',
    progress: Math.min(
      1,
      (s.lipids - initialSectors + s.nutrients + s.held) /
        (sectors - initialSectors + cargo + retention),
    ),
  }
}
