import * as T from 'three'
import { currentAt, HALF_HEIGHT, HALF_WIDTH, type World, type Vec } from '../sim/index.ts'
import { rng } from './water.ts'

// These tracers sample the same current as the edible particles. Passing
// swimmers push them to the sides. The tangential velocity persists aft.
export function tracers(scene: T.Scene) {
  const random = rng(228)
  const requested = new URLSearchParams(location.search).get('tracers')
  const count = requested === '2000' ? 2000 : requested === '10000' ? 10000 : 17300
  const positions = Array.from({ length: count }, () => ({
    x: (random() * 2 - 1) * HALF_WIDTH,
    y: (random() * 2 - 1) * HALF_HEIGHT,
    vx: 0,
    vy: 0,
    r: 0.45 + 1.46 * random() ** 2,
    phase: random() * 6.28,
    brightness: 0.25 + random() * 0.65,
    life: random() * 11,
  }))
  const geom = new T.BufferGeometry()
  const buffer = new T.BufferAttribute(new Float32Array(positions.length * 3), 3).setUsage(
    T.DynamicDrawUsage,
  )
  const properties = new T.BufferAttribute(new Float32Array(positions.length * 3), 3).setUsage(
    T.DynamicDrawUsage,
  )
  geom.setAttribute('position', buffer)
  geom.setAttribute('data', properties)
  const px = { value: 1 }
  const material = new T.ShaderMaterial({
    uniforms: { px },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float px;
      attribute vec3 data;
      varying vec4 color;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=max(2.,data.x*px*3.);
        color=vec4(mix(vec3(.21,.52,.61),vec3(.31,.77,.74),data.z),data.y);
      }`,
    fragmentShader: `
      varying vec4 color;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(color.rgb,color.a*(1.-smoothstep(.17,.4,d)));
      }`,
  })
  const particles = new T.Points(geom, material)
  particles.renderOrder = -2
  particles.frustumCulled = false
  scene.add(particles)
  const flow = { x: 0, y: 0 }
  return (w: World, dt: number, time: number, scale: number, visible: (p: Vec) => boolean) => {
    px.value = scale
    const cell = w.player
    const captureRadius = cell.r + (cell.trait === 'filter' ? 173 : 145)
    const bodies = [w.player, ...w.family, ...w.hunters].filter(visible).map((b) => ({
      x: b.x,
      y: b.y,
      r: b.r,
      cos: Math.cos(b.angle),
      sin: Math.sin(b.angle),
      speed: Math.min(560, Math.hypot(b.vx ?? 0, b.vy ?? 0)),
    }))
    const damp = 1 - Math.exp(-dt * 3.7)
    let count = 0
    for (const p of positions) {
      if (!visible(p)) continue
      p.life -= dt
      if (p.life <= 0) {
        // Recycle locally to avoid moving all the suspended material out
        // of the field of view during a long swim.
        p.x = T.MathUtils.clamp(p.x + (random() - 0.5) * 440, -HALF_WIDTH, HALF_WIDTH)
        p.y = T.MathUtils.clamp(p.y + (random() - 0.5) * 440, -HALF_HEIGHT, HALF_HEIGHT)
        p.life = 11
        p.vx = p.vy = 0
      }
      currentAt(p, w.time, flow)
      const phase = time * 3.6 + p.phase
      flow.x += 8 * Math.sin(phase)
      flow.y += 8 * Math.cos(phase * 1.33)
      if (cell.feeding) {
        const dx = cell.x - p.x,
          dy = cell.y - p.y
        const d = Math.hypot(dx, dy)
        if (d < captureRadius) {
          const speed = ((0.3 + cell.feeding) * 190 * (1 - d / captureRadius)) / Math.max(1, d)
          flow.x += speed * (dx - 0.36 * dy)
          flow.y += speed * (dy + 0.36 * dx)
        }
      }
      for (const b of bodies) {
        const dx = p.x - b.x,
          dy = p.y - b.y
        if (Math.abs(dx) > 290 || Math.abs(dy) > 290) continue
        const along = (dx * b.cos + dy * b.sin) / b.r
        const side = (-dx * b.sin + dy * b.cos) / b.r
        const radial = Math.sqrt(along * along * 0.54 + side * side)
        if (radial > 2.15) continue
        const impulse = Math.max(0, 1 - radial / 2.15) * b.speed
        const beat = 26 * Math.sin(time * 5.1 + along * 3.2)
        const ahead = along > 0 ? impulse * 0.64 : -0.15 * impulse
        const cross =
          (along > -0.6 ? 1 : -0.67) * Math.sign(side) * impulse * 1.5 + beat * (1 - radial / 2.15)
        flow.x += b.cos * ahead - b.sin * cross
        flow.y += b.sin * ahead + b.cos * cross
      }
      p.vx += (flow.x - p.vx) * damp
      p.vy += (flow.y - p.vy) * damp
      p.x += dt * p.vx
      p.y += dt * p.vy
      if (Math.abs(p.x) > HALF_WIDTH || Math.abs(p.y) > HALF_HEIGHT) p.life = 0
      const fast = Math.min(1, (p.vx * p.vx + p.vy * p.vy) / 11000)
      const alpha = Math.min(1, p.life, 11 - p.life) * (p.brightness + fast * 0.26)
      buffer.setXYZ(count, p.x, -p.y, 0)
      properties.setXYZ(count++, p.r + fast * 0.61, alpha, fast)
    }
    geom.setDrawRange(0, count)
    for (const attr of [buffer, properties]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, count * 3)
      attr.needsUpdate = true
    }
  }
}
