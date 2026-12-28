import type { Field, Microbe } from './microbe.ts'
import { sourceFields } from './metabolism.ts'

type Brush = CanvasRenderingContext2D
type Patch = Pick<Field, 'x' | 'y' | 'r' | 'level' | 'id'>
const { sin, cos, sqrt, PI } = Math
const tau = 2 * PI

// Decorative tracers have a separate fixed distribution. Neither inspecting
// the cell nor changing frame rate consumes randomness from the simulation.
let seed = 3047
const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const tracers = Array.from({ length: 960 }, () => ({
  u: noise(),
  v: noise(),
  phase: noise() * tau,
  drift: 0.57 + noise(),
  size: 0.36 + noise() ** 3 * 0.97,
}))

// There are several thousand subpixel grains in the combined view. Keep
// these paths polygonal and reserve true circles for larger grains.
export function grain(c: Brush, x: number, y: number, r: number) {
  if (r < 0.56) {
    c.rect(x - 0.89 * r, y - 0.89 * r, 1.78 * r, 1.78 * r)
    return
  }
  c.moveTo(x + r, y)
  if (r > 1.42) {
    c.arc(x, y, r, 0, tau)
    return
  }
  const w = 0.54 * r
  const h = 0.94 * r
  c.lineTo(x + w, y + h)
  c.lineTo(x - w, y + h)
  c.lineTo(x - r, y)
  c.lineTo(x - w, y - h)
  c.lineTo(x + w, y - h)
  c.closePath()
}

export function reagent(c: Brush, x: number, y: number, r: number, donor: boolean) {
  if (donor) {
    grain(c, x - r * 0.94, y + r * 0.48, r)
    grain(c, x + r * 0.94, y - r * 0.48, r)
  } else {
    c.moveTo(x, y - 1.82 * r)
    c.lineTo(x + 1.36 * r, y)
    c.lineTo(x, y + 1.82 * r)
    c.lineTo(x - 1.36 * r, y)
    c.closePath()
  }
}

function disc(x: number, y: number, r: number) {
  const path = new Path2D()
  path.arc(x, y, r, 0, tau)
  return path
}

// A faint stippled perimeter marks the exact sampling radius, even when
// the density of particles at the edge is very low.
function rim(c: Brush, r: number, color: string, t: number) {
  const steps = Math.floor((tau * r) / 5)
  c.beginPath()
  for (let i = 0; i < steps; i++) {
    const a = (tau * i) / steps + t * 0.028
    grain(c, r * cos(a), r * sin(a), 0.78 + 0.22 * sin(7 * a - t))
  }
  c.fillStyle = color
  c.fill()
}

function lightPatch(c: Brush, f: Patch, t: number) {
  const { r, level } = f
  const index = f.id === 1 ? 1 : 2
  c.save()
  c.translate(f.x, f.y)
  c.rotate(0.37 + 0.043 * sin(0.47 * t + index))
  const edge = disc(0, 0, r)
  c.fillStyle = '#03222d78'
  c.fill(edge)
  rim(c, r, '#6fabb17a', t)
  if (!level) {
    // In the shadow the suspended matter is still visible as a cold,
    // slow-moving suspension. No green light tracers or shafts remain.
    c.beginPath()
    for (let i = 0; i < 234; i++) {
      const p = tracers[i]
      const a = p.phase + t * 0.09 * p.drift
      const d = r * (0.94 * sqrt(p.u) + 0.048 * sin(p.phase + t))
      grain(c, d * cos(a), d * sin(a), p.size)
    }
    c.fillStyle = '#80acda82'
    c.fill()
    c.restore()
    return
  }
  c.globalAlpha *= level
  // The soft upper ends of the shafts dissolve in the water. All bright
  // particles, caustics and the footprint itself are confined to the patch.
  const light = c.createLinearGradient(0, -r * 3.6, 0, r)
  light.addColorStop(0, '#7bffce00')
  light.addColorStop(0.48, '#8af8bc0b')
  light.addColorStop(0.73, '#a5ffbc1d')
  light.addColorStop(1, '#86f9ba00')
  c.fillStyle = light
  for (let i = 0; i < 21; i++) {
    const p = tracers[i + index]
    const x = (1.72 * p.u - 0.86 + 0.093 * sin(0.68 * t + p.phase)) * r
    const w = (0.012 + 0.14 * p.v ** 2) * r
    const bend = (x - 0.17 * r) * 0.19
    c.beginPath()
    c.moveTo(x - bend, -r * 3.6)
    c.lineTo(x - bend + w * 0.56, -r * 3.6)
    c.lineTo(x + w, r)
    c.lineTo(x, r)
    c.fill()
  }
  rim(c, r, '#affacaac', t)
  c.clip(edge)
  const pool = c.createRadialGradient(0, -r * 0.17, r * 0.05, 0, 0, r)
  pool.addColorStop(0, '#64d7966d')
  pool.addColorStop(0.65, '#3aba8760')
  pool.addColorStop(1, '#31a48c28')
  c.fillStyle = pool
  c.fill(edge)
  // Overlapping, rippling caustics break up the straight shafts into moving
  // flecks. The suspended grains drift in the same direction as the light.
  for (let i = 0; i < 35; i++) {
    const p = tracers[i + 37 * index]
    const a = tau * p.u + 0.14 * sin(t * 0.7 + p.phase)
    const d = r * sqrt(p.v)
    c.beginPath()
    c.ellipse(
      d * cos(a),
      d * sin(a),
      r * (0.14 + 0.12 * p.size),
      r * (0.07 + 0.033 * cos(t + p.phase)),
      0.37 * sin(a + t * 0.66),
      0,
      tau,
    )
    c.fillStyle = i % 3 ? '#a8f9ce09' : '#032e3921'
    c.fill()
  }
  const colors = ['#80efb473', '#80ffd6a4', '#bcffc893', '#f0ffcfde']
  for (let j = 0; j < colors.length; j++) {
    c.beginPath()
    for (let i = j; i < tracers.length; i += colors.length) {
      const p = tracers[i]
      const x = 1.94 * p.u - 0.97 + 0.026 * sin(t * p.drift + p.phase)
      const u = (p.v + t * p.drift * 0.16 + index * 0.34) % 1
      const h = r * sqrt(1 - x * x)
      const y = h * (2 * u - 1)
      const flicker = 0.46 + 0.62 * sin(14 * x + y * 0.021 + p.phase + t * 0.79) ** 2
      const size = p.size * flicker * sin(PI * u) ** 0.34
      grain(c, r * x, y, size)
      if (i % 11 === 0) {
        grain(c, r * x, y - 3, size * 0.76)
        grain(c, r * x, y - 5.5, size * 0.44)
      }
    }
    c.fillStyle = colors[j]
    c.fill()
  }
  c.restore()
}

function plume(c: Brush, f: Patch, donor: boolean, t: number) {
  const { r } = f
  c.save()
  c.translate(f.x, f.y)
  const colors = donor
    ? ['#e76f548a', '#fb8e78b8', '#ffad9b', '#ff9881']
    : ['#48b6d68a', '#71d2f3b8', '#a4eaff', '#66d9ff']
  const pool = c.createRadialGradient(0, 0, 0, 0, 0, r)
  pool.addColorStop(0, donor ? '#cf695182' : '#459ec683')
  pool.addColorStop(1, donor ? '#ac433822' : '#2ba6cb24')
  const edge = disc(0, 0, r)
  c.fillStyle = pool
  c.fill(edge)
  rim(c, r, colors[1], t)
  c.clip(edge)
  const direction = donor ? 1 : -1
  // Distinct chemical species also differ in silhouette and the direction
  // of the fine striations, so colour is never the only cue.
  c.save()
  c.rotate((direction * PI) / 4)
  c.beginPath()
  for (let i = -9; i <= 9; i++) {
    const y = ((i + 0.44 * sin(0.73 * t + i + f.id)) * r) / 9
    c.moveTo(-r, y)
    const ripple = 18 * sin(0.88 * t + i * 0.44 + direction)
    c.bezierCurveTo(-r * 0.4, y + ripple, r * 0.43, y - ripple, r, y)
  }
  c.strokeStyle = donor ? '#ff8b6b26' : '#6adffc26'
  c.lineWidth = 0.9
  c.stroke()
  c.restore()
  for (let j = 0; j < 4; j++) {
    c.beginPath()
    for (let i = j; i < 820; i += 4) {
      const p = tracers[i]
      const u = (p.v + t * 0.092 * p.drift + f.id * 0.43) % 1
      const a = p.phase + direction * (u + 0.13 * sin(t + tau * p.u))
      const d = r * (0.06 + 0.92 * u ** 0.75)
      const x = cos(a) * d + 3 * sin(t + p.phase)
      const y = sin(a) * d + 4 * cos(1.3 * t + 19 * p.u)
      const size = p.size * sin(PI * u) ** 0.36
      if (j === 3 && i % 3 === 0) reagent(c, x, y, size + 0.58, donor)
      else grain(c, x, y, size)
    }
    c.fillStyle = colors[j]
    c.fill()
  }
  c.restore()
}

function interfaceBand(c: Brush, a: Patch, b: Patch, t: number) {
  const d = Math.hypot(a.x - b.x, a.y - b.y)
  if (d >= a.r + b.r) return
  const left = disc(a.x, a.y, a.r)
  const right = disc(b.x, b.y, b.r)
  c.save()
  // Intersect exactly the same two circles tested by the engine. The two
  // plumes stay distinguishable on either side of the mobile energy source.
  c.strokeStyle = '#dbffedb0'
  c.lineWidth = 1.05
  c.save()
  c.clip(left)
  c.stroke(right)
  c.restore()
  c.clip(right)
  c.stroke(left)
  c.clip(left)
  c.translate((a.x + b.x) / 2, (a.y + b.y) / 2)
  c.rotate(Math.atan2(b.y - a.y, b.x - a.x))
  const width = (a.r + b.r - d) / 2
  const height = sqrt(width * (width + d))
  c.fillStyle = '#89ffc736'
  c.fillRect(-width, -height, 2 * width, 2 * height)
  c.strokeStyle = '#bcffe958'
  c.lineWidth = 0.64
  c.beginPath()
  for (let y = -height - width - 10; y < height + width + 10; y += 10) {
    for (const direction of [-1, 1]) {
      const shift = y + direction * ((t * 3.4) % 10)
      const ripple = 10 * sin(shift * 0.062 + t * 0.88)
      c.moveTo(-width, shift - direction * width)
      c.quadraticCurveTo(ripple, shift - ripple, width, shift + direction * width)
    }
  }
  c.stroke()
  c.beginPath()
  for (let i = 0; i < 243; i++) {
    const p = tracers[i]
    const u = (p.u + t * p.drift * 0.47) % 1
    const x = (i % 2 ? 1 : -1) * (1 - u) * width
    const y = (p.v * 2 - 1) * height + 4 * sin(t * 2 + p.phase)
    grain(c, x, y, (0.26 + p.size) * sin(PI * u) ** 0.6)
  }
  c.fillStyle = '#e6ffdded'
  c.fill()
  c.restore()
}

// The two possible environments would overlap at time zero. Separate their
// samples in the investigation view and dissolve them as soon as play begins.
export const lightSample = { ...sourceFields('light')[0], x: -206, y: -39, r: 121 }
export const mineralSamples = sourceFields('mineral').map((f) => ({
  ...f,
  x: f.x + 193,
  y: f.y + 24,
}))

function shadowFront(c: Brush, remaining: number, t: number) {
  const x = 1220 * Math.min(1, remaining / 10) - 690 + 8 * sin(0.63 * t)
  const shade = c.createLinearGradient(x, 0, x + 180, 70)
  shade.addColorStop(0, '#000c2000')
  shade.addColorStop(0.46, '#000c2015')
  shade.addColorStop(1, '#000c2099')
  c.fillStyle = shade
  c.fillRect(-2048, -1024, 4096, 2048)
}

export function metabolicWater(c: Brush, s: Microbe, t: number) {
  const m = s.metabolism!
  const blend = s.route ? Math.min(1, s.time / 0.9) : 0
  if (blend < 1) {
    c.save()
    c.globalAlpha *= (1 - blend) ** 2
    lightPatch(c, lightSample, t)
    const [a, b] = mineralSamples
    plume(c, a, true, t)
    plume(c, b, false, t)
    interfaceBand(c, a, b, t)
    c.restore()
  }
  if (!s.route || s.fields.length < 2) return
  c.save()
  c.globalAlpha *= 0.52 + 0.48 * blend
  if (s.route === 'light') {
    for (const f of s.fields) lightPatch(c, f, t)
    if (m.phase === 'warning' || m.phase === 'crisis') {
      shadowFront(c, m.phase === 'warning' ? m.remaining : 0, t)
    }
  } else {
    const [a, b] = s.fields
    plume(c, a, true, t)
    plume(c, b, false, t)
    interfaceBand(c, a, b, t)
  }
  c.restore()
}
