import {
  FIXED_DT as DT,
  HALF_HEIGHT,
  HALF_WIDTH,
  keepInside,
  type Food,
  type Prey,
  type Vec,
  type World,
} from './world.ts'
import { bankCurrent } from './lagoon.ts'

// Derivatives of two travelling stream functions. Each eddy transports nearby
// particles together without a sink that would swallow an entire food patch.
// Renderers can supply a result vector to avoid allocating one per tracer.
export function currentAt(p: Vec, time: number, out: Vec = { x: 0, y: 0 }): Vec {
  const a = p.x / 326 + 0.14 * time
  const b = p.y / 244 - 0.11 * time + 0.6
  const c = p.x / 126 - 0.23 * time + 1.1
  const d = p.y / 126 + 0.17 * time
  out.x = 25 * Math.sin(a) * Math.cos(b) + 11 * Math.sin(c) * Math.cos(d)
  out.y = -((25 * 244) / 326) * Math.cos(a) * Math.sin(b) - 11 * Math.cos(c) * Math.sin(d)
  return out
}

export function heading(a: Vec, b: Vec): number {
  return Math.atan2(b.y - a.y, b.x - a.x)
}

// Damped angular momentum. Keep angles unwrapped so crossing ±π stays continuous.
export function steer(p: Prey, target: number, rate: number): number {
  let delta = Math.atan2(Math.sin(target - p.angle), Math.cos(target - p.angle))
  const spin = p.spin ?? 0
  // On a near U-turn keep the side already chosen, even if the target wobbles.
  if (Math.abs(delta) > 2.9 && spin * delta < -0.5) delta += Math.sign(spin) * Math.PI * 2
  const desired = Math.max(-rate, Math.min(rate, 8 * delta))
  p.spin = spin + (desired - spin) * (14 * DT)
  p.angle += p.spin * DT
  return delta - p.spin * DT
}

const RANGE = 175
const COLUMNS = Math.ceil((2 * HALF_WIDTH) / RANGE) + 2

// The short-range core prevents collapse. Nutrients form loose chains, while
// living prey approach food and push water (and the grains in it) ahead.
function interact(a: Food, b: Food, aSwims: boolean, bSwims: boolean): void {
  let dx = b.x - a.x
  const dy = b.y - a.y
  const squared = dx * dx + dy * dy
  if (squared >= RANGE * RANGE) return
  if (!squared) dx = a.id < b.id ? 1 : -1
  const d = Math.sqrt(squared || 1)
  const core = a.r + b.r + (aSwims || bSwims ? 32 : 22)
  const near = d < core
  const band = (d - core) / (RANGE - core)
  const force = near ? -280 * (1 - d / core) : 4 * band * (1 - band) * 31
  const impulse = (force * DT) / d
  // Pairs are visited in insertion order: the later object (a) is the swimmer
  // in mixed pairs. The two responses model active pursuit and displaced water.
  const reaction = !near && aSwims && !bSwims ? -0.35 : 1
  a.vx = (a.vx ?? 0) + dx * impulse
  a.vy = (a.vy ?? 0) + dy * impulse
  b.vx = (b.vx ?? 0) - dx * impulse * reaction
  b.vy = (b.vy ?? 0) - dy * impulse * reaction
}

function neighbours(w: World): void {
  // One insertion per body, one impulse per pair. No simulation data is kept
  // outside the saved world. Zero terminates each linked list in the grid.
  const particles = [...w.food, ...w.prey]
  const rows = Math.ceil((2 * HALF_HEIGHT) / RANGE) + 2
  const heads = new Int32Array(COLUMNS * rows)
  const links = new Int32Array(particles.length)
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i]
    const col = 1 + Math.floor((p.x + HALF_WIDTH) / RANGE)
    const row = 1 + Math.floor((p.y + HALF_HEIGHT) / RANGE)
    const key = row * COLUMNS + col
    for (let start = key - COLUMNS; start <= key + COLUMNS; start += COLUMNS) {
      for (let j = start - 1; j <= start + 1; j++) {
        for (let link = heads[j]; link; link = links[link - 1]) {
          const k = link - 1
          interact(p, particles[k], i >= w.food.length, k >= w.food.length)
        }
      }
    }
    links[i] = heads[key]
    heads[key] = i + 1
  }
}

function wall(x: number, limit: number): number {
  return Math.max(0, 110 - limit - x) - Math.max(0, 110 - limit + x)
}

function advect(p: Food, flow: Vec, drag: number): void {
  const vx = p.vx ?? 0
  const vy = p.vy ?? 0
  p.vx = vx + (flow.x + wall(p.x, HALF_WIDTH - p.r) - vx) * drag * DT
  p.vy = vy + (flow.y + wall(p.y, HALF_HEIGHT - p.r) - vy) * drag * DT
  p.x += p.vx * DT
  p.y += p.vy * DT
  keepInside(p)
}

function driftPrey(w: World, p: Prey, flow: Vec): void {
  const pulse = 4.5 * w.time + p.id
  const weave = 0.75 * Math.sin(pulse * 0.42) + 0.35 * Math.sin(pulse * 0.73)
  let direction = p.angle + 0.23 * weave
  let speed = (17 + (p.id % 15)) * (1 + 0.37 * Math.sin(pulse))
  const dx = p.x - w.player.x
  const dy = p.y - w.player.y
  const d2 = dx * dx + dy * dy
  if (Math.abs(p.x) > HALF_WIDTH - 116 || Math.abs(p.y) > HALF_HEIGHT - 116) {
    direction = Math.atan2(-p.y, -p.x)
  } else if (d2 < 145 * 145) {
    direction = Math.atan2(dy, dx) + 0.58 * weave
    speed += 34 * (1 - d2 / (145 * 145))
  }
  steer(p, direction, 3.6)
  flow.x += Math.cos(p.angle) * speed
  flow.y += Math.sin(p.angle) * speed
  // In the opening encounter let nearby prey circle before the current
  // carries them away. Fade out only the restraint on outward motion.
  if (w.time < 2.5 && d2 > 0 && d2 < 225 * 225) {
    const outward = Math.max(0, (flow.x * dx + flow.y * dy) / d2)
    const restraint = 0.9 * Math.min(1, 2.5 - w.time) * outward
    flow.x -= restraint * dx
    flow.y -= restraint * dy
  }
  advect(p, flow, 5)
}

export function drift(w: World): void {
  neighbours(w)
  const flow = { x: 0, y: 0 }
  for (const f of w.food) {
    currentAt(f, w.time, flow)
    if (w.lagoon?.passage) flow.y += bankCurrent(w, f)
    flow.x += 3.5 * Math.sin(w.time * 3 + f.id)
    flow.y += 3.5 * Math.cos(w.time * 4.1 - f.id)
    advect(f, flow, 4)
  }
  for (const p of w.prey) {
    if (p.id === w.player.target || w.family.some((c) => c.target === p.id)) continue
    currentAt(p, w.time, flow)
    if (w.lagoon?.passage) flow.y += bankCurrent(w, p)
    driftPrey(w, p, flow)
  }
}
