import type { Vec } from '../sim/world.ts'
import type { Swimmer } from './microbe.ts'
import { grain } from './metabolicWater.ts'

type Brush = CanvasRenderingContext2D
const { sin, cos, PI } = Math
const tau = 2 * PI

// This is a tracking mark, independent of the bacterium's own DNA. Use the
// same mark in later stages so the original can be followed after division.
export function symbiontMark(c: Brush, r: number, id: 1 | 2) {
  c.save()
  c.lineWidth = 0.067 * r
  c.strokeStyle = '#f5fffd'
  for (let i = 0; i < id; i++) {
    c.beginPath()
    c.arc(r * 0.62, (i - (id - 1) * 0.5) * 0.244 * r, r * 0.09, 0, tau)
    c.stroke()
  }
  c.restore()
}

// Through integration the aerobic microbe keeps a separate blue bilayer,
// a compact circular chromosome, and the amber cargo it has received.
export function aerobe(
  c: Brush,
  b: Swimmer,
  t: number,
  id: 1 | 2,
  fuel: number,
  flagellum: number,
) {
  const rx = 1.26 * b.r,
    ry = 0.73 * b.r
  c.save()
  c.translate(b.x, b.y)
  c.rotate(b.angle)
  if (flagellum > 0) {
    c.beginPath()
    for (let i = 0; i <= 46; i++) {
      const u = i / 46
      const x = rx * (1 + u * 1.85 * flagellum)
      const y = flagellum * ry * u * (0.61 * sin(t * 6 - u * 8) + 0.28 * sin(2 * t - u * 5))
      grain(c, -x, y, 0.57 - 0.21 * u)
    }
    c.fillStyle = '#8ad2ffc8'
    c.fill()
  }
  c.beginPath()
  for (let i = 0; i < 58; i++) {
    const a = (tau * i) / 58
    const r = 1 + 0.055 * sin(3 * a + t)
    c.lineTo(rx * cos(a) * r, ry * sin(a) * r)
  }
  c.closePath()
  c.fillStyle = '#103962'
  c.fill()
  c.lineWidth = 1.6
  c.strokeStyle = '#285583'
  c.stroke()
  for (const outer of [true, false]) {
    c.beginPath()
    for (let i = 0; i < 51; i++) {
      const a = (tau * i) / 51
      const r = 1 + 0.055 * sin(3 * a + t)
      const h = outer ? 0.68 : -0.68
      grain(c, (rx * r + h) * cos(a), (ry * r + h) * sin(a), outer ? 0.68 : 0.53)
    }
    c.fillStyle = outer ? '#91dbff' : '#76b9fcd4'
    c.fill()
  }
  c.beginPath()
  for (let i = 0; i < 73; i++) {
    const a = i * 2.4 + t * 0.31
    const r = 0.39 + 0.39 * ((i * 0.73) % 1)
    grain(c, rx * r * cos(a), ry * r * sin(a), 0.47)
  }
  c.fillStyle = '#78c5ff9c'
  c.fill()
  c.beginPath()
  for (let i = 0; i < 68; i++) {
    const a = (tau * i) / 68
    const b = 3 * a + t * 0.89
    grain(
      c,
      rx * (0.38 * cos(a) + 0.1 * cos(2 * b) - 0.14),
      ry * (0.33 * sin(b) + 0.1 * sin(a)),
      0.49,
    )
  }
  c.fillStyle = '#dccdff'
  c.fill()
  c.beginPath()
  for (let i = 0; i < 13 * fuel; i++) {
    const a = i * 2.4 - t * 0.31
    const d = Math.sqrt(i) * 0.79
    grain(c, d * cos(a) - rx * 0.56, d * sin(a) + ry * 0.31, 0.58)
  }
  c.fillStyle = '#ffd38a'
  c.fill()
  symbiontMark(c, rx, id)
  c.restore()
}

// Exposed chromatin persists under the forming envelope. The two strands
// of the second nucleus lengthen with replication before its pores close.
export function nucleus(
  c: Brush,
  at: Vec,
  t: number,
  angle: number,
  envelope: number,
  dna: number,
  scale: number,
) {
  if (!dna) return
  c.save()
  c.translate(at.x, at.y)
  c.rotate(angle)
  c.scale(scale, scale)
  const rx = 19.3 + 0.9 * sin(0.93 * t),
    ry = 15.5 + 0.85 * cos(t)
  if (envelope) {
    c.save()
    c.globalAlpha *= envelope
    c.beginPath()
    c.ellipse(0, 0, rx, ry, 0, 0, tau)
    c.fillStyle = '#3d3777cc'
    c.fill()
    c.restore()
    // A few interruptions in both layers represent nuclear pores.
    for (const side of [-1, 1]) {
      c.beginPath()
      for (let i = 0; i < 66 * envelope; i++) {
        if (i % 11 === 0) continue
        const a = (tau * i) / 66 + t * 0.11
        const q = 0.83 * side + 0.51 * sin(4 * a + t)
        grain(c, (rx + q) * cos(a), (ry + q) * sin(a), 0.65)
      }
      c.fillStyle = side < 0 ? '#bac0ffcd' : '#d4c3ff'
      c.fill()
    }
    c.beginPath()
    for (let i = 0; i < 6 * envelope; i++) {
      const a = (tau * i) / 6 + t * 0.11
      c.moveTo((rx - 1.6) * cos(a), (ry - 1.6) * sin(a))
      c.lineTo((rx + 1.6) * cos(a), (ry + 1.6) * sin(a))
    }
    c.lineWidth = 0.98
    c.strokeStyle = '#a895ff'
    c.stroke()
  }
  for (let j = 0; j < 3; j++) {
    c.beginPath()
    for (let i = 0; i < 122 * dna; i++) {
      const a = (tau * i) / 122
      const turn = (j + 2) * a + t * 0.67 + 0.53 * sin(2 * a)
      const phase = 2.1 * j + t * 0.31
      const x = rx * (0.59 * cos(a + phase) + 0.17 * cos(2 * turn) + 0.042 * cos(i * 2.4))
      const y = ry * (0.55 * sin(turn + j) + 0.16 * cos(5 * a - phase) + 0.066 * sin(i * 4.1))
      grain(c, x, y, 0.39 + 0.24 * sin(t + i * 0.21) ** 2)
    }
    c.fillStyle = ['#b393ffbf', '#ad9dfadc', '#dfceffed'][j]
    c.fill()
  }
  c.restore()
}
