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
      void main(){
        float d=length(4.*(gl_PointCoord-.5));
        vec3 gold=mix(vec3(.90,.51,.16),vec3(1.,.83,.52),data.w);
        gl_FragColor=vec4(gold,data.z*(1.-smoothstep(.67,1.08,d)));
      }`,
  })
  const cloud = new T.Points(geom, shine)
  cloud.renderOrder = 1
  cloud.frustumCulled = false
  scene.add(cloud)
  const prey = swimmers(scene, uniforms)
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
        let amount = 1
        if (remaining !== 1) {
          const projection = (p.x * dx + p.y * dy) / dist
          const threshold = T.MathUtils.clamp(
            0.5 + projection / 127 + Math.sin(p.phase) * 0.17,
            0.06,
            0.94,
          )
          amount = T.MathUtils.smoothstep(remaining, threshold - 0.06, threshold + 0.06)
        }
        if (amount > 0)
          add(b.x + p.x, b.y + p.y, p.r, 0, p.alpha * amount, 0.5 + 0.4 * Math.sin(p.phase + time))
      }
    }
    for (const id of tufts.keys()) if (!active.has(id)) tufts.delete(id)
    prey(w, visible)
    geom.setDrawRange(0, index)
    for (const attr of [xyz, details]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, index * attr.itemSize)
      attr.needsUpdate = true
    }
  }
}

// The envelope, all 143 inclusions and 42 tail particles share one draw
// call. The GPU evaluates the same travelling waves for each instance.
// Only five floats per swimmer cross the CPU/GPU boundary each frame.
function swimmers(scene: T.Scene, uniforms: { px: { value: number }; clock: { value: number } }) {
  const rand = rng(86)
  const seeds = [0, 0, 0],
    alpha = [0]
  for (let i = 0; i < 143; i++) {
    seeds.push(rand() * 6.283, Math.sqrt(rand()) * 0.89, 0.31 + rand() ** 2 * 0.58)
    alpha.push((0.4 + rand() * 0.59) * 0.68)
  }
  for (let i = 0; i < 42; i++) {
    const u = i / 42
    seeds.push(u, 0.91 + u * 1.54, 0.8 - u * 0.3)
    alpha.push(0.85 - u * 0.65)
  }
  const points = new T.InstancedBufferGeometry()
  points.setAttribute('position', new T.Float32BufferAttribute(seeds, 3))
  points.setAttribute('opacitySeed', new T.Float32BufferAttribute(alpha, 1))
  const shader = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float opacitySeed;
      attribute vec4 body;
      attribute float identity;
      uniform float px,clock;
      varying vec4 data;
      void main(){
        float t=clock*1.9+identity;
        float heading=body.w+sin(t*.7)*.22;
        vec2 center=body.xy;
        float r=body.z;
        if(gl_VertexID==0){
          data=vec4(r,1.,identity,heading);
        }else{
          float a,d,tint;
          if(gl_VertexID<=143){
            a=position.x+clock*.63+identity+sin(position.x*3.+t)*.15;
            d=position.y*r*(.86+.09*cos(2.*a)+.06*sin(3.*a+t)+.04*sin(5.*a-1.2*t));
            a+=heading;
            tint=position.y;
          }else{
            a=heading+3.14159265+position.x*.23*sin(t*3.-position.x*4.);
            d=position.y*r;
            tint=.9;
          }
          center+=vec2(cos(a),sin(a))*d;
          data=vec4(position.z,2.,opacitySeed,tint);
        }
        gl_PointSize=clamp(px*data.x*4.,2.,512.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(center.x,-center.y,0.,1.);
      }`,
    fragmentShader: `
      varying vec4 data;
      uniform float clock;
      void main(){
        vec2 p=4.*(gl_PointCoord-.5);
        float d=length(p);
        if(data.y<1.5){
          if (d>1.1) discard;
          float t=clock*1.9+data.z, a=atan(p.y,p.x)-data.w;
          float r=d/(.86+.095*cos(2.*a)+.054*sin(3.*a+t)+.036*sin(5.*a-1.2*t));
          float dotDist=length(vec2(fract(a*6.3662+.5)-.5,(r-1.)*6.5));
          float bead=1.-smoothstep(.11,.22,dotDist);
          float rim=1.-smoothstep(.001,.026,abs(r-1.));
          float density=(1.-smoothstep(.97,1.04,r))*.83;
          vec3 color=mix(vec3(.027,.21,.26),vec3(.40,.74,.88),bead+rim*.31);
          gl_FragColor=vec4(color,max(density,bead));
        }else{
          vec3 color=mix(vec3(.27,.55,.78),vec3(.75,.86,.97),data.w);
          gl_FragColor=vec4(color,data.z*(1.-smoothstep(.55,1.09,d)));
        }
      }`,
  })
  const school = new T.Points(points, shader)
  school.frustumCulled = false
  school.renderOrder = 2
  scene.add(school)

  let body: T.InstancedBufferAttribute, identity: T.InstancedBufferAttribute
  return (w: World, visible: (v: Vec) => boolean) => {
    if (!body || body.count < w.prey.length) {
      const capacity = Math.max(64, 2 * w.prey.length)
      if (body) points.dispose()
      body = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(
        T.DynamicDrawUsage,
      )
      identity = new T.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(
        T.DynamicDrawUsage,
      )
      points.setAttribute('body', body)
      points.setAttribute('identity', identity)
    }
    let index = 0
    for (const p of w.prey) {
      if (!visible(p)) continue
      const feeding =
        w.player.target === p.id
          ? w.player.feeding
          : (w.family.find((c) => c.target === p.id)?.feeding ?? 0)
      body.setXYZW(index, p.x, p.y, p.r * (1.4 - feeding * 0.92), p.angle)
      identity.setX(index++, p.id)
    }
    points.instanceCount = index
    school.visible = index > 0
    for (const attr of [body, identity]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, index * attr.itemSize)
      attr.needsUpdate = true
    }
  }
}
