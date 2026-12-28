import { currentAt } from '../sim/currents.ts'
import { HALF_WIDTH, HALF_HEIGHT, type World } from '../sim/world.ts'
import { rng } from './random.ts'

export const TRACERS = 17300
export const STRIDE = 6
export type Bounds = { x: number; y: number; halfW: number; halfH: number }

export function sampleFlow(w: World, dt: number, time: number, bounds: Bounds) {
  const cell = w.player
  const captureRadius = cell.r + (cell.trait === 'filter' ? 173 : 145)
  const bodies = [w.player, ...w.family, ...w.hunters]
    .filter(
      (b) => Math.abs(b.x - bounds.x) < bounds.halfW && Math.abs(b.y - bounds.y) < bounds.halfH,
    )
    .map((b) => ({
      x: b.x,
      y: b.y,
      r: b.r,
      cos: Math.cos(b.angle),
      sin: Math.sin(b.angle),
      speed: Math.min(560, Math.hypot(b.vx ?? 0, b.vy ?? 0)),
    }))

  return {
    dt,
    time,
    bounds,
    worldTime: w.time,
    captureRadius,
    cell: { x: cell.x, y: cell.y, feeding: cell.feeding },
    bodies,
  }
}
export type Sample = ReturnType<typeof sampleFlow>
export type FlowJob = { sample: Sample; pixels: Float32Array<ArrayBuffer>; count: number }

// Use the identical seeded integrator on the worker and on browsers that
// block blob workers. Only the visual field lives here, never campaign data.
export function createField(size: number) {
  const random = rng(228)
  const positions = Array.from({ length: size }, () => ({
    x: (random() * 2 - 1) * HALF_WIDTH,
    y: (random() * 2 - 1) * HALF_HEIGHT,
    vx: 0,
    vy: 0,
    r: 0.45 + 1.46 * random() ** 2,
    phase: random() * 6.28,
    brightness: 0.25 + random() * 0.65,
    life: random() * 11,
  }))

  const flow = { x: 0, y: 0 }
  return (
    { dt, time, bounds, worldTime, captureRadius, cell, bodies }: Sample,
    pixels: Float32Array,
  ) => {
    const { x, y, halfW, halfH } = bounds
    const damp = 1 - Math.exp(-dt * 3.7)
    let count = 0
    for (const p of positions) {
      if (Math.abs(p.x - x) >= halfW || Math.abs(p.y - y) >= halfH) continue
      p.life -= dt
      if (p.life <= 0) {
        // Recycle locally to avoid moving all the suspended material out
        // of the field of view during a long swim.
        p.x = clamp(p.x + (random() - 0.5) * 440, -HALF_WIDTH, HALF_WIDTH)
        p.y = clamp(p.y + (random() - 0.5) * 440, -HALF_HEIGHT, HALF_HEIGHT)
        p.life = 11
        p.vx = p.vy = 0
      }
      currentAt(p, worldTime, flow)
      const phase = time * 3.6 + p.phase
      flow.x += 8 * Math.sin(phase)
      flow.y += 8 * Math.cos(phase * 1.33)
      if (cell.feeding) {
        const dx = cell.x - p.x,
          dy = cell.y - p.y
        const d = Math.hypot(dx, dy)
        if (d < captureRadius) {
          const speed = ((0.3 + cell.feeding) * 190 * (1 - d / captureRadius)) / Math.max(1, d)
          flow.x += speed * (dx - 0.36 * dy)
          flow.y += speed * (dy + 0.36 * dx)
        }
      }
      for (const b of bodies) {
        const dx = p.x - b.x,
          dy = p.y - b.y
        if (Math.abs(dx) > 290 || Math.abs(dy) > 290) continue
        const along = (dx * b.cos + dy * b.sin) / b.r
        const side = (-dx * b.sin + dy * b.cos) / b.r
        const radial = Math.sqrt(along * along * 0.54 + side * side)
        if (radial > 2.15) continue
        const impulse = Math.max(0, 1 - radial / 2.15) * b.speed
        const beat = 26 * Math.sin(time * 5.1 + along * 3.2)
        const ahead = along > 0 ? impulse * 0.64 : -0.15 * impulse
        const cross =
          (along > -0.6 ? 1 : -0.67) * Math.sign(side) * impulse * 1.5 + beat * (1 - radial / 2.15)
        flow.x += b.cos * ahead - b.sin * cross
        flow.y += b.sin * ahead + b.cos * cross
      }
      p.vx += (flow.x - p.vx) * damp
      p.vy += (flow.y - p.vy) * damp
      p.x += dt * p.vx
      p.y += dt * p.vy
      if (Math.abs(p.x) > HALF_WIDTH || Math.abs(p.y) > HALF_HEIGHT) p.life = 0
      const fast = Math.min(1, (p.vx * p.vx + p.vy * p.vy) / 11000)
      const alpha = Math.min(1, p.life, 11 - p.life) * (p.brightness + fast * 0.26)

      const i = count++ * STRIDE
      pixels[i] = p.x
      pixels[i + 1] = -p.y
      pixels[i + 2] = 0
      pixels[i + 3] = p.r + fast * 0.61
      pixels[i + 4] = alpha
      pixels[i + 5] = fast
    }
    return count
  }
}
function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(v, lo))
}
