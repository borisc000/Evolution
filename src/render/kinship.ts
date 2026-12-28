import { lagoonPartner, lagoonTarget, type Cell, type World, type Vec } from '../sim/index.ts'
import type { actors } from './specimens.ts'

type Brush = CanvasRenderingContext2D
export type Poses = ReturnType<ReturnType<typeof actors>>
type Pose = Pick<Poses, 'angle' | 'scale' | 'outline'>
const { sin, cos, PI, abs } = Math

// Intersect the actual animated contour with the ray towards the other cell.
// Both ends can slide as a cell turns, stretches or folds around food.
export function radiusOn(pose: Pose, angle: number) {
  const u = cos(angle - pose.angle),
    v = sin(angle - pose.angle)
  const nodes = pose.outline
  let r = 0
  for (let i = 0; i < nodes.length; i += 2) {
    const j = (i + 2) % nodes.length
    const a = nodes[i] * v - nodes[i + 1] * u,
      b = nodes[j] * v - nodes[j + 1] * u
    if (a > 0 === b > 0) continue
    const f = a / (a - b)
    const x = nodes[i] + f * (nodes[j] - nodes[i]),
      y = nodes[i + 1] + f * (nodes[j + 1] - nodes[i + 1])
    r = Math.max(r, x * u + y * v)
  }
  return r * pose.scale
}

function tether(c: Brush, w: World, mate: Cell, poses: Poses, t: number, scale: number) {
  const other = poses.bodies.get(mate.id)
  if (!other) return
  const l = w.lagoon!
  const a = w.player
  const dx = mate.x - a.x,
    dy = mate.y - a.y
  const angle = Math.atan2(dy, dx)
  const x0 = radiusOn(poses, angle),
    x1 = Math.hypot(dx, dy) - radiusOn(other, angle + PI)
  const length = x1 - x0
  const color = l.tension > 0.7 ? '#ff9980' : l.tension > 0.47 ? '#ffcd84' : '#82f5db'
  const band = (1 - l.tension) * 4 + 1.6
  const arc = (1 - l.tension) * (12 + 5 * sin(t * 3))
  c.save()
  c.translate(a.x, a.y)
  c.rotate(angle)
  const y = (u: number) => sin(PI * u) * arc
  c.lineCap = 'round'
  for (const side of [-1, 0, 1]) {
    c.strokeStyle = side ? color : '#0b3a46'
    c.lineWidth = side ? 1.4 / scale : 2 * band
    c.globalAlpha = side ? 0.84 : 0.92
    c.beginPath()
    for (let i = 0; i <= 30; i++) {
      const u = i / 30
      c.lineTo(x0 + length * u, y(u) + side * (band + 5 * (2 * u - 1) ** 6))
    }
    c.stroke()
  }
  c.globalAlpha = 1
  for (const x of [x0, x1]) {
    c.fillStyle = color
    for (let j = -1; j <= 1; j++) {
      c.beginPath()
      c.arc(x, j * (band + 2), j ? 2.1 : 3.2, 0, PI * 2)
      c.fill()
    }
  }
  if (abs(l.flow) >= 0.05) {
    const count = Math.ceil(abs(l.flow) / 2)
    for (let i = 0; i < count; i++) {
      const phase = (t * 0.92 + i / count) % 1
      const u = l.flow > 0 ? 1 - phase : phase
      c.save()
      c.translate(x0 + length * u, y(u))
      c.rotate(Math.atan2(PI * arc * cos(PI * u), length) + (l.flow > 0 ? PI : 0))
      c.fillStyle = '#ffcb76'
      c.shadowBlur = 4
      c.shadowColor = '#ffb246'
      c.beginPath()
      c.moveTo(6, 0)
      c.lineTo(-4, -4.4)
      c.lineTo(-2.5, 0)
      c.lineTo(-4, 4.4)
      c.fill()
      c.restore()
    }
  }
  c.restore()
}

// Projected field overlay. All limits are taken from the same passage
// used by the current and the crossing test, even on a westbound route.
export function markPassage(
  c: Brush,
  w: World,
  poses: Poses,
  t: number,
  scale: number,
  cx: number,
  cy: number,
  width: number,
  height: number,
  scope: number,
) {
  const l = w.lagoon,
    gate = l?.passage
  if (!l) return
  const mate = lagoonPartner(w)
  c.save()
  c.translate(cx, cy)
  c.scale(scale, scale)
  c.translate(-w.player.x, -w.player.y)
  if (gate && !w.adhesion) {
    const sign = Math.sign(gate.end.x - gate.start.x)
    const { start, end, halfWidth: h } = gate
    c.save()
    c.translate(start.x, start.y)
    c.scale(sign, 1)
    const span = abs(end.x - start.x)
    c.lineWidth = 1 / scale
    c.setLineDash([4, 11])
    c.strokeStyle = '#f7c48766'
    c.strokeRect(0, -h, span, h * 2)
    c.setLineDash([])
    for (const x of [0, span]) {
      c.strokeStyle = x ? '#7cdabd8c' : '#ffd58a83'
      c.lineWidth = 1.7 / scale
      c.beginPath()
      c.moveTo(x, -h)
      c.lineTo(x, h)
      c.stroke()
      for (let j = 0; j < 170; j++) {
        const u = (j * 0.618034 + t * 0.021) % 1
        const d = sin(PI * u) * cos(3 * t + j * 1.74) * 14
        c.beginPath()
        c.fillStyle = x ? '#7efedfb0' : '#ffd497b3'
        c.arc(x + d, h * (u * 2 - 1), 0.7 + (j % 3) * 0.55, 0, PI * 2)
        c.fill()
      }
    }
    c.lineWidth = 1.65 / scale
    c.lineJoin = 'round'
    for (let i = 0; i < 11; i++)
      for (const side of [-1, 1]) {
        const x = ((i + 0.45) * span) / 11
        const y = side * h * 0.63
        c.strokeStyle = 'rgba(255,211,153,' + (0.32 + 0.18 * cos(t * 3 - i)) + ')'
        c.beginPath()
        c.moveTo(x - 5, y - 8)
        c.lineTo(x + 3, y)
        c.lineTo(x - 5, y + 8)
        c.stroke()
      }
    c.restore()
  }
  if (l.linked && mate) tether(c, w, mate, poses, t, scale)
  c.restore()
  if (!mate || scope > 0.25) return
  const target = lagoonTarget(w)
  if (!target || l.crossed) return
  const dx = (target.x - w.player.x) * scale,
    dy = (target.y - w.player.y) * scale
  const d = Math.hypot(dx, dy)
  if (d < 146 * scale) return
  const u = Math.max(
    0,
    Math.min(
      1,
      dx > 0 ? (width - 94 - cx) / dx : dx < 0 ? (94 - cx) / dx : 1,
      dy > 0 ? (height - 100 - cy) / dy : dy < 0 ? (104 - cy) / dy : 1,
    ),
  )
  const a = Math.atan2(dy, dx)
  const tag = l.linked ? (l.entered ? 'Salida' : 'Entrada') : 'Pariente'
  const color = l.linked ? (l.entered ? '#90f7d9' : '#ffd094') : '#b2deff'
  const tx = cx + dx * u,
    ty = cy + dy * u
  c.save()
  c.translate(tx, ty)
  c.shadowBlur = 4
  c.shadowColor = '#001a22'
  c.fillStyle = color
  c.strokeStyle = color
  if (u < 1 || l.linked) {
    c.save()
    c.rotate(a)
    c.beginPath()
    c.moveTo(11, 0)
    c.lineTo(-7, -8)
    c.lineTo(-3, 0)
    c.lineTo(-7, 8)
    c.fill()
    c.restore()
    c.textAlign = 'center'
    c.font = '650 13px "Manrope Variable", sans-serif'
    c.fillText(tag, 0, 27)
  }
  c.restore()
}
