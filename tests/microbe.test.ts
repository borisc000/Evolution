import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createMicrobe,
  microbeFocus,
  microbeReadout,
  tickMicrobe,
  type Microbe,
} from '../src/campaign/microbe.ts'
import type { EarlyInput, Route } from '../src/campaign/types.ts'
import type { Vec } from '../src/sim/world.ts'

const idle: EarlyInput = { x: 0, y: 0, aim: null, dash: false, feed: false }
const feed = { ...idle, feed: true }
const distance = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y)
const restore = (s: Microbe): Microbe => JSON.parse(JSON.stringify(s))

function frames(s: Microbe, n: number, input: EarlyInput) {
  for (let i = 0; i < n; i++) tickMicrobe(s, input)
}

// Navigate using visible objects. Never change the world directly to reach a milestone.
function follow(s: Microbe, pointer: boolean): EarlyInput {
  const p = microbeFocus(s)
  const points: Vec[] = s.partner
    ? [s.partner]
    : s.stage === '1B'
      ? s.fields.filter((f) => !f.cooldown)
      : s.food
  const target = points.reduce((a, b) => (distance(p, a) < distance(p, b) ? a : b), points[0] ?? p)
  const direction = (amount: number) => (Math.abs(amount) > 25 ? Math.sign(amount) : 0)
  if (pointer) return { ...feed, aim: { x: target.x, y: target.y } }
  return { ...feed, x: direction(target.x - p.x), y: direction(target.y - p.y) }
}

function finish(s: Microbe, pointer: boolean) {
  let last = 0
  for (let frame = 0; frame < 60 * 70 && !s.complete; frame++) {
    tickMicrobe(s, follow(s, pointer))
    const readout = microbeReadout(s)
    assert.ok(readout.progress >= last && readout.progress <= 1)
    assert.ok(readout.meters.every((m) => m.value >= 0 && m.value <= m.max))
    last = readout.progress
    if (s.stage === '1C' && s.nucleus < 1) assert.equal(s.partner, null)
  }
  assert.equal(s.complete, true)
  assert.equal(last, 1)
  assert.ok(s.time >= 28 && s.time <= 60, s.stage + ' duration ' + s.time)
  const saved = restore(s)
  tickMicrobe(s, { ...idle, dash: true, x: 1 })
  assert.deepEqual(s, saved)
}

for (const route of ['light', 'mineral'] as Route[]) {
  for (const pointer of [false, true]) {
    test(`1A–1C: ${route} route via ${pointer ? 'pointer' : 'WASD and E'}`, () => {
      const a = createMicrobe('1A', 43, null)
      finish(a, pointer)
      assert.equal(a.fission, 1)
      assert.ok(a.food.length > 0)

      const b = createMicrobe('1B', 43, null, a)
      tickMicrobe(b, { ...idle, choice: route === 'light' ? 1 : 2 })
      assert.equal(b.route, route)
      finish(b, pointer)

      const c = createMicrobe('1C', 43, null, b)
      assert.equal(c.route, route)
      finish(c, pointer)
      assert.equal(c.nucleus, 1)
      assert.equal(c.bond, 1)
      assert.ok(c.partner && distance(c.player, c.partner) + c.partner.r <= c.player.r)
    })
  }
}

test('1A absorbs by passive contact and metabolizes reserves between clouds', () => {
  const s = createMicrobe('1A', 25, null)
  frames(s, 27, { ...idle, x: 1 })
  assert.ok(s.food[0].remaining < 1 && s.biomass > 0)
  frames(s, 25, feed)
  const mass = s.biomass
  assert.ok(s.reserve > 0)
  frames(s, 10, { ...idle, x: -1, dash: true })
  assert.ok(s.biomass > mass)
  assert.ok(s.cooldown > 0)
})

test('1B waits for one choice and has different challenges with renewable resources', () => {
  const s = createMicrobe('1B', 13, null)
  const start = restore(s)
  frames(s, 90, { ...feed, x: 1 })
  assert.deepEqual(s, start)
  tickMicrobe(s, { ...idle, choice: 2 })
  tickMicrobe(s, { ...idle, choice: 1 })
  assert.equal(s.route, 'mineral')
  const f = s.fields[0]
  const pos = { x: f.x, y: f.y }
  frames(s, 100, idle)
  assert.deepEqual({ x: f.x, y: f.y }, pos)
  assert.equal(s.biomass, 0)
  assert.ok(f.level < 0.34)
  frames(s, 4, feed)
  assert.equal(s.biomass, 0)
  frames(s, 450, feed)
  assert.ok(f.cooldown > 0)
  frames(s, 720, idle)
  assert.equal(f.cooldown, 0)
  assert.equal(f.progress, 0)

  const lights = createMicrobe('1B', 13, 'light')
  const a = { ...lights.fields[0] }
  frames(lights, 100, idle)
  assert.ok(distance(lights.fields[0], a) > 50)
  assert.ok(lights.energy > 58)
  assert.equal(lights.biomass, 0)
  frames(lights, 60 * 240, idle)
  assert.equal(lights.biomass, 0)
  assert.ok(lights.fields.every((f) => f.progress === 0 && f.cooldown === 0))
  assert.equal(lights.complete, false)
})

test('1C keeps the chosen metabolic advantage on both sides of a JSON save', () => {
  const light = createMicrobe('1C', 7, 'light')
  const mineral = createMicrobe('1C', 7, 'mineral')
  for (const s of [light, mineral]) tickMicrobe(s, { ...idle, dash: true })
  assert.ok(mineral.cooldown < light.cooldown)
  for (const s of [light, mineral]) frames(s, 60, idle)
  assert.ok(light.energy > mineral.energy)
  for (const s of [light, mineral]) {
    while (!s.partner && s.time < 40) tickMicrobe(s, follow(s, false))
    assert.equal(s.nucleus, 1)
    assert.ok(s.partner)
    const copy = restore(s)
    for (let i = 0; i < 60 * 20 && !s.complete; i++) {
      const input = follow(s, false)
      tickMicrobe(s, input)
      tickMicrobe(copy, input)
    }
    assert.equal(s.complete, true)
    assert.deepEqual(copy, s)
  }
})
