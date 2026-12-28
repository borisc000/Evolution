// All distances are local. +X is the anterior pole, +Y is the clockwise side.
type Context = CanvasRenderingContext2D
const { sin, cos, PI } = Math
const tau = PI * 2
const N = 120

// Fixed seeds keep each particle in the same part of the cell as it deforms.
function specks(count: number, seed: number) {
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  return Array.from({ length: count }, () => ({
    u: rand(),
    v: rand() * 2 - 1,
    phase: rand() * tau,
    size: rand(),
    rate: 0.53 + rand(),
  }))
}

const plasma = specks(244, 3188)
const chromatin = specks(430, 51)
const shades = ['#cc879b8c', '#e49795cf', '#e0a3b174', '#ffab76e6']

function dot(c: Context, x: number, y: number, r: number) {
  if (r < 0.61) {
    c.rect(x - r, y - r, 2 * r, 2 * r)
    return
  }
  c.moveTo(x + r, y)
  c.arc(x, y, r, 0, tau)
}

// The centreline is integrated from the swimming direction. The posterior pole
// follows the head with a lag. A preparatory contraction precedes the strike.
function bend(time: number, anger: number, turn: number) {
  const strike = Math.max(0, (anger - 0.55) / 0.45)
  const windup = Math.max(0, (anger - strike) / 0.55)
  const phase = time * 4.2
  const stretch = 1 + 0.036 * sin(phase) - 0.113 * windup + 0.086 * strike
  const step = (stretch * 289) / N
  let x = 0,
    y = 0
  const axis = Array.from({ length: N + 1 }, (_, i) => {
    const u = i / N
    const tail = (1 - u) ** 3
    const angle =
      turn * (u - 0.5) * 1.14 +
      0.096 * sin(phase + u * 6.1) +
      tail * 0.37 * sin(time * 3.2 + u * 11.3) +
      windup * 0.28 * cos(u * 6.8)
    const tx = cos(angle),
      ty = sin(angle)
    x += tx * step
    y += ty * step
    const waist = 1 + 0.041 * sin(phase + u * 11) + 0.027 * cos(u * 17 + 1.1 * time)
    const radius = (48 * Math.max(0, sin(PI * u)) ** 0.46 * waist * (0.8 + u * 0.4)) / stretch
    // One side folds inward at the oral groove. The opposite lip projects
    // forward as the groove opens. Small ripples travel down the pellicle.
    const groove = Math.exp(-(((u - 0.844) / 0.069) ** 2))
    const upper = radius * (1 + 0.021 * sin(u * 24 - phase) + 0.05 * groove)
    const lower = radius * (1 - (0.21 + 0.15 * strike) * groove + 0.023 * cos(u * 24 + phase))
    return { x, y, tx, ty, upper, lower }
  })
  const origin = axis[N / 2]
  const ox = origin.x,
    oy = origin.y
  for (const p of axis) {
    p.x -= ox
    p.y -= oy
  }

  function at(u: number, v: number) {
    const s = Math.min(N, Math.max(0, u * N))
    const i = Math.min(N - 1, Math.floor(s))
    const p = axis[i],
      q = axis[i + 1],
      k = s - i
    const tx = p.tx + k * (q.tx - p.tx),
      ty = p.ty + k * (q.ty - p.ty)
    const d = v * (v < 0 ? p.upper + k * (q.upper - p.upper) : p.lower + k * (q.lower - p.lower))
    return { x: p.x + k * (q.x - p.x) - d * ty, y: p.y + k * (q.y - p.y) + d * tx, tx, ty }
  }
  // Walk the contour in order so the dotted layers have consistent spacing
  // even when the cell is contracted or turning sharply.
  const hull = new Path2D()
  const contour = []
  let length = 0
  for (let i = 0; i <= 2 * N; i++) {
    const p = at(i < N ? i / N : 2 - i / N, i < N ? -1 : 1)
    if (i) length += Math.hypot(p.x - contour[i - 1].x, p.y - contour[i - 1].y)
    contour.push({ x: p.x, y: p.y, length })
    hull.lineTo(p.x, p.y)
  }
  hull.closePath()
  return { at, hull, contour, length }
}
type Body = ReturnType<typeof bend>

function coat(c: Context, body: Body, t: number, anger: number, turn: number) {
  const { contour, length } = body
  const count = 126
  const outer = new Path2D(),
    inner = new Path2D()
  c.beginPath()
  let k = 0
  for (let i = 0; i < count; i++) {
    const distance = ((i + 0.5) * length) / count
    while (contour[k + 1].length < distance) k++
    const a = contour[k],
      b = contour[k + 1]
    const d = b.length - a.length
    const tx = (b.x - a.x) / d,
      ty = (b.y - a.y) / d
    const x = a.x + (distance - a.length) * tx,
      y = a.y + (distance - a.length) * ty
    const wave = t * 7.6 + 0.29 * i
    const r = 1.18 + 0.11 * sin(wave)
    outer.moveTo(x + r, y)
    outer.arc(x, y, r, 0, tau)
    inner.moveTo(x - 4.1 * ty + 1, y + 4.1 * tx)
    inner.arc(x - 4.1 * ty, y + 4.1 * tx, 1, 0, tau)

    // Delicate cilia trail the swimming direction. The base of the beat
    // leads its tip, and the inner side of a turn takes a shorter stroke.
    if (i % 2 === 0) {
      const span = (6.6 + 1.1 * sin(wave)) * (1 + 0.15 * turn * tx)
      const sweep = (3.8 * sin(wave - 0.85) - 3.5 - 2 * anger) * tx
      c.moveTo(x, y)
      c.quadraticCurveTo(
        x + ty * span * 0.68 + tx * sin(wave),
        y - tx * span * 0.68 + ty * sin(wave),
        x + ty * span + tx * sweep,
        y - tx * span + ty * sweep,
      )
    }
  }
  c.strokeStyle = '#d08b9169'
  c.lineWidth = 0.6
  c.stroke()
  c.fillStyle = '#e18a8aba'
  c.fill(inner)
  c.fillStyle = '#ee938fee'
  c.fill(outer)
}

// A folded strand, resolved as individual dots. Each moves with the body
// plus a smaller displacement within its local neighbourhood.
function interior(c: Context, body: Body, t: number) {
  c.save()
  c.clip(body.hull)
  for (let j = 0; j < shades.length; j++) {
    c.beginPath()
    for (let i = j; i < plasma.length; i += shades.length) {
      const p = plasma[i]
      const a = p.phase + t * p.rate
      const u = 0.085 + 0.83 * p.u + 0.046 * cos(a)
      const v = 0.78 * p.v + 0.09 * sin(a) + 0.04 * sin(4 * a)
      const { x, y } = body.at(u, v)
      dot(c, x, y, 0.49 + 0.61 * p.size + (j === 3 ? 0.18 : 0))
    }
    c.fillStyle = shades[j]
    c.fill()
  }
  for (let j = 0; j < 3; j++) {
    c.beginPath()
    for (let i = j; i < chromatin.length; i += 3) {
      const p = chromatin[i]
      const a = p.u * tau
      const b = 0.45 * t + 4 * a
      const u = 0.5 + 0.147 * sin(3 * a + 0.24 * t) + 0.046 * cos(2 * b) + 0.013 * p.v
      const v = 0.31 * sin(5 * a - 0.36 * t) + 0.15 * cos(3 * b) + 0.07 * sin(p.phase + 0.83 * t)
      const { x, y } = body.at(u, v)
      dot(c, x, y, 0.33 + 0.44 * p.size)
    }
    c.fillStyle = ['#c69ac2c5', '#d8afdef1', '#db9cbaa6'][j]
    c.fill()
  }
  c.restore()
}

export function drawHunter(c: Context, time: number, anger: number, turn = 0): void {
  const body = bend(time, anger, turn)
  c.save()
  c.fillStyle = `rgba(165,70,88,${0.24 + anger * 0.13})`
  c.fill(body.hull)
  c.lineWidth = 1.2
  c.strokeStyle = '#cd7f874b'
  c.stroke(body.hull)
  interior(c, body, time)
  coat(c, body, time, anger, turn)
  c.restore()
}
