import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  biomassYield,
  capacity,
  changeStrategy,
  enableMetabolism,
  energyYield,
  growthThreshold,
  sampleSource,
  validMetabolism,
  type Strategy,
} from '../src/campaign/metabolism.ts'
import {
  createMicrobe,
  enableCycle,
  microbeReadout,
  tickMicrobe,
  type Microbe,
} from '../src/campaign/microbe.ts'
import type { EarlyInput, Route } from '../src/campaign/types.ts'
import { FIXED_DT as dt } from '../src/sim/world.ts'
import { forage } from './helpers/forage.ts'

const idle: EarlyInput = { x: 0, y: 0, aim: null, dash: false, feed: false }
const feed = { ...idle, feed: true }
const restore = (s: Microbe): Microbe => JSON.parse(JSON.stringify(s))
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b)

function start(route: Route | null, strategy: Strategy = 'active') {
  const s = createMicrobe('1B', 43, route)
  enableMetabolism(s, strategy)
  return s
}

function follow(s: Microbe, keys: boolean) {
  const mouse = forage(s)
  if (!keys) return mouse
  const key = (v: number) => (Math.abs(v) > 14 ? Math.sign(v) : 0)
  return { ...feed, x: key(mouse.aim!.x - s.player.x), y: key(mouse.aim!.y - s.player.y) }
}

test('1A marks depletion and pays for only the carbon actually transported with E', () => {
  const cell = createMicrobe('1A', 15, null)
  enableCycle(cell)
  cell.energy = 90
  cell.food[0].remaining = 0.01
  const boosted = restore(cell)
  boosted.strategy = 'active'
  tickMicrobe(boosted, feed)
  tickMicrobe(cell, feed)
  assert.equal(boosted.depleted, true)
  assert.equal(boosted.food.length, cell.food.length)
  near(cell.energy - boosted.energy, 0.01)
  near(boosted.reserve, cell.reserve)
  for (const powered of [true, false]) {
    const a = createMicrobe('1A', 16, null)
    enableCycle(a)
    a.energy = powered ? 90 : 10
    const b = restore(a)
    b.strategy = 'active'
    tickMicrobe(a, feed)
    tickMicrobe(b, feed)
    near(1 - b.food[0].remaining, (1 - a.food[0].remaining) * (powered ? 1.5 : 1))
    a.player.x = b.player.x = a.food[0].x
    const before = a.food[0].remaining - b.food[0].remaining
    tickMicrobe(a, idle)
    tickMicrobe(b, idle)
    near(a.food[0].remaining - b.food[0].remaining, before)
  }
})

test('practice permits a strategy change only before committing to a route', () => {
  const s = start(null)
  assert.ok(changeStrategy(s, 'storage'))
  assert.equal(s.strategy, 'storage')
  assert.equal(s.metabolism!.strategy, 'storage')
  assert.equal(capacity(s), 7)
  const frozen = restore(s)
  tickMicrobe(s, { ...feed, x: 1, dash: true })
  assert.deepEqual(s, frozen)
  tickMicrobe(s, { ...idle, choice: 2 })
  assert.equal(s.route, 'mineral')
  assert.equal(changeStrategy(s, 'active'), false)
  tickMicrobe(s, { ...idle, choice: 1 })
  assert.equal(s.route, 'mineral')
  assert.equal(s.metabolism!.strategy, 'storage')
  assert.ok(validMetabolism(s))
})

test('light supplies energy but no carbon, and the first limitation is recorded once', () => {
  const s = start('light')
  const energy = s.energy
  tickMicrobe(s, idle)
  assert.ok(s.energy > energy)
  const m = s.metabolism!
  assert.equal(m.limited, true)
  assert.ok(m.observation)
  const observed = structuredClone(m.observation)
  assert.equal(observed.reserve, 0)
  assert.equal(observed.energy, s.energy)
  for (let i = 0; i < 30; i++) tickMicrobe(s, feed)
  assert.equal(s.reserve, 0)
  assert.equal(s.biomass, 0)
  assert.deepEqual(m.observation, observed)
  s.food[0].x = s.player.x
  s.food[0].y = s.player.y
  tickMicrobe(s, feed)
  assert.ok(s.biomass > 0)
  assert.deepEqual(restore(s).metabolism!.observation, observed)
})

test('a full reserve and high energy prompt conservation rather than recharging', () => {
  const s = start('mineral')
  s.reserve = 3.8
  s.energy = 99.9
  tickMicrobe(s, feed)
  assert.match(microbeReadout(s).hint, /Suelta E/)
  tickMicrobe(s, idle)
  assert.doesNotMatch(microbeReadout(s).hint, /Suelta E/)
  assert.equal(microbeReadout(s).status, 'Crecimiento sostenido')
})

test('mineral uptake needs simultaneous donor, acceptor and E', () => {
  const s = start('mineral')
  const m = s.metabolism!
  tickMicrobe(s, idle)
  assert.ok(m.donor && m.acceptor)
  assert.equal(m.output, 0)
  for (const f of s.fields) {
    const at = sampleSource(s, f)
    assert.equal(at.source, 0)
    assert.ok(at.donor > 0 !== at.acceptor > 0)
    s.player.x = f.x
    s.player.y = f.y
    tickMicrobe(s, feed)
    assert.equal(m.output, 0)
  }
  s.player.x = s.player.y = 0
  tickMicrobe(s, feed)
  assert.ok(m.output > 0)
  near(m.source, Math.min(m.donor, m.acceptor))
})

test('the active variant pays only while held; storage grows more slowly and yields more in shade', () => {
  const a = start('light')
  const b = start('light', 'storage')
  for (const s of [a, b]) {
    s.food[0].x = s.food[0].y = 0
    s.energy = 9
    tickMicrobe(s, idle)
  }
  const am = a.metabolism!
  const bm = b.metabolism!
  near(am.cost, bm.cost)
  near(am.output, bm.output)
  near(am.intake, bm.intake)
  assert.equal(am.growth, 0)
  for (const s of [a, b]) tickMicrobe(s, feed)
  near(am.cost - bm.cost, 0.65)
  near(am.output, bm.output * 1.3)
  near(am.intake, bm.intake * 1.5)
  assert.ok(capacity(b) > capacity(a))
  assert.ok(energyYield(b) > energyYield(a))
  for (const s of [a, b]) {
    s.energy = 40
    tickMicrobe(s, feed)
  }
  near(bm.growth, am.growth * 0.88)
  const focus = restore(a)
  focus.bonus = 'focus'
  tickMicrobe(focus, feed)
  tickMicrobe(a, feed)
  near(focus.metabolism!.output, am.output * 1.25)
  near(focus.metabolism!.intake, am.intake)
})

for (const route of ['light', 'mineral'] as const) {
  for (const strategy of ['active', 'storage'] as const) {
    test('1B budget, crisis and deterministic save: ' + route + ', ' + strategy, () => {
      const s = start(null, strategy)
      const keys = strategy === 'storage'
      tickMicrobe(s, { ...idle, choice: route === 'light' ? 1 : 2 })
      const m = s.metabolism!
      const phases = new Set<string>()
      let resumed: Microbe | undefined
      let progress = 0
      let totalCarbon = 0
      const originalFood = s.food.length
      const initialId = s.nextId
      for (let frame = 0; frame < 3200 && !s.complete; frame++) {
        if (!resumed && m.survival > 0.4) resumed = restore(s)
        const input = follow(s, keys)
        for (let i = 0; i < 6 && !s.complete; i++) {
          const { reserve, biomass, energy } = s
          tickMicrobe(s, input)
          if (resumed) tickMicrobe(resumed, input)
          totalCarbon += m.intake * dt
          near(s.reserve, reserve + dt * (m.intake - m.burn - m.growth / biomassYield))
          near(s.energy, energy + dt * (m.output + m.burn * energyYield(s) - m.cost))
          near(s.biomass, biomass + dt * m.growth)
          if (m.phase === 'crisis') {
            if (route === 'light') {
              assert.equal(m.output, 0)
              assert.ok(s.fields.every((f) => f.level === 0))
            } else {
              assert.equal(m.burn, 0)
              if (m.output > 0) assert.ok(m.donor > 0 && m.acceptor > 0)
            }
          }
        }
        phases.add(m.phase)
        const report = microbeReadout(s)
        assert.ok(report.progress >= progress && report.progress <= 1)
        progress = report.progress
        assert.ok(validMetabolism(s))
        assert.equal(s.food.length, originalFood)
      }
      assert.ok(s.complete)
      assert.ok(s.time >= 235 && s.time <= 300, 'time ' + s.time)
      assert.equal(s.biomass, 100)
      assert.ok(s.energy >= 20)
      assert.equal(m.survival, 1)
      assert.equal(progress, 1)
      assert.deepEqual([...phases], ['normal', 'warning', 'crisis', 'passed'])
      assert.deepEqual(resumed, s)
      near(totalCarbon, s.nextId - initialId + s.food.reduce((sum, f) => sum + 1 - f.remaining, 0))
    })
  }

  test('migrated ' + route + ' saves keep progress and can recover from an empty crisis', () => {
    const s = createMicrobe('1B', 37, route)
    s.time = 37
    s.biomass = 97
    s.reserve = 1.3
    s.energy = 8
    enableMetabolism(s, 'active')
    assert.equal(s.time, 37)
    assert.equal(s.route, route)
    assert.equal(s.biomass, 97)
    assert.equal(s.reserve, 1.3)
    assert.equal(s.energy, 8)
    const m = s.metabolism!
    for (let i = 0; i < 1200 && m.phase !== 'crisis'; i++) tickMicrobe(s, idle)
    assert.equal(m.phase, 'crisis')
    s.energy = s.reserve = 0
    s.player.x = -325
    s.player.y = -195
    const survival = m.survival
    for (let i = 0; i < 60; i++) tickMicrobe(s, idle)
    assert.ok(s.energy < growthThreshold)
    assert.equal(m.survival, survival)
    assert.equal(s.complete, false)
    for (let i = 0; i < 120 * 60 && !s.complete; i++) tickMicrobe(s, forage(s))
    assert.ok(s.complete)
    const invalid = restore(s)
    invalid.metabolism!.survival = 2
    assert.equal(validMetabolism(invalid), false)
    const broken = restore(s)
    broken.fields.pop()
    assert.equal(validMetabolism(broken), false)
  })
}
