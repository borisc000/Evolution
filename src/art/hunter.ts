// All geometry is in the cell's own frame, with the leading pole at +X.
type Context = CanvasRenderingContext2D
type Paint = string | CanvasGradient
const { sin, cos, PI } = Math
const tau = 2 * PI
const center = (u: number) => -18 * (1 - u) ** 6 + 4.6 * sin(6.2 * u) + 1.6 * sin(14 * u)
const radius = (u: number) => 39 * Math.max(0, sin(PI * u ** 1.23)) ** 0.83 * (1 + 0.062 * cos(u * 17))
const axial = (u: number) => u * 295 - 145
const rim = (u: number, side: number) => center(u) + side * radius(u)

function outline(factor = 1) {
  const path = new Path2D()
  for (let i = 0; i <= 160; i++) {
    const u = i / 160
    path.lineTo(axial(u), rim(u, -factor))
  }
  for (let i = 160; i >= 0; i--) {
    const u = i / 160
    path.lineTo(axial(u), rim(u, factor))
  }
  path.closePath()
  return path
}

function spot(c: Context, x: number, y: number, r: number, color: Paint) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
}

function streak(c: Context, path: Path2D, color: Paint, width: number) {
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke(path)
}

function halo(c: Context, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  spot(c, x, y, r, g)
}

function vacuole(c: Context, x: number, y: number, w: number, h: number, tilt: number) {
  c.save()
  c.translate(x, y)
  c.rotate(tilt)
  c.scale(w / h, 1)
  const g = c.createRadialGradient(-0.1 * h, -0.05 * h, 0, 0, 0, h)
  g.addColorStop(0, '#150c1c88')
  g.addColorStop(0.61, '#ab413b66')
  g.addColorStop(0.84, '#ffa78666')
  g.addColorStop(1, '#ffe0f6c0')
  spot(c, 0, 0, h, g)
  halo(c, 0.25 * h, 0.58 * h, 0.6 * h, '#ff7b46c8')
  halo(c, -0.38 * h, -0.62 * h, 0.61 * h, '#dddbffff')
  spot(c, -0.36 * h, -0.65 * h, 0.14 * h, '#fff5eddf')
  c.restore()
}

// Cytoplasm and membrane detail are rasterized only once, including all shadows.
function makeBody() {
  const texture = document.createElement('canvas')
  texture.width = 990
  texture.height = 408
  const c = texture.getContext('2d')!
  c.scale(3, 3)
  c.translate(165, 68)
  c.lineCap = 'round'
  let state = 3718
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const body = outline()
  c.shadowBlur = 23
  c.shadowColor = '#ff2e4099'
  streak(c, body, '#ff576f8c', 2.2)
  c.shadowBlur = 0
  c.save()
  c.clip(body)
  const glass = c.createLinearGradient(0, -39, 0, 40)
  glass.addColorStop(0, '#bc819cd1')
  glass.addColorStop(0.2, '#594467a8')
  glass.addColorStop(0.55, '#2d162aaa')
  glass.addColorStop(0.78, '#37203a9e')
  glass.addColorStop(1, '#ac5e78d6')
  c.fillStyle = glass
  c.fill(body)
  for (let i = 0; i < 300; i++) {
    const u = rand()
    halo(
      c,
      axial(u),
      rim(u, 2 * rand() - 1),
      1.5 + 12 * rand(),
      ['#d6a5ff38', '#ff444736', '#31112c80', '#07071b61'][i % 4],
    )
  }
  // Optical depth at the outer edge, then thin rippling internal folds.
  for (let i = 0; i < 9; i++) streak(c, outline(1 - i * 0.024), '#bab9ff12', 3.1)
  for (let i = 0; i < 225; i++) {
    const s = (rand() < 0.5 ? -1 : 1) * (1 - rand() ** 2)
    const start = rand() * 0.96
    const step = 0.003 + 0.012 * rand()
    const p = new Path2D()
    for (let j = 0; j < 13; j++) {
      const u = Math.min(1, start + step * j)
      p.lineTo(axial(u), rim(u, s) + sin(j * 0.55 + i) * (1 + rand()) + rand() * 1.5)
    }
    streak(c, p, ['#ffc3ea43', '#f5586b48', '#9bafff51', '#31132859'][i % 4], 0.13 + rand() * 0.67)
  }
  for (let i = 0; i < 460; i++) {
    const u = rand()
    const x = axial(u),
      y = rim(u, rand() * 1.9 - 0.95),
      r = 0.4 + rand() ** 3 * 4.5
    spot(c, x, y, r, i % 3 ? '#1a081927' : '#ffd6ef18')
    spot(c, x - r * 0.45, y - r * 0.55, 0.35 * r, '#ffb3cc26')
  }

  // The axial organelle has a lobed border and discontinuous internal filaments.
  const nucleus = new Path2D()
  for (let k = 0; k < 128; k++) {
    const a = (k * tau) / 128
    const d = 1 + 0.05 * sin(7 * a) + 0.042 * cos(4 * a) + rand() * 0.03
    nucleus.lineTo(28 + d * 32 * cos(a), -1 + d * 15 * sin(a) - 3 * cos(a))
  }
  nucleus.closePath()
  halo(c, 26, 0, 50, '#f51934ba')
  c.shadowBlur = 14
  c.shadowColor = '#ff102f'
  c.fillStyle = '#52091fc9'
  c.fill(nucleus)
  streak(c, nucleus, '#ff838bcb', 1.2)
  c.shadowBlur = 0
  c.save()
  c.clip(nucleus)
  for (let i = 0; i < 105; i++) {
    const x = -2 + 66 * rand(),
      y = -23 + 44 * rand()
    halo(c, x, y, 2 + 9 * rand(), i % 3 ? '#15091bca' : '#ff293c9d')
  }
  c.restore()
  for (let i = 0; i < 20; i++) {
    let x = -118 + rand() * 222
    let y = center((x + 145) / 295) + (rand() - 0.5) * 16
    const p = new Path2D()
    p.moveTo(x, y)
    for (let k = 0; k < 27; k++) {
      x += 4 * rand() - 1
      y += 5 * rand() - 2.5
      p.lineTo(x, y)
    }
    streak(c, p, '#ff1c313a', 2.4)
    streak(c, p, '#ff616872', 0.45)
  }
  vacuole(c, -45, -5, 20, 9.2, -0.06)
  vacuole(c, -63, -10, 5.2, 4.4, 0)
  for (let i = 0; i < 36; i++) {
    const u = 0.13 + rand() * 0.78,
      r = 1.2 + 3 * rand() ** 2
    vacuole(
      c,
      axial(u),
      rim(u, (rand() < 0.5 ? -1 : 1) * (0.32 + rand() * 0.45)),
      r * (1 + rand()),
      r,
      rand() - 0.5,
    )
  }

  for (let i = 0; i < 1660; i++) {
    const u = rand(),
      x = axial(u)
    const y = rim(u, (2 * rand() - 1) * (i % 4 ? 1 : 0.35))
    const r = 0.09 + 0.93 * rand() ** 4
    if (r > 0.61) halo(c, x, y, 3.6 * r, '#ff2027af')
    spot(c, x, y, r, ['#ff352bc7', '#ffc6aea2', '#ff585dab', '#c2baff84'][i % 4])
    if (r > 0.73) spot(c, x - 0.24, y - 0.28, r * 0.49, '#ffe2d3')
  }
  c.restore()
  streak(c, outline(0.925), '#e9cfff8c', 0.78)
  streak(c, outline(0.97), '#ffa0a497', 1.35)
  streak(c, body, '#ff6671df', 1.05)
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 70; i++) {
      const u = (i + 0.5) / 70
      const x = axial(u),
        y = rim(u, side)
      halo(c, x, y, 3.1, '#ff343be5')
      spot(c, x, y, 0.45 + 0.6 * rand(), '#ffaba9')
      spot(c, x - 0.25, y - 0.2, 0.39, '#fff1da')
      if (rand() < 0.5) {
        const p = new Path2D()
        const inset = 1 - 0.14 * rand()
        for (let k = 0; k <= 8; k++) {
          const t = Math.min(1, u + k * 0.004)
          p.lineTo(axial(t), rim(t, side * inset))
        }
        streak(c, p, '#ffe8f496', 0.4 + 0.65 * rand())
      }
    }
  }
  return texture
}

let bodyTexture: HTMLCanvasElement | undefined

export function drawHunter(c: Context, time: number, anger: number): void {
  bodyTexture ??= makeBody()
  c.save()
  const phase = time * 6
  // Offset phases make the cilia beat in traveling waves. Each hair tapers to a point.
  c.beginPath()
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 70; i++) {
      const u = (i + 0.5) / 70
      const x = axial(u),
        y = rim(u, side)
      const wave = sin(phase + i * 0.31 + side)
      const tail = (1 - u) ** 7
      const length = (19 + 3.5 * cos(i * 0.74) + 14 * tail) * (1 + 0.16 * anger)
      const dx = length * (-0.89 - 0.38 * tail + 0.32 * wave + 1.85 * u ** 6)
      const dy = length * side * (0.99 - 0.52 * tail + 0.18 * cos(phase + i * 0.31 + side))
      const a = x + length * (0.27 * wave + 0.59 * u ** 4 - 0.16 - 0.5 * tail)
      const b = y + dy * 0.68
      const d = x + dx * 0.59 + 5 * sin(phase * 0.7 + i * 0.23)
      const e = y + dy * 0.89
      c.moveTo(x - 0.55, y)
      c.bezierCurveTo(a - 0.44, b - side * 0.24, d - 0.17, e - side * 0.13, x + dx, y + dy)
      c.bezierCurveTo(d + 0.17, e + side * 0.13, a + 0.44, b + side * 0.24, x + 0.55, y)
    }
  }
  c.fillStyle = `rgba(255,94,84,${0.86 + 0.14 * anger})`
  c.fill()
  c.strokeStyle = '#ff4d478a'
  c.lineWidth = 0.21 + 0.35 * anger
  c.stroke()
  c.drawImage(bodyTexture, -165, -68, 330, 136)
  c.globalAlpha *= 0.32 + 0.14 * sin(time * 3.5) + 0.52 * anger
  halo(c, 28, 0, 35, '#ff22277a')
  halo(c, 139, 0, 19 + 13 * anger, '#ff3c36bf')
  if (anger) halo(c, 145, 0, 8 + 3 * sin(time * 13), '#ffca80de')
  c.restore()
}
