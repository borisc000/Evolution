import {
  type Brush,
  type ImageLayer,
  ball,
  bloom,
  gradient,
  layer,
  line,
  noise,
  parts,
  stamp,
  tau,
} from './organelles.ts'
import type { Trait } from '../sim/world.ts'

const { sin, cos, PI } = Math
const palette = {
  base: { rim: '#57ffd4', core: '#13a693', glow: '#73ffad' },
  speed: { rim: '#6cfbff', core: '#19a9da', glow: '#11fff6' },
  filter: { rim: '#a6ff89', core: '#50a24a', glow: '#91ff51' },
  armor: { rim: '#ffec96', core: '#19859c', glow: '#ffac2f' },
}

function silhouette(trait: Trait, t: number, eat: number) {
  const p = new Path2D()
  const breath = sin(t * 2.1) * eat
  const a = 3 * sin(t * 1.6) * eat
  if (trait === 'armor') {
    p.ellipse(0, 0, 96, 86, 0, 0, tau)
  } else if (trait === 'filter') {
    const throat = 50 - eat * 13 + breath * 2
    const lip = 74 + eat * 11
    p.moveTo(-86, 0)
    p.bezierCurveTo(-86, -64, -44, -97, 8, -94)
    p.bezierCurveTo(44, -93, lip + 16, -67, lip, -47)
    p.bezierCurveTo(throat + 2, -25, throat, -18, throat, 0)
    p.bezierCurveTo(throat, 18, throat + 1, 27, lip, 48)
    p.bezierCurveTo(lip + 17, 67, 47, 93, 3, 93)
    p.bezierCurveTo(-53, 94, -86, 54, -86, 0)
  } else if (trait === 'speed') {
    p.moveTo(-115, 0)
    p.bezierCurveTo(-93, -6, -66, -45, -8, -46 + a)
    p.bezierCurveTo(42, -47 + a, 69, -15, 120 + 14 * eat, -2)
    p.quadraticCurveTo(127 + 14 * eat, 0, 119 + 14 * eat, 2)
    p.bezierCurveTo(76, 14, 42, 46 + a, -7, 45 + a)
    p.bezierCurveTo(-69, 43 + a, -81, 8, -115, 3)
  } else {
    // Smooth opposing arms extend and scoop, with an open pocket between.
    const lip = 103 + 29 * eat
    const opening = 10 + 3 * breath - 5 * eat
    const cavity = 65 + 10 * eat + breath * 2
    const arch = 36 + 6 * eat
    p.moveTo(-114, -2)
    p.bezierCurveTo(-74, -12, -72, -64 + a, -8, -65 + a)
    p.bezierCurveTo(18, -66 + a, 30, -arch, 54, -arch)
    p.bezierCurveTo(lip - 28, -arch, lip - 8, -arch - 9, lip + 2, -opening - 5)
    p.bezierCurveTo(lip + 4, -opening, lip, -opening + 4, lip - 5, -opening)
    p.bezierCurveTo(lip - 13, -23 - 8 * eat, cavity, -19 - 12 * eat, cavity, 0)
    p.bezierCurveTo(cavity, 21 + 11 * eat, lip - 13, 23 + 7 * eat, lip - 5, opening)
    p.bezierCurveTo(lip, opening - 4, lip + 4, opening, lip + 2, opening + 6)
    p.bezierCurveTo(lip - 8, arch + 12, lip - 24, arch, 57, arch + 2)
    p.bezierCurveTo(37, arch + 4, 25, 68 + a, -9, 66 + a)
    p.bezierCurveTo(-65, 63 + a, -81, 13, -114, 5)
    p.quadraticCurveTo(-121, 2, -114, -2)
  }
  p.closePath()
  return p
}

const textures: Partial<Record<Trait, ImageLayer>> = {}
const restingCells: Partial<Record<Trait, ImageLayer>> = {}

// Refractive strands run roughly along the flow of the cytoplasm. Several
// offset filaments per strand create irregular highlights at crossings.
function cytoplasm(trait: Trait) {
  const rand = noise(82281)
  const { core } = palette[trait]
  const deep = trait === 'filter' || trait === 'armor'
  const h = deep ? 92 : trait === 'speed' ? 48 : 66
  return layer(
    304,
    222,
    (c) => {
      c.fillStyle = gradient(
        c.createLinearGradient(0, -h, 0, h),
        core + 'aa',
        '#184a609e',
        '#0d3749bc',
        '#112f449e',
        core + '96',
      )
      c.fillRect(-152, -111, 304, 222)
      for (let i = 0; i < 130; i++) {
        const x = rand() * 244 - 113
        const y = rand() * 2 * h - h
        const color = i % 3 === 0 ? '#05042177' : i % 3 === 1 ? '#76cae036' : core + '47'
        bloom(c, x, y, rand() * 22 + 4, color)
      }
      c.lineCap = 'round'
      for (let i = 0; i < 175; i++) {
        const sx = rand() * 264 - 130
        const sy = rand() * h * 2 - h
        const len = 12 + rand() * 54
        const angle = 0.57 * sin(sx / 27 + sy / 22) + (rand() - 0.5) * 1.4
        const bend = (rand() - 0.5) * 20
        c.save()
        c.translate(sx, sy)
        c.rotate(angle)
        for (let j = 0; j < 4; j++) {
          const filament = new Path2D()
          filament.moveTo(-len * 0.5, 0)
          filament.bezierCurveTo(-len / 5, bend, len / 5, rand() * 8 - 4 - bend, len / 2, 0)
          if (j === 0) line(c, filament, '#68e7eb16', 3.7)
          line(c, filament, j === 0 ? '#95dfff46' : '#98eddc1f', 0.15 + rand() * 0.45)
        }
        c.restore()
      }
      for (let i = 0; i < 2200; i++) {
        const x = rand() * 264 - 127
        const y = rand() * h * 2 - h
        const r = 0.12 + rand() ** 5 * 0.62
        if (i % 11 === 0) bloom(c, x, y, r * 4.2, '#79f0df66')
        ball(c, x, y, r, i % 9 === 0 ? '#e1f697cd' : i % 3 === 0 ? '#a0efec80' : '#7fefff45')
      }
      for (let i = 0; i < 330; i++) {
        const x = rand() * 239 - 109
        const y = rand() * h * 2 - h
        const r = rand() ** 3 * 1.72 + 0.52
        stamp(
          c,
          i % 4 < 2 ? parts().green : i % 4 === 2 ? parts().gold : parts().glass,
          x,
          y,
          r / 12,
          rand() * tau,
          0.5 + rand() * 0.6,
        )
      }
      // Bright fibrous sheath around the nucleus, with a pathway towards the lips.
      for (let i = 0; i < 52; i++) {
        const y = (rand() - 0.5) * 30
        const side = i % 2 ? 1 : -1
        const flow = new Path2D()
        flow.moveTo(-112, y * 0.22)
        flow.bezierCurveTo(-70, y, -62, y * 1.6 + side * 25, -29, y + side * 23)
        flow.bezierCurveTo(10, y + side * 47, 25, side * 22 - y, 52, side * 22 + y / 2)
        flow.quadraticCurveTo(77, side * 29 + y / 4, 113, side * 23 + y / 2)
        line(c, flow, i % 4 === 0 ? '#84c9f234' : '#b6f5ff11', rand() * 0.8 + 0.14)
      }
    },
    2.5,
  )
}

function flagella(c: Brush, t: number, thrust: number, speed: boolean) {
  // The phase propagates towards the free end. An enveloped second wave
  // keeps the two filaments asynchronous but attached to the same body.
  const length = speed ? 158 : 145
  const phase = t * (speed ? 5.6 : 4.3)
  for (const side of [-1, 1]) {
    const p = new Path2D()
    const edge = new Path2D()
    const strand = new Path2D()
    const band = []
    for (let i = 0; i <= 60; i++) {
      const u = i / 60
      const wave = u * 9.3 - phase + side * 0.48
      const x = -100 - u * length + 2.4 * u * sin(2 * wave)
      const y =
        side * (4 + 18 * sin(1.7 * u)) +
        (1 - (1 - u) ** 3) * ((11 + thrust * 4) * sin(wave) + 8 * sin(4.7 * u - 2.3 * t))
      const w = 0.17 + (2.58 + 0.58 * cos(2.4 * wave)) * (1 - u) ** 1.9
      p.lineTo(x, y - w)
      edge.lineTo(x, y - w)
      strand.lineTo(x, y + w)
      band.push(x, y + w)
    }
    for (let i = band.length - 2; i >= 0; i -= 2) p.lineTo(band[i], band[i + 1])
    p.closePath()
    function shimmer(bright: string, mid: string, dim: string) {
      return gradient(
        c.createLinearGradient(-100, 0, -100 - length, 0),
        mid,
        bright,
        mid,
        bright,
        mid,
        dim,
      )
    }
    c.fillStyle = shimmer('#5affff98', '#39c8e857', '#36b2d019')
    c.fill(p)
    line(c, p, '#16eeff09', 7)
    line(c, p, '#21efff12', 3)
    line(c, edge, shimmer('#e6ffffff', '#67faff99', '#62f8ff27'), 0.72)
    line(c, strand, shimmer('#afffffdf', '#76eeff89', '#62f8ff17'), 0.56)
    c.setLineDash([0.5, 5.4, 0.3, 4.6])
    c.lineDashOffset = -t * 10
    line(c, edge, shimmer('#eaffffed', '#c7feff78', '#62f8ff19'), 0.95)
    c.setLineDash([])
    c.lineDashOffset = 0
  }
}

function cilia(c: Brush, t: number, eat: number) {
  for (const side of [-1, 1]) {
    for (let i = 0; i < 24; i++) {
      const u = i / 23
      const v = 1 - u
      const beat = sin(4.7 * t - u * 4 + side * 0.5)
      const x = 51 - 19 * u ** 4 + eat * (11 - 25 * v ** 2) + 21 * sin(u * PI)
      const y = side * (23 + 62 * u)
      const ex = 91 + 43 * sin(u * PI * 1.17) - 37 * u ** 2 + 5 * beat
      const ey = side * (11 + 106 * sin(1.49 * u) + beat * 4)
      const filament = new Path2D()
      filament.moveTo(x, y)
      filament.bezierCurveTo(
        x + 25,
        y - side * (5 + 16 * u),
        ex + 10 * u + beat * 3,
        ey - side * 18 * v,
        ex,
        ey,
      )
      line(c, filament, '#70eff81f', 2.5)
      line(
        c,
        filament,
        gradient(c.createLinearGradient(x, y, ex, ey), '#fcffd2f9', '#abffc5cd', '#d2ffffd2'),
        0.74,
      )
      ball(c, ex, ey, 1.05, '#dcffffdc')
      ball(c, ex - 0.2, ey - 0.25, 0.45, '#ffffff')
    }
  }
}

let carapace: ImageLayer | undefined

function shell() {
  const rand = noise(3815)
  return layer(
    278,
    260,
    (c) => {
      // Shingled plates are foreshortened on the outer ring.
      for (let row = 0; row < 2; row++) {
        const count = row ? 22 : 16
        for (let i = 0; i < count; i++) {
          const a = (tau * (i + 0.4 * row)) / count
          const r = row ? 88 : 73
          c.save()
          c.translate(cos(a) * r, sin(a) * (r - 9))
          c.rotate(a + PI / 2 + (rand() - 0.5) * 0.24)
          c.scale(row ? 0.86 : 1, row ? 0.56 : 1)
          const p = new Path2D('M-21 -8 Q-10 -18 14 -12 C26 -8 21 4 10 10 C-6 18 -23 10 -21 -8Z')
          c.fillStyle = gradient(
            c.createLinearGradient(0, -12, 0, 13),
            '#ffb933ce',
            '#d39a42b7',
            '#72591e8b',
            '#92cee360',
            '#ffda6dd4',
          )
          c.fill(p)
          c.save()
          c.clip(p)
          for (let k = 0; k < 62; k++) {
            const x = 40 * rand() - 20
            const y = 27 * rand() - 13
            ball(c, x, y, 0.19 + rand() ** 5 * 0.84, k % 3 === 0 ? '#fffbc8c9' : '#ffbe4d87')
          }
          c.restore()
          line(c, p, '#ffa51d6b', 3)
          line(c, p, '#ffdf71e8', 0.92)
          line(c, new Path2D('M-17 4 Q-7 16 8 10 M18 -8 Q24 -4 14 6'), '#fffde7ff', 0.79)
          c.restore()
        }
      }
      for (let i = 0; i < 8; i++) {
        const a = (tau * (i + 0.45)) / 8
        c.save()
        c.translate(87 * cos(a), 77 * sin(a))
        c.rotate(a)
        const tip = new Path2D('M0 -10 L36 -1 Q39 0 36 1 L0 10 Q-7 0 0 -10Z')
        c.fillStyle = gradient(
          c.createLinearGradient(0, -10, 0, 10),
          '#ffd447',
          '#ffffdf',
          '#71613b',
          '#96630a',
          '#ffdf9b',
          '#fcbb31',
        )
        c.fill(tip)
        line(c, tip, '#ffda58aa', 2)
        line(c, tip, '#fff9d6', 0.71)
        line(c, new Path2D('M4 4 L35 0 M9 -7 Q7 0 9 7 M20 -4 Q19 0 20 4'), '#ffec8bce', 0.65)
        bloom(c, 1, 0, 18, '#ffaa21ab')
        for (let j = 0; j < 22; j++) {
          const x = 31 * rand()
          ball(c, x, (rand() - 0.5) * 14 * (1 - x / 33), 0.22 + rand() * 0.61, '#fff7a4ce')
        }
        c.restore()
      }
    },
    2.5,
  )
}

function organelles(c: Brush, trait: Trait, t: number, eat: number) {
  const s = parts()
  const alpha = c.globalAlpha
  const round = trait === 'filter' || trait === 'armor'
  const speed = trait === 'speed'
  const x = round ? -7 : speed ? -1 : 5
  const rise = sin(t * 1.35)
  const drift = cos(t * 1.1)
  c.globalAlpha = alpha * 0.86
  stamp(c, s.green, -18 + drift, round ? -59 : speed ? -33 : -50, 0.38)
  stamp(c, s.green, round ? -48 : 51, (round ? 29 : speed ? 11 : 19) + rise, 0.34)
  stamp(c, s.glass, round ? 26 : 36, (speed ? -19 : -29) + rise, 0.32)
  c.globalAlpha = alpha
  if (round) {
    stamp(c, s.mito, -39 + drift, -35 + rise, 0.86, -0.76 + 0.1 * rise)
    stamp(c, s.mito, -27 - drift, 45 + rise, 0.94, 0.54 + 0.1 * drift)
    stamp(c, s.glass, 12 + drift, 50 - rise, 0.97)
    stamp(c, s.glass, 17 - drift, -44 + rise, 0.66)
    stamp(c, s.green, -54 + drift, -9 - rise, 0.52)
    stamp(c, s.green, 30 + drift, 22 + rise, 0.48)
  } else if (speed) {
    stamp(c, s.mito, -45 + drift, 11 + rise, 0.62, -0.22 + 0.13 * rise)
    stamp(c, s.glass, 36 + drift, -10 + rise, 0.46)
    stamp(c, s.green, 54 + drift, -6 + rise, 0.4)
  } else {
    stamp(c, s.mito, -21 + drift, -43 + rise, 0.96, -0.09 + 0.1 * rise)
    stamp(c, s.mito, -42 - drift, 31 + rise, 0.83, -0.21 + 0.12 * drift)
    stamp(c, s.glass, -59 + 1.2 * drift, -7 + 1.6 * rise, 1.06)
    stamp(c, s.glass, 16 + 1.4 * drift, 43 - 1.8 * rise, 0.75)
    stamp(c, s.glass, 49 - drift, 9 + 1.6 * rise, 0.36)
  }
  if (eat > 0.01) {
    c.globalAlpha = alpha * Math.sqrt(eat)
    const pos = round ? 37 : 66 + eat * 10
    bloom(c, pos, 0, 33, '#ffb61380')
    for (let i = -1; i <= 1; i += 2) bloom(c, pos + 16, i * 22, 17, '#fff08c52')
    c.globalAlpha = alpha
  }
  const scale = (speed ? 0.82 : 0.98) + 0.014 * sin(t * 2.8)
  stamp(
    c,
    s.nucleus,
    x + drift * 1.2 - 2 * eat,
    rise * 1.4,
    scale,
    -0.19 + 0.06 * sin(t * 0.91),
    1.03 - rise * 0.027,
  )
  // A few close granules drift in front of the deeper, slower inclusions.
  const rand = noise(394)
  for (let i = 0; i < 70; i++) {
    const a = rand() * tau
    const r = 0.35 + rand() * 0.63
    const px = (round ? 62 : 78) * cos(a) * r - 7 + 3 * sin(t * 1.4 + i)
    const py = (round ? 78 : speed ? 34 : 52) * sin(a) * r + 2 * cos(t + i)
    const size = 0.04 + rand() ** 4 * 0.19
    if (trait === 'filter' && px > 35 && Math.abs(py) < 32) continue
    c.globalAlpha = alpha * (0.66 + 0.31 * sin(3 * t + i))
    stamp(c, i % 4 === 1 ? s.green : i % 4 === 2 ? s.glass : s.gold, px, py, size)
  }
  c.globalAlpha = alpha
}

function membrane(c: Brush, p: Path2D, trait: Trait) {
  const { rim, glow } = palette[trait]
  for (const width of [27, 22, 17, 13, 10, 8]) line(c, p, glow + '06', width)
  line(c, p, rim + '19', 6)
  line(c, p, rim + '2a', 3.7)
  const edge = gradient(
    c.createLinearGradient(-99, -45, 81, 54),
    '#c4fff3',
    rim,
    '#f4fcff',
    rim,
    '#cefcff',
    glow,
  )
  c.save()
  c.clip(p)
  stamp(c, (textures[trait] ??= cytoplasm(trait)), 0, 0)
  line(c, p, rim + '22', 20)
  line(c, p, '#d8ffff2a', 11)
  line(c, p, '#02504f87', 5)
  line(c, p, '#abffff50', 3)
  c.save()
  c.scale(0.972, 0.945)
  line(c, p, '#8ceaff77', 0.57)
  c.setLineDash([12, 17, 3, 24, 14, 9])
  line(c, p, '#eefffdad', 0.84)
  c.restore()
  c.restore()
  line(c, p, edge, 0.8)
  c.save()
  c.scale(1.012, 1.023)
  line(c, p, glow + '31', 3.5)
  c.lineCap = 'round'
  c.setLineDash([0.16, 2.85, 0.28, 2.76, 0.18, 2.61])
  line(c, p, glow, 2)
  line(c, p, '#f2fff9', 1.22)
  c.restore()
}

export function drawCell(
  ctx: CanvasRenderingContext2D,
  time: number,
  trait: Trait,
  feeding: number,
  thrust: number,
  seed = 0,
): void {
  const t = time + seed * 0.41
  const speed = trait === 'speed'
  // Feeding advances from 0 to 1, then resets. Reach early and relax
  // progressively as the captured prey moves toward the nucleus.
  const eat = feeding < 1 ? sin(PI * feeding ** 0.72) : 0
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  if (trait === 'base' || speed) flagella(ctx, t, thrust, speed)
  const strain = 0.013 * sin(t * 2) + 0.005 * cos(t * 4.8) + 0.04 * thrust
  ctx.scale(1 + strain, 1 / (1 + strain))
  // Most cells in the colony aren't feeding, so their expensive refractive
  // wall can be reused while the organelles, envelope and appendages move.
  if (eat > 0 && trait !== 'armor') {
    membrane(ctx, silhouette(trait, t, eat), trait)
  } else {
    restingCells[trait] ??= layer(
      286,
      228,
      (c) => {
        c.lineCap = c.lineJoin = 'round'
        membrane(c, silhouette(trait, 0, 0), trait)
      },
      2.5,
    )
    stamp(ctx, restingCells[trait], 0, 0)
  }
  organelles(ctx, trait, t, eat)
  if (trait === 'filter') cilia(ctx, t, eat)
  if (trait === 'armor') stamp(ctx, (carapace ??= shell()), 0, 0)
  ctx.restore()
}
