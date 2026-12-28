import type { Mote, Origin } from './origin.ts'
import type { Readout } from './types.ts'

const { sin, cos, hypot, PI, min, max } = Math
const dt = 1 / 60
export const aggregates = 6
export const aggregateSize = 8
export const testDuration = 4

type Link = { a: number; b: number; life: number }
export type Assembly = {
  links: Link[]
  surge: number
  reversal: number
  test: number
  armed: boolean
  coast: number
  strain: number
  backflow: number
  target: number | null
}
export type Inheritance = { mint: number; amber: number; segments: number }

export function streamAxis(x: number, time: number) {
  return -121 + 32 * sin(x / 124 + time * 0.47)
}

function stream(x: number, y: number, time: number) {
  const d = (y - streamAxis(x, time)) / 124
  return max(0, 1 - d * d) ** 2
}

// Activate the new rules explicitly so that older stage replays still work.
export function enableAssembly(s: Origin) {
  if (s.stage !== '0A' || s.assembly) return
  s.assembly = {
    links: [],
    surge: stream(s.player.x, s.player.y, s.time),
    reversal: 0,
    test: s.complete ? testDuration : 0,
    coast: 0,
    strain: 0,
    backflow: 0,
    armed: s.complete,
    target: null,
  }
  // Old saves used alternating slots for the two colours. Keep the actual
  // molecules and their positions, compacting only unfinished chains.
  let slot = 0
  for (const p of s.motes) {
    if (p.phase === 'loose') p.slot = slot++
    if (!s.time && p.phase === 'free' && p.id % 4 === 0)
      p.y = streamAxis(p.x, 0) + 48 * sin(p.id * 15.27)
  }
  s.held = min(s.held / 1.6, 1)
}

export function validAssembly(s: Origin) {
  const a = s.assembly
  if (!a) return a === undefined
  if (
    !Array.isArray(s.motes) ||
    s.motes.length < aggregateSize * aggregates ||
    !Number.isInteger(s.bonds) ||
    s.bonds < 0 ||
    s.bonds > aggregates
  )
    return false
  const validId = (i: number) => Number.isInteger(i) && s.motes[i]?.id === i
  const bound = s.motes.filter((p) => p?.phase === 'bond').sort((p, q) => p.slot - q.slot)
  return (
    s.stage === '0A' &&
    Array.isArray(a.links) &&
    a.links.length <= s.motes.length / 2 &&
    a.links.every(
      (l) => l && validId(l.a) && validId(l.b) && l.a !== l.b && Number.isFinite(l.life),
    ) &&
    [a.coast, a.surge, a.strain, a.reversal, a.test, a.backflow, s.held].every(Number.isFinite) &&
    typeof a.armed === 'boolean' &&
    a.test >= 0 &&
    a.test <= testDuration &&
    (a.target === null || validId(a.target)) &&
    s.motes.every(
      (p, i) =>
        p?.id === i &&
        Number.isFinite(p.x + p.y + p.vx + p.vy) &&
        (p.kind === 'mint' || p.kind === 'amber') &&
        (p.phase === 'free' || p.phase === 'loose' || p.phase === 'bond'),
    ) &&
    bound.length === s.bonds * aggregateSize &&
    bound.every((p, i) => p.slot === i)
  )
}

export function inheritanceOf(s: Origin): Inheritance {
  if (s.inheritance) return s.inheritance
  let mint = 0,
    amber = 0
  for (const p of s.motes)
    if (p.phase === 'bond') {
      if (p.kind === 'mint') mint++
      else amber++
    }
  const minority = min(mint, amber)
  return { mint, amber, segments: minority >= 20 ? 8 : minority >= 12 ? 7 : 6 }
}

// A pair can form without the field. Differential flow stretches a contact
// until it breaks. The brief recoil prevents immediate reattachment.
function contacts(s: Origin, free: Mote[]) {
  const a = s.assembly!
  const occupied = new Set<number>()
  a.links = a.links.filter((l) => {
    const p = s.motes[l.a],
      q = s.motes[l.b]
    if (p.phase !== 'free' || q.phase !== 'free') return false
    const x = q.x - p.x,
      y = q.y - p.y,
      d = hypot(x, y)
    if (d > 42 || d < 0.01) return false
    l.life -= dt * (1 + 2.6 * stream(p.x, p.y, s.time))
    const broken = l.life <= 0 || d > 31
    const f = (broken ? -38 : (d - 15) * 34 * dt) / d
    p.vx += x * f
    p.vy += y * f
    q.vx -= x * f
    q.vy -= y * f
    occupied.add(p.id)
    occupied.add(q.id)
    return !broken
  })
  for (let i = 0; i < free.length; i++) {
    const p = free[i]
    if (occupied.has(p.id)) continue
    for (let j = i + 1; j < free.length; j++) {
      const q = free[j]
      const d2 = (p.x - q.x) ** 2 + (p.y - q.y) ** 2
      if (
        d2 > 24 ** 2 ||
        d2 < 11 ** 2 ||
        occupied.has(q.id) ||
        hypot(p.vx - q.vx, p.vy - q.vy) > 38
      )
        continue
      a.links.push({ a: p.id, b: q.id, life: p.kind === q.kind ? 1.6 : 3.3 })
      occupied.add(q.id)
      break
    }
  }
}

function transport(s: Origin, free: Mote[], range: number, canCollect: boolean) {
  const a = s.assembly!
  contacts(s, free)
  const center = s.player
  let aimed: Mote | undefined
  if (s.target && canCollect) {
    let best = 28
    for (const p of free) {
      const d = hypot(p.x - s.target.x, p.y - s.target.y)
      if (d < best) {
        aimed = p
        best = d
      }
    }
  }
  a.target = aimed?.id ?? null
  let nearest: Mote | undefined
  let best = Infinity
  for (const p of free) {
    const dx = center.x - p.x,
      dy = center.y - p.y
    const d = max(0.01, hypot(dx, dy))
    const surge = stream(p.x, p.y, s.time)
    const spin = 2.4 * p.id + 1.51 * s.time
    const current = (1 - 2 * a.reversal) * (4 + surge * 65)
    const flowX = current + (5 + surge * 18) * cos(spin)
    const flowY =
      (6 + surge * 29) * sin(spin * 1.34) + 0.25 * current * cos(p.x / 124 + s.time * 0.47)
    const pull = canCollect && s.active && d < range && (!aimed || aimed.kind === p.kind)
    // A boundary around the field keeps incoming molecules distinct from
    // the eight actual members of the developing aggregate.
    const dForce = (pull ? (s.pulse ? 1130 : 710) : 0) - max(0, 66 - d) * 88
    const tangent = pull ? 105 : 0
    const drag = pull ? 5.6 : 3.3
    p.vx += dt * (drag * (flowX - p.vx) + (dForce * dx + tangent * dy) / d)
    p.vy += dt * (drag * (flowY - p.vy) + (dForce * dy - tangent * dx) / d)
    p.x += p.vx * dt
    p.y += p.vy * dt
    // Water exits at one edge and reenters at the other carrying the
    // same molecules. The wider stream can deliver entire shoals.
    if (Math.abs(p.x) > 389) {
      p.x -= Math.sign(p.x) * 778
      continue
    }
    if (Math.abs(p.y) > 249) {
      p.vy *= -0.7
      p.y = Math.sign(p.y) * 249
    }
    const coasting = !s.active && a.coast > 0 && d < 65
    const score = d - (p === aimed ? 30 : 0)
    if (canCollect && (pull || coasting) && d < 70 && score < best) {
      nearest = p
      best = score
    }
  }
  return nearest
}

// Translate with the field, retaining each particle's own velocity. Spring
// forces and the local current deform the rings under stress.
function settle(s: Origin, p: Mote) {
  const a = s.assembly!
  const fixed = p.phase === 'bond'
  const index = fixed ? Math.floor(p.slot / aggregateSize) : s.bonds
  const orbit = (index * 2 * PI) / aggregates + 0.23 * s.time + 0.21 * sin(index + s.time)
  const fraction = fixed ? 1 : max(0, (s.held - 0.7) / 0.3)
  const radius = fraction * (35 + 7 * cos(index * 2.4 + s.time))
  const angle =
    (p.slot * 2 * PI) / aggregateSize - 0.7 * s.time + 0.24 * sin(p.id * 2.4 + s.time * 1.8)
  const size = fixed ? 8 + 1.6 * sin(2 * angle + s.time + index) : 19 - 11 * s.held
  const px = s.player.x + radius * cos(orbit) + size * cos(angle)
  const py = s.player.y + radius * sin(orbit) + size * sin(angle)
  const current = (1 - 2 * a.reversal) * (0.22 + 0.78 * a.surge)
  const vx = s.player.vx + current * (25 + 15 * sin(p.id + s.time))
  const vy = s.player.vy + current * 21 * cos(p.id + s.time)
  p.vx += dt * (118 * (px - p.x) + 16 * (vx - p.vx))
  p.vy += dt * (118 * (py - p.y) + 16 * (vy - p.vy))
  p.x += dt * p.vx
  p.y += dt * p.vy
}

// With the field switched off, the six groups drift independently. Each
// atom is held by two neighbours and a weak radial spring about its own
// group's centre. The view follows the sample, never the other way round.
function driftSample(s: Origin) {
  const a = s.assembly!
  const sample = s.motes.filter((p) => p.phase === 'bond').sort((p, q) => p.slot - q.slot)
  const centers = Array.from({ length: aggregates }, () => ({ x: 0, y: 0 }))
  for (const p of sample) {
    const c = centers[Math.floor(p.slot / aggregateSize)]
    c.x += p.x / aggregateSize
    c.y += p.y / aggregateSize
  }
  const flow = (1 - 2 * a.reversal) * (6 + 5 * a.surge)
  for (const p of sample) {
    const i = Math.floor(p.slot / aggregateSize)
    const c = centers[i]
    const dx = c.x - p.x,
      dy = c.y - p.y
    const radial = 85 * (1 - 8 / max(0.1, hypot(dx, dy)))
    let fx = radial * dx,
      fy = radial * dy
    for (const direction of [-1, 1]) {
      const q = sample[i * aggregateSize + ((p.slot + aggregateSize + direction) % aggregateSize)]
      const x = q.x - p.x,
        y = q.y - p.y
      const tension = 116 * (1 - 6.1 / max(0.1, hypot(x, y)))
      fx += tension * x
      fy += tension * y
    }
    for (const q of centers) {
      if (c === q) continue
      const x = c.x - q.x,
        y = c.y - q.y
      const d = max(0.1, hypot(x, y))
      const push = (34 * max(0, 24 - d)) / d
      fx += x * push
      fy += y * push
    }
    const vx = flow + 4 * cos(s.time + i) - dy * 0.52
    const vy = 4 * sin(s.time + i) + dx * 0.52
    p.vx += dt * (fx + 14 * (vx - p.vx))
    p.vy += dt * (fy + 14 * (vy - p.vy))
  }
  let cx = 0,
    cy = 0
  for (const p of sample) {
    p.x += p.vx * dt
    p.y += p.vy * dt
    cx += p.x / sample.length
    cy += p.y / sample.length
  }
  s.player.x = cx
  s.player.y = cy
  s.player.vx = s.player.vy = 0
}

export function assemble(s: Origin, free: Mote[], range: number) {
  const a = s.assembly!
  a.surge = stream(s.player.x, s.player.y, s.time)
  if (s.bonds === aggregates) {
    // A field still holding the samples together cannot demonstrate that
    // they survive the reversal independently.
    if (s.active) a.armed = true
    a.test = s.active || !a.armed ? 0 : min(testDuration, a.test + dt)
    a.reversal = min(1, a.test / 2)
    s.complete = a.test >= testDuration - 1e-9
    if (s.complete) a.test = testDuration
  }
  a.backflow += 2 * a.reversal * dt
  a.coast = s.active ? 1.55 : max(0, a.coast - dt)
  const loose = s.motes.filter((p) => p.phase === 'loose').sort((p, q) => p.slot - q.slot)
  const incoming = transport(s, free, range, s.bonds < aggregates && loose.length < aggregateSize)
  if (incoming && s.intake === 0) {
    incoming.phase = 'loose'
    incoming.slot = loose.length
    loose.push(incoming)
    a.links = a.links.filter((l) => l.a !== incoming.id && l.b !== incoming.id)
    // A loaded field gathers slowly in still water. Dive into the upper
    // current to replenish it, then retreat to let the loose bonds settle.
    const load = max(0, s.bonds - 1) / (aggregates - 2)
    s.intake = 1.54 - 0.47 * a.surge + load * (1.38 - 0.98 * a.surge)
  }
  if (loose.length === aggregateSize) {
    s.held = min(1, s.held + dt / (5.2 + (3.5 + s.bonds * 0.95) * a.surge))
    if (s.held >= 1) {
      for (const p of loose) {
        p.phase = 'bond'
        p.slot += s.bonds * aggregateSize
      }
      s.bonds++
      if (s.bonds === aggregates) a.armed = s.active
      s.held = 0
      a.strain = 0
    }
  } else if (loose.length) {
    // While the chain is incomplete it can lose an end. The field and
    // pulse reduce shear. An empty field never creates free progress.
    const erosion = a.coast > 0 ? (a.surge - 0.42) * 0.27 : 0.36 + 0.7 * a.surge
    a.strain = max(0, a.strain + (s.pulse ? -0.85 : erosion) * dt)
    if (a.strain >= 1) {
      const p = loose.pop()!
      p.phase = 'free'
      p.slot = -1
      p.vx += 96
      p.vy += 32 * sin(p.id)
      a.strain = 0
    }
  }
  if (a.test > 0) driftSample(s)
  else for (const p of s.motes) if (p.phase === 'loose' || p.phase === 'bond') settle(s, p)
}

function guidance(s: Origin, intake: number) {
  const a = s.assembly!
  const { mint, amber, segments } = inheritanceOf(s)
  if (s.complete) return `Heredas ${segments} tramos con ${mint} motas turquesa y ${amber} ámbar.`
  if (s.bonds === aggregates) {
    if (!a.armed) return 'Pulsa E y suéltala para probar los seis agregados.'
    return s.active
      ? 'Suelta E o el clic durante 4 s para probar los seis agregados.'
      : 'Deja el campo apagado mientras se invierte la corriente.'
  }
  if (intake === aggregateSize)
    return 'Ocho motas juntas. En el remanso de abajo se estabilizan antes.'
  if (a.strain > 0.55) return 'Usa Espacio o baja al remanso para evitar que se separen.'
  if (a.surge > 0.5) return 'Aquí llegan más motas. Mantén E y baja al remanso si se separan.'
  const minority = min(mint, amber)
  const next = minority < 12 ? 12 : 20
  const missing = [
    mint < next ? `${next - mint} turquesa` : '',
    amber < next ? `${next - amber} ámbar` : '',
  ]
    .filter(Boolean)
    .join(' y ')
  const reachable =
    max(0, next - mint) + max(0, next - amber) <= (aggregates - s.bonds) * aggregateSize
  if (s.bonds && minority < 20 && reachable)
    return `Busca ${missing} para heredar ${segments + 1} tramos. Mantén el clic sobre el color.`
  if (s.bonds >= 2 && intake < aggregateSize)
    return 'En la corriente superior captas más deprisa. Baja al remanso cuando tengas ocho motas.'
  return 'Mantén E o el clic cerca de ocho motas. Puedes mezclar ambos colores.'
}

export function assemblyReadout(s: Origin): Readout {
  const a = s.assembly!
  const intake = s.motes.filter((p) => p.phase === 'loose').length
  const full = s.bonds === aggregates
  return {
    meters: [
      { name: 'Agregados', value: s.bonds, max: aggregates },
      full
        ? { name: 'Sin campo · s', value: Math.floor(a.test * 10) / 10, max: testDuration }
        : { name: 'Motas juntas', value: intake, max: aggregateSize },
    ],
    status: full
      ? 'Cambio de corriente'
      : s.held
        ? 'Estabilizando · ' + Math.floor(s.held * 100) + ' %'
        : a.surge > 0.5
          ? 'Corriente rápida'
          : 'Remanso',
    hint: guidance(s, intake),
    progress: s.complete
      ? 1
      : (s.bonds + intake / 10 + s.held * 0.2 + (a.test / testDuration) * 0.5) / (aggregates + 0.5),
  }
}
