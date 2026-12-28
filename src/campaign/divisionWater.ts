import { canDivide, currentAt, shelters, tideAt } from './cycle.ts'
import type { Microbe } from './microbe.ts'

type Brush = CanvasRenderingContext2D
const { sin, cos, PI } = Math
const tau = 2 * PI

// The inner dotted edge follows the same shelter radius used for swimming.
// Silica grains around it remain still when a surge moves the free tracers.
function refuge(c: Brush, radius: number, t: number, inside: boolean, showName: boolean) {
  c.save()
  const rim = new Path2D()
  const grains = new Path2D()
  const islets = new Path2D()
  for (let i = 0; i < 108; i++) {
    const a = (tau * i) / 108
    const d = radius + 0.63 * sin(t + 3 * a)
    const x = d * cos(a),
      y = d * sin(a)
    const r = 0.85 + 0.32 * sin(7 * a + t) ** 2
    rim.moveTo(x + r, y)
    rim.arc(x, y, r, 0, tau)
    for (let j = 0; j < 3; j++) {
      const scatter = 4 + 11 * cos(i * 73 + j * 1.29) ** 2
      const b = a + 0.038 * sin(i * 5 + j * 2)
      const s = 0.32 + 1.17 * sin(i * 31 + j * 2) ** 2
      const q = radius + scatter + 3.5 * cos(5 * a)
      grains.moveTo(q * cos(b) + s, q * sin(b))
      grains.arc(q * cos(b), q * sin(b), s, 0, tau)
    }
    if (i % 18 === 0) {
      const b = a + 0.23 * cos(i * 13)
      const u = (radius + 10) * cos(b),
        v = (radius + 10) * sin(b)
      for (let j = 0; j < 17; j++) {
        const w = b + (tau * j) / 17
        const dist = (5.3 + 1.8 * sin(i + j * 17)) * (1 + sin(w - b) ** 2)
        const sx = u + dist * cos(w),
          sy = v + dist * sin(w)
        if (!j) islets.moveTo(sx, sy)
        else islets.lineTo(sx, sy)
      }
      islets.closePath()
    }
  }
  c.beginPath()
  c.arc(0, 0, radius, 0, tau)
  c.fillStyle = inside ? '#40979030' : '#266d7625'
  c.fill()
  c.fillStyle = '#2759677a'
  c.fill(islets)
  c.fillStyle = '#5fa4a967'
  c.fill(grains)
  c.fillStyle = inside ? '#8ae8cfdd' : showName ? '#81dbc6bb' : '#63ada990'
  c.fill(rim)
  if (showName) {
    c.font = '600 13px "Manrope Variable", sans-serif'
    c.textAlign = 'center'
    c.lineWidth = 4
    c.strokeStyle = '#041a23cf'
    c.strokeText('Refugio', 0, -radius - 23)
    c.fillText('Refugio', 0, -radius - 23)
  }
  c.restore()
}

export function divisionWater(c: Brush, s: Microbe, t: number, observing: boolean) {
  const strength = tideAt(s.time)
  const showNames = !observing && !s.fission && (canDivide(s) || (s.cycle?.dna ?? 0) > 0.65)
  for (const [i, p] of shelters.entries()) {
    c.save()
    c.translate(p.x, p.y)
    const inside = Math.hypot(s.player.x - p.x, s.player.y - p.y) <= p.r
    refuge(c, p.r, t + i, inside, showNames)
    c.restore()
  }
  if (strength <= 0) return
  // Short streaks have the velocity of the local water field. Their ends
  // fade away before the phase wraps, including near each sheltered bank.
  const trails = new Path2D()
  const flecks = new Path2D()
  for (let i = 0; i < 204; i++) {
    const p = { x: 930 * (((i * 0.618034) % 1) - 0.5), y: 594 * (((i * 0.414214) % 1) - 0.5) }
    const v = currentAt(p, s.time)
    const u = (i * 0.8363 + t * 0.54) % 1
    const fade = sin(PI * u)
    const d = Math.hypot(v.x, v.y)
    if (d < 1) continue
    const x = p.x + (v.x * (u - 0.5)) / 0.54
    const y = p.y + (v.y * (u - 0.5)) / 0.54 + 1.9 * cos(5 * u + i)
    const span = fade * (0.14 + 0.2 * sin(i) ** 2)
    trails.moveTo(x - v.x * span, y - v.y * span)
    trails.quadraticCurveTo(x - v.x * span * 0.5, y - v.y * span * 0.5 + 0.9 * sin(i), x, y)
    const size = Math.min(1, d / 38) * fade * (0.65 + 0.62 * cos(i) ** 2)
    flecks.moveTo(x + size, y)
    flecks.arc(x, y, size, 0, tau)
  }
  c.save()
  c.globalAlpha *= strength
  c.strokeStyle = '#6cbdd64f'
  c.lineWidth = 0.83
  c.stroke(trails)
  c.fillStyle = '#8dc9d7a1'
  c.fill(flecks)
  c.restore()
}

export function daughterNumbers(c: Brush, s: Microbe) {
  const cycle = s.cycle
  if (!cycle?.daughters.length || cycle.selected) return
  const m = c.getTransform()
  const pixelRatio = c.canvas.width / (c.canvas.clientWidth || c.canvas.width)
  c.save()
  c.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  c.font = 'bold 14px "Manrope Variable", sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (const [i, p] of cycle.daughters.entries()) {
    // Place the number inside the hit circle so clicking it selects the cell.
    const d = (i ? 1 : -1) * p.r * 0.72
    const x = p.x + d * cos(p.angle),
      y = p.y + d * sin(p.angle)
    const u = (m.a * x + m.c * y + m.e) / pixelRatio,
      v = (m.b * x + m.d * y + m.f) / pixelRatio
    c.beginPath()
    c.arc(u, v, 11.6, 0, tau)
    c.fillStyle = '#07242d'
    c.fill()
    c.lineWidth = 1.24
    c.strokeStyle = '#81e7cc'
    c.stroke()
    c.fillStyle = '#edfffb'
    c.fillText(String(i + 1), u, v)
  }
  c.restore()
}
