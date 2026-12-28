import type { Tide } from '../expedition/tide.ts'
import * as T from 'three'
import type { Early, Simulation } from '../campaign/index.ts'
import {
  ease,
  blendHabitats,
  boundary,
  landmark,
  passageCopy,
  passagePose,
  type CameraPose,
} from './passage.ts'
import { symbioticFocus } from '../campaign/symbioticArt.ts'
import { precursors } from './precursors.ts'
import { water } from './water.ts'
import { tracers } from './tracers.ts'
import { markPassage, type Poses } from './kinship.ts'
import { annotate } from './annotations.ts'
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
  const early = precursors()
  let closeUp = 2.1
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 150)
  camera.position.z = 70
  const backdrop = water(scene),
    flow = tracers(scene),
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
    scope = 0,
    magnification = 1,
    observationZoom = 1.34,
    zoom = 1,
    offset = 1,
    initial = true
  let time = 0,
    bursts: Burst[] = []
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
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
  function mark(w: World, pose: Poses, started: boolean) {
    ctx.clearRect(0, 0, width, height)
    const c = w.player,
      cx = X(c.x),
      cy = Y(c.y)
    for (const b of bursts) {
      const age = (time - b.start) / 0.7
      if (age >= 1) continue
      const absorbing = b.color === '#ffd070'
      ctx.save()
      ctx.globalAlpha = 0.9 * (1 - age)
      ctx.fillStyle = b.color
      const r = scale * b.size * (absorbing ? (1 - age) * 0.6 : age * 1.3)
      const u = absorbing ? age * (2 - age) : 0
      const bx = T.MathUtils.lerp(X(b.x), cx, u),
        by = T.MathUtils.lerp(Y(b.y), cy, u)
      for (let j = 0; j < (absorbing ? 50 : 72); j++) {
        const a = j * 2.4 + b.x + age * Math.sin(j)
        const d = r * (0.75 + 0.44 * Math.sin(17 * j))
        ctx.beginPath()
        ctx.arc(bx + Math.cos(a) * d, by + Math.sin(a) * d, scale * (0.68 + (j % 3) * 0.53), 0, tau)
        ctx.fill()
      }
      ctx.restore()
    }
    bursts = bursts.filter((b) => time - b.start < 0.7)
    for (const h of w.hunters) {
      if (!inFrame(h)) continue
      const d = Math.hypot(h.x - c.x, h.y - c.y)
      const danger = h.state === 'warn' || h.state === 'attack'
      if ((danger || w.time >= 6) && d < 560 && h.state !== 'recover') {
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
    if (w.lagoon) markPassage(ctx, w, pose, reduced ? 0 : time, scale, cx, cy, width, height, scope)
    for (const f of w.family) {
      if (!inFrame(f)) continue
      if (!w.lagoon && w.adhesion && Math.hypot(f.x - c.x, f.y - c.y) < 225) {
        ctx.save()
        ctx.lineWidth = 1
        ctx.strokeStyle = '#86ffdf8c'
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(X(f.x), Y(f.y))
        ctx.stroke()
        if (f.energyFlow) {
          const t = reduced ? 0.5 : (time * 1.25) % 1
          const d = f.energyFlow > 0 ? 1 - t : t
          ctx.beginPath()
          ctx.fillStyle = '#8affd4'
          ctx.arc(cx + (X(f.x) - cx) * d, cy + (Y(f.y) - cy) * d, 3, 0, tau)
          ctx.fill()
        }
        ctx.restore()
      }
      ctx.fillStyle = '#b8f3ed'
      ctx.textAlign = 'center'
      ctx.font = '600 12px "Manrope Variable", sans-serif'
      if (scope < 0.35) {
        const mate = w.lagoon?.partner === f.id
        ctx.save()
        ctx.font = '650 13px "Manrope Variable",sans-serif'
        const label = (mate ? 'Pariente · ' : '') + 'Gen. ' + f.generation
        const tx = X(f.x),
          ty = Y(f.y) - 113 * scale
        ctx.lineWidth = 4
        ctx.lineJoin = 'round'
        ctx.strokeStyle = '#021d27dc'
        ctx.strokeText(label, tx, ty)
        ctx.fillStyle = mate ? '#a6e9ff' : '#ccbaff'
        ctx.fillText(label, tx, ty)
        ctx.restore()
      }
    }
    if (c.hurt > 0 && !reduced) {
      const vignette = ctx.createRadialGradient(cx, cy, 60, cx, cy, Math.max(width, height) * 0.68)
      vignette.addColorStop(0, '#ff503700')
      vignette.addColorStop(1, 'rgba(255,54,25,' + c.hurt * 0.37 + ')')
      ctx.fillStyle = vignette
      ctx.fillRect(0, 0, width, height)
    }
    const prey =
      c.target === null
        ? !started && !w.time
          ? w.prey[0]
          : null
        : w.prey.find((p) => p.id === c.target)
    if (prey && scope < 0.1) {
      const a = Math.atan2(prey.y - c.y, prey.x - c.x)
      const d = Math.hypot(prey.x - c.x, prey.y - c.y)
      if (d > 147) {
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate(a)
        ctx.strokeStyle = '#f1fffee0'
        ctx.lineWidth = 1.75
        ctx.setLineDash([10, 9])
        ctx.lineDashOffset = reduced ? 0 : -time * 10
        ctx.beginPath()
        ctx.moveTo(92 * scale, 0)
        ctx.lineTo((d - prey.r * 1.45) * scale, 0)
        ctx.stroke()
        ctx.restore()
      }
    }
    annotate(ctx, pose, c.trait, cx, cy, scale, width, height, scope, c.symbiont)
    if (scope > 0.3 || c.feeding > 0 || !w.family.length) return
    const bob = reduced ? 0 : Math.sin(time * 3) * 3
    const top =
      cy -
      scale *
        (c.trait === 'armor' || c.trait === 'filter'
          ? 163
          : Math.abs(Math.sin(c.angle)) * 32 + 130) +
      bob
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#effffc'
    ctx.shadowBlur = 9
    ctx.shadowColor = '#8cfde8'
    ctx.lineWidth = 2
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
  function project(spanX: number, spanY: number) {
    camera.position.x = x
    camera.position.y = -y
    camera.left = -spanX / 2
    camera.right = spanX / 2
    camera.top = spanY / 2
    camera.bottom = -spanY / 2
    camera.updateProjectionMatrix()
  }

  // The precursor WebGL canvas contains only water and drifting tracers.
  // The lens, cell, annotations and gameplay coordinates stay full size.
  function adaptResolution(dt: number, backgroundOnly: boolean) {
    if (dt > 0) {
      frameTime += dt
      frames++
      if (frames === 45) {
        const average = frameTime / frames
        const next =
          average > (backgroundOnly ? 0.033 : 0.047)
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
  }
  function renderEarly(game: Early | Tide, dt: number, observing: boolean) {
    adaptResolution(dt, true)
    time += observing ? dt / 2 : dt
    const separating = game.stage === '1C' && !!game.symbiosis && game.fission > 0
    const target = observing ? (separating ? Math.min(1.79, closeUp) : closeUp) : magnification
    const damp = (a: number, b: number) => (initial || reduced ? b : T.MathUtils.damp(a, b, 12, dt))
    zoom = damp(zoom, target)
    const f =
      game.stage === 'expedition'
        ? game.player
        : game.stage === '1C' && game.symbiosis
          ? symbioticFocus(game)
          : early.focus(game)
    const follow = observing || separating ? 1 : T.MathUtils.smoothstep(zoom, 1, 1.45)
    x = damp(x, f.x * follow)
    y = damp(y, f.y * follow)
    scale = Math.min(height / 735, width / 930) * zoom
    project(width / scale, height / scale)
    initial = false
    early.draw(renderer, camera, ctx, game, time, observing, scale, width, height)
  }
  function render(
    w: World,
    dt: number,
    started: boolean,
    observing: boolean,
    poseOverride?: CameraPose,
  ) {
    if (started) adaptResolution(dt, false)
    const elapsed = observing ? dt * 0.5 : dt
    time += elapsed
    const damp = (target: number, current: number, k: number) =>
      T.MathUtils.lerp(current, target, 1 - Math.exp(-dt * k))
    offset = started ? damp(0, offset, 2.5) : 1
    scope = reduced ? Number(observing) : damp(Number(observing), scope, 9)
    const vertical = Math.sin(w.player.angle) ** 6
    zoom = damp(
      T.MathUtils.lerp(magnification, observationZoom * (1 - 0.14 * vertical), scope),
      zoom,
      13,
    )
    scale = poseOverride?.scale ?? Math.min(height / 660, width / 890) * zoom
    const spanX = width / scale,
      spanY = height / scale
    const c = w.player
    const maxX = Math.max(0, HALF_WIDTH - spanX / 2 + 85)
    const maxY = Math.max(0, HALF_HEIGHT - spanY / 2 + 85)
    const follow = 1 - scope
    const goalX = clamp(
      c.x + follow * (offset * Math.min(140, spanX * 0.104) + (reduced ? 0 : c.vx * 0.12)),
      -maxX,
      maxX,
    )
    const goalY = clamp(c.y + follow * (-23 * offset + (reduced ? 0 : c.vy * 0.12)), -maxY, maxY)
    x = poseOverride?.x ?? (initial ? goalX : damp(goalX, x, 7))
    y = poseOverride?.y ?? (initial ? goalY : damp(goalY, y, 7))
    initial = false
    project(spanX, spanY)
    backdrop(x, y, spanX, spanY, time, w.lagoon?.passage)
    flora(time, x, y, scope)
    flow(w, elapsed, time, ratio * quality * scale, inFrame)
    food(w, time, ratio * quality * scale, inFrame)
    const pose = drawActors(
      time,
      c,
      w.family.filter(inFrame),
      w.hunters.filter(inFrame),
      w.food,
      w.lagoon?.partner,
    )
    renderer.render(scene, camera)
    mark(w, pose, started)
  }
  // Re-render each side at its own optical scale. Only the overlap
  // needs two passes. Neither simulation advances during the change.
  function passage(from: Early, to: Simulation, observing: boolean) {
    const copy = passageCopy(from, to)
    const old = landmark(from),
      next = landmark(to)
    const base = scale / Math.min(height / 735, width / 930)
    const start = { x, y }
    const buffer = document.createElement('canvas')
    const composite = buffer.getContext('2d')!
    const late = to.stage === '1D'
    if (late) {
      scope = Number(observing)
      offset = 1
      magnification = clamp(magnification, 0.54, 1.42)
      zoom = observing
        ? observationZoom * (1 - 0.14 * Math.sin(to.world.player.angle) ** 6)
        : magnification
    } else zoom = observing ? closeUp : magnification
    function draw(game: Simulation, pose: CameraPose, guides: number) {
      const labels = observing && guides > 0
      x = pose.x
      y = pose.y
      scale = pose.scale
      if (game.stage === '1D') render(game.world, 0, false, labels, pose)
      else {
        project(width / scale, height / scale)
        early.draw(renderer, camera, ctx, game, time, labels, scale, width, height, guides)
      }
    }
    return {
      ...copy,
      reduced,
      duration: reduced ? 0.32 : copy.duration,
      render(t: number, dt: number) {
        time += observing ? dt * 0.5 : dt
        const unit = Math.min(height / 735, width / 930)
        const follow = observing ? 1 : T.MathUtils.smoothstep(zoom, 1, 1.45)
        const endScale = late ? Math.min(height / 660, width / 890) * zoom : unit * zoom
        const end = late
          ? {
              x: next.x + (1 - scope) * Math.min(140, (width / endScale) * 0.104),
              y: next.y - 23 * (1 - scope),
              scale: endScale,
            }
          : { x: next.x * follow, y: next.y * follow, scale: endScale }
        const frame = passagePose(
          old,
          next,
          { ...start, scale: unit * base },
          end,
          width,
          height,
          t,
          reduced,
        )
        if (frame.fade < 1) draw(from, frame.outgoing, reduced ? 1 : 1 - ease(t, 0, 0.16))
        if (frame.fade > 0 && frame.fade < 1) {
          if (buffer.width !== lens.width || buffer.height !== lens.height) {
            buffer.width = lens.width
            buffer.height = lens.height
          }
          // WebGL's default buffer must be read in the same animation frame.
          composite.clearRect(0, 0, buffer.width, buffer.height)
          composite.drawImage(canvas, 0, 0, buffer.width, buffer.height)
          composite.drawImage(lens, 0, 0)
          if (!reduced) blendHabitats(composite, frame.focus, t, ratio)
        }
        if (frame.fade > 0) draw(to, frame.incoming, reduced ? 1 : ease(t, 0.84, 1))
        if (frame.fade > 0 && frame.fade < 1) {
          ctx.save()
          ctx.globalAlpha = reduced ? 1 - frame.fade : 1
          ctx.drawImage(buffer, 0, 0, width, height)
          ctx.restore()
        }
        if (!reduced) boundary(ctx, frame.focus, from, to, t)
        initial = false
      },
    }
  }
  return {
    // The side trip borrows the lens, including its WebGL context, but
    // keeps its own zoom levels and animation clock.
    borrowLens() {
      const prior = { x, y, scale, zoom, scope, magnification, closeUp, initial, time }
      initial = true
      magnification = zoom = 1
      closeUp = 1.62
      return () => {
        ;({ x, y, scale, zoom, scope, magnification, closeUp, initial, time } = prior)
      }
    },
    passage,
    render,
    renderEarly,
    zoomBy: (mult: number, observing: boolean, precursor = false) => {
      if (precursor && observing) {
        closeUp = clamp(closeUp * mult, 1.05, 2.65)
        return
      }
      if (precursor) {
        magnification = clamp(magnification * mult, 0.75, 1.6)
        return
      }
      if (observing) observationZoom = clamp(observationZoom * mult, 0.9, 1.58)
      else magnification = clamp(magnification * mult, 0.54, 1.42)
    },
    reset() {
      initial = true
      scope = 0
      observationZoom = 1.34
      closeUp = 2.1
      bursts = []
      zoom = magnification = 1
    },
    screenAt: (p: Vec) => ({ x: X(p.x), y: Y(p.y) }),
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
