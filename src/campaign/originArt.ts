import { dot, tau, type Brush } from '../art/organelles.ts'
import { annotateMicrobe, type Label } from './microbeLabels.ts'
import { inheritanceOf, streamAxis, testDuration } from './assembly.ts'
import {
  aggregates,
  aggregateSize,
  halfGap,
  intakeInterval,
  lipidAngle,
  openingAngle,
  pulseSpan,
  reach,
  retention,
  sectorAngle,
  sectorWidth,
  sectors,
  stabilization,
  wallAt,
  wanted,
  type Mote,
  type Origin,
} from './origin.ts'

const { cos, sin, hypot, PI } = Math
const colors = { mint: '#79e9cb', amber: '#ffbd70' }

function river(c: Brush, s: Origin, t: number) {
  const a = s.assembly!
  const current = t - a.backflow
  // Water tracers follow the same travelling centreline as the drag force.
  // A sweeping wave crosses the quiet water as the current reverses.
  const surge = Math.sin((PI * a.test) / testDuration)
  for (let i = 0; i < 1090; i++) {
    const h = ((i * 0.61803399) % 1) * 2 - 1
    const speed = 8 + 62 * (1 - h * h) ** 2
    const x = ((((i * 187.71 + current * speed) % 800) + 800) % 800) - 400
    const y = streamAxis(x, s.time) + h * 115 + sin(i * 4.7 + t * 1.2) * 6
    const d = 0.62 + 1.18 * ((i * 0.754878) % 1) ** 3
    c.fillStyle = i % 4 ? '#67bcdb56' : '#76cbe99c'
    c.fillRect(x, y, d, d)
    if (i % 12 === 0) {
      const len = (1 - 2 * a.reversal) * speed * 0.23
      line(c, x, y, x - len, y - 0.25 * len * cos(x / 124 + s.time * 0.47), '#86dff89c', 0.77)
    }
    if (surge > 0.1 && i % 2 === 0) {
      const y2 = h * 205 + 4 * sin(t + i)
      line(c, x, y2, x + surge * 14, y2 + 2 * cos(t + i), '#88cfe482', 0.81)
    }
  }
}

function arc(c: Brush, x: number, y: number, r: number, color: string, width: number, portion = 1) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.arc(x, y, r, -PI / 2, tau * portion - PI / 2)
  c.stroke()
}

function line(
  c: Brush,
  x: number,
  y: number,
  x2: number,
  y2: number,
  color: string,
  width: number,
) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x2, y2)
  c.stroke()
}

function freeMotes(c: Brush, s: Origin, time: number) {
  const free = s.motes.filter((p) => p.phase === 'free' && (!s.channel || p.kind === 'mint'))
  const needs = wanted(s)
  const range = reach(s)
  const proto = s.stage === '0B'
  const selected = s.assembly?.target
  const preferred = selected != null ? s.motes[selected] : null
  let nearest: Mote | undefined
  let best = Infinity
  const { x, y } = s.player
  // A contact only represents a reversible attraction. The closed chains
  // drawn around the focus below are the bonds that survived stabilization.
  if (s.assembly) {
    for (const link of s.assembly.links) {
      const p = s.motes[link.a],
        q = s.motes[link.b]
      if (hypot(p.x - q.x, p.y - q.y) > 42) continue
      line(c, p.x, p.y, q.x, q.y, link.life < 0.35 ? '#ffb2728c' : '#9ad3dd91', 1.06)
    }
  } else if (!proto)
    for (let i = 0; i < free.length; ++i) {
      const a = free[i]
      for (let j = i + 1; j < free.length; ++j) {
        const b = free[j]
        const d2 = (a.x - b.x) ** 2 + (a.y - b.y) ** 2
        if (a.kind !== b.kind && d2 < 36 ** 2) {
          line(c, a.x, a.y, b.x, b.y, '#88d8c34d', 0.82)
        }
      }
    }
  for (const p of free) {
    const d = hypot(p.x - x, p.y - y)
    if (needs[p.kind] && d < best) {
      best = d
      nearest = p
    }
    const pulled =
      s.active && d < range && needs[p.kind] && (!preferred || preferred.kind === p.kind)
    const color = colors[p.kind]
    const a = p.id * 2.4 + time * 0.62
    const px = p.x + 1.16 * cos(a),
      py = p.y + 1.16 * sin(1.4 * a)
    const angle = pulled ? Math.atan2(y - p.y, x - p.x) : a
    if (preferred === p) arc(c, px, py, 11.2, color + 'cb', 1.23)
    const ux = cos(angle),
      uy = sin(angle)
    // Small tracer grains reveal the inward path without adding resources.
    c.fillStyle = color + (pulled ? 'ae' : '84')
    c.beginPath()
    for (let j = 0; j < 28; j++) {
      const theta = j * 2.4 + a + 0.64 * sin(time + j)
      const r = 4 + 19 * (j / 28) ** 1.8
      const tail = pulled ? 0.93 * j : 0
      const dx = r * cos(theta) - ux * tail
      const dy = r * sin(theta) - uy * tail
      const size = 0.42 + 0.79 * cos(a + 3.8 * j) ** 4
      c.moveTo(px + dx + size, py + dy)
      c.arc(px + dx, py + dy, size, 0, tau)
    }
    c.fill()
    if (pulled) {
      line(c, px, py, px - ux * 23, py - uy * 23, color + '64', 0.81)
    }
    c.fillStyle = color
    if (proto && p.kind === 'mint') {
      for (const side of [-1, 1]) {
        const lx = px - uy * side * 1.2,
          ly = py + ux * side * 1.2
        line(
          c,
          lx,
          ly,
          lx - ux * 8 - side * uy * 1.3,
          ly - uy * 8 + side * ux * 1.3,
          '#7ce3ceb8',
          1.35,
        )
      }
      dot(c, px, py, 3.47)
    } else if (p.kind === 'amber') {
      dot(c, px, py, 3.05)
      dot(c, px + 4 * ux - 2.8 * uy, py + 4 * uy + 2.8 * ux, 1.35)
      dot(c, px + 4 * ux + 2.8 * uy, py + 4 * uy - 2.8 * ux, 1.35)
    } else {
      line(c, px, py, px + 6.6 * ux, py + 6.6 * uy, color, 1.21)
      dot(c, px, py, 2.95)
      dot(c, px + 6.6 * ux, py + 6.6 * uy, 2.03)
    }
  }
  // When the local patch is exhausted, point to the closest useful mote.
  if (nearest && best > range && s.active) {
    const ux = (nearest.x - x) / best,
      uy = (nearest.y - y) / best
    const color = colors[nearest.kind]
    c.fillStyle = color + '98'
    for (let d = 75; d < best - 12; d += 7) {
      const r = d + ((time * 14) % 7)
      dot(c, x + ux * r, y + uy * r, 0.92)
    }
    arc(c, nearest.x, nearest.y, 11 + 1.2 * sin(time * 4), color + 'aa', 1)
  }
}

function attraction(c: Brush, s: Origin, t: number) {
  const { x, y } = s.player
  const r = reach(s)
  const active = s.active
  const focused = s.stage === '0A' && s.bonus === 'focus' && active
  const extended = s.bonus === 'mobility' && s.pulse > 0
  if (s.assembly && s.bonds === aggregates && !active) return
  if (s.stage === '0A' || active || s.pulse) {
    const count = focused ? 118 : 94
    c.fillStyle = focused
      ? '#85f6d5d4'
      : extended
        ? '#91cfffbc'
        : active
          ? '#71dec49d'
          : '#82dac849'
    for (let i = 0; i < count; ++i) {
      const a = (tau * i) / count + t * 0.07
      dot(c, x + r * cos(a), y + r * sin(a), i % 2 ? 0.67 : 1.05)
    }
  }
  if (s.pulse) {
    const phase = Math.min(1, s.pulse / pulseSpan(s))
    const front = (1 - phase) * r
    if (extended) {
      c.save()
      c.globalAlpha *= Math.min(1, phase * 4)
      arc(c, x, y, front, '#a5ddffb8', 1.15)
      if (front > 6) arc(c, x, y, front - 6, '#a5ddff65', 0.85)
      c.restore()
    } else arc(c, x, y, front, '#b1f9dc98', 1.4 * phase)
  }
  if (s.target) {
    arc(c, s.target.x, s.target.y, 6.5, '#ddfff1a0', 1)
  }
}

function focus(c: Brush, s: Origin, t: number) {
  const { x, y } = s.player
  if (s.assembly && s.bonds === aggregates && !s.active) {
    arc(c, x, y, 63, '#aacbd949', 0.9)
    arc(c, x, y, 63, '#98ecffda', 1.8, s.assembly.test / testDuration)
    return
  }
  const rotation = s.time * 0.32
  // Six vacant sites. When a product stabilizes the actual eight captured
  // motes settle into its place and follow the field to the next shoal.
  for (let i = s.assembly ? aggregates : s.bonds; i < aggregates; ++i) {
    const a = rotation + (i * tau) / aggregates
    const dx = x + 44 * cos(a),
      dy = y + 44 * sin(a)
    c.fillStyle = '#a7d7e7a6'
    for (let j = 0; j < aggregateSize; ++j) {
      const b = (tau * j) / aggregateSize - t * 0.53
      dot(c, dx + 10 * cos(b), dy + 10 * sin(b), 1.5)
    }
  }
  // The field is a visualization, separate from the finite pool of motes.
  for (let i = 0; i < (s.assembly ? 390 : 570); ++i) {
    const f = (i * 0.61803 + t * 0.085 + s.flow) % 1
    const r = 8 + 81 * (1 - f)
    const a =
      (tau * (i % aggregates)) / aggregates + 3.6 * f + 0.41 * sin(i * 18.1 + t * 0.48) - t * 0.26
    c.fillStyle = i % 3 ? '#72d5cc80' : '#aca4fcc3'
    const size = 0.74 + f * 1.18
    c.fillRect(x + r * cos(a), y + r * sin(a), size, size)
  }
  c.fillStyle = '#113540ad'
  dot(c, x, y, 27)
  c.fillStyle = '#dafff6'
  dot(c, x, y, 3.26)
  arc(c, x, y, 7.6 + 0.96 * sin(t * 3), '#9aefd7c0', 1.12)
  arc(c, x, y, 27, '#6ec6c4cf', 1.12)
  if (s.held) arc(c, x, y, 27, '#c8fff0', 2.54, s.assembly ? s.held : s.held / stabilization)
  if (s.assembly) {
    const loose = s.motes.filter((p) => p.phase === 'loose').sort((p, q) => p.slot - q.slot)
    const color = s.assembly.strain > 0.55 ? '#ffc076cf' : '#a7eed8bd'
    for (let i = 1; i < loose.length; i++) {
      const p = loose[i - 1],
        q = loose[i]
      line(c, p.x, p.y, q.x, q.y, color, 1.25)
    }
    if (loose.length === aggregateSize)
      line(c, loose[0].x, loose[0].y, loose[7].x, loose[7].y, color, 1.25)
    if (s.assembly.strain > 0.55 && loose.length) {
      const p = loose.at(-1)!
      arc(c, p.x, p.y, 6 + 0.6 * sin(t * 7), color, 1)
    }
  }
}

// Through the opening only the watery interior is visible. The two rows
// of polar heads meet their tails at the middle of each occupied sector.
function bilayer(c: Brush, s: Origin) {
  const { x, y } = s.player
  const gate = s.aperture
  const opening = openingAngle(s)
  const gap = halfGap(s)
  const edge = gate?.growth
  for (const p of s.motes) {
    if (p.phase !== 'wall' && p.phase !== 'edge') continue
    let center = lipidAngle(s, p.slot)
    let width = sectorWidth
    if (edge && p.phase === 'edge') {
      width *= edge.fraction
      center = opening + edge.side * (gap + width / 2)
      c.fillStyle = '#c1fae0'
      dot(c, p.x, p.y, 3)
    }
    const count = Math.ceil((width / sectorWidth) * 5)
    for (let j = 0; j < count; ++j) {
      const a = center + ((j + 0.5) / count - 0.5) * width
      const radius = wallAt(s, a)
      const u = cos(a),
        v = sin(a)
      const cx = x + radius * u,
        cy = y + radius * v
      for (const side of [-1, 1]) {
        const hx = cx + side * 3.6 * u,
          hy = cy + side * 3.6 * v
        for (const tail of [-0.7, 0.7]) {
          line(c, hx, hy, cx - tail * v, cy + tail * u, '#66cdafac', 0.74)
        }
        c.fillStyle = side > 0 ? '#83eac6' : '#5ec7b0'
        dot(c, hx, hy, side > 0 ? 1.31 : 1.12)
      }
    }
  }
  if (gap === 0) return
  for (const side of [-1, 1]) {
    const a = opening + side * gap
    const r = wallAt(s, a)
    c.fillStyle = '#c3ffe2'
    dot(c, x + r * cos(a), y + r * sin(a), 2.35)
  }
  // A pair of ticks marks the real direction of escape. A pulse adds a
  // temporary row of blue tracers in the gap, distinct from the lipids.
  const u = cos(opening),
    v = sin(opening)
  const radius = wallAt(s, opening)
  for (const side of [-1, 1]) {
    line(
      c,
      x + (radius + 5) * u - side * 6 * v,
      y + (radius + 5) * v + side * 6 * u,
      x + (radius + 11) * u,
      y + (radius + 11) * v,
      '#b8dcf5dc',
      1.6,
    )
  }
  if (s.pulse) {
    c.fillStyle = '#96d6ffe3'
    const n = Math.ceil(gap * 29)
    for (let i = 0; i < n; i++) {
      const a = opening + ((2 * (i + 0.5)) / n - 1) * gap
      const r = wallAt(s, a)
      dot(c, x + r * cos(a), y + r * sin(a), 1.08)
    }
  }
}

function water(c: Brush, s: Origin, t: number) {
  // Paired blue flecks trace the ambient current. Their motion and number
  // are independent of both the amber solute and captured material.
  c.fillStyle = '#67c8f278'
  for (let i = 0; i < 260; i++) {
    const y = ((i * 197.7) % 504) - 252 + sin(i + 0.73 * t) * 6
    const x = ((i * 111.31 + 13 * t + 8 * sin(0.73 * t) + 11 * sin(y * 0.08)) % 788) - 394
    const r = i % 5 === 0 ? 1.24 : 0.78
    dot(c, x, y, r)
    dot(c, x - 3, y + 0.45, 0.62 * r)
  }
  for (const g of s.aperture?.groups ?? []) {
    if (g.inside) continue
    const x = g.x + s.player.x,
      y = g.y + s.player.y
    const r = 14 + 1.4 * sin(t * 3.1)
    for (const a of [-0.8, Math.PI - 0.8]) {
      c.beginPath()
      c.arc(x, y, r, a, a + 1.6)
      c.lineWidth = 1.4
      c.strokeStyle = '#c2aaffd2'
      c.stroke()
    }
  }
}

function vesicle(c: Brush, s: Origin, t: number) {
  const { x, y } = s.player
  const outline = new Path2D()
  for (let i = 0; i < s.wall.length; ++i) {
    const a = (i * tau) / s.wall.length
    const r = s.wall[i].r
    outline.lineTo(x + r * cos(a), y + r * sin(a))
  }
  outline.closePath()
  if (s.channel && halfGap(s) > 0) {
    const a = openingAngle(s)
    const r = wallAt(s, a)
    const gradient = c.createLinearGradient(x, y, x + r * cos(a), y + r * sin(a))
    gradient.addColorStop(0, '#11434bd7')
    gradient.addColorStop(
      1,
      '#11434b' + Math.round(215 - 165 * Math.min(1, halfGap(s))).toString(16),
    )
    c.fillStyle = gradient
  } else c.fillStyle = '#11434bd7'
  c.fill(outline)
  if (!s.channel) {
    c.lineWidth = 0.92
    c.setLineDash([1.4, 4])
    c.strokeStyle = '#71c7bd92'
    c.stroke(outline)
    c.setLineDash([])
  }
  // Tracers cross the local contour in time with each successful uptake.
  if (s.bonus === 'focus' && s.active && s.intake > 0) {
    const phase = Math.min(1, s.intake / intakeInterval(s))
    c.fillStyle = '#a3ffdfd4'
    for (let i = 0; i < s.wall.length; i += 3) {
      const a = (i * tau) / s.wall.length
      const r = s.wall[i].r + 23 * phase - 10
      dot(c, x + r * cos(a), y + r * sin(a), 1.45 * sin(PI * phase))
    }
  }
  for (let i = 0; i < 270; ++i) {
    const a = i * 2.4 + t * (0.31 * cos(i * 1.23))
    const r = (0.16 + 0.76 * Math.sqrt((i % 61) / 61)) * wallAt(s, a)
    c.fillStyle = i % 3 ? '#60c2bb94' : '#9edbd59c'
    dot(c, x + r * cos(a), y + r * sin(a), 0.47 + 0.51 * sin(a) ** 2)
  }
  if (s.channel) return bilayer(c, s)
  for (const p of s.motes) {
    if (p.phase !== 'wall') continue
    const a = sectorAngle(p.slot)
    // Each lipid travels from the uptake site to a growing edge.
    const remaining = hypot(x + wallAt(s, a) * cos(a) - p.x, y + wallAt(s, a) * sin(a) - p.y)
    if (remaining > 12) {
      c.fillStyle = colors.mint
      dot(c, p.x, p.y, 3.35)
      continue
    }
    const b = tau / sectors
    const segment = new Path2D()
    for (let j = -3; j <= 3; j++) {
      const phi = a + (b * j) / 6
      const r = wallAt(s, phi)
      segment.lineTo(x + r * cos(phi), y + r * sin(phi))
    }
    c.lineWidth = 4.9
    c.strokeStyle = '#18575c'
    c.stroke(segment)
    for (let j = -2; j <= 2; j++) {
      const phi = a + (b * j) / 5
      const r = wallAt(s, phi)
      c.fillStyle = '#7de7c6'
      dot(c, x + (r + 2.42) * cos(phi), y + (r + 2.42) * sin(phi), 1.31)
      c.fillStyle = '#6bc3b2'
      dot(c, x + (r - 2.3) * cos(phi), y + (r - 2.3) * sin(phi), 1.02)
    }
  }
  if (s.held) arc(c, x, y, 87, '#91f2d1', 1.8, Math.min(1, s.held / retention))
}

function products(c: Brush, s: Origin, t: number, insideOnly = false) {
  const proto = s.stage === '0B'
  const bound = s.motes
    .filter(
      (p) =>
        p.phase === 'bond' &&
        (!insideOnly || (s.aperture?.groups[Math.floor(p.slot / aggregateSize)].inside ?? true)),
    )
    .sort((a, b) => a.slot - b.slot)
  for (let i = 0; i < bound.length; i += aggregateSize) {
    const ring = new Path2D()
    for (let j = i; j < i + aggregateSize; ++j) ring.lineTo(bound[j].x, bound[j].y)
    ring.closePath()
    c.lineWidth = 1.15
    c.strokeStyle = proto ? '#afa9e089' : '#c2f4edbc'
    c.stroke(ring)
  }
  for (const p of s.channel || insideOnly ? bound : s.motes) {
    if (p.phase === 'free' || p.phase === 'wall' || p.phase === 'edge') continue
    if (p.phase === 'bond') {
      c.fillStyle = proto ? '#afa7ffbd' : colors[p.kind] + '74'
      for (let j = 0; j < 10; j++) {
        const a = p.id * 6.7 + j * 2.4 + t * 0.49
        const r = 2 + j * 0.43
        const d = 0.8 + 0.65 * sin(1.7 * a) ** 2
        c.fillRect(p.x + r * cos(a), p.y + r * sin(a), d, d)
      }
    }
    c.fillStyle = s.channel ? '#cbb2ff' : proto && p.phase === 'bond' ? '#bdb0ef' : colors[p.kind]
    dot(c, p.x, p.y, s.channel ? 2.08 : p.phase === 'store' ? 3.5 : proto ? 1.66 : 2.99)
    if (s.inheritance && p.phase === 'bond') {
      c.fillStyle = colors[p.kind]
      dot(c, p.x, p.y, 1.15)
    }
  }
}

export function drawVesicle(c: Brush, s: Origin, t: number) {
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  vesicle(c, s, t)
  products(c, s, t, true)
  c.restore()
}

export function drawOrigin(c: Brush, s: Origin, time: number, observing: boolean) {
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  if (s.assembly) river(c, s, time)
  if (s.channel) water(c, s, time)
  attraction(c, s, time)
  freeMotes(c, s, time)
  if (s.stage === '0A') focus(c, s, time)
  else vesicle(c, s, time)
  products(c, s, time)
  if (observing) {
    const proto = s.stage === '0B'
    const { x, y } = s.player
    const labels: Label[] = []
    const product = s.motes.find(
      (p) =>
        p.phase === 'bond' &&
        (s.aperture?.groups[Math.floor(p.slot / aggregateSize)].inside ?? true),
    )
    if (product) {
      const info = inheritanceOf(s)
      labels.push({
        point: product,
        color: '#c9b9ff',
        name: s.inheritance ? 'Mezcla de 0A' : s.assembly ? 'Motas agrupadas' : 'Agregado estable',
        note:
          s.inheritance || s.assembly
            ? `${info.mint} turquesa · ${info.amber} ámbar`
            : proto
              ? 'Del medio al interior'
              : 'Ocho partículas unidas',
      })
    }
    if (proto) {
      const a = s.channel ? lipidAngle(s, Math.floor(s.lipids / 2)) : sectorAngle(0)
      const r = wallAt(s, a)
      labels.push({
        point: { x: x + r * cos(a), y: y + r * sin(a) },
        color: colors.mint,
        name: 'Bicapa lipídica',
        note: s.lipids === sectors ? 'Retiene la reserva' : 'En formación',
      })
      const stored = s.motes.find((p) => p.phase === 'store')
      if (s.channel) {
        const a = openingAngle(s)
        const r = wallAt(s, a)
        if (halfGap(s) > 0)
          labels.push({
            point: { x: x + r * cos(a), y: y + r * sin(a) },
            color: '#94d8ff',
            name: 'Abertura',
            note: s.pulse ? 'Pulso protector' : 'Paso de agregados',
          })
        const lost = s.aperture?.groups.find((g) => !g.inside)
        if (lost)
          labels.push({
            point: { x: x + lost.x, y: y + lost.y },
            color: '#d0baff',
            name: 'Agregado libre',
            note: 'Apunta y mantén E',
          })
      } else if (stored)
        labels.push({
          point: stored,
          color: colors.amber,
          name: 'Nutriente',
          note: 'Reserva interna',
        })
      else
        labels.push({
          point: { x: x + wallAt(s, 0), y },
          color: colors.amber,
          name: 'Abertura',
          note: 'Deja escapar nutrientes',
        })
    } else if (s.assembly) {
      const a = s.assembly
      const point = { x: x + 40, y: streamAxis(x + 40, s.time) }
      const pair = a.links.find((l) => hypot(s.motes[l.a].x - x, s.motes[l.a].y - y) < 140)
      if (pair)
        labels.push({
          point: s.motes[pair.a],
          color: '#c3edee',
          name: 'Enlace transitorio',
          note: 'Se rompe al estirarse',
        })
      labels.push({
        point,
        color: '#8cd8f1',
        name: a.reversal > 0.5 ? 'Corriente invertida' : 'Corriente rápida',
        note: 'Aporta y dispersa motas',
      })
      if (s.bonds < aggregates)
        labels.push({
          point: s.player,
          color: colors.mint,
          name: 'Campo de atracción',
          note: a.surge > 0.5 ? 'Más tensión' : 'Remanso · menos tensión',
        })
    } else {
      labels.push({
        point: s.player,
        color: colors.mint,
        name: 'Campo de atracción',
        note: 'Concentra partículas',
      })
      const free = s.motes.find(
        (p) => p.phase === 'free' && p.kind === 'amber' && hypot(p.x - x, p.y - y) < 170,
      )
      if (free)
        labels.push({
          point: free,
          color: colors.amber,
          name: 'Partícula libre',
          note: 'Se mueve con la corriente',
        })
    }
    annotateMicrobe(c, s.player, labels)
  }
  c.restore()
}
