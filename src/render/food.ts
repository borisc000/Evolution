import * as T from 'three'
import type { World, Vec } from '../sim/world.ts'
import { driftCloud, seedCloud } from './cloud.ts'
import { rng } from './water.ts'

export function nutrients(scene: T.Scene) {
  const geom = new T.BufferGeometry()
  const max = 36000
  const xyz = new T.BufferAttribute(new Float32Array(max * 3), 3).setUsage(T.DynamicDrawUsage)
  const details = new T.BufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage)
  geom.setAttribute('position', xyz)
  geom.setAttribute('info', details)
  const uniforms = { px: { value: 1 }, clock: { value: 0 } }
  const shine = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 info;
      uniform float px;
      varying vec4 data;
      void main(){
        data=info;
        gl_PointSize=clamp(px*info.x*4.,2.,512.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec4 data;
      uniform float clock;
      void main(){
        vec2 p=4.*(gl_PointCoord-.5);
        float d=length(p);
        if(data.y<.5) {
          vec3 gold=mix(vec3(.90,.51,.16),vec3(1.,.83,.52),data.w);
          gl_FragColor=vec4(gold,data.z*(1.-smoothstep(.67,1.08,d)));
        } else if (data.y<1.5) {
          float t=clock*1.9+data.z, a=atan(p.y,p.x)-data.w;
          float r=d/(.86+.095*cos(2.*a)+.054*sin(3.*a+t)+.036*sin(5.*a-1.2*t));
          float dotDist=length(vec2(fract(a*6.3662+.5)-.5,(r-1.)*6.5));
          float bead=1.-smoothstep(.11,.22,dotDist);
          float rim=1.-smoothstep(.001,.026,abs(r-1.));
          float density=(1.-smoothstep(.97,1.04,r))*.83;
          vec3 color=mix(vec3(.027,.21,.26),vec3(.40,.74,.88),bead+rim*.31);
          gl_FragColor=vec4(color,max(density,bead));
        } else {
          vec3 color=mix(vec3(.27,.55,.78),vec3(.75,.86,.97),data.w);
          gl_FragColor=vec4(color,data.z*(1.-smoothstep(.55,1.09,d)));
        }
      }`,
  })
  const cloud = new T.Points(geom, shine)
  cloud.renderOrder = 1
  cloud.frustumCulled = false
  scene.add(cloud)
  const rand = rng(86)
  const plankton = Array.from({ length: 143 }, () => ({
    phase: rand() * 6.283,
    distance: Math.sqrt(rand()) * 0.89,
    size: 0.31 + rand() ** 2 * 0.58,
    alpha: 0.4 + rand() * 0.59,
  }))
  const tufts = new Map<number, ReturnType<typeof seedCloud>>()
  let last = 0
  return (w: World, time: number, px: number, visible: (v: Vec) => boolean) => {
    uniforms.px.value = px
    uniforms.clock.value = time
    const dt = Math.min(0.06, time - last)
    last = time
    let index = 0
    function add(x: number, y: number, r: number, type: number, alpha: number, phase: number) {
      if (index >= max) return
      xyz.setXYZ(index, x, -y, 0)
      details.setXYZW(index++, r, type, alpha, phase)
    }
    const active = new Set<number>()
    for (const b of w.food) {
      if (!visible(b)) continue
      active.add(b.id)
      let grains = tufts.get(b.id)
      if (!grains) tufts.set(b.id, (grains = seedCloud(b.id)))
      driftCloud(grains, b, w.player, time, dt)
      const remaining = b.remaining ?? 1
      const dx = w.player.x - b.x,
        dy = w.player.y - b.y
      const dist = Math.max(1, Math.hypot(dx, dy))
      for (const p of grains) {
        const projection = (p.x * dx + p.y * dy) / dist
        const threshold = T.MathUtils.clamp(
          0.5 + projection / 127 + Math.sin(p.phase) * 0.17,
          0.06,
          0.94,
        )
        const amount =
          remaining === 1
            ? 1
            : T.MathUtils.smoothstep(remaining, threshold - 0.06, threshold + 0.06)
        if (amount > 0)
          add(b.x + p.x, b.y + p.y, p.r, 0, p.alpha * amount, 0.5 + 0.4 * Math.sin(p.phase + time))
      }
    }
    for (const id of tufts.keys()) if (!active.has(id)) tufts.delete(id)
    for (const p of w.prey) {
      if (!visible(p)) continue
      const t =
        w.player.target === p.id
          ? w.player.feeding
          : (w.family.find((cell) => cell.target === p.id)?.feeding ?? 0)
      const r = p.r * (1.4 - t * 0.92)
      const s = p.id + time * 1.9
      const heading = p.angle + Math.sin(s * 0.7) * 0.22
      add(p.x, p.y, r, 1, p.id, heading)
      for (const dot of plankton) {
        const a = dot.phase + time * 0.63 + p.id + Math.sin(dot.phase * 3 + s) * 0.15
        const d =
          dot.distance *
          r *
          (0.86 +
            0.09 * Math.cos(a * 2) +
            0.06 * Math.sin(a * 3 + s) +
            0.04 * Math.sin(a * 5 - 1.2 * s))
        add(
          p.x + Math.cos(a + heading) * d,
          p.y + Math.sin(a + heading) * d,
          dot.size,
          2,
          dot.alpha * 0.68,
          dot.distance,
        )
      }
      for (let i = 0; i < 42; i++) {
        const d = i / 42
        const l = 0.91 + d * 1.54
        const a = heading + Math.PI + d * 0.23 * Math.sin(s * 3 - d * 4)
        add(
          p.x + Math.cos(a) * r * l,
          p.y + Math.sin(a) * r * l,
          0.8 - d * 0.3,
          2,
          0.85 - d * 0.65,
          0.9,
        )
      }
    }
    geom.setDrawRange(0, index)
    for (const attr of [xyz, details]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, index * attr.itemSize)
      attr.needsUpdate = true
    }
  }
}
