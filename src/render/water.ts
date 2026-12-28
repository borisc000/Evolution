import * as T from 'three'
import { HALF_HEIGHT, HALF_WIDTH, type Lagoon } from '../sim/world.ts'

export { rng } from './random.ts'

// Full-screen illumination with long, slow waves anchored in habitat space.
export function water(scene: T.Scene) {
  const uniforms = {
    center: { value: new T.Vector2() },
    gap: { value: new T.Vector4() },
    span: { value: new T.Vector2() },
    bounds: { value: new T.Vector2(HALF_WIDTH, HALF_HEIGHT) },
    t: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 st;
      void main(){
        // The full-screen quad spans [-1,1]. The supplied world span is
        // the entire viewport, not the distance from centre to edge.
        st = .5*vec2(position.x, -position.y);
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform vec2 center,span,bounds;
      uniform vec4 gap;
      uniform float t;
      void main(){
        vec2 p = center + span*st;
        vec3 col = vec3(.0157,.102,.137);
        col = mix(col, vec3(.017,.14,.132), 1.-smoothstep(-1600.,-650.,p.x));
        col = mix(col, vec3(.048,.085,.16), smoothstep(650.,1600.,p.x));
        // The bank and shore terms vanish in open water. Skip the wave
        // evaluation only beyond their range, including maximum displacement.
        vec2 dist = bounds-abs(p);
        float edge = min(dist.x,dist.y);
        vec2 d = abs(p-gap.xy)-gap.zw;
        float h = max(d.x,d.y);
        if (edge > 240. && (gap.w <= 0. || h>440.)) {
          gl_FragColor = vec4(col,1.);
          return;
        }
        float x = p.x*.006, y = p.y*.008;
        float wave = sin(x + cos(y + t*.11) + t*.13) * sin(y - t*.07 + cos(.72*x));
        if (gap.w>0.) {
          float bank = exp(-abs(h+wave*15.)*.05);
          float gapMask=1.-smoothstep(-25.,18.,h+wave*12.);
          col=mix(col,vec3(.055,.105,.137)+vec3(.023,.011,.0)*wave,gapMask);
          col+=vec3(.13,.084,.036)*bank;
        }
        col *= .1+.9*smoothstep(-12.,110.,edge+wave*12.);
        col += vec3(.06,.28,.27)*exp(-abs(edge+wave*4.)*.18);
        gl_FragColor = vec4(col,1.);
      }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  mesh.renderOrder = -100
  mesh.frustumCulled = false
  scene.add(mesh)
  return (
    x: number,
    y: number,
    width: number,
    height: number,
    time: number,
    gate?: Lagoon['passage'],
  ) => {
    if (gate)
      uniforms.gap.value.set(
        (gate.start.x + gate.end.x) / 2,
        gate.start.y,
        Math.abs(gate.end.x - gate.start.x) / 2,
        gate.halfWidth,
      )
    else uniforms.gap.value.w = 0
    uniforms.center.value.set(x, y)
    uniforms.span.value.set(width, height)
    uniforms.t.value = time
  }
}
