import * as T from 'three'
import { water, suspension } from './water.ts'
import { garden, actors } from './specimens.ts'
import { nutrients } from './food.ts'
import {
  HALF_HEIGHT,
  HALF_WIDTH,
  LUNGE_RANGE,
  WARNING_TIME,
  type World,
  type Vec,
} from '../sim/index.ts'

const clamp = T.MathUtils.clamp
const tau = Math.PI * 2
type Burst = Vec & { start: number; color: string; size: number }

export function microscope(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 150)
  camera.position.z = 70
  const backdrop = water(scene),
    dust = suspension(scene),
    flora = garden(scene)
  const food = nutrients(scene),
    drawActors = actors(scene)
  const lens = document.createElement('canvas')
  lens.id = 'lens'
  canvas.after(lens)
  const ctx = lens.getContext('2d')!
  let frameTime = 0,
    frames = 0,
    quality = 1
  let width = 1,
    height = 1,
    ratio = 1,
    scale = 1
  let x = 0,
    y = 0,
    magnification = 1,
    zoom = 1,
    offset = 1,
    initial = true
  let time = 0,
    bursts: Burst[] = []
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  function resize() {
    width = innerWidth
    height = innerHeight
    ratio = Math.min(devicePixelRatio, 1.65, Math.sqrt(3400000 / (width * height)))
    renderer.setPixelRatio(ratio * quality)
    renderer.setSize(width, height, false)
    lens.width = width * ratio
    lens.height = height * ratio
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  resize()
  window.addEventListener('resize', resize)
  const X = (u: number) => (u - x) * scale + width * 0.5
  const Y = (v: number) => (v - y) * scale + height * 0.5
  function inFrame(q: Vec) {
    return (
      Math.abs(q.x - x) < (width * 0.5) / scale + 280 &&
      Math.abs(q.y - y) < (height * 0.5) / scale + 280
    )
  }
  function mark(w: World) {
    ctx.clearRect(0, 0, width, height)
    const c = w.player,
      cx = X(c.x),
      cy = Y(c.y)
    // A translucent flash and a brief trail make the dash and ingestion legible.
    for (const b of bursts) {
      const age = (time - b.start) / 0.7
      if (age >= 1) continue
      ctx.save()
      ctx.globalAlpha = 0.79 * (1 - age)
      ctx.strokeStyle = b.color
      ctx.fillStyle = b.color
      const r = scale * b.size * (0.24 + age * 0.88)
      ctx.beginPath()
      ctx.arc(X(b.x), Y(b.y), r, 0, tau)
      ctx.stroke()
      for (let j = 0; j < 14; j++) {
        const a = j * 2.4 + b.x
        const d = r * (1.1 + 0.4 * Math.sin(17 * j))
        ctx.beginPath()
        ctx.arc(X(b.x) + Math.cos(a) * d, Y(b.y) + Math.sin(a) * d, scale * (1.3 + (j % 2)), 0, tau)
        ctx.fill()
      }
      ctx.restore()
    }
    bursts = bursts.filter((b) => time - b.start < 0.7)
    for (const h of w.hunters) {
      if (!inFrame(h)) continue
      const d = Math.hypot(h.x - c.x, h.y - c.y)
      const danger = h.state === 'warn' || h.state === 'attack'
      if (d < 560 && h.state !== 'recover') {
        const a = Math.atan2(h.y - c.y, h.x - c.x)
        ctx.save()
        ctx.strokeStyle = danger ? '#ff5347' : '#ff8c79'
        ctx.shadowColor = '#ff3932'
        ctx.shadowBlur = danger ? 17 : 9
        ctx.lineWidth = danger ? 5 : 3
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.arc(cx, cy, 187 * scale, a - 0.14, a + 0.14)
        ctx.stroke()
        ctx.restore()
      }
      if (h.state !== 'warn') continue
      ctx.save()
      ctx.translate(X(h.x), Y(h.y))
      ctx.rotate(h.angle)
      const warn = 1 - h.timer / WARNING_TIME
      const len = LUNGE_RANGE * scale
      const field = ctx.createLinearGradient(0, -120 * scale, 0, 120 * scale)
      field.addColorStop(0, '#ff412100')
      field.addColorStop(0.5, 'rgba(255,65,36,' + (0.13 + warn * 0.3) + ')')
      field.addColorStop(1, '#ff412100')
      ctx.fillStyle = field
      ctx.fillRect(0, -120 * scale, len, 240 * scale)
      ctx.strokeStyle = 'rgba(255,119,100,' + (0.54 + warn * 0.45) + ')'
      ctx.setLineDash([9, 11])
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(154 * scale, 0)
      ctx.lineTo(len, 0)
      ctx.stroke()
      ctx.restore()
    }
    for (const f of w.family) {
      if (!inFrame(f)) continue
      if (w.adhesion && Math.hypot(f.x - c.x, f.y - c.y) < 225) {
        ctx.save()
        ctx.lineWidth = 4
        ctx.strokeStyle = '#86ffdf8c'
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(X(f.x), Y(f.y))
        ctx.stroke()
        ctx.restore()
      }
      ctx.fillStyle = '#b8f3ed'
      ctx.textAlign = 'center'
      ctx.font = '600 12px "Manrope Variable", sans-serif'
      ctx.fillText('Gen. ' + f.generation, X(f.x), Y(f.y) - 115 * scale)
    }
    if (c.hurt > 0 && !reduced) {
      const vignette = ctx.createRadialGradient(cx, cy, 60, cx, cy, Math.max(width, height) * 0.68)
      vignette.addColorStop(0, '#ff503700')
      vignette.addColorStop(1, 'rgba(255,54,25,' + c.hurt * 0.37 + ')')
      ctx.fillStyle = vignette
      ctx.fillRect(0, 0, width, height)
    }
    if (c.feeding) {
      ctx.lineWidth = 4
      ctx.strokeStyle = '#ffdf73'
      ctx.beginPath()
      ctx.arc(cx, cy, 135 * scale, -Math.PI / 2, tau * c.feeding - Math.PI / 2)
      ctx.stroke()
    }
    const bob = reduced ? 0 : Math.sin(time * 3) * 3
    const top =
      cy -
      scale *
        (c.trait === 'armor' || c.trait === 'filter' ? 163 : Math.abs(Math.sin(c.angle)) * 32 + 115) +
      bob
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#effffc'
    ctx.shadowBlur = 9
    ctx.shadowColor = '#8cfde8'
    ctx.lineWidth = 3
    for (let i = 0; i < 2; i++) {
      const t = top - i * 9
      ctx.beginPath()
      ctx.moveTo(cx - 8, t - 7)
      ctx.lineTo(cx, t)
      ctx.lineTo(cx + 8, t - 7)
      ctx.stroke()
    }
    ctx.restore()
  }
  function render(w: World, dt: number, started: boolean) {
    // Adapt only the pixel buffer on slower GPUs. World units, time and HUD stay independent.
    if (started && dt > 0) {
      frameTime += dt
      frames++
      if (frames === 45) {
        const average = frameTime / frames
        const next =
          average > 0.047
            ? Math.max(0.75, quality - 0.125)
            : average < 0.023
              ? Math.min(1, quality + 0.125)
              : quality
        if (next !== quality) {
          quality = next
          renderer.setPixelRatio(ratio * quality)
        }
        frames = 0
        frameTime = 0
      }
    }
    time += dt
    const damp = (target: number, current: number, k: number) =>
      T.MathUtils.lerp(current, target, 1 - Math.exp(-dt * k))
    offset = started ? damp(0, offset, 2.5) : 1
    zoom = damp(magnification, zoom, 10)
    scale = Math.min(height / 820, width / 1200) * zoom
    const spanX = width / scale,
      spanY = height / scale
    const c = w.player
    const maxX = Math.max(0, HALF_WIDTH - spanX / 2 + 85)
    const maxY = Math.max(0, HALF_HEIGHT - spanY / 2 + 85)
    const goalX = clamp(
      c.x + offset * Math.min(140, spanX * 0.104) + (reduced ? 0 : c.vx * 0.12),
      -maxX,
      maxX,
    )
    const goalY = clamp(c.y - 23 * offset + (reduced ? 0 : c.vy * 0.12), -maxY, maxY)
    x = initial ? goalX : damp(goalX, x, 7)
    y = initial ? goalY : damp(goalY, y, 7)
    initial = false
    camera.position.x = x
    camera.position.y = -y
    camera.left = -spanX / 2
    camera.right = spanX / 2
    camera.top = spanY / 2
    camera.bottom = -spanY / 2
    camera.updateProjectionMatrix()
    backdrop(x, y, spanX, spanY, time)
    flora(time, x, y)
    dust(time, ratio * quality * scale, x, y)
    food(w, time, ratio * quality * scale, inFrame)
    drawActors(time, c, w.family.filter(inFrame), w.hunters.filter(inFrame))
    renderer.render(scene, camera)
    mark(w)
  }
  return {
    render,
    zoomBy: (mult: number) => {
      magnification = clamp(magnification * mult, 0.66, 1.64)
    },
    reset() {
      initial = true
      bursts = []
      zoom = magnification = 1
    },
    worldAt: (p: Vec) => ({ x: x + (p.x - width / 2) / scale, y: y + (p.y - height / 2) / scale }),
    onEvent(e: World['events'][number]) {
      if (reduced) return
      const size = ({ food: 36, meal: 107, dash: 121, hurt: 157 } as Record<string, number>)[e.type]
      if (size)
        bursts.push({
          ...e,
          start: time,
          size,
          color: e.type === 'hurt' ? '#ff7655' : e.type === 'dash' ? '#75ffef' : '#ffd070',
        })
    },
  }
}
