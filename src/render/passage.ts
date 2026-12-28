import { openingAngle } from '../campaign/origin.ts'
import type { Early, Simulation } from '../campaign/index.ts'
import type { Vec } from '../sim/world.ts'

export type CameraPose = Vec & { scale: number }
export type Frame = { x: number; y: number; radius: number }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
export function ease(t: number, start = 0, end = 1) {
  const u = Math.min(1, Math.max(0, (t - start) / (end - start)))
  return u * u * (3 - 2 * u)
}

// Track the material that survives each change in scale. The selected
// daughter is displaced from the centre of the constricting parent.
export function landmark(game: Simulation): Frame {
  if (game.stage === '1D') {
    const p = game.world.player
    // Area-equivalent radius of the generalist drawn in specimens.ts.
    return {
      x: p.x,
      y: p.y,
      radius: Math.sqrt(96 * 76) * 1.35 * (p.r / 100) * (0.98 + p.biomass * 0.0011),
    }
  }
  if (game.stage === '1A' && game.cycle?.selected) {
    const d = game.cycle.daughters[game.cycle.selected - 1]
    return { x: d.x, y: d.y, radius: d.r }
  }
  if (game.stage === '1C' && game.symbiosis?.selected) {
    const d = game.symbiosis.daughters[game.symbiosis.selected - 1]
    return { x: d.x, y: d.y, radius: d.r }
  }
  const p = game.player
  const radius = game.stage === '0B' ? 55 + 0.69 * game.lipids : 'r' in p ? p.r : 58
  return { x: p.x, y: p.y, radius }
}

// The two live habitats share a focal point in screen space, even when
// the underlying simulations have different units and different origins.
export function passagePose(
  from: Frame,
  to: Frame,
  start: CameraPose,
  end: CameraPose,
  width: number,
  height: number,
  t: number,
  reduced = false,
) {
  const fade = ease(t, 0.29, 0.73)
  const approach = ease(t, 0, 0.46),
    release = ease(t, 0.56, 1)
  const anchor = (a: number, b: number, mid: number) => mix(mix(a, mid, approach), b, release)
  const dx = anchor((from.x - start.x) * start.scale, (to.x - end.x) * end.scale, 0)
  const dy = anchor((from.y - start.y) * start.scale, (to.y - end.y) * end.scale, -height * 0.054)
  const size = anchor(
    start.scale * from.radius,
    end.scale * to.radius,
    Math.min(height * 0.166, width * 0.155),
  )
  const camera = (p: Frame) => {
    const scale = size / p.radius
    return { scale, x: p.x - dx / scale, y: p.y - dy / scale }
  }
  return {
    outgoing: reduced ? start : camera(from),
    incoming: reduced ? end : camera(to),
    fade,
    focus: { x: width / 2 + dx, y: height / 2 + dy, radius: size },
  }
}

// The water clears first. The rim, then the material inside the membrane,
// change only once the two bodies share their projection. A short global
// dissolve replaces this spatial effect in reduced-motion mode.
export function dissolve(t: number) {
  return {
    water: ease(t, 0.29, 0.54),
    membrane: ease(t, 0.39, 0.63),
    interior: ease(t, 0.48, 0.73),
  }
}

export function blendHabitats(
  buffer: CanvasRenderingContext2D,
  focus: Frame,
  t: number,
  ratio: number,
) {
  const { water, membrane, interior } = dissolve(t)
  const { x, y, radius } = focus
  buffer.save()
  buffer.scale(ratio, ratio)
  const mask = buffer.createRadialGradient(x, y, 0, x, y, 1.84 * radius)
  for (const [stop, fade] of [
    [0, interior],
    [0.29, interior],
    [0.55, membrane],
    [0.94, water],
    [1, water],
  ]) {
    mask.addColorStop(stop, 'rgba(0,0,0,' + (1 - fade) + ')')
  }
  buffer.globalCompositeOperation = 'destination-in'
  buffer.fillStyle = mask
  buffer.fillRect(0, 0, buffer.canvas.width / ratio, buffer.canvas.height / ratio)
  buffer.restore()
}

export function passageCopy(from: Early, to: Simulation) {
  if (to.stage === '0B') {
    if (from.stage === '0B')
      return {
        title: to.channel?.membrane === 'rapid' ? 'Intercambio rápido' : 'Retención',
        line: 'La bicapa se cierra. El soluto ámbar aún puede atravesarla.',
        duration: 2.5,
      }
    const h = to.inheritance
    return {
      title: 'Una frontera en el agua',
      line: h
        ? h.mint +
          ' turquesas y ' +
          h.amber +
          ' ámbar · ' +
          h.segments +
          ' segmentos iniciales de membrana.'
        : 'Los seis agregados se reúnen dentro de la primera vesícula.',
      duration: 3.35,
    }
  }
  if (to.stage === '1A')
    return {
      title: 'Cambio de escala y salto en el tiempo',
      line: 'El origen de la primera célula sigue abierto. Aquí ya puede copiar su ADN.',
      duration: 4.1,
    }
  if (to.stage === '1B') {
    const choice = from.stage === '1A' ? from.cycle?.selected : undefined
    return {
      title: choice ? 'Sigues a la hija ' + choice : 'Una nueva generación',
      line:
        'Una copia de ADN · ' +
        Math.floor(to.energy + 1e-7) +
        ' de energía · ' +
        to.reserve.toFixed(1).replace('.', ',') +
        ' de carbono.',
      duration: 3.05,
    }
  }
  if (to.stage === '1C')
    return {
      title: 'Nuevas estructuras',
      line:
        to.route === 'light'
          ? 'El linaje conserva los pigmentos que captan la luz.'
          : 'Tus enzimas permiten obtener energía al oxidar compuestos inorgánicos.',
      duration: 3.15,
    }
  if (to.stage === '1D' && from.stage === '1C' && from.symbiosis?.selected) {
    const id = from.symbiosis.selected
    const which =
      to.world.player.symbiont === 2 ? 'la réplica del simbionte' : 'el simbionte original'
    return {
      title: 'Hija ' + id + ' · Llegada a la laguna',
      line: 'Heredas un núcleo y ' + which + '. Sigue los anillos blancos con V.',
      duration: 3.6,
    }
  }
  return {
    title: 'La vida en la laguna',
    line: 'El núcleo y el simbionte acompañan a tu linaje al nuevo hábitat.',
    duration: 3.25,
  }
}

// A pulse travels along the emerging double boundary. The lipid heads
// gather at different rates, then merge into the new membrane.
export function boundary(
  c: CanvasRenderingContext2D,
  point: Frame,
  from: Early,
  to: Simulation,
  t: number,
) {
  if (t < 0.14 || t > 0.88) return
  const u = ease(t, 0.14, 0.88)
  const phase = Math.sin(Math.PI * u)
  const angle =
    to.stage === '1D'
      ? to.world.player.angle
      : to.stage === '0B'
        ? openingAngle(to)
        : 'angle' in to.player
          ? to.player.angle
          : 0
  const opening = from.stage === '0A'
  // Match the aspect ratios of the daughter, rod and rounded eukaryote.
  // Reciprocal scaling keeps the projected membrane area continuous.
  const axes: Record<Simulation['stage'], number> = {
    '0A': 1,
    '0B': 1,
    '1A': 1.27,
    '1B': 1.27,
    '1C': 1.1,
    '1D': 1.12,
  }
  const previous = from.stage === '1A' && from.cycle?.selected ? 1.17 : axes[from.stage]
  const stretch = mix(previous, axes[to.stage], ease(t, 0.25, 0.78))
  c.save()
  c.translate(point.x, point.y)
  c.rotate(angle)
  c.scale(point.radius / 90, point.radius / 90)
  const n = opening ? 95 : 220
  const extent = opening ? Math.PI * 0.05 * (to.stage === '0B' ? to.lipids : 6) : Math.PI
  for (let i = 0; i < n; i++) {
    const f = (i * 0.61803399) % 1
    const arrival = ease(u, f * 0.45, 0.54 + f * 0.28)
    const a = Math.PI + extent * ((2 * i) / n - 1) + 0.32 * (1 - arrival) * Math.cos(i * 0.331)
    const r =
      91 +
      2.7 * Math.sin(a * 3 - t * 10) +
      1.7 * Math.sin(a * 5 + t * 11) +
      (1 - arrival) * (24 + 71 * f)
    const size = 0.42 + 0.64 * Math.sin(i * 0.764) ** 2
    c.globalAlpha = phase * phase * (0.4 + 0.57 * arrival)
    c.fillStyle = i % 4 ? '#87e8cf' : '#dcfff4'
    const aspect = mix(1, stretch, arrival)
    for (const sign of [-1, 1]) {
      const d = r + sign * (2 + 3 * (1 - arrival))
      c.beginPath()
      c.arc(aspect * Math.cos(a) * d, (Math.sin(a) * d) / aspect, size, 0, Math.PI * 2)
      c.fill()
    }
  }
  c.restore()
}
