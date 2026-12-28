import * as T from 'three'
import { drawSpecimen } from '../art/environment.ts'
import { drawHunter } from '../art/hunter.ts'
import { Cortex, nodeCount } from '../art/cortex.ts'
import { drawCell } from '../art/cell.ts'
import type { Cell, Food, Hunter, Trait } from '../sim/world.ts'
import { rng } from './water.ts'

type Context = CanvasRenderingContext2D
const quad = new T.PlaneGeometry(1, 1)
function surfaceContext(width: number, height: number, density: number) {
  const surface = document.createElement('canvas')
  surface.width = width * density
  surface.height = height * density
  const ctx = surface.getContext('2d')!
  ctx.setTransform(density, 0, 0, density, surface.width / 2, surface.height / 2)
  return ctx
}

function plate(width: number, height: number, density: number) {
  const ctx = surfaceContext(width, height, density)
  const map = new T.CanvasTexture(ctx.canvas)
  map.colorSpace = T.SRGBColorSpace
  return { ctx, map }
}

function plane(
  scene: T.Scene,
  map: T.Texture,
  width: number,
  height: number,
  order: number,
  geometry = quad,
) {
  const mesh = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      alphaTest: 1e-8,
    }),
  )
  mesh.renderOrder = order
  mesh.scale.set(width, height, 1)
  scene.add(mesh)
  return mesh
}
// A colony can span most of the screen, with large gaps between its
// chains. Build one sparse mesh per static image instead of shading those
// empty areas every frame. Keep the full texture, UVs and mipmaps. The
// extra tile on all sides covers the bilinear and mip filter footprint.
function colonyShape(c: Context) {
  const n = c.canvas.width,
    tile = 14,
    side = n / tile
  const occupied = new Uint8Array(side * side)
  const pixels = c.getImageData(0, 0, n, n).data
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (!pixels[4 * (x + y * n) + 3]) continue
      occupied[Math.floor(y / tile) * side + Math.floor(x / tile)] = 1
    }
  const shape = new T.PlaneGeometry(1, 1, side, side)
  const triangles: number[] = []
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      let keep = false
      for (let y = Math.max(j - 1, 0); y <= Math.min(j + 1, side - 1); y++)
        for (let x = Math.max(i - 1, 0); x <= Math.min(i + 1, side - 1); x++)
          if (occupied[x + y * side]) keep = true
      if (!keep) continue
      const a = i + j * (side + 1),
        b = a + side + 1
      triangles.push(a, b, a + 1, b, b + 1, a + 1)
    }
  shape.setIndex(triangles)
  return shape
}

type Specimen = Parameters<typeof drawSpecimen>[1]

export function garden(scene: T.Scene) {
  const maps = new Map<string, T.CanvasTexture>()
  const colonies = new Map<string, T.PlaneGeometry>()
  const rand = rng(37)
  const specimens: {
    mesh: ReturnType<typeof plane>
    x: number
    y: number
    angle: number
    opacity: number
    spin: number
    depth: number
  }[] = []
  function place(
    kind: Specimen,
    x: number,
    y: number,
    size: number,
    angle: number,
    opacity = 1,
    depth = 0,
  ) {
    const variant = Math.floor(rand() * 2)
    const key = kind + variant
    let map = maps.get(key)
    if (!map) {
      const pic = plate(336, 336, kind === 'colony' ? 1 : 2)
      drawSpecimen(pic.ctx, kind, 42 + variant * 7)
      if (kind === 'colony') colonies.set(key, colonyShape(pic.ctx))
      maps.set(key, (map = pic.map))
    }
    const mesh = plane(scene, map, size, size, depth > 0.09 ? -20 : -10, colonies.get(key))
    if (kind === 'filament') mesh.geometry = new T.PlaneGeometry(1, 1, 20, 1)
    specimens.push({ mesh, x, y, angle, opacity, spin: rand() - 0.5, depth })
  }
  // Keep a clear microscope slide in the opening habitat. The other
  // regions introduce filaments, colonies and mineral skeletons.
  for (let i = 0; i < 330; i++) {
    const x = (rand() - 0.5) * 6200,
      y = (rand() - 0.5) * 3350
    if (Math.abs(x) < 950) continue
    const bg = rand() < 0.25
    const kind: Specimen = bg
      ? 'colony'
      : x < -900
        ? rand() < 0.56
          ? 'filament'
          : 'algae'
        : rand() < 0.54
          ? 'disc'
          : 'diatom'
    place(
      kind,
      x,
      y,
      bg ? 380 + rand() * 440 : kind === 'algae' ? 42 + rand() * 68 : 120 + rand() * 245,
      rand() * 6.28,
      0.22 + rand() * 0.53,
      bg ? 0.15 : 0.02 + rand() * 0.05,
    )
  }
  return (time: number, x: number, y: number, scope: number, spanX: number, spanY: number) => {
    for (const s of specimens) {
      // Conservative rotated radius plus drift and filament deformation.
      const radius = s.mesh.scale.x * 0.76 + 16
      s.mesh.visible =
        Math.abs(s.x - x * (1 - s.depth)) <= spanX * 0.5 + radius &&
        Math.abs(s.y - y * (1 - s.depth)) <= spanY * 0.5 + radius
      if (!s.mesh.visible) continue
      const phase = time * (0.37 + s.spin * 0.28) + s.spin * 32
      const { mesh } = s
      mesh.material.opacity = s.opacity * (0.8 - scope * 0.5)
      mesh.position.set(
        s.x + x * s.depth + Math.cos(phase) * 15,
        -s.y - y * s.depth + Math.sin(phase * 1.4) * 12,
        0,
      )
      mesh.rotation.z = -s.angle + Math.sin(phase * 0.82) * 0.12
      if (mesh.geometry.parameters.widthSegments !== 20) continue
      // Flex the two sides of the filament together along its length.
      const p = mesh.geometry.attributes.position
      const uv = mesh.geometry.attributes.uv
      for (let i = 0; i < p.count; i++)
        p.setY(i, uv.getY(i) - 0.5 + 0.036 * Math.sin(uv.getX(i) * 7 + phase * 2.4))
      p.needsUpdate = true
    }
  }
}

// The membrane, internal organelles and flagella share a local coordinate system.
// Refresh transparent, animated textures only for in-view specimens.
class LivingLayer {
  ctx: Context
  lastFrame = -1
  id = -1
  cortex = new Cortex()
  anger = 0
  outline = new Float32Array(nodeCount * 2)
  landmarks!: ReturnType<typeof drawCell>
  private lastAngle = 0
  private lastTime = 0
  private bend = 0
  private flex = 0

  // Delayed tissue response to angular velocity. Unwrap at ±π and never
  // transfer strain when a pooled layer starts tracking a different organism.
  turn(id: number, angle: number, time: number, anger = 0) {
    const dt = time - this.lastTime
    if (this.id !== id || dt > 0.25) {
      this.bend = this.flex = 0
      this.cortex = new Cortex()
      this.anger = anger
      this.lastFrame = -1
      this.id = id
    } else if (dt > 0) {
      this.anger = T.MathUtils.damp(this.anger, anger, 18, dt)
      const da = angle - this.lastAngle
      const omega = Math.atan2(Math.sin(da), Math.cos(da)) / dt
      this.bend = T.MathUtils.damp(this.bend, Math.tanh(omega / 3.2), 13, dt)
      this.flex = T.MathUtils.damp(this.flex, this.bend, 9, dt)
    }
    this.lastAngle = angle
    this.lastTime = time
    return this.flex
  }

  constructor(
    readonly width: number,
    readonly height: number,
    detail: number,
  ) {
    this.ctx = surfaceContext(width, height, detail)
  }

  // Composite the original oversampled bitmap directly into the optical
  // layer. A dynamic cell no longer needs a full WebGL texture upload.
  paint(target: Context, x: number, y: number, angle: number, k: number, opacity = 1) {
    target.save()
    target.translate(x, y)
    target.rotate(angle)
    target.scale(k, k)
    target.globalAlpha = opacity
    target.drawImage(this.ctx.canvas, -this.width / 2, -this.height / 2, this.width, this.height)
    target.restore()
  }
  update(time: number, fps: number, draw: (ctx: Context) => void) {
    if (time - this.lastFrame >= 1 / fps || time < this.lastFrame) {
      this.ctx.clearRect(-this.width / 2, -this.height / 2, this.width, this.height)
      this.ctx.save()
      draw(this.ctx)
      this.ctx.restore()
      this.lastFrame = time
    }
  }
}

export function actors(target: Context) {
  const player = new LivingLayer(460, 348, 2)
  const kin: LivingLayer[] = [],
    enemies: LivingLayer[] = []
  let lastTrait: Trait = 'base'
  const bodies = new Map<number, ReturnType<typeof showCell>>()
  function showCell(
    c: Cell,
    time: number,
    layer: LivingLayer,
    hero: boolean,
    food: Food[],
    hunters: Hunter[],
    clearance = 1,
  ) {
    const speed = Math.min(1, Math.hypot(c.vx, c.vy) / 210)
    const a = c.angle + (1 - speed) * (1 - c.feeding) * Math.sin(time * 1.36 + c.id) * 0.065
    const k = clearance * (c.r / 100) * (hero ? 1.35 : 1.01) * (0.98 + c.biomass * 0.0011)
    const turn = layer.turn(c.id, a, time)
    if (hero && lastTrait !== c.trait) {
      layer.lastFrame = -1
      lastTrait = c.trait
    }
    layer.update(time, hero ? 64 : 25, (ctx) => {
      ctx.translate(54, 0)
      layer.cortex.advance(time - layer.lastFrame, c, a, food, hunters)
      const anchors = drawCell(
        ctx,
        time,
        c.trait,
        c.feeding,
        speed,
        c.id,
        {
          turn,
          pressure: layer.cortex.offset,
          boost: Math.min(1, c.dash * 10),
          impact: T.MathUtils.smoothstep(c.hurt, 1, 1.55),
        },
        c,
        layer.outline,
      )
      layer.landmarks = anchors
    })
    layer.paint(
      target,
      c.x - 54 * k * Math.cos(a),
      c.y - 54 * k * Math.sin(a),
      a,
      k,
      c.hurt > 0 ? 0.84 + 0.14 * Math.cos(c.hurt * 19) : 1,
    )
    return { angle: a, scale: k, landmarks: layer.landmarks, outline: layer.outline }
  }
  return (
    time: number,
    cell: Cell,
    family: Cell[],
    hunters: Hunter[],
    food: Food[],
    partner?: number | null,
  ) => {
    bodies.clear()
    const mate = family.find((f) => f.id === partner)
    // Return from the magnified hero view towards the actual contact size
    // so both bilayers and the short link remain distinct at rest.
    const weight = mate
      ? 1 - T.MathUtils.smoothstep(Math.hypot(mate.x - cell.x, mate.y - cell.y), 225, 460)
      : 0
    family.forEach((p, i) =>
      bodies.set(
        p.id,
        showCell(
          p,
          time,
          (kin[i] ??= new LivingLayer(460, 348, 1)),
          false,
          food,
          hunters,
          p === mate ? 1 - 0.17 * weight : 1,
        ),
      ),
    )
    hunters.forEach((h, i) => {
      const layer = (enemies[i] ??= new LivingLayer(442, 230, 2))
      const resting = h.state === 'roam' || h.state === 'recover'
      const a = h.angle + (resting ? 0.06 * Math.sin(time * 1.7 + h.id) : 0)
      const turn = layer.turn(
        h.id,
        a,
        time,
        h.state === 'attack' ? 1 : h.state === 'warn' ? 0.55 : 0,
      )
      layer.update(time, 45, (ctx) => drawHunter(ctx, time + h.id * 0.19, layer.anger, turn))
      const k = (h.r / 95) * 1.24
      layer.paint(target, h.x, h.y, a, k)
    })
    const pose = showCell(cell, time, player, true, food, hunters, 1 - 0.32 * weight)
    return { ...pose, bodies }
  }
}
