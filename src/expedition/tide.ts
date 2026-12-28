import { FIXED_DT as dt, type Input, type Vec } from '../sim/world.ts'

export type Coast = 'estuary' | 'storm'
export const coasts = {
  estuary: { name: 'Estuario', period: 30, speed: 146, uptake: 0.2 },
  storm: { name: 'Mar abierto', period: 22, speed: 165, uptake: 0.24 },
}
export const cycles = 3
export const sampleTime = 2
export const reach = 108
export const tolerance = 0.1
export type Tide = ReturnType<typeof startTide>

// No Journey, World or save key. Each attempt owns its clock, control state,
// measurements and swimmer. Amounts are dimensionless relative to t=0.
export function startTide(coast: Coast = 'estuary') {
  return {
    stage: 'expedition' as const,
    coast,
    frame: 0,
    time: 0,
    remainder: 0,
    player: { x: 0, y: 0, vx: 0, vy: 0, angle: -0.36, turn: 0 },
    amount: 1,
    volume: 1,
    outside: 1,
    flow: 0,
    intake: 0,
    outflow: 0,
    integrity: 1,
    stable: 0,
    valve: 0,
    releases: 0,
    samples: Array<number>(cycles * 2).fill(0),
    trace: [1],
    result: 'playing' as 'playing' | 'lost' | 'won' | 'incomplete',
  }
}
export function duration(s: Tide) {
  return cycles * coasts[s.coast].period
}
export function phase(s: Tide) {
  const span = coasts[s.coast].period / 2
  const index = Math.min(cycles * 2 - 1, Math.floor(s.time / span))
  return {
    index,
    cycle: Math.floor(index / 2),
    rising: index % 2 === 0,
    elapsed: s.time - index * span,
    remaining: (index + 1) * span - s.time,
  }
}
const { sin, cos, abs, min, max, PI } = Math
const clamp = (n: number, low = 0, high = 1) => max(low, min(high, n))
export function front(s: Tide) {
  const { index, cycle, rising, elapsed } = phase(s)
  const direction = cycle === 1 ? -1 : 1
  const height = 0.44 + cycle * 0.09 + (s.coast === 'storm' ? 0.13 : 0)
  const speed = s.coast === 'storm' ? 232 : 167
  // At the very first crest the disturbance is already visible at left.
  // Subsequent waves start outside every navigable point.
  const center =
    index === 0
      ? -287 + speed * max(0, elapsed - 1.6)
      : -536 + speed * elapsed - 820 * max(0, 1 - elapsed / 0.9) ** 3
  return { direction, height, rising, center }
}
export function edgeAt(wave: ReturnType<typeof front>, y: number, t: number) {
  return wave.direction * (wave.center + 40 * sin(y / 86 - t * 1.6) + 13 * cos(y / 41 + t * 2.1))
}
export function waterAt(s: Tide, p: Vec) {
  const wave = front(s)
  const f = clamp(0.5 + (wave.direction * (edgeAt(wave, p.y, s.time) - p.x)) / 185)
  const swept = f * f * (3 - 2 * f)
  return 1 + wave.height * (wave.rising ? swept : 1 - swept)
}

// Follow the same advected resource throughout each run. Its direction
// reverses on the far side so camping on the first patch will not suffice.
export function patch(s: Tide) {
  const t = (s.time * PI) / coasts[s.coast].period
  const storm = s.coast === 'storm'
  return {
    x: (storm ? -274 : 256) * cos(t + 0.22) + 36 * sin(4 * t),
    y: -155 * cos(2 * t - 0.51) + (storm ? 57 : 31) * sin(5 * t),
  }
}
export function nearby(s: Tide) {
  const a = patch(s)
  return Math.hypot(s.player.x - a.x, s.player.y - a.y) <= reach
}
export function canRelease(s: Tide) {
  return !s.valve && s.volume > 1.035 && s.amount > s.outside + 0.04
}
export function stable(s: Tide) {
  return abs(s.volume - 1) <= tolerance && abs(s.amount / s.volume - s.outside) <= tolerance
}
export function countSamples(s: Tide) {
  return s.samples.filter((t) => t >= sampleTime).length
}

function swim(s: Tide, input: Input) {
  const p = s.player
  let { x, y } = input
  if (!x && !y && input.aim) {
    x = (input.aim.x - p.x) / 32
    y = (input.aim.y - p.y) / 32
  }
  const mag = Math.hypot(x, y)
  const v = coasts[s.coast].speed / max(1, mag)
  const diff = mag > 0.03 ? Math.atan2(y, x) - p.angle : 0
  p.turn = clamp(2 * Math.atan2(sin(diff), cos(diff)), -1, 1)
  p.angle += p.turn * 4.8 * dt
  const wave = front(s)
  const crest = (p.x - edgeAt(wave, p.y, s.time)) / 109
  const current = wave.direction * (s.coast === 'storm' ? 92 : 50) * Math.exp(-crest * crest)
  p.vx += (v * x + current - p.vx) * 7 * dt
  p.vy += (v * y + 0.35 * current * cos(p.x / 92) - p.vy) * 7 * dt
  p.x = clamp(p.x + p.vx * dt, -348, 348)
  p.y = clamp(p.y + p.vy * dt, -232, 232)
}

function tick(s: Tide, input: Input, open: boolean) {
  const { index, rising } = phase(s)
  swim(s, input)
  s.outside = waterAt(s, s.player)
  if (open && canRelease(s)) {
    s.valve = 1.65
    s.releases++
  }
  // Uptake responds to external osmolarity. A pulse opens a channel that
  // releases only the compatible solute accumulated above the basal pool.
  s.intake =
    s.valve === 0 && input.feed && nearby(s)
      ? min(coasts[s.coast].uptake, max(0, s.outside - s.amount) / dt)
      : 0
  s.outflow = s.valve > 0 ? min(0.55, max(0, s.amount - s.outside) / dt) : 0
  s.amount += (s.intake - s.outflow) * dt
  s.valve = max(0, s.valve - dt)
  // Water moves toward the higher effective concentration. The amount of
  // internal solute changes only through the two transport terms above.
  s.flow = 0.65 * (s.amount / s.volume - s.outside)
  s.volume += s.flow * dt
  const stress = max(0, abs(s.volume - 1) - 0.2)
  s.integrity = clamp(s.integrity - dt * 0.77 * stress + (stable(s) ? dt * 0.026 : 0))
  // Sample the actual saline and dilute plateaus, never the grace period
  // before the front arrives, even when swimming against its direction.
  const exposed = rising ? s.outside >= 1 + front(s).height - 0.005 : s.outside <= 1.005
  if (exposed && stable(s)) {
    s.stable += dt
    s.samples[index] =
      s.samples[index] + dt >= sampleTime - 1e-10 ? sampleTime : s.samples[index] + dt
  } else if (s.samples[index] < sampleTime) s.samples[index] = 0
  s.time = ++s.frame * dt
  if (s.frame % 15 === 0) s.trace.push(s.volume)
  if (s.integrity === 0) s.result = 'lost'
  else if (s.time >= duration(s))
    s.result = countSamples(s) === s.samples.length ? 'won' : 'incomplete'
}

export function stepTide(s: Tide, input: Input, seconds: number) {
  if (s.result !== 'playing' || !Number.isFinite(seconds) || seconds <= 0) return false
  s.remainder += seconds
  let moved = false
  while (s.remainder >= dt - 1e-10 && s.result === 'playing') {
    s.remainder = max(0, s.remainder - dt)
    tick(s, input, input.dash && !moved)
    moved = true
  }
  return moved
}
