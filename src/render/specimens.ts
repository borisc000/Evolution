import * as T from 'three'
import { drawSpecimen } from '../art/environment.ts'
import { drawHunter } from '../art/hunter.ts'
import { drawCell } from '../art/cell.ts'
import type { Cell, Hunter, Trait } from '../sim/world.ts'
import { rng } from './water.ts'

type Context = CanvasRenderingContext2D
const quad = new T.PlaneGeometry(1, 1)
function plate(width: number, height: number, density: number) {
  const surface = document.createElement('canvas')
  surface.width = width * density
  surface.height = height * density
  const ctx = surface.getContext('2d')!
  ctx.setTransform(density, 0, 0, density, surface.width / 2, surface.height / 2)
  const map = new T.CanvasTexture(surface)
  map.colorSpace = T.SRGBColorSpace
  return { ctx, map }
}

function plane(scene: T.Scene, map: T.Texture, width: number, height: number, order: number) {
  const mesh = new T.Mesh(
    quad,
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, depthTest: false }),
  )
  mesh.renderOrder = order
  mesh.scale.set(width, height, 1)
  scene.add(mesh)
  return mesh
}
type Specimen = Parameters<typeof drawSpecimen>[1]

export function garden(scene: T.Scene) {
  const maps = new Map<string, T.CanvasTexture>()
  const rand = rng(37)
  const specimens: {
    mesh: ReturnType<typeof plane>
    x: number
    y: number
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
      maps.set(key, (map = pic.map))
    }
    const mesh = plane(scene, map, size, size, depth > 0.09 ? -20 : -10)
    mesh.material.opacity = opacity
    mesh.rotation.z = -angle
    specimens.push({ mesh, x, y, spin: rand() - 0.5, depth })
  }
  // Open hunting lane through the centre. Distant flora recede with parallax.
  place('colony', -543, -261, 506, -0.3, 0.63, 0.15)
  place('colony', -520, 404, 550, 0.1, 0.78, 0.18)
  place('colony', 753, 328, 556, 0.5, 0.87, 0.13)
  place('colony', 80, -626, 620, 0, 0.35, 0.12)
  place('filament', -210, -367, 453, -0.44, 0.91, 0.024)
  place('filament', -144, -421, 350, 0.34, 0.82, 0.04)
  place('filament', -591, -180, 298, 1.13, 0.97, 0.04)
  place('algae', -301, -212, 68, 0.3, 0.95)
  place('algae', -453, -198, 39, 0.3, 0.9)
  place('algae', -292, -320, 42, 0, 0.83)
  place('algae', -534, 259, 67, 0.3, 0.8)
  place('diatom', 696, 299, 296, -0.78, 0.99, 0.02)
  place('diatom', 790, 288, 232, -0.19, 0.9, 0.016)
  place('disc', 843, -47, 203, 1, 0.93, 0.05)
  place('disc', -558, 375, 214, 1, 0.47, 0.06)
  place('diatom', -492, 321, 188, 0.64, 0.84, 0.01)
  place('algae', 761, 226, 51, 0, 0.96)
  place('algae', 805, 180, 43, 0.4, 0.86)
  place('algae', 665, 384, 57, 0, 0.66)
  for (let i = 0; i < 330; i++) {
    const x = (rand() - 0.5) * 6200,
      y = (rand() - 0.5) * 3350
    if (x > -790 && x < 1030 && Math.abs(y) < 520) continue
    const bg = rand() < 0.25
    const kind: Specimen = bg
      ? 'colony'
      : x < -900
        ? rand() < 0.56
          ? 'filament'
          : 'algae'
        : x > 900
          ? rand() < 0.54
            ? 'disc'
            : 'diatom'
          : rand() < 0.5
            ? 'diatom'
            : 'algae'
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
  return (time: number, x: number, y: number) => {
    specimens.forEach((s) => {
      s.mesh.position.set(
        s.x + x * s.depth,
        -s.y - y * s.depth + Math.sin(time * 0.41 + s.spin * 20) * 4,
        0,
      )
    })
  }
}

// The membrane, internal organelles and flagella share a local coordinate system.
// Refresh transparent, animated textures only for in-view specimens.
class LivingLayer {
  ctx: Context
  mesh: ReturnType<typeof plane>
  lastFrame = -1
  constructor(
    scene: T.Scene,
    readonly width: number,
    readonly height: number,
    detail: number,
    order: number,
  ) {
    const pic = plate(width, height, detail)
    this.ctx = pic.ctx
    pic.map.generateMipmaps = false
    pic.map.minFilter = T.LinearFilter
    this.mesh = plane(scene, pic.map, width, height, order)
  }
  update(time: number, fps: number, draw: (ctx: Context) => void) {
    if (time - this.lastFrame >= 1 / fps || time < this.lastFrame) {
      this.ctx.clearRect(-this.width / 2, -this.height / 2, this.width, this.height)
      this.ctx.save()
      draw(this.ctx)
      this.ctx.restore()
      this.mesh.material.map!.needsUpdate = true
      this.lastFrame = time
    }
    this.mesh.visible = true
  }
}

export function actors(scene: T.Scene) {
  const player = new LivingLayer(scene, 460, 348, 2, 10)
  const kin: LivingLayer[] = [],
    enemies: LivingLayer[] = []
  let lastTrait: Trait = 'base'
  function showCell(c: Cell, time: number, layer: LivingLayer, hero: boolean) {
    const a = c.angle
    const k = (c.r / 100) * (hero ? 1.31 : 1.01)
    if (hero && lastTrait !== c.trait) {
      layer.lastFrame = -1
      lastTrait = c.trait
    }
    layer.update(time, hero ? 48 : 22, (ctx) => {
      ctx.translate(54, 0)
      drawCell(ctx, time, c.trait, c.feeding, Math.min(1, Math.hypot(c.vx, c.vy) / 210), c.id)
    })
    layer.mesh.scale.set(layer.width * k, layer.height * k, 1)
    layer.mesh.position.set(c.x - 54 * k * Math.cos(a), -c.y + 54 * k * Math.sin(a), 0)
    layer.mesh.rotation.z = -a
    layer.mesh.material.opacity = c.hurt > 0 ? 0.7 + 0.25 * Math.cos(c.hurt * 27) : 1
  }
  return (time: number, cell: Cell, family: Cell[], hunters: Hunter[]) => {
    kin.forEach((l) => (l.mesh.visible = false))
    enemies.forEach((l) => (l.mesh.visible = false))
    showCell(cell, time, player, true)
    family.forEach((p, i) =>
      showCell(p, time, (kin[i] ??= new LivingLayer(scene, 460, 348, 1, 6)), false),
    )
    hunters.forEach((h, i) => {
      const layer = (enemies[i] ??= new LivingLayer(scene, 442, 230, 2, 7))
      layer.update(time, 32, (ctx) =>
        drawHunter(ctx, time + i, h.state === 'warn' || h.state === 'attack' ? 1 : 0),
      )
      const k = (h.r / 95) * 1.29
      layer.mesh.scale.set(layer.width * k, layer.height * k, 1)
      layer.mesh.position.set(h.x, -h.y, 0)
      layer.mesh.rotation.z = -h.angle
    })
  }
}
