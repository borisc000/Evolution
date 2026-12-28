import { drawTide } from '../expedition/water.ts'
import type { Tide } from '../expedition/tide.ts'
import { drawChannel } from '../campaign/channelArt.ts'
import * as T from 'three'
import { focus, isOrigin, type Early } from '../campaign/index.ts'
import { drawOrigin } from '../campaign/originArt.ts'
import { drawMicrobe } from '../campaign/microbeArt.ts'
import { rng, water } from './water.ts'

// Keep a single WebGL context and coordinate system. A separate scene keeps
// the predators and edible packets of 1D out of the five earlier habitats.
export function precursors() {
  const scene = new T.Scene()
  const background = water(scene)
  const random = rng(132)
  const pos: number[] = [],
    drift: number[] = []
  // Only the ambient GPU tracers vary during a rendering benchmark.
  const requested = new URLSearchParams(location.search).get('tracers')
  const count = requested === '2000' ? 2000 : requested === '10000' ? 10000 : 4500
  for (let i = 0; i < count; i++) {
    pos.push((random() - 0.5) * 2550, (random() - 0.5) * 1660, 0)
    drift.push(random() * 6.283, random(), random())
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('drift', new T.Float32BufferAttribute(drift, 3))
  const uniforms = { time: { value: 0 }, px: { value: 1 }, power: { value: 1 } }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float time,px,power;
      attribute vec3 drift;
      varying float alpha;
      void main(){
        float t=time*(.21+drift.y*.56)+drift.x;
        vec2 d=vec2(cos(t+position.y*.006),sin(t+position.x*.01))*14.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy+d,0.,1.);
        gl_PointSize=max(1.1,px*(1.1+drift.z*drift.z*2.8));
        alpha=(.1+.6*drift.y)*power;
      }`,
    fragmentShader: `
      varying float alpha;
      void main(){
        float a=1.-smoothstep(.28,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(.2,.52,.62,alpha*a);
      }`,
  })
  const motes = new T.Points(geometry, material)
  motes.frustumCulled = false
  scene.add(motes)
  return {
    scene,
    focus,
    draw(
      renderer: T.WebGLRenderer,
      camera: T.OrthographicCamera,
      ctx: CanvasRenderingContext2D,
      game: Early | Tide,
      time: number,
      observing: boolean,
      scale: number,
      width: number,
      height: number,
      guides = 1,
    ) {
      const x = camera.position.x,
        y = -camera.position.y
      background(x, y, width / scale, height / scale, time)
      uniforms.time.value = time
      uniforms.px.value = scale * renderer.getPixelRatio()
      uniforms.power.value = game.stage === '0A' ? 0.44 : 0.76
      renderer.render(scene, camera)
      ctx.clearRect(0, 0, width, height)
      ctx.save()
      ctx.translate(width / 2 - x * scale, height / 2 - y * scale)
      ctx.scale(scale, scale)
      if (game.stage === 'expedition') drawTide(ctx, game, time, observing)
      else if (isOrigin(game) && game.channel?.membrane)
        drawChannel(ctx, game, time, observing, guides)
      else if (isOrigin(game)) drawOrigin(ctx, game, time, observing)
      else drawMicrobe(ctx, game, time, observing, guides)
      ctx.restore()
    },
  }
}
