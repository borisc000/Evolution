import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createWorld, HALF_WIDTH, HALF_HEIGHT } from '../src/sim/world.ts'
import { createField, sampleFlow, STRIDE, TRACERS } from '../src/render/flow.ts'
import { frameMeter } from '../src/ui/performance.ts'

const lagoon = { x: 0, y: 0, halfW: HALF_WIDTH + 280, halfH: HALF_HEIGHT + 280 }

test('the lagoon retains 17,300 tracers across changes of camera and feeding', () => {
  assert.equal(TRACERS, 17300)
  const world = createWorld(43)
  world.player.feeding = 0.9
  world.player.trait = 'filter'
  const before = structuredClone(world)
  const step = createField(TRACERS)
  const pixels = new Float32Array(TRACERS * STRIDE)
  const full = sampleFlow(world, 1 / 60, 1, lagoon)
  assert.equal(step(full, pixels), 17300)
  const close = step(sampleFlow(world, 1 / 60, 2, { ...lagoon, halfW: 480, halfH: 320 }), pixels)
  assert.ok(close > 0 && close < TRACERS)
  assert.equal(step(full, pixels), 17300)
  assert.ok(pixels.every(Number.isFinite))
  for (let i = 0; i < pixels.length; i += STRIDE) {
    assert.equal(pixels[i + 2], 0)
    assert.ok(pixels[i + 3] > 0)
    assert.ok(pixels[i + 5] >= 0 && pixels[i + 5] <= 1)
  }
  assert.deepEqual(world, before)
})

test('transferring the worker buffer gives the same field as the local fallback', () => {
  const world = createWorld(43)
  const reference = createField(600),
    threaded = createField(600)
  const expected = new Float32Array(600 * STRIDE)
  let buffer = new Float32Array(expected.length)
  for (let i = 0; i < 90; i++) {
    world.time = i / 60
    world.player.x = i * 2
    const sample = sampleFlow(world, 1 / 60, i / 60, lagoon)
    const job = structuredClone({ sample, buffer }, { transfer: [buffer.buffer] })
    assert.equal(buffer.byteLength, 0)
    assert.equal(reference(sample, expected), threaded(job.sample, job.buffer))
    buffer = structuredClone(job.buffer, { transfer: [job.buffer.buffer] })
    assert.deepEqual(buffer, expected)
  }
})

test('frame timing counts long frames and excludes the pause interval', () => {
  const read = frameMeter()
  assert.equal(read(0), undefined)
  for (let i = 1; i < 50; i++) assert.equal(read(i * 20), undefined)
  assert.deepEqual(read(1000), { ms: 20, fps: 50 })
  read(1500)
  read(undefined)
  assert.equal(read(8000), undefined)
  assert.equal(read(8100), undefined)
  assert.deepEqual(read(9000), { ms: 500, fps: 2 })
})
