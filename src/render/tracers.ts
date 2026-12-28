import * as T from 'three'
import type { World } from '../sim/world.ts'
import { createField, sampleFlow, STRIDE, TRACERS, type Bounds, type FlowJob } from './flow.ts'
import FlowWorker from './flow.worker.ts?worker&inline'

export function tracers(scene: T.Scene) {
  const requested = new URLSearchParams(location.search).get('tracers')
  const count = requested === '2000' ? 2000 : requested === '10000' ? 10000 : TRACERS

  const geom = new T.BufferGeometry()
  const buffer = new T.InterleavedBuffer(new Float32Array(count * STRIDE), STRIDE).setUsage(
    T.DynamicDrawUsage,
  )
  geom.setAttribute('position', new T.InterleavedBufferAttribute(buffer, 3, 0))
  geom.setAttribute('data', new T.InterleavedBufferAttribute(buffer, 3, 3))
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

  let owner: World | undefined
  let worker: Worker | undefined
  let fallback: ReturnType<typeof createField> | undefined
  let pending = false
  let elapsed = 0
  let pixels = new Float32Array(count * STRIDE)

  function display(n: number) {
    const length = n * STRIDE
    buffer.array.set(pixels.subarray(0, length))
    buffer.clearUpdateRanges()
    buffer.addUpdateRange(0, length)
    buffer.needsUpdate = true
    geom.setDrawRange(0, n)
  }
  function synchronous() {
    worker?.terminate()
    worker = undefined
    pending = false
    if (!pixels.byteLength) pixels = new Float32Array(count * STRIDE)
    fallback ??= createField(count)
  }
  function start() {
    worker?.terminate()
    pending = false
    elapsed = 0
    if (!pixels.byteLength) pixels = new Float32Array(count * STRIDE)
    fallback = createField(count)
    try {
      const thread = new FlowWorker()
      worker = thread
      thread.onmessage = ({ data }: MessageEvent<FlowJob>) => {
        if (worker !== thread) return
        pixels = data.pixels
        pending = false
        display(data.count)
      }
      thread.onerror = thread.onmessageerror = () => {
        if (worker === thread) synchronous()
      }
    } catch {
      synchronous()
    }
  }

  return (w: World, dt: number, time: number, scale: number, bounds: Bounds) => {
    px.value = scale
    if (owner !== w) {
      owner = w
      start()
    }
    // Keep just one job in flight. Camera motion is covered by the same
    // 280-unit border as the other layers. Never queue stale input frames.
    elapsed += dt
    if (pending) return
    const sample = sampleFlow(w, elapsed, time, bounds)
    elapsed = 0
    // Produce frame zero immediately while the thread starts at the same seed.
    if (fallback) display(fallback(sample, pixels))
    if (!worker) return
    try {
      worker.postMessage({ sample, pixels, count: 0 }, [pixels.buffer])
      pending = true
      fallback = undefined
    } catch {
      synchronous()
    }
  }
}
