// Each specimen occupies a 300 × 300 field of scattered dots and flat washes.
type Context = CanvasRenderingContext2D
type Random = () => number
type Specimen = 'filament' | 'diatom' | 'disc' | 'colony' | 'algae'
const { sin, cos, PI, sqrt } = Math
const tau = PI * 2

function bead(c: Context, x: number, y: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
}

function pore(c: Context, x: number, y: number, r: number, rand: Random) {
  bead(c, x, y, r, rand() > 0.77 ? '#cdae788f' : '#739ba59a')
  bead(c, x, y, r * 0.68, '#041c26cf')
}

function diatom(c: Context, rand: Random) {
  // A gently sigmoid raphe, with rows of pores fanning out from either side.
  const h = 28 + 12 * rand(),
    bend = 4 + 12 * rand()
  const radius = (u: number) => h * Math.max(0, 1 - u * u) ** 0.72 * (1 - 0.064 * cos(u * 7))
  const axis = (u: number) => bend * sin(PI * u)
  const hull = new Path2D()
  for (const sign of [1, -1]) {
    for (let i = -100; i <= 100; i++) {
      const u = (sign * i) / 100
      hull.lineTo(u * 142, axis(u) + sign * radius(u))
    }
  }
  hull.closePath()
  c.fillStyle = '#617e842e'
  c.fill(hull)
  c.save()
  c.clip(hull)
  for (let i = -21; i <= 21; i++) {
    const u = i / 22
    const r = radius(u) - 3
    const n = Math.ceil((r - 3) / 6)
    for (const side of [-1, 1]) {
      for (let j = 0; j < n; j++) {
        const v = (side * (j + 0.5)) / n
        const dx = u * (142 + 5 * v * v)
        const dy = axis(u) + 3 * side + v * (r - 3)
        pore(c, dx, dy, 1.74 + 0.62 * rand(), rand)
      }
    }
  }
  for (let i = 0; i < 120; i++) {
    const u = i / 60 - 1
    const x = u * 142,
      y = axis(u),
      r = radius(u) - 1
    bead(c, x, y - r, 0.95, '#9abbbfb2')
    bead(c, x, y + r, 0.95, '#9abbbfb2')
    bead(c, x, y, 0.67 + 0.42 * rand(), '#c3a076b6')
  }
  c.restore()
}

function disc(c: Context, rand: Random) {
  const rings = 10 + Math.floor(rand() * 3)
  const spokes = 17 + Math.floor(rand() * 6)
  const twist = rand() * 0.7 - 0.35
  bead(c, 0, 0, 134, '#607a803f')
  // The number of areolae per sector increases with radius.
  for (let j = 1; j <= rings; j++) {
    const d = 10 + (115 * j) / rings
    const n = Math.max(1, Math.round((tau * d) / (spokes * 10)))
    for (let k = 0; k < spokes; k++) {
      const a = (tau * k) / spokes + (twist * j) / rings
      for (let i = 0; i < n; i++) {
        const b = a + ((tau / spokes) * (0.5 + i)) / n
        pore(c, cos(b) * d, sin(b) * d, Math.min(4, (d * 1.6) / (spokes * n)), rand)
      }
      for (let i = 0; i < 2; i++) {
        const r = d + rand() * 6
        bead(c, cos(a) * r, sin(a) * r, 0.6 + 0.86 * rand(), '#c59b688e')
      }
    }
  }
  for (let i = 0; i < 640; i++) {
    const a = (tau * i) / 640,
      r = i % 2 ? 134 : 129
    const x = r * cos(a),
      y = r * sin(a)
    bead(c, x, y, 0.74 + 1.2 * rand(), i % 3 ? '#8faba7a3' : '#cca473a1')
  }
  pore(c, 0, 0, 11, rand)
}

// A thread of cyan cells with occasional larger, amber-walled heterocysts.
function filament(c: Context, rand: Random) {
  const phase = tau * rand()
  const y = (t: number) => 24 * sin(t * tau + phase) + 12 * cos(t * 4.9 + phase)
  const count = 15 + Math.floor(rand() * 4)
  const dx = 274 / count
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count
    const rise = y((i + 1) / count) - y(i / count)
    const amber = (i + 4) % 9 === 0
    const w = Math.hypot(dx, rise) * 0.55
    const h = w * (0.74 + 0.15 * rand()) * (amber ? 1.19 : 1)
    c.save()
    c.translate((t - 0.5) * 274, y(t))
    c.rotate(Math.atan2(rise, dx))
    c.scale(w / h, 1)
    bead(c, 0, 0, h, amber ? '#ae8f344f' : '#00b5af37')
    for (let j = 0; j < 68; j++) {
      const a = (tau * j) / 68,
        r = h * (0.93 + 0.08 * rand())
      const color = amber ? '#cca671aa' : '#65b7b3b0'
      bead(c, r * cos(a), r * sin(a), 0.28 + 0.49 * rand(), color)
      const u = (0.66 + 0.2 * sin(3 * a)) * h * sqrt(rand())
      bead(c, u * cos(a), u * sin(a), 0.16 + rand() ** 3 * 0.83, j % 5 ? '#8fb7a678' : '#d4b683ae')
    }
    c.restore()
  }
}

function algae(c: Context, rand: Random) {
  // A small green colony on a transparent, approximately spherical envelope.
  bead(c, 0, 0, 121, '#488d6635')
  const n = 89
  for (let i = 0; i < n; i++) {
    const a = i * PI * (3 - sqrt(5)) + 0.12 * rand()
    const d = 108 * sqrt(i / n)
    const x = cos(a) * d,
      y = sin(a) * d
    const r = 4 + rand() * 6
    bead(c, x, y, r, '#174726bd')
    for (let j = 0; j < 12; j++) {
      const b = (tau * j) / 12
      bead(
        c,
        x + 0.8 * r * cos(b),
        y + 0.8 * r * sin(b),
        1 + 1.7 * rand(),
        j % 3 ? '#85b985ab' : '#b4cd8ba8',
      )
    }
  }
  for (let i = 0; i < 430; i++) {
    const a = (i * tau) / 430,
      d = 118 + 4 * rand()
    bead(c, d * cos(a), d * sin(a), 1.2 + rand(), '#87c69799')
  }
}

function colony(c: Context, rand: Random) {
  // Curved chains of tiny cells reproduce the structure of a suspended floc.
  for (let i = 0; i < 36; i++) {
    let x = (rand() - 0.5) * 172
    let y = 0.36 * x + 57 * (rand() - 0.5)
    let theta = tau * rand()
    const size = 0.66 + rand()
    for (let k = 0; k < 12; k++) {
      theta += rand() - 0.52
      const r = size * (1 + 1.53 * rand())
      x += cos(theta) * r * 1.29
      y += sin(theta) * r * 1.29
      bead(c, x, y, r, '#205c3aab')
      for (let j = 0; j < 7; j++) {
        const b = (j * tau) / 7
        bead(
          c,
          x + 0.83 * r * cos(b),
          y + 0.83 * r * sin(b),
          0.22 + rand() * 0.8,
          j % 3 ? '#82b780a9' : '#7fb4a8a1',
        )
      }
    }
  }
}

const specimens = { filament, diatom, disc, colony, algae }

export function drawSpecimen(c: Context, kind: Specimen, seed: number): void {
  let state = seed | 0
  const rand = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  rand()
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  specimens[kind](c, rand)
  c.restore()
}
