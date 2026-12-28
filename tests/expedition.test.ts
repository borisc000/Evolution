import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FIXED_DT as dt, type Input } from '../src/sim/world.ts'
import {
  canRelease,
  countSamples,
  duration,
  patch,
  phase,
  sampleTime,
  startTide,
  stepTide,
  waterAt,
  type Tide,
} from '../src/expedition/tide.ts'

const idle: Input = { x: 0, y: 0, aim: null, feed: false, dash: false }
function navigate(s: Tide, keys = false): Input {
  const a = patch(s)
  const key = (v: number) => (Math.abs(v) < 18 ? 0 : Math.sign(v))
  return {
    x: keys ? key(a.x - s.player.x) : 0,
    y: keys ? key(a.y - s.player.y) : 0,
    aim: keys ? null : a,
    feed: true,
    dash: canRelease(s),
  }
}

for (const route of ['estuary', 'storm'] as const) {
  for (const keys of [true, false]) {
    test(
      route + ' · all six samples with ' + (keys ? 'keys' : 'pointer') + ' and three releases',
      () => {
        const s = startTide(route)
        for (let i = 0; i < duration(s) * 10; i++) {
          stepTide(s, navigate(s, keys), 0.1)
          assert.ok(s.integrity > 0 && s.integrity <= 1)
          assert.ok(s.volume > 0 && s.amount >= 1)
          assert.ok(countSamples(s) <= phase(s).index + 1)
        }
        assert.equal(s.time, route === 'estuary' ? 90 : 66)
        assert.equal(s.result, 'won')
        assert.equal(s.releases, 3)
        assert.equal(countSamples(s), 6)
        assert.equal(s.trace.length, s.time * 4 + 1)
        assert.ok(s.stable > duration(s) * 0.5 && s.stable < duration(s))
        const final = structuredClone(s)
        assert.equal(stepTide(s, idle, 5), false)
        assert.deepEqual(s, final)
      },
    )
  }

  test(route + ' · neither waiting, releasing alone nor absorbing alone works', () => {
    for (const kind of ['wait', 'release', 'uptake']) {
      const s = startTide(route)
      for (let i = 0; i < 900 && s.result === 'playing'; i++) {
        const swim = kind === 'uptake' ? navigate(s) : idle
        stepTide(s, { ...swim, dash: kind === 'release' }, 0.1)
      }
      assert.equal(s.result, 'lost')
      assert.equal(s.integrity, 0)
      assert.equal(s.releases, 0)
      assert.ok(kind === 'uptake' ? s.volume > 1.2 : s.volume < 0.8)
    }
  })
}

test('a front reaches opposite shores at different times and reverses direction', () => {
  const s = startTide()
  const west = { x: -300, y: 20 },
    east = { x: 300, y: 20 }
  s.time = 3
  assert.ok(waterAt(s, west) > waterAt(s, east))
  s.time = 18
  assert.ok(waterAt(s, west) < waterAt(s, east))
  s.time = 33
  assert.ok(waterAt(s, west) < waterAt(s, east))
})

test('transport conserves solute and the water flux follows the concentration gradient', () => {
  const s = startTide()
  let waterIn = false,
    waterOut = false,
    gain = 0,
    loss = 0
  for (let i = 0; i < 60 * 30; i++) {
    const amount = s.amount,
      volume = s.volume
    if (!i) assert.equal(canRelease(s), false)
    stepTide(s, navigate(s), dt)
    gain += s.intake * dt
    loss += s.outflow * dt
    assert.ok(Math.abs(s.amount - amount - (s.intake - s.outflow) * dt) < 1e-10)
    assert.ok(Math.abs(s.volume - volume - s.flow * dt) < 1e-10)
    assert.ok((s.amount / volume - s.outside) * s.flow >= 0)
    waterIn ||= s.flow > 0.02
    waterOut ||= s.flow < -0.02
  }
  assert.ok(gain > 0.4 && loss > 0.4 && waterIn && waterOut)
  assert.ok(Math.abs(gain - loss) < 1e-7)
})

test('no sample before the front, and a broken measurement must start again', () => {
  const s = startTide()
  stepTide(s, idle, 2)
  assert.equal(s.samples[0], 0)
  for (let i = 0; i < 100 && !s.samples[0]; i++) stepTide(s, navigate(s), 0.1)
  assert.ok(s.samples[0] > 0 && s.samples[0] < sampleTime)
  s.volume = 0.8
  stepTide(s, idle, dt)
  assert.equal(s.samples[0], 0)
  // Missing one measurement need not kill the cell. Surviving alone cannot win.
  const final = startTide()
  final.time = 89
  final.frame = 89 * 60
  final.samples.fill(sampleTime, 1)
  stepTide(final, idle, 1)
  assert.equal(final.result, 'incomplete')
})

test('identical controls give the same result across render rates, including short frames', () => {
  const a = startTide(),
    b = startTide()
  assert.equal(stepTide(a, idle, Number.NaN), false)
  assert.equal(stepTide(a, idle, -1), false)
  for (let i = 0; i < 900; i++) {
    const input = navigate(a)
    stepTide(a, input, 0.1)
    assert.equal(stepTide(b, input, dt / 2), false)
    assert.equal(stepTide(b, input, dt / 2), true)
    for (let j = 0; j < 5; j++) stepTide(b, { ...input, dash: false }, dt)
  }
  assert.ok(Math.abs(a.remainder - b.remainder) < 1e-10)
  assert.deepEqual({ ...a, remainder: 0 }, { ...b, remainder: 0 })
})

test('restarting creates a fresh swimmer, sample log and trace', () => {
  const first = startTide()
  stepTide(first, idle, 6)
  const next = startTide()
  assert.notEqual(first.trace, next.trace)
  assert.notEqual(first.samples, next.samples)
  assert.notEqual(first.player, next.player)
  assert.equal(next.time, 0)
  assert.equal(next.integrity, 1)
})
