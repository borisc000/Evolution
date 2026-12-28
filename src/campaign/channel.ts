import { exchange, type Membrane } from './exchange.ts'
import { aggregates, deformVesicle, insideCount, sectors, steer, type Origin } from './origin.ts'
import { FIXED_DT as dt, type Vec } from '../sim/world.ts'
import type { EarlyInput, Readout } from './types.ts'

export type Sample = { t: number; inside: number; outside: number; inflow: number; outflow: number }
export type Record0B = {
  membrane: Membrane
  seconds: number
  final: number
  insideCount: number
  samples: Sample[]
  seed: number
}
export type Channel = {
  tidal?: boolean
  seed: number
  membrane?: Membrane
  time: number
  leg: number
  travel: number
  interval: number
  inside: number
  outside: number
  inflow: number
  outflow: number
  net: number
  samples: Sample[]
}
export function createChannel(seed: number): Channel {
  return {
    seed,
    tidal: true,
    interval: 0.5,
    time: 0,
    leg: 0,
    travel: -1,
    inside: 0,
    outside: 0,
    inflow: 0,
    outflow: 0,
    net: 0,
    samples: [],
  }
}

// Each arrival becomes the source of the next current. The goal sits in
// dilute water, a short swim beyond the end of the moving plume.
export const legs = [
  { name: 'Remanso', duration: 40, fill: 0.7, minimum: 0.2, spread: 85, end: 123, base: 0.12 },
  { name: 'Meandro', duration: 54, fill: 0.75, minimum: 0.27, spread: 74, end: 136, base: 0.075 },
  { name: 'Estrecho', duration: 68, fill: 0.8, minimum: 0.34, spread: 68, end: 149, base: 0.04 },
] as const
export const goalRadius = 44
const bank = 247
export function goal(ch: Channel): Vec {
  return { x: ch.leg === 1 ? -bank : bank, y: 0 }
}
// An in-progress crossing and its comparison must share the same course,
// including those saved before the additional bends were introduced.
export function driftDuration(ch: Channel) {
  return ch.tidal ? legs[ch.leg].duration : [22, 26, 32][ch.leg]
}
export function cloudPosition(ch: Channel, progress?: number): Vec {
  const config = legs[ch.leg]
  const u = Math.min(1, Math.max(0, progress ?? ch.travel / driftDuration(ch)))
  const side = goal(ch).x / bank
  const turn = (ch.seed % 2 ? -1 : 1) * side
  const angle = Math.PI * u
  if (ch.tidal) {
    // Alternate between a broad bend and a tighter counter-current. The
    // channel can be crossed directly whenever enough reserve survives.
    const cycles = 2 + ch.leg
    const sweep = angle * cycles
    const envelope = Math.sin(angle)
    const eddy = envelope * Math.sin(2 * sweep)
    return {
      x: side * (u * (2 * bank - config.end) - bank + 56 * eddy),
      y: turn * (138 * Math.sin(sweep) - 47 * envelope * Math.cos(3 * sweep)),
    }
  }
  const bend =
    ch.leg === 0
      ? 133 * Math.sin(angle)
      : ch.leg === 1
        ? 108 * Math.sin(2 * angle)
        : 143 * Math.sin(angle) * Math.cos(2 * angle)
  return { x: side * (u * (2 * bank - config.end) - bank), y: turn * bend }
}

export function outsideAt(ch: Channel, p: Vec) {
  const { x, y } = cloudPosition(ch)
  const { base, spread } = legs[ch.leg]
  const distance2 = (x - p.x) ** 2 + (y - p.y) ** 2
  return base + (0.96 - base) * Math.exp(-distance2 / (2 * spread ** 2))
}

function sample(ch: Channel, force = false) {
  const { time: t, inside, outside, inflow, outflow, samples } = ch
  const last = samples.at(-1)
  if (last && (t === last.t || (!force && t - last.t < ch.interval - 1e-8))) return
  // Bound saves even for very long observations. Preserve the time origin.
  if (samples.length >= 1024) {
    ch.samples = samples.filter((_, i) => i % 2 === 0)
    ch.interval *= 2
  }
  ch.samples.push({ t, inside, outside, inflow, outflow })
}

function diffuse(s: Origin, seconds: number) {
  const ch = s.channel!
  ch.outside = outsideAt(ch, s.player)
  Object.assign(
    ch,
    exchange(
      ch.inside,
      ch.outside,
      ch.membrane!,
      s.active,
      s.bonus === 'focus',
      s.pulse > 0,
      seconds,
    ),
  )
}

export function startChannel(s: Origin, membrane: Membrane) {
  const ch = s.channel!
  ch.membrane = membrane
  if (!s.aperture) deformVesicle(s)
  s.target = null
  s.active = false
  s.intake = s.cooldown = s.pulse = 0
  Object.assign(s.player, cloudPosition(ch), { vx: 0, vy: 0 })
  s.aperture!.previous = { x: s.player.x, y: s.player.y }
  deformVesicle(s)
  // The initial endowment rewards protecting the large, impermeant groups.
  // It also credits nutrients collected before upgrading from the old stage.
  ch.inside = Math.min(0.65, 0.09 + insideCount(s) * 0.025 + s.nutrients * 0.04)
  diffuse(s, 0)
  sample(ch)
}

export function tickChannel(s: Origin, input: EarlyInput) {
  const ch = s.channel!
  if (s.complete || !ch.membrane) return
  const leg = legs[ch.leg]
  s.time += dt
  ch.time += dt
  steer(s, input)
  deformVesicle(s)
  if (ch.travel >= 0) ch.travel += dt
  diffuse(s, dt)
  // Diffusion continues at rest, while departure and landing require play.
  if (ch.travel < 0) {
    if (s.active && ch.inside >= leg.fill) ch.travel = 0
  } else if (
    ch.inside >= leg.minimum &&
    insideCount(s) > 0 &&
    Math.hypot(s.player.x - goal(ch).x, s.player.y) <= goalRadius &&
    (input.feed || input.x || input.y)
  ) {
    if (ch.leg === legs.length - 1) s.complete = true
    else {
      ch.leg++
      ch.travel = -1
      diffuse(s, 0)
    }
  }
  sample(ch, s.complete)
}

export function record(s: Origin): Record0B {
  const ch = s.channel!
  return {
    membrane: ch.membrane!,
    seconds: ch.time,
    final: ch.inside,
    insideCount: insideCount(s),
    samples: ch.samples,
    seed: ch.seed,
  }
}

export const percent = (n: number) => Math.floor(100 * n + 1e-7) + ' %'
export function channelReadout(s: Origin): Readout {
  const ch = s.channel!
  if (!ch.membrane) {
    const loose = insideCount(s) < aggregates
    return {
      meters: [
        { name: 'Membrana', value: s.lipids, max: sectors },
        { name: 'Agregados dentro', value: insideCount(s), max: aggregates },
      ],
      status: loose ? 'Agregado fuera' : 'Membrana abierta',
      hint: loose
        ? 'Mantén el clic sobre el grupo violeta para recuperarlo. Sigue captando lípidos turquesa.'
        : 'Orienta la abertura con WASD y mantén E cerca de los lípidos turquesa. Espacio evita fugas.',
      progress: (0.25 * (s.lipids - 6)) / 14,
    }
  }
  const leg = legs[ch.leg],
    load = ch.travel < 0
  const close = Math.hypot(s.player.x - goal(ch).x, s.player.y) < 110
  const need = ch.inside < leg.minimum
  let hint: string
  if (load && ch.outside <= leg.fill)
    hint =
      'Acércate al centro de la nube y mantén E. Aquí el medio no alcanza el ' +
      percent(leg.fill) +
      '.'
  else if (load)
    hint = 'Mantén E en la nube ámbar hasta alcanzar el ' + percent(leg.fill) + ' de reserva.'
  else if (need)
    hint =
      'Vuelve a la nube ámbar y mantén E. Necesitas un ' + percent(leg.minimum) + ' para llegar.'
  else if (close)
    hint =
      'Entra en el círculo con al menos un ' + percent(leg.minimum) + '. Espacio reduce la pérdida.'
  else if (ch.travel >= driftDuration(ch) - 0.1)
    hint = 'Cruza hasta el círculo. Suelta E y pulsa Espacio para conservar la reserva.'
  else if (ch.outside < ch.inside - 0.07)
    hint = 'Pierdes soluto. Suelta E y pulsa Espacio o vuelve a la nube ámbar.'
  else if (ch.leg === 0 && ch.travel < 9)
    hint = 'Sigue la nube o toma el atajo al círculo. Pulsa V para ver el intercambio.'
  else hint = 'Sigue la nube o toma el atajo al círculo. Usa Espacio al cruzar agua pobre.'
  const distance = Math.abs(s.player.x - goal(ch).x)
  return {
    meters: [
      { name: 'Reserva interior', value: 100 * ch.inside, max: 100 },
      { name: 'Medio exterior', value: 100 * ch.outside, max: 100 },
    ],
    status: leg.name + ' · ' + (ch.leg + 1) + ' / ' + legs.length,
    hint,
    progress: s.complete
      ? 1
      : 0.25 +
        0.25 *
          (ch.leg +
            (load
              ? 0.16 * Math.min(1, ch.inside / leg.fill)
              : 0.16 + 0.84 * Math.max(0, 1 - distance / (2 * bank)))),
  }
}

function validSamples(samples: Sample[]) {
  return (
    Array.isArray(samples) &&
    samples.length <= 1024 &&
    samples.every((s) => [s.t, s.inside, s.outside, s.inflow, s.outflow].every(Number.isFinite))
  )
}
export function validChannel(ch: Channel) {
  return (
    [
      ch.seed,
      ch.time,
      ch.travel,
      ch.inside,
      ch.outside,
      ch.net,
      ch.inflow,
      ch.outflow,
      ch.interval,
    ].every(Number.isFinite) &&
    ch.inside >= 0 &&
    ch.inside <= 1 &&
    ch.interval > 0 &&
    Number.isInteger(ch.leg) &&
    !!legs[ch.leg] &&
    (ch.tidal === undefined || typeof ch.tidal === 'boolean') &&
    (ch.membrane === undefined || ch.membrane === 'rapid' || ch.membrane === 'retentive') &&
    validSamples(ch.samples)
  )
}
export function validRecord(r: Record0B) {
  return (
    [r.seed, r.final, r.insideCount, r.seconds].every(Number.isFinite) &&
    (r.membrane === 'rapid' || r.membrane === 'retentive') &&
    validSamples(r.samples)
  )
}
