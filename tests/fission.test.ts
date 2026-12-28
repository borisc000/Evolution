import { yieldPerCarbon } from '../src/campaign/cycle.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  canDivide,
  createMicrobe,
  currentAt,
  daughterCenters,
  enableCycle,
  maxReserve,
  microbeReadout,
  minEnergy,
  minReserve,
  shelterAt,
  shelters,
  tickMicrobe,
  tideAt,
  tideIn,
  validCycle,
  type Microbe,
} from '../src/campaign/microbe.ts'
import type { EarlyInput } from '../src/campaign/types.ts'
import type { Vec } from '../src/sim/world.ts'

const idle: EarlyInput = { x: 0, y: 0, aim: null, feed: false, dash: false }
const divide = { ...idle, divide: true }
const distance = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y)
const restore = (s: Microbe): Microbe => JSON.parse(JSON.stringify(s))
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b)

function start(reserve = 0) {
  const s = createMicrobe('1A', 43, null)
  s.reserve = reserve
  enableCycle(s)
  return s
}

function frames(s: Microbe, count: number, input = idle) {
  for (let i = 0; i < count; i++) tickMicrobe(s, input)
}

function seek(s: Microbe, pointer: boolean): EarlyInput {
  const p = s.player
  const cloud = s.food.reduce((a, b) => (distance(a, p) < distance(b, p) ? a : b))
  if (pointer) return { ...idle, aim: { x: cloud.x, y: cloud.y }, feed: true }
  const key = (v: number) => (Math.abs(v) > 25 ? Math.sign(v) : 0)
  return { ...idle, x: key(cloud.x - p.x), y: key(cloud.y - p.y), feed: true }
}

test('1A allocates the inherited carbon without creating energy or growing in storage mode', () => {
  const s = start(3.65)
  assert.equal(s.reserve, 3.65)
  const grow = restore(s)
  tickMicrobe(s, { ...idle, choice: 2 })
  frames(s, 59)
  frames(grow, 60)
  assert.equal(s.biomass, 0)
  assert.ok(grow.biomass > 0)
  assert.ok(s.energy > grow.energy)
  for (const state of [s, grow]) {
    const oxidized = (state.energy - 58 + 0.58) / 26
    near(state.reserve + state.biomass / yieldPerCarbon + oxidized, 3.65)
  }
  tickMicrobe(s, { ...idle, choice: 1 })
  assert.ok(s.biomass > 0)
  const focused = restore(s)
  focused.bonus = 'focus'
  const mass = s.biomass
  frames(focused, 30, { ...idle, feed: true })
  frames(s, 30, { ...idle, feed: true })
  near(focused.biomass - mass, (s.biomass - mass) * 1.3)
})

test('maintenance drains energy, an exhausted cell can swim and resume DNA replication', () => {
  const s = start()
  s.biomass = 65
  s.energy = 0
  tickMicrobe(s, { ...idle, choice: 2, x: 1 })
  assert.ok(s.player.x > 0)
  assert.equal(s.cycle!.dna, 0)
  for (let i = 0; i < 350; i++) frames(s, 6, seek(s, true))
  assert.ok(s.energy >= minEnergy && s.reserve >= minReserve)
  assert.ok(s.cycle!.dna > 0)
  assert.equal(s.biomass, 65)
  assert.ok(!canDivide(s))
  const resting = start()
  frames(resting, 60)
  assert.ok(resting.energy < 58)
  frames(resting, 60 * 240)
  assert.equal(resting.complete, false)
  assert.equal(resting.fission, 0)
  assert.equal(resting.cycle!.daughters.length, 0)
})

for (const pointer of [false, true]) {
  test('1A to 1B through voluntary fission via ' + (pointer ? 'pointer' : 'keyboard'), () => {
    const s = start(pointer ? 3.1 : 0)
    const c = s.cycle!
    let progress = 0
    let observedCopy = false
    let observedSeparation = false
    let rejectedEarlySplit = false
    for (let frame = 0; frame < 2400 && !canDivide(s); ++frame) {
      if (s.biomass === 100 && c.segregation < 1 && !rejectedEarlySplit) {
        tickMicrobe(s, divide)
        assert.equal(s.fission, 0)
        rejectedEarlySplit = true
      }
      frames(s, 6, seek(s, pointer))
      if (c.dna > 0 && c.dna < 1) {
        assert.equal(c.segregation, 0)
        observedCopy = true
      }
      if (c.segregation > 0 && c.segregation < 1) {
        assert.equal(c.dna, 1)
        observedSeparation = true
      }
      assert.ok(s.reserve >= 0 && s.reserve <= maxReserve)
      assert.ok(s.energy >= 0 && s.energy <= 100)
      assert.ok(s.food.length > 0)
      const report = microbeReadout(s)
      assert.ok(report.progress >= progress && report.progress < 1)
      progress = report.progress
      assert.ok(validCycle(s))
    }
    assert.ok(observedCopy && observedSeparation && rejectedEarlySplit)
    assert.ok(canDivide(s))
    frames(s, 60)
    assert.equal(s.fission, 0)
    assert.ok(!s.complete)
    tickMicrobe(s, divide)
    frames(s, 120)
    assert.ok(s.fission > 0 && s.fission < 1)
    const saved = restore(s)
    frames(s, 60 * 20)
    frames(saved, 60 * 20)
    assert.deepEqual(saved, s)
    assert.equal(s.fission, 1)
    assert.deepEqual(
      c.daughters.map((d) => d.dna),
      [1, 1],
    )
    assert.ok(!s.complete)
    assert.ok(validCycle(s))
    const [first, second] = c.daughters
    near(first.reserve + second.reserve, s.reserve)
    near(first.energy + second.energy, s.energy)
    assert.ok(first.energy > second.energy && first.reserve < second.reserve)
    assert.ok(distance(first, second) > first.r + second.r)
    const centers = daughterCenters(s)
    frames(s, 120, { ...idle, x: 1, dash: true, feed: true })
    assert.deepEqual(s, saved)
    for (const choice of [1, 2] as const) {
      const branch = restore(s)
      const d = c.daughters[choice - 1]
      near(distance(centers[choice - 1], d), 0)
      tickMicrobe(branch, { ...idle, choice })
      assert.ok(branch.complete && validCycle(branch))
      assert.equal(microbeReadout(branch).progress, 1)
      const b = createMicrobe('1B', 43, null, branch)
      near(distance(b.player, d), 0)
      assert.equal(b.player.angle, d.angle)
      assert.equal(b.energy, d.energy)
      assert.equal(b.reserve, d.reserve)
      assert.equal(b.route, null)
      assert.equal(b.cycle, undefined)
      const empty = restore(b)
      empty.reserve = 0
      for (const cell of [b, empty]) {
        tickMicrobe(cell, { ...idle, choice: 2 })
        frames(cell, 900, { ...idle, x: 1 })
      }
      assert.ok(b.energy > empty.energy && b.reserve < d.reserve)
    }
  })
}

test('periodic currents affect swimming and slow fission outside the refuges', () => {
  const p = { x: 0, y: 0 }
  assert.ok(!shelterAt(p))
  assert.ok(tideIn(0) > 0 && tideAt(0) === 0)
  assert.equal(tideIn(26), 0)
  assert.equal(tideAt(26), 1)
  assert.ok(currentAt(p, 26).x > 0 && currentAt(p, 58).x < 0)
  for (const bank of shelters) {
    assert.ok(shelterAt(bank))
    near(distance(currentAt(bank, 26), p), 0)
  }
  const exposed = start(minReserve)
  exposed.time = 22
  exposed.energy = minEnergy
  exposed.biomass = 100
  exposed.cycle!.dna = exposed.cycle!.segregation = 1
  assert.equal(canDivide({ ...exposed, reserve: minReserve - 0.01 }), false)
  assert.equal(canDivide({ ...exposed, energy: minEnergy - 0.01 }), false)
  assert.equal(canDivide({ ...exposed, biomass: 99.99 }), false)
  const sheltered = restore(exposed)
  sheltered.player.x = shelters[0].x
  sheltered.player.y = shelters[0].y
  for (const cell of [exposed, sheltered]) {
    const swimmer = restore(cell)
    frames(swimmer, 240)
    assert.equal(swimmer.player.x > cell.player.x, cell === exposed)
    assert.ok(canDivide(cell))
    tickMicrobe(cell, divide)
    frames(cell, 11 * 60)
  }
  assert.equal(sheltered.fission, 1)
  assert.ok(exposed.fission > 0 && exposed.fission < 1)
  frames(exposed, 10 * 60)
  assert.equal(exposed.fission, 1)
  assert.ok(exposed.energy < sheltered.energy)
  assert.ok(validCycle(exposed) && validCycle(sheltered))
})

test('old partial fission resumes in place, while finished 1A and later stages are unchanged', () => {
  const s = createMicrobe('1A', 51, null)
  s.biomass = 100
  s.fission = 0.6
  s.energy = 0
  enableCycle(s)
  assert.equal(s.fission, 0.6)
  assert.ok(validCycle(s))
  frames(s, 60 * 10)
  assert.equal(s.cycle!.daughters.length, 2)
  const saved = restore(s)
  enableCycle(s)
  assert.deepEqual(s, saved)
  const invalid = restore(s)
  invalid.cycle!.daughters.pop()
  assert.equal(validCycle(invalid), false)
  const completed = createMicrobe('1A', 51, null)
  completed.complete = true
  for (const state of [completed, createMicrobe('1B', 51, null)]) {
    enableCycle(state)
    assert.equal(state.cycle, undefined)
  }
})
