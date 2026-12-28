// All artwork is drawn in cell-local units. Bake the optically dense layers
// once at high resolution, leaving motion and deformation to the live pass.
export type Brush = CanvasRenderingContext2D
type Ink = string | CanvasGradient
export type ImageLayer = { image: HTMLCanvasElement; width: number; height: number }
export const tau = Math.PI * 2

export function noise(seed: number) {
  let n = seed >>> 0
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296
}

export function layer(width: number, height: number, paint: (c: Brush) => void, dpi = 3): ImageLayer {
  const image = document.createElement('canvas')
  image.width = Math.ceil(width * dpi)
  image.height = Math.ceil(height * dpi)
  const c = image.getContext('2d')!
  c.scale(dpi, dpi)
  c.translate(width / 2, height / 2)
  paint(c)
  return { image, width, height }
}

export function stamp(
  c: Brush,
  sprite: ImageLayer,
  x: number,
  y: number,
  scale = 1,
  angle = 0,
  stretch = 1,
) {
  const w = sprite.width * scale
  const h = sprite.height * scale * stretch
  if (angle) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.drawImage(sprite.image, -w / 2, -h / 2, w, h)
    c.restore()
  } else {
    c.drawImage(sprite.image, x - w / 2, y - h / 2, w, h)
  }
}

export function gradient(g: CanvasGradient, ...colors: string[]) {
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

export function ball(c: Brush, x: number, y: number, r: number, ink: Ink) {
  c.fillStyle = ink
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
}

export function bloom(c: Brush, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  ball(c, x, y, r, g)
}

export function line(c: Brush, p: Path2D, ink: Ink, width: number) {
  c.lineWidth = width
  c.strokeStyle = ink
  c.stroke(p)
}

// A thin spherical wall, a reflected arc on the lit side, and granules
// suspended just behind the wall on the opposite side.
function vesicle(tint: 'green' | 'glass' | 'gold') {
  const [rim, fill, glint] =
    tint === 'green'
      ? ['#beff90', '#518a17', '#c9fa39']
      : tint === 'gold'
        ? ['#ffe582', '#ce7408', '#ffcc29']
        : ['#c4efff', '#798ab1', '#ffb34c']
  const rand = noise(294)
  return layer(
    34,
    34,
    (c) => {
      bloom(c, 0, 0, 16, rim + '50')
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 12)
      g.addColorStop(0, fill + '4c')
      g.addColorStop(0.66, fill + '88')
      g.addColorStop(0.88, rim + '96')
      g.addColorStop(0.95, rim + 'ee')
      g.addColorStop(1, rim + '45')
      ball(c, 0, 0, 12, g)
      ball(
        c,
        0,
        0,
        11.2,
        gradient(
          c.createLinearGradient(-5, -10, 4, 11),
          '#e1ffff70',
          fill + '1a',
          '#030c2477',
          rim + '47',
        ),
      )
      for (let i = 0; i < (tint === 'glass' ? 26 : 84); i++) {
        const a = rand() * tau
        const r = 10 * Math.sqrt(rand())
        ball(
          c,
          Math.cos(a) * r,
          Math.sin(a) * r,
          0.12 + rand() ** 3 * 0.86,
          rand() > 0.54 ? glint + 'd7' : rim + '55',
        )
      }
      bloom(c, -4, -7, 5, '#ffffffdd')
      bloom(c, 6, 6, 4, glint + 'ca')
      ball(c, -3.2, -8, 1.6, '#fdffffed')
      ball(c, 6.6, 6.5, 0.86, '#fff57aff')
      for (const a of [1.14, 3.4, 4.6]) {
        const arc = new Path2D()
        arc.arc(0, 0, 11, a, a + 0.48)
        line(c, arc, '#ffffffd6', 0.55)
      }
    },
    2.5,
  )
}

function mitochondrion() {
  const rand = noise(53417)
  return layer(
    54,
    36,
    (c) => {
      const wall = new Path2D(
        'M-18 -2 C-15 -11 -3 -8 4 -8 C12 -8 19 -6 18 1 C17 10 8 8 1 7 C-7 6 -14 10 -18 4 Q-19 2 -18 -2Z',
      )
      c.save()
      c.scale(1.6, 1)
      bloom(c, 0, 0, 17, '#9656ce86')
      c.restore()
      c.fillStyle = gradient(
        c.createLinearGradient(-2, -9, 0, 9),
        '#e1deffcd',
        '#594e91dd',
        '#372550dd',
        '#595b9add',
        '#d6c0e9ec',
      )
      c.fill(wall)
      line(c, wall, '#d089ff44', 2)
      line(c, wall, '#f5dfffce', 0.7)
      c.save()
      c.clip(wall)
      c.lineJoin = c.lineCap = 'round'
      const folds = new Path2D()
      folds.moveTo(-16, 2)
      for (let j = 0; j < 13; j++) {
        const x = -15 + j * 2.44
        const y = (j % 2 ? 1 : -1) * (5.2 + rand() * 1.9) * (Math.abs(x) > 12 ? 0.62 : 1) - 0.5
        const bend = x + 1.7 * Math.sin(x * 0.55) + rand()
        folds.bezierCurveTo(bend + 0.25, y * 0.35, x - 1.7, y, x, y)
      }
      folds.quadraticCurveTo(18, -3, 15, 3)
      line(c, folds, '#ff9bff59', 2.1)
      line(
        c,
        folds,
        gradient(
          c.createLinearGradient(-14, -7, 14, 7),
          '#ab8ccd',
          '#ffe1f9',
          '#ea9af5',
          '#fff0f0',
          '#c693ec',
        ),
        0.74,
      )
      for (let i = 0; i < 86; i++) {
        ball(c, 36 * rand() - 18, 16 * rand() - 8, rand() * 0.42, '#ffe6faa6')
      }
      c.restore()
      const rim = new Path2D('M-17 -2 Q-14 -9 -4 -7 M7 -7 Q15 -7 17 -3 M13 7 Q7 8 2 6.5')
      line(c, rim, '#fff9ffb8', 0.65)
    },
    4,
  )
}

function nucleus() {
  const rand = noise(1281)
  return layer(
    110,
    88,
    (c) => {
      c.save()
      c.scale(1.3, 1)
      bloom(c, 0, 2, 42, '#9058ffe8')
      c.restore()
      const wall = new Path2D(
        'M-34 -2 C-32 -15 -20 -23 1 -23 C24 -23 36 -13 34 1 C33 14 18 23 -2 22 C-25 22 -36 12 -34 -2Z',
      )
      c.save()
      c.clip(wall)
      c.fillStyle = gradient(
        c.createLinearGradient(-8, -22, 2, 22),
        '#9fa0ff',
        '#473594',
        '#25144c',
        '#291451',
        '#7356ba',
      )
      c.fill(wall)
      // Heterogeneous euchromatin and darker peripheral clumps.
      for (let j = 0; j < 75; j++) {
        const x = rand() * 70 - 35
        const y = rand() * 46 - 23
        bloom(c, x, y, 2 + rand() * 10, rand() > 0.61 ? '#ab73ff66' : '#0505297c')
      }
      c.lineCap = 'round'
      c.lineJoin = 'round'
      for (let j = 0; j < 32; j++) {
        let x = (rand() - 0.5) * 48
        let y = (rand() - 0.5) * 30
        const thread = new Path2D()
        let a = rand() * tau
        thread.moveTo(x, y)
        for (let k = 0; k < 6; k++) {
          const r = 3 + 6 * rand()
          const ax = x + r * Math.cos(a)
          const ay = y + r * Math.sin(a)
          a += (rand() - 0.5) * 4.6
          x = ax + Math.cos(a) * r * 0.56
          y = ay + Math.sin(a) * r * 0.56
          thread.quadraticCurveTo(ax, ay, x, y)
        }
        if (j > 25) line(c, thread, '#cf64ff47', 1.65)
        line(
          c,
          thread,
          j > 25
            ? gradient(
                c.createLinearGradient(-24, -14, 16, 15),
                '#a6bfffab',
                '#dd9cffed',
                '#fd99ff',
                '#8d56dabc',
              )
            : j < 10
              ? '#977cfe44'
              : '#9f74f794',
          0.22 + 0.43 * rand(),
        )
      }
      for (let i = 0; i < 700; i++) {
        ball(
          c,
          68 * rand() - 34,
          46 * rand() - 23,
          0.1 + rand() ** 4 * 0.52,
          rand() < 0.12 ? '#ffd7ffe6' : '#b88afd72',
        )
      }
      line(c, wall, '#898cff38', 9)
      line(c, wall, '#b6dfff33', 3)
      const sheen = new Path2D('M-33 -8 Q-22 -24 7 -22 Q17 -22 26 -15 Q8 -19 -7 -17 Q-21 -14 -33 -8')
      c.fillStyle = '#d5dcff45'
      c.fill(sheen)
      c.restore()
      line(c, wall, '#989fffb8', 1.25)
      line(c, wall, '#e3deffcc', 0.45)
      const rim = new Path2D('M-32 -5 Q-25 -22 -1 -22 M4 -22 Q16 -23 25 -17 M29 10 Q19 21 2 21')
      line(c, rim, '#e5efffd5', 0.73)
      bloom(c, -15, -19, 7, '#accaffbf')
      bloom(c, 20, 14, 8, '#dea3ff77')
    },
    3.5,
  )
}

let sprites: ReturnType<typeof makeParts> | undefined
function makeParts() {
  return {
    nucleus: nucleus(),
    mito: mitochondrion(),
    glass: vesicle('glass'),
    green: vesicle('green'),
    gold: vesicle('gold'),
  }
}

export function parts() {
  return (sprites ??= makeParts())
}
