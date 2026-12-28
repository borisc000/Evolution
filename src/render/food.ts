import * as T from 'three'
import type { World, Vec } from '../sim/world.ts'
import { rng } from './water.ts'

// Tiny flecks sample the position of each nutritional packet. The luminous centre
// and its surrounding flecks disappear together on contact.
export function nutrients(scene: T.Scene) {
  const geom = new T.BufferGeometry()
  const max = 12000
  const xyz = new T.BufferAttribute(new Float32Array(max * 3), 3).setUsage(T.DynamicDrawUsage)
  const details = new T.BufferAttribute(new Float32Array(max * 3), 3).setUsage(T.DynamicDrawUsage)
  geom.setAttribute('position', xyz)
  geom.setAttribute('info', details)
  const uniforms = { px: { value: 1 }, clock: { value: 0 } }
  const shine = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 info;
      uniform float px,clock;
      varying float kind,a,s;
      void main(){
        kind=info.y; a=info.z; s=clock;
        gl_PointSize=clamp(px*info.x*4.,1.,240.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying float kind,a,s;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*4127.2);}
      void main(){
        vec2 q = 4.*(gl_PointCoord-.5);
        float r=length(q);
        if (kind<.5) {
          float alpha=exp(-r*r*1.6)*a;
          gl_FragColor=vec4(1.,.71,.23,alpha);
          return;
        }
        float orb = 1.-smoothstep(.86,1.,r);
        vec3 gold = vec3(1.,.57,.02);
        float hot=exp(-length(q+vec2(.27,.3))*2.);
        float rim=exp(-abs(r-.87)*9.);
        vec3 col=gold*.64+hot+rim*vec3(.95,.83,.46);
        if(kind>1.5){
          vec2 u = q*5.6+vec2(sin(q.y*11.),cos(q.x*7.))*.39+vec2(sin(s*.8+a),cos(s*.9+a))*.26;
          float noise = hash(floor(u));
          float speck = 1.-smoothstep(.08,.39,length(fract(u)-.5));
          col *= .48+.42*noise; col += vec3(.94,.59,.15)*speck*noise*1.4;
          col += vec3(.29,.13,.03)*sin(q.x*14.+sin(q.y*19.+s))*.21;
          col += (.5+.5*sin(atan(q.y,q.x)*47.+s))*rim*.6;
        }else{
          col+=vec3(.29,.09,.01);
        }
        float glow=.18*exp(-max(r-.82,0.)*3.9);
        gl_FragColor=vec4(mix(gold,col,orb),max(glow,orb));
      }`,
  })
  const cloud = new T.Points(geom, shine)
  cloud.renderOrder = 1
  cloud.frustumCulled = false
  scene.add(cloud)
  const rand = rng(86)
  const flecks = Array.from({ length: 521 }, () => ({
    offset: (rand() - 0.5) * 99,
    phase: rand() * 6.283,
    distance: (rand() + rand() - 1) * 41,
    size: 0.6 + rand() * 2,
    alpha: 0.27 + rand() * 0.72,
  }))
  return (w: World, time: number, px: number, visible: (v: Vec) => boolean) => {
    uniforms.px.value = px
    uniforms.clock.value = time
    let index = 0
    function add(x: number, y: number, r: number, type: number, a: number) {
      if (index >= max) return
      xyz.setXYZ(index, x, -y, 0)
      details.setXYZ(index++, r, type, a)
    }
    for (const b of w.food) {
      if (!visible(b)) continue
      const angle = Math.sin(b.x * 0.006 + 1.45) * 0.86
      const cs = Math.cos(angle),
        sn = Math.sin(angle)
      for (let j = 0; j < 54; j++) {
        const f = flecks[(b.id * 41 + j) % flecks.length]
        const x = f.offset + Math.sin(time * 0.7 + f.phase) * 8
        const y = f.distance + Math.cos(time + f.phase) * 7
        add(b.x + cs * x - sn * y, b.y + sn * x + cs * y, f.size, 0, f.alpha)
      }
      add(b.x, b.y, b.r * 0.68, 1, 1)
    }
    for (const prey of w.prey) {
      if (!visible(prey)) continue
      const t = w.player.target === prey.id ? w.player.feeding : 0
      const r = prey.r * (1 - t * 0.45)
      for (let j = 0; j < 21; j++) {
        const f = flecks[(prey.id * 7 + j) % flecks.length],
          a = f.phase + time * 0.38
        add(
          prey.x + Math.cos(a) * (r + f.size * 4),
          prey.y + Math.sin(a) * (r + f.size * 5),
          f.size * 0.86,
          0,
          f.alpha,
        )
      }
      add(prey.x, prey.y, r, 2, prey.id)
    }
    geom.setDrawRange(0, index)
    for (const attr of [xyz, details]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, index * 3)
      attr.needsUpdate = true
    }
  }
}
