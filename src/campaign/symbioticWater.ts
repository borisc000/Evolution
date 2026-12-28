import type { Field, Microbe } from './microbe.ts'
import { grain } from './metabolicWater.ts'

type Brush = CanvasRenderingContext2D
const { sin, cos, PI, sqrt } = Math
const tau = PI * 2
const tracers = Array.from({ length: 780 }, (_, i) => ({
  a: i * 2.399963,
  d: sqrt(((i + 1) * 0.7548777) % 1),
  phase: ((0.414213 * i) % 1) * tau,
  rate: 0.45 + ((i * 0.3178) % 1),
  size: 0.32 + 0.77 * ((i * 0.83113) % 1) ** 2,
}))

// Dissolved oxygen appears in pairs, with a faint boundary at the actual
// field radius. The inner streaks follow the same eddy as the paired tracers.
function oxygen(c: Brush, f: Field, t: number) {
  const r = f.r
  c.save()
  c.translate(f.x, f.y)
  c.rotate(0.68 * f.id + 0.11 * t)
  c.globalAlpha *= f.level
  const pool = c.createRadialGradient(0, 0, 0, 0, 0, r)
  pool.addColorStop(0, '#36b8b65c')
  pool.addColorStop(0.65, '#1586ab3f')
  pool.addColorStop(1, '#0b6ca714')
  c.fillStyle = pool
  c.beginPath()
  c.arc(0, 0, r, 0, tau)
  c.fill()
  c.beginPath()
  for (let i = 0; i < 117; i++) {
    const a = (tau * i) / 117
    grain(c, cos(a) * r, sin(a) * r, 0.74 + 0.31 * sin(t + 4 * a) ** 2)
  }
  c.fillStyle = '#8eeeffab'
  c.fill()
  for (let layer = 0; layer < 2; layer++) {
    c.beginPath()
    for (let i = layer; i < 20; i += 2) {
      const phase = 0.46 * t + i * 0.61
      const d = i / 20
      const a = 1.9 * i + 0.43 * sin(phase)
      const k = r * (d * 0.72 + 0.22 + 0.053 * sin(phase))
      c.moveTo(k * cos(a), k * sin(a))
      c.ellipse(0, 0, k, k * (0.63 + 0.22 * d), a, 0, 0.8 + 1.42 * d)
    }
    c.lineWidth = layer ? 0.85 : 4.2
    c.strokeStyle = layer ? '#72ddff24' : '#76f6ec08'
    c.stroke()
  }
  const palette = ['#65e9ff68', '#a3ecf7b5', '#7bdbed81', '#68d7e380', '#9bfbffde']
  for (let band = 0; band < palette.length; band++) {
    c.beginPath()
    for (let i = band; i < tracers.length; i += palette.length) {
      const p = tracers[i]
      const a = p.a + 0.19 * sin(t * p.rate + p.phase) + 0.28 * sin(3.2 * p.d + 0.63 * t)
      const d = r * (0.93 * p.d + 0.042 * sin(a * 4 + p.phase - t * 0.89))
      const x = d * cos(a),
        y = d * sin(a)
      if (band === 4 && i % 2 === 0) {
        const size = 0.48 + p.size
        const b = a + p.phase + t * p.rate
        const dx = cos(b) * size * 0.97,
          dy = sin(b) * size * 0.97
        grain(c, x - dx, y - dy, size)
        grain(c, x + dx, y + dy, size)
      } else {
        grain(c, x, y, p.size * (0.67 + 0.27 * cos(4 * p.a + t * 1.35)))
      }
    }
    c.fillStyle = palette[band]
    c.fill()
  }
  c.restore()
}

export function symbioticWater(c: Brush, s: Microbe, t: number, observing: boolean) {
  const z = s.symbiosis!
  c.save()
  c.globalAlpha *= 1 - 0.64 * Math.max(s.fission, z.replication)
  for (const f of s.fields) {
    oxygen(c, f, t)
    if (observing || s.fission || z.replication > 0) continue
    // Keep the cue inside the water patch and out from under either cell.
    const x = f.x,
      y = f.y + (f.y < 0 ? -1 : 1) * (f.r - 16)
    if ([s.player, s.partner].some((p) => p && Math.hypot(x - p.x, y - p.y) < p.r + 24)) continue
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 14px "Manrope Variable", sans-serif'
    c.strokeStyle = '#041d2bd9'
    c.lineWidth = 4
    c.fillStyle = '#a4f7fd'
    // The bundled Manrope subset does not contain subscript numerals.
    c.strokeText('O', x - 3, y)
    c.fillText('O', x - 3, y)
    c.font = 'bold 9px "Manrope Variable", sans-serif'
    c.strokeText('2', x + 6, y + 4)
    c.fillText('2', x + 6, y + 4)
  }
  c.restore()
}
