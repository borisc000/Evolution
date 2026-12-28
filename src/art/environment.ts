// Static, seedable microscope specimens. Geometry uses 300 × 300 local units.
type Context = CanvasRenderingContext2D
type Paint = CanvasGradient | string
type Random = () => number
type Specimen = 'filament' | 'diatom' | 'disc' | 'colony' | 'algae'
const { sin, cos, PI, sqrt } = Math
const tau = PI * 2

function lens(x: number, y: number, w: number, h = w, angle = 0) {
  const p = new Path2D()
  p.ellipse(x, y, w, h, angle, 0, tau)
  return p
}

function fill(c: Context, p: Path2D, paint: Paint) {
  c.fillStyle = paint
  c.fill(p)
}

function line(c: Context, p: Path2D, paint: Paint, width: number) {
  c.strokeStyle = paint
  c.lineWidth = width
  c.stroke(p)
}

function radial(c: Context, x: number, y: number, r: number, colors: string[]) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
  fill(c, lens(x, y, r), g)
}

function gleam(c: Context, x: number, y: number, r: number, color = '#ffbd3e') {
  radial(c, x, y, r * 3.4, [color + 'be', color + '00'])
  fill(c, lens(x, y, r), '#ffffd3e6')
}

function silica(c: Context, w: number, h: number) {
  const g = c.createLinearGradient(-w, -h, w, h)
  const palette = [
    '#ffa94c',
    '#ffebb2',
    '#93dbff',
    '#96723b',
    '#ffca67',
    '#fff8c9',
    '#729aba',
    '#ffae42',
    '#fffbd7',
  ]
  palette.forEach((col, i) => g.addColorStop(i / (palette.length - 1), col))
  return g
}

// The translucent silica shell is striated by rows of pores, with a glassy ridge
// on either side and an amber highlight on the lower lip of each perforation.
function pore(c: Context, x: number, y: number, w: number, h: number, rand: Random) {
  const p = lens(x, y, w, h)
  fill(c, p, '#03191e9c')
  line(c, p, '#b0d9e554', 1.33)
  const glint = new Path2D()
  glint.ellipse(x, y, w, h, 0, 0.25 * PI, 0.8 * PI)
  line(c, glint, '#ffc46756', 2.7)
  line(c, glint, rand() > 0.5 ? '#ffd57acb' : '#bce1f8c9', 0.93)
  if (rand() > 0.53) gleam(c, x - 0.1 * w, y + h, 1.04)
}

function caustics(c: Context, rand: Random, w: number, h: number) {
  const radius = Math.min(1, Math.sqrt(h / 115))
  for (let i = 0; i < 75; i++) {
    const x = (2 * rand() - 1) * w
    const y = (2 * rand() - 1) * h
    const hue = ['#ffba50', '#683700', '#162d45', '#90d0ef'][i % 4]
    radial(c, x, y, (10 + 36 * rand()) * radius, [hue + '3a', hue + '00'])
  }
}

function diatom(c: Context, rand: Random) {
  const w = 142
  const h = 34 + rand() * 8
  const glass = silica(c, w, h)
  const envelope = (x: number) => h * Math.max(0, 1 - (x / w) ** 2) ** 0.76
  const hull = new Path2D()
  for (let x = -w; x <= w; x++) hull.lineTo(x, -envelope(x))
  for (let x = w; x >= -w; x--) hull.lineTo(x, envelope(x))
  hull.closePath()
  const g = c.createLinearGradient(0, -h, 0, h)
  g.addColorStop(0, '#9ec9ecce')
  g.addColorStop(0.23, '#55738e7f')
  g.addColorStop(0.47, '#82522c8c')
  g.addColorStop(0.53, '#badcff96')
  g.addColorStop(0.77, '#4969806b')
  g.addColorStop(1, '#ffb358ab')
  fill(c, hull, g)
  line(c, hull, '#a7d5ff4c', 9)
  line(c, hull, '#c9eaff8c', 4.5)
  line(c, hull, glass, 1.65)
  c.save()
  c.clip(hull)
  line(c, hull, '#fff9d688', 1.5)
  caustics(c, rand, w, h)
  c.beginPath()
  c.moveTo(-w + 4, 0)
  c.lineTo(w - 4, 0)
  c.strokeStyle = '#7b553ecb'
  c.lineWidth = 6
  c.stroke()
  c.lineWidth = 2.4
  c.strokeStyle = glass
  c.stroke()
  for (const side of [-1, 1]) {
    c.save()
    c.scale(1, side)
    for (let i = -13; i <= 13; i++) {
      const x = i * 10
      const H = envelope(x) - 4.5
      const rib = new Path2D()
      rib.moveTo(x - 5, 2)
      rib.lineTo(x - 5, envelope(x - 5) - 3.7)
      line(c, rib, '#ffd97f59', 3.3)
      line(c, rib, glass, 1.3)
      const n = H > 21 ? 3 : H > 14 ? 2 : 1
      for (let j = 0; j < n; j++) {
        const pitch = (H - 3) / n
        pore(c, x, 3 + (j + 0.5) * pitch, 2.3 + 0.97 * rand(), 0.39 * pitch, rand)
      }
    }
    for (let i = 0; i < 140; i++) {
      const x = rand() * 276 - 138
      const y = rand() < 0.35 ? 2.6 : envelope(x) - 1.6 * rand()
      if (rand() < 0.1) gleam(c, x, y, 1.1, '#ffd461')
      else fill(c, lens(x, y, 0.18 + rand() * 0.75), '#fff7b499')
    }
    c.restore()
  }
  caustics(c, rand, w, h)
  c.restore()
  gleam(c, 137, -2, 2.6, '#aedfff')
  gleam(c, -110, -envelope(-110), 1.9, '#adcaff')
}

function disc(c: Context, rand: Random) {
  const glass = silica(c, 80, 103)
  radial(c, 0, 0, 138, ['#132c3263', '#b1d0ff55', '#72432967', '#b5ccea8a'])
  const ribs = 26 + 2 * Math.floor(rand() * 4)
  for (let i = 0; i < ribs; i++) {
    c.save()
    c.rotate((tau * i) / ribs)
    const p = new Path2D()
    p.moveTo(0, 17)
    p.lineTo(0, 135)
    line(c, p, '#7f503caa', 6)
    line(c, p, '#adc8e5cc', 3)
    line(c, p, i % 3 ? '#ffe5acb8' : '#ffd573e8', 1.3)
    c.rotate(PI / ribs)
    let y = 20
    while (y < 124) {
      const h = Math.min(5 + y * 0.044, (132 - y) / 2)
      pore(c, 0, y + h, 0.063 * y, h * 0.88, rand)
      y += h * 2 + 1.25
    }
    gleam(c, 0, 133, rand() * 2.3 + 0.6)
    c.restore()
  }
  for (const r of [16, 133, 138]) {
    const arc = lens(0, 0, r)
    line(c, arc, '#b5deff86', 6)
    line(c, arc, glass, 2.6)
  }
  c.save()
  c.clip(lens(0, 0, 137))
  caustics(c, rand, 136, 136)
  c.restore()
  fill(c, lens(0, 0, 13.2), '#062128c3')
  for (let i = 0; i < 4; i++) {
    const a = 1.53 * i + rand()
    gleam(c, 138 * cos(a), 138 * sin(a), 3.6, '#b5dfff')
  }
}

function filament(c: Context, rand: Random) {
  const phase = tau * rand()
  const y = (t: number) => 28 * sin(t * tau + phase) + 11 * cos(t * 3.9 + phase)
  const count = 13,
    dx = 282 / count
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count
    const rise = y((i + 1) / count) - y(i / count)
    const w = Math.hypot(dx, rise),
      h = 15 + 3 * rand()
    c.save()
    c.translate((t - 0.5) * 282, y(t))
    c.rotate(Math.atan2(rise, dx))
    const cell = new Path2D()
    cell.roundRect(-w / 2, -h / 2, w + 0.8, h, 5.5)
    const g = c.createLinearGradient(0, -h / 2, 0, h / 2)
    g.addColorStop(0, '#96fff6d9')
    g.addColorStop(0.27, '#068b9685')
    g.addColorStop(0.57, '#07485454')
    g.addColorStop(0.85, '#399f9093')
    g.addColorStop(1, '#b2fcf6da')
    line(c, cell, '#06e4ed2e', 4)
    fill(c, cell, g)
    line(c, cell, '#62eceabf', 0.84)
    for (let j = 0; j < 22; j++) {
      const x = (rand() - 0.5) * (w - 3),
        y = (rand() - 0.5) * (h - 4)
      if (j < 17) fill(c, lens(x, y, rand() * 2.9, rand() * 1.7, j), j % 2 ? '#1344305e' : '#96b82847')
      else gleam(c, x, y, 0.19 + 0.63 * rand(), j % 2 ? '#e6ba31' : '#5acff6')
    }
    gleam(c, -w / 2 + 2, -h / 2 + 1, 0.76, '#46ffeb')
    gleam(c, w / 2 - 3, h / 2 - 1, 0.6)
    c.restore()
  }
}

function algae(c: Context, rand: Random) {
  const shell = lens(0, 0, 126)
  radial(c, 0, 0, 126, ['#253c02f7', '#375504e7', '#466119d6', '#8c9338bd', '#b7d5c7db'])
  c.save()
  c.clip(shell)
  for (let i = 0; i < 280; i++) {
    const a = tau * rand(),
      d = sqrt(rand()) * 117
    const x = d * cos(a),
      y = d * sin(a)
    const w = 3 + rand() * 23
    const p = lens(x, y, w, w * 0.56, a + rand())
    fill(c, p, ['#1128098a', '#62780068', '#b7cc1e49', '#16410b9b'][i % 4])
    if (i % 3 === 2) line(c, p, '#e6ff6d43', 1.8)
  }
  for (let i = 0; i < 145; i++) {
    const a = tau * rand(),
      d = sqrt(rand()) * 117
    gleam(c, d * cos(a), d * sin(a), 0.3 + 3.5 * rand() ** 3, i % 3 ? '#cded33' : '#d4cb20')
  }
  c.restore()
  line(c, shell, '#f8ffbfbd', 3.6)
  line(c, lens(0, 0, 121), '#c3ecac75', 4)
  const arch = new Path2D()
  arch.arc(0, 0, 124, 1.13 * PI, 1.68 * PI)
  line(c, arch, '#d1fdffbe', 5.5)
  radial(c, -53, -97, 34, ['#f2ffffda', '#cff5ff00'])
  gleam(c, -56, -110, 7.5, '#cbffff')
  gleam(c, 88, 87, 5, '#fff089')
}

// Several soft colonies behind a narrower, granular band in the focal plane.
function colony(c: Context, rand: Random) {
  for (let i = 0; i < 31; i++) {
    const a = rand() * tau,
      d = sqrt(rand())
    const x = d * 96 * cos(a),
      y = d * 74 * sin(a)
    const r = 14 + rand() * 31
    radial(c, x, y, r, ['#486612c7', '#7294139a', '#7f963261', '#97bdc41a', '#6dbdc300'])
  }
  for (let i = 0; i < 21; i++) {
    const x = (rand() - 0.5) * 210,
      y = 24 * sin(x * 0.059) + 50 * (rand() - 0.5)
    const r = 13 + rand() * 23
    radial(c, x, y, r, ['#284306ee', '#345000df', '#748910c3', '#aaba705f', '#84b9af00'])
    for (let j = 0; j < 102; j++) {
      const a = tau * rand(),
        d = sqrt(rand()) * r
      const X = x + d * cos(a),
        Y = y + d * sin(a)
      const v = 0.5 + 4 * rand()
      fill(c, lens(X, Y, v, v * 0.8, a), ['#1733157f', '#b7c92659', '#829c1773', '#092c0b63'][j % 4])
      if (j % 6 === 0) gleam(c, X, Y - v * 0.5, 1.1 * rand(), d > r * 0.7 ? '#bfe4d0' : '#c0c644')
    }
  }
}

const specimens = { filament, diatom, disc, colony, algae }

export function drawSpecimen(c: Context, kind: Specimen, seed: number): void {
  let state = seed | 0
  const rand = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  specimens[kind](c, rand)
  c.restore()
}
