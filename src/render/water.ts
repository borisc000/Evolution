import * as T from 'three'
import { HALF_HEIGHT, HALF_WIDTH } from '../sim/world.ts'

export function rng(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Full-screen illumination with long, slow waves anchored in habitat space.
export function water(scene: T.Scene) {
  const uniforms = {
    center: { value: new T.Vector2() },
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
        st = vec2(position.x, -position.y);
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform vec2 center,span,bounds;
      uniform float t;
      void main(){
        vec2 p = center + span*st;
        float x = p.x*.006, y = p.y*.008;
        float wave = sin(x + cos(y + t*.11) + t*.13) * sin(y - t*.07 + cos(.72*x));
        vec3 light = vec3(.00,.134,.165);
        light = mix(light, vec3(.006,.178,.129), 1.-smoothstep(-1600.,-650.,p.x));
        light = mix(light, vec3(.05,.09,.19), smoothstep(650.,1600.,p.x));
        float halo = 1.0 - smoothstep(.08,.78,length(st + vec2(.04,.04)));
        float stripes = .12*sin(1.8*x+.6*y+sin(.4*y+t*.19)) + .17*wave;
        vec3 col = light * (.43 + .5*halo + stripes) + vec3(.001,.008,.012);
        vec2 dist = bounds-abs(p);
        float edge = min(dist.x,dist.y);
        col *= .1+.9*smoothstep(-12.,110.,edge+wave*12.);
        col += vec3(.06,.28,.27)*exp(-abs(edge+wave*4.)*.18);
        float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
        gl_FragColor = vec4(col+(grain-.5)*.011,1.);
      }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  mesh.renderOrder = -100
  mesh.frustumCulled = false
  scene.add(mesh)
  return (x: number, y: number, width: number, height: number, time: number) => {
    uniforms.center.value.set(x, y)
    uniforms.span.value.set(width, height)
    uniforms.t.value = time
  }
}

export function suspension(scene: T.Scene) {
  const rand = rng(84)
  const geometry = new T.BufferGeometry()
  const pos: number[] = [],
    params: number[] = []
  for (let i = 0; i < 24500; i++) {
    pos.push((rand() - 0.5) * 7500, (rand() - 0.5) * 4600, 0)
    const z = rand()
    params.push(z, rand() * 6.283, rand(), rand())
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('p', new T.Float32BufferAttribute(params, 4))
  const uniforms = { t: { value: 0 }, px: { value: 1 }, off: { value: new T.Vector2() } }
  const material = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      uniform float t,px;
      uniform vec2 off;
      attribute vec4 p;
      varying vec3 rgb;
      varying float bokeh,alpha;
      void main(){
        float phase=p.y+t*(.16+.23*p.z);
        vec2 q = position.xy + vec2(sin(phase)*25.,cos(phase*.78+p.z*9.)*14.);
        q += off*(.20-p.x*.25);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(q,0.,1.);
        bokeh = smoothstep(.89,1.,p.x);
        gl_PointSize = clamp((2.5+pow(p.z,3.)*8.5+bokeh*22.)*px,2.,64.);
        rgb = mix(vec3(.38,.79,.96),vec3(.84,1.,.76),p.w);
        alpha = (.17+.59*p.z)*(.82+.18*sin(phase*3.))*(1.-bokeh*.76);
      }`,
    fragmentShader: `
      varying vec3 rgb;
      varying float bokeh,alpha;
      void main(){
        float d = length(gl_PointCoord-.5)*2.;
        float v = .72*exp(-d*d*18.)+.16*exp(-d*d*4.);
        v+=bokeh*.56*exp(-pow(abs(d-.54)*6.,2.));
        gl_FragColor=vec4(rgb,alpha*v);
      }`,
    uniforms,
  })
  const points = new T.Points(geometry, material)
  points.frustumCulled = false
  points.renderOrder = -5
  scene.add(points)
  return (time: number, px: number, x: number, y: number) => {
    uniforms.t.value = time
    uniforms.px.value = px
    uniforms.off.value.set(x, -y)
  }
}
