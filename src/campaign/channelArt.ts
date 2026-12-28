import { dot, tau, type Brush } from '../art/organelles.ts'
import { rng } from '../render/water.ts'
import type { Vec } from '../sim/world.ts'
import {
  cloudPosition,
  driftDuration,
  goal,
  goalRadius,
  legs,
  percent,
  type Channel,
} from './channel.ts'
import { annotateMicrobe } from './microbeLabels.ts'
import { insideCount, pulseSpan, wallAt, type Origin } from './origin.ts'
import { drawVesicle } from './originArt.ts'

const { cos, sin, PI } = Math
const rand = rng(109)
// Two normal coordinates give the same radial density as outsideAt. The
// azimuth drifts with radius so eddies do not move as a single rigid disk.
const specks = Array.from({ length: 2200 }, () => ({
  r: Math.sqrt(-2 * Math.log(1 - rand())),
  a: tau * rand(),
  z: rand(),
  w: rand(),
}))
const amber = '#ffc275',
  mint = '#8df3cd'
function halo(c: Brush, p: Vec, r: number, center: string) {
  const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
  g.addColorStop(0, center)
  g.addColorStop(1, 'transparent')
  c.fillStyle = g
  dot(c, p.x, p.y, r)
}

function water(c: Brush, ch: Channel, t: number) {
  const direction = Math.sign(goal(ch).x)
  c.lineWidth = 0.85
  for (let j = 0; j < 22; j++) {
    const y = (j - 10) * 40
    const slope = (x: number) =>
      y + 24 * sin(x / 135 + t * 0.29 + j * 0.17) + 8 * cos(x / 68 + j * 0.38 - t * 0.27)
    c.beginPath()
    for (let i = -800; i <= 800; i += 16) c.lineTo(i, slope(i))
    c.strokeStyle = '#3881991b'
    c.stroke()
    c.beginPath()
    for (let i = 0; i < 31; i++) {
      const a = specks[j * 31 + i]
      const x = direction * (((a.z * 1500 + t * (13 + 17 * a.w)) % 1500) - 750)
      const h = 14 * sin(a.a)
      c.moveTo(x, slope(x) + h)
      const next = x - direction * (1 + 8 * a.w)
      c.lineTo(next, slope(next) + h)
    }
    c.strokeStyle = '#66c4d95b'
    c.stroke()
  }
  c.fillStyle = '#ffbf677c'
  for (let i = 0; i < legs[ch.leg].base * 2280; i++) {
    const { z, a, w } = specks[i]
    dot(c, (z - 0.5) * 1280 + 8 * sin(a + t), (w - 0.5) * 740 + 6 * cos(1.4 * t + a), 1.1)
  }
}

function plume(c: Brush, ch: Channel, t: number) {
  const center = cloudPosition(ch)
  const { spread } = legs[ch.leg]
  halo(c, center, spread * 2.1, '#ffac4040')
  c.save()
  c.translate(center.x, center.y)
  const count = 2100 * (spread / 85) ** 2
  for (let i = 0; i < count; i++) {
    const p = specks[i]
    const a = p.a + 0.32 * sin(t * 0.34 + p.r * 3) + (0.22 * t) / (1 + p.r) + 0.018 * cos(t + p.a)
    const r = spread * p.r + 4 * sin(t + p.a * 4) + 6 * cos(t * 0.91 + p.a * 7 + p.r)
    const x = r * cos(a) + 3 * sin(t * 1.9 + p.z * 21)
    const y = r * sin(a) + 3 * cos(t * 1.7 + p.w * 18)
    c.fillStyle = p.z > 0.89 ? '#ffda91ed' : p.z > 0.59 ? '#ffc373ac' : '#ffb45c67'
    dot(c, x, y, 0.53 + 1.3 * p.z ** 2)
    if (p.z > 0.92) {
      c.fillStyle = '#ffb45222'
      dot(c, x, y, 4)
    }
  }
  c.restore()
}

function mark(c: Brush, x: number, y: number, angle: number, color: string, size: number) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.strokeStyle = color
  c.lineWidth = 1.6
  c.beginPath()
  c.moveTo(-size, -size * 0.7)
  c.lineTo(0, 0)
  c.lineTo(-size, size * 0.7)
  c.stroke()
  c.restore()
}

function label(c: Brush, p: Vec, text: string, color: string) {
  c.save()
  c.font = '650 14px "Manrope Variable", sans-serif'
  c.textAlign = 'center'
  c.lineWidth = 4
  c.strokeStyle = '#03212de0'
  c.strokeText(text, p.x, p.y)
  c.fillStyle = color
  c.fillText(text, p.x, p.y)
  c.restore()
}

function course(c: Brush, ch: Channel, t: number, observing: boolean) {
  const leg = legs[ch.leg]
  const end = goal(ch)
  const ready = ch.travel >= 0 && ch.inside >= leg.minimum
  const u = Math.max(0, ch.travel / driftDuration(ch))
  c.save()
  // Amber dashes predict the path of the plume. The short cut stays open.
  c.beginPath()
  for (let i = 0; i <= 100 && u < 1; i++) {
    const p = cloudPosition(ch, u + ((1 - u) * i) / 100)
    c.lineTo(p.x, p.y)
  }
  c.lineWidth = 1.45
  c.strokeStyle = '#fed69493'
  c.setLineDash([2, 8])
  c.lineDashOffset = -t * 6
  c.stroke()
  c.setLineDash([])
  for (const f of [0.21, 0.54, 0.85]) {
    if (f <= u) continue
    const p = cloudPosition(ch, f),
      q = cloudPosition(ch, f + 0.01)
    mark(c, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), '#ffda9db8', 6)
  }
  c.translate(end.x, end.y)
  halo(c, { x: 0, y: 0 }, 95, ready ? '#56ffd23d' : '#61b8cd1a')
  const tint = ready ? mint : '#9dc9d6'
  c.strokeStyle = tint
  c.lineWidth = 1.3
  c.beginPath()
  c.arc(0, 0, goalRadius, 0, tau)
  c.stroke()
  c.beginPath()
  for (let i = 0; i < 40; i++) {
    const a = (tau * i) / 40
    const r = i % 10 === 0 ? 57 : 50
    c.moveTo(48 * cos(a), 48 * sin(a))
    c.lineTo(r * cos(a), r * sin(a))
  }
  c.stroke()
  c.strokeStyle = ready ? '#77eaccad' : '#97cbde61'
  c.beginPath()
  c.arc(0, 0, goalRadius - 6 + 4 * sin(t * 2), 0, tau)
  c.stroke()
  if (!observing) {
    label(c, { x: 0, y: -76 }, 'Destino ' + (ch.leg + 1) + ' / 3', tint)
    label(c, { x: 0, y: 5 }, '≥ ' + percent(leg.minimum), tint)
  }
  c.restore()
}

// Tracers moving at the membrane are distinct from the population inside.
// Both directions remain visible at equilibrium.
function tracers(c: Brush, s: Origin, observing: boolean) {
  const ch = s.channel!
  const t = ch.time
  c.save()
  c.translate(s.player.x, s.player.y)
  c.fillStyle = '#ffce82c9'
  for (let i = 0; i < ch.inside * 164; i++) {
    const p = specks[i]
    const a = p.a + t * (p.w - 0.5) * 0.74 + 0.07 * sin(i + t * 2)
    const r = (wallAt(s, a) - 10) * Math.sqrt(p.z) * (0.95 + 0.05 * sin(i + 2 * t))
    dot(c, r * cos(a), r * sin(a), 0.79 + 0.86 * p.w)
  }
  if (s.pulse) {
    const phase = 1 - s.pulse / pulseSpan(s)
    c.strokeStyle = '#85cdff'
    c.lineWidth = 2.4
    c.beginPath()
    c.arc(0, 0, 85, -PI / 2, tau * (1 - phase) - PI / 2)
    c.stroke()
    c.strokeStyle = '#92d8fc58'
    c.lineWidth = 1
    c.beginPath()
    c.arc(0, 0, 88 + phase * 45, 0, tau)
    c.stroke()
  }
  for (const d of [-1, 1]) {
    const flow = d === 1 ? ch.outflow : ch.inflow
    const n = Math.min(54, flow * 122)
    for (let i = 0; i < n; i++) {
      const f = (i * 0.618 + t * 0.68 + (d === 1 ? 0.35 : 0)) % 1
      const a = i * 2.4 + t * 0.09 + d * 0.53
      const r = wallAt(s, a) + d * (f - 0.5) * 52
      const u = cos(a),
        v = sin(a)
      c.globalAlpha = Math.min(1, n - i) * sin(PI * f)
      c.strokeStyle = '#ffbb666e'
      c.lineWidth = 1.5
      c.beginPath()
      c.moveTo(u * r, v * r)
      c.lineTo(u * (r - d * 11), v * (r - d * 11))
      c.stroke()
      c.fillStyle = '#ffe4aa'
      dot(c, r * u, r * v, 1.96)
    }
    c.globalAlpha = 1
    if (observing && flow > 0) {
      // Fixed radial arrows show gross flux, width proportional to rate.
      const a = d === 1 ? 0.51 : -0.51
      const r = wallAt(s, a)
      const r1 = r - 20 * d,
        r2 = r + 20 * d
      c.lineWidth = 1 + Math.min(4, flow * 10)
      c.strokeStyle = amber
      c.beginPath()
      c.moveTo(r1 * cos(a), r1 * sin(a))
      c.lineTo(r2 * cos(a), r2 * sin(a))
      c.stroke()
      mark(c, r2 * cos(a), r2 * sin(a), a + (d === 1 ? 0 : PI), amber, 5)
    }
  }
  c.restore()
}

function annotations(c: Brush, s: Origin) {
  const ch = s.channel!
  const { x, y } = s.player
  const group = s.aperture!.groups.find((g) => g.inside)!
  const tip = (a: number, dr = 0) => ({
    x: x + (wallAt(s, a) + dr) * cos(a),
    y: y + (wallAt(s, a) + dr) * sin(a),
  })
  const units = (n: number) => n.toFixed(3).replace('.', ',') + ' u/s'
  annotateMicrobe(c, s.player, [
    { point: tip(-0.51, -20), color: amber, name: 'Entrada de soluto', note: units(ch.inflow) },
    { point: tip(0.51, 20), color: amber, name: 'Salida de soluto', note: units(ch.outflow) },
    {
      point: tip(-2.52),
      color: mint,
      name: 'Bicapa permeable',
      note: ch.membrane === 'rapid' ? 'Intercambio rápido' : 'Retención',
    },
    {
      point: { x: x + group.x, y: y + group.y },
      restingPoint: { x: x - 64, y: y + 52 },
      color: '#d3b8ff',
      name: 'Agregado retenido',
      note: insideCount(s) + ' de 6 en el interior',
    },
  ])
}

export function drawChannel(c: Brush, s: Origin, t: number, observing: boolean, guides = 1) {
  const ch = s.channel!
  c.save()
  c.lineJoin = c.lineCap = 'round'
  water(c, ch, t)
  plume(c, ch, t)
  c.save()
  c.globalAlpha *= guides
  if (!s.complete) course(c, ch, t, observing)
  const cloud = cloudPosition(ch)
  const distance = Math.hypot(cloud.x - s.player.x, cloud.y - s.player.y)
  if (!s.complete && !observing && distance > 116)
    label(c, { x: cloud.x, y: cloud.y - 66 }, 'Soluto neutro', amber)
  c.restore()
  drawVesicle(c, s, t)
  tracers(c, s, observing)
  c.globalAlpha *= guides
  if (observing) annotations(c, s)
  else if (!s.complete) {
    const need = ch.travel < 0 || ch.inside < legs[ch.leg].minimum
    const p = need ? cloud : goal(ch)
    const a = Math.atan2(p.y - s.player.y, p.x - s.player.x)
    if (Math.hypot(p.x - s.player.x, p.y - s.player.y) > 88) {
      const r = 98 + sin(t * 4) * 4
      mark(c, s.player.x + r * cos(a), s.player.y + r * sin(a), a, need ? amber : mint, 8)
    }
    if (s.target) {
      c.lineWidth = 1
      c.strokeStyle = '#ddfff1bd'
      c.beginPath()
      c.arc(s.target.x, s.target.y, 6.5, 0, tau)
      c.stroke()
    }
  }
  c.restore()
}
