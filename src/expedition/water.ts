import { drawCell } from '../art/cell.ts'
import { dot, tau, type Brush } from '../art/organelles.ts'
import { annotateMicrobe } from '../campaign/microbeLabels.ts'
import { rng } from '../render/water.ts'
import type { Vec } from '../sim/world.ts'
import { canRelease, edgeAt, front, nearby, patch, reach, type Tide } from './tide.ts'

const { abs, cos, sin, min, max } = Math
const rand = rng(513)
const grains = Array.from({ length: 1700 }, () => ({
  a: rand() * tau,
  b: rand(),
  v: rand(),
  w: rand(),
}))
const salt = '#94d6ff',
  amber = '#ffc476',
  mint = '#84f3cf'
const value = (x: number) => x.toFixed(2).replace('.', ',')

function tide(c: Brush, s: Tide, t: number) {
  const f = front(s)
  const sign = f.rising ? 1 : -1
  const dir = f.direction * sign
  const x0 = sign * f.center
  if (x0 < -1300) return
  c.save()
  c.scale(dir, 1)
  // The leading edge and salinity calculation sample the same curve.
  // Fade away the extra peripheral ribbons once the field is saturated.
  const edge = (y: number) => dir * edgeAt(f, y, s.time)
  const sea = c.createLinearGradient(x0 - 810, 0, x0 + 94, 0)
  sea.addColorStop(0, '#1c448657')
  sea.addColorStop(0.67, '#2257ad61')
  sea.addColorStop(0.92, '#489fee5a')
  sea.addColorStop(1, '#3782cd00')
  c.fillStyle = sea
  c.fillRect(-1350, -790, 2700, 1580)
  const motion = sign * t
  if (abs(x0) < 1300) {
    for (let k = 0; k < 31; k++) {
      c.beginPath()
      const j = k - 11
      for (let y = -680; y <= 680; y += 6) {
        const ripple = sin(y / 55 + motion * 0.77 + j * 0.17) * cos(y / 131 - motion * 0.38)
        const x = edge(y) + j * (5 + abs(j) * 0.6) + ripple * (11 + abs(j) * 2)
        c.lineTo(x, y)
      }
      c.lineWidth = k % 8 === 0 ? 1.2 : 0.73
      c.strokeStyle = k % 8 === 0 ? '#8fcfff50' : '#82caff25'
      c.stroke()
    }
  }
  // Blue pairs trace the saline side. Draw in batches at four brightnesses.
  c.lineCap = 'round'
  for (let group = 0; group < 4; group++) {
    c.beginPath()
    for (let i = group; i < grains.length; i += 4) {
      const { a, b, w, v } = grains[i]
      const fringe = i < 760
      const y = (b - 0.5) * (fringe ? 820 : 1020) + 12 * sin(t * 0.4 + a)
      const wall = edge(y)
      const x = fringe
        ? wall + (v - 0.5) * 200 + 23 * cos(a + motion + w * 7)
        : (v - 0.5) * 1780 + 18 * sin(t * 0.57 + a)
      if (x > wall + 87 || abs(x) > 1000) continue
      const z = a + t * (0.6 + w)
      c.moveTo(x, y)
      c.lineTo(x + 0.35 * cos(z), y + 0.35 * sin(z))
      if (w > 0.25) {
        c.moveTo(x + 4.6 * cos(z), y + 4.6 * sin(z))
        c.lineTo(x + 4.9 * cos(z), y + 4.9 * sin(z))
      }
    }
    c.lineWidth = 1.12 + group * 0.48
    c.strokeStyle = ['#689efe62', '#5494e579', '#81baff88', '#c1ebffc7'][group]
    c.stroke()
  }
  c.restore()
}

function resource(c: Brush, s: Tide, t: number, a: Vec) {
  c.save()
  c.translate(a.x, a.y)
  const glow = c.createRadialGradient(0, 0, 1, 0, 0, reach * 1.34)
  glow.addColorStop(0, '#ffb33754')
  glow.addColorStop(0.46, '#ff931b29')
  glow.addColorStop(1, '#ffa42c00')
  c.fillStyle = glow
  dot(c, 0, 0, reach * 1.34)
  c.lineWidth = 1.4
  c.setLineDash([1, 6])
  c.lineDashOffset = -7 * t
  c.strokeStyle = nearby(s) ? '#ffda9c91' : '#ffc27768'
  c.beginPath()
  c.arc(0, 0, reach, 0, tau)
  c.stroke()
  c.setLineDash([])
  for (let i = 0; i < 660; i++) {
    const { a, b, v, w } = grains[i]
    const theta = a + t * (0.52 - 0.4 * w) + 0.28 * sin(2 * t + b * 5)
    const r = 10 + 101 * b ** 1.43 + 10 * cos(theta * 4 + t)
    const x = cos(theta) * r + 8 * cos(t * 1.1 + w * 19)
    const y = sin(theta) * r * 0.8 + 8 * sin(t * 1.3 + w * 21)
    c.fillStyle = v > 0.85 ? '#ffe3a3' : v > 0.5 ? '#ffb55ccb' : '#ffbb646e'
    dot(c, x, y, 0.5 + 1.46 * v * v)
    if (v > 0.92) {
      c.fillStyle = '#ffbf5c27'
      dot(c, x, y, 4.3)
    }
  }
  c.restore()
}

function transport(c: Brush, s: Tide, t: number, z: number) {
  const active = s.intake > 0 || s.outflow > 0
  const swelling = s.flow > 0
  c.save()
  c.translate(s.player.x, s.player.y)
  c.rotate(s.player.angle)
  c.scale(z, z)
  const draw = (emitting: boolean, speed: number, color: string) => {
    if (speed < 0.05) return
    c.save()
    c.lineCap = 'round'
    for (let i = 0; i < 96 * speed; i++) {
      const g = grains[i]
      const q = (g.b + t * (1.15 + 0.45 * g.v)) % 1
      const k = emitting ? q : 1 - q
      const a = g.a + sin(t * 2 + g.w * 9) * 0.06
      const r = 50 + 85 * k
      c.globalAlpha = sin(q * Math.PI) * (0.6 + 0.4 * g.v)
      c.strokeStyle = color
      c.lineWidth = 1.1 + 1.4 * g.v
      c.beginPath()
      c.moveTo(r * cos(a), r * 0.88 * sin(a))
      c.lineTo((r + 3.2) * cos(a), (r + 3.2) * 0.88 * sin(a))
      c.stroke()
    }
    c.restore()
  }
  draw(!swelling, min(1, abs(s.flow) * 7), '#a2e8ff')
  if (active) draw(s.outflow > 0, 0.67, amber)
  if (s.valve > 0 || canRelease(s)) {
    c.strokeStyle = canRelease(s) ? '#94e6ffac' : '#ffcb827a'
    c.setLineDash([3, 8])
    c.lineWidth = 1.6
    c.lineDashOffset = t * 15
    c.beginPath()
    c.ellipse(0, 0, 115 + 2 * sin(4 * t), 98, 0, 0, tau)
    c.stroke()
  }
  c.restore()
}

// Keep the next resource legible while magnified, even behind the swimmer.
function locator(c: Brush, p: Vec, a: Vec, observe: boolean, close: boolean) {
  if (close) return
  const m = c.getTransform(),
    w = c.canvas.clientWidth,
    h = c.canvas.clientHeight
  const rx = c.canvas.width / w,
    ry = c.canvas.height / h
  const x = (m.a * a.x + m.e) / rx,
    y = (m.d * a.y + m.f) / ry
  const dx = x - w / 2,
    dy = y - h / 2
  const k = min(1, (w * 0.5 - 92) / max(1, abs(dx)), (h * 0.5 - 100) / max(1, abs(dy)))
  if (observe && k === 1) return
  c.save()
  c.setTransform(rx, 0, 0, ry, 0, 0)
  c.translate(w / 2 + dx * k, h / 2 + dy * k)
  c.fillStyle = amber
  if (k < 1) {
    c.save()
    c.rotate(Math.atan2(a.y - p.y, a.x - p.x))
    c.beginPath()
    c.moveTo(14, 0)
    c.lineTo(-4, -7)
    c.lineTo(-1, 0)
    c.lineTo(-4, 7)
    c.closePath()
    c.fill()
    c.restore()
  }
  const ty = k < 1 ? 25 : (y < h / 2 ? -1 : 1) * min(111, (abs(m.d) * 121) / ry)
  c.font = '600 14px "Manrope Variable", sans-serif'
  c.textAlign = 'center'
  c.lineJoin = 'round'
  c.lineWidth = 4.4
  c.strokeStyle = '#031d29df'
  c.strokeText('Osmolitos', 0, ty)
  c.fillText('Osmolitos', 0, ty)
  c.restore()
}

export function drawTide(c: Brush, s: Tide, t: number, observing: boolean) {
  const p = s.player,
    a = patch(s)
  tide(c, s, t)
  resource(c, s, t, a)
  const z = 0.93 * Math.cbrt(s.volume)
  const thrust = min(1, Math.hypot(p.vx, p.vy) / 145)
  c.save()
  c.translate(p.x, p.y)
  c.rotate(p.angle)
  c.scale(z, z)
  const marks = drawCell(c, t, 'base', 0, thrust, -875, {
    turn: p.turn,
    boost: 0,
    impact: min(0.55, max(0, abs(1 - s.volume) - 0.2) * 2),
  })
  c.fillStyle = '#ffcb76ed'
  for (let i = 0; i < Math.floor((s.amount - 1) * 148); i++) {
    const g = grains[i]
    const theta = g.a + 0.33 * t + g.w * 0.3 * sin(t * 2)
    const r = 40 + g.v * 23
    dot(c, r * cos(theta), 0.86 * r * sin(theta), 1.06 + 0.55 * g.b)
  }
  c.restore()
  transport(c, s, t, z)
  if (observing) {
    const membrane = marks.membrane
    const m = {
      x: p.x + z * (cos(p.angle) * membrane.x - sin(p.angle) * membrane.y),
      y: p.y + z * (sin(p.angle) * membrane.x + cos(p.angle) * membrane.y),
    }
    annotateMicrobe(c, p, [
      {
        point: { x: p.x - 29 * z, y: p.y + 41 * z },
        color: mint,
        name: 'Interior',
        note: 'Concentración × ' + value(s.amount / s.volume),
      },
      {
        point: m,
        color: amber,
        name: 'Membrana',
        note: s.outflow
          ? 'Libera osmolitos'
          : s.intake
            ? 'Capta osmolitos'
            : canRelease(s)
              ? 'Tensión alta'
              : 'Canal cerrado',
      },
      {
        point: { x: p.x + 114 * z, y: p.y + 57 * z },
        color: salt,
        name: 'Medio exterior',
        note: 'Concentración × ' + value(s.outside),
      },
      {
        point: { x: p.x - 68 * z, y: p.y - 90 * z },
        color: '#e1f3ff',
        name: 'Agua',
        note:
          abs(s.flow) < 0.005
            ? 'Sin flujo neto'
            : s.flow < 0
              ? 'Sale de la célula'
              : 'Entra en la célula',
      },
    ])
  }
  locator(c, p, a, observing, nearby(s))
}
