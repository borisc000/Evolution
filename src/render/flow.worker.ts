import { createField, STRIDE, type FlowJob } from './flow.ts'

let step: ReturnType<typeof createField>
self.onmessage = ({ data }: MessageEvent<FlowJob>) => {
  step ??= createField(data.pixels.length / STRIDE)
  data.count = step(data.sample, data.pixels)
  self.postMessage(data, { transfer: [data.pixels.buffer] })
}
