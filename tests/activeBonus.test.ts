import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMicrobe, tickMicrobe, type Microbe } from '../src/campaign/microbe.ts'
import type { EarlyInput, MicrobeId, Route } from '../src/campaign/types.ts'
import { createWorld, DASH_COOLDOWN, FEED_TIME, FIXED_DT } from '../src/sim/world.ts'
import { swim } from '../src/sim/motion.ts'

const idle: EarlyInput = { x: 0, y: 0, aim: null, feed: false, dash: false }
const click = { ...idle, aim: { x: 0, y: 0 }, feed: true }
const feed = { ...idle, feed: true }
const dash = { ...idle, dash: true }
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`)

function pair(stage: MicrobeId, route: Route | null = null): [Microbe, Microbe] {
  const ordinary = createMicrobe(stage, 43, route)
  const focused = createMicrobe(stage, 43, route)
  focused.bonus = 'focus'
  return [ordinary, focused]
}

test('1A focus changes conversion speed only while held, never yield or absorption', () => {
  const [ordinary, focused] = pair('1A')
  for (const s of [ordinary, focused]) {
    s.reserve = 1
    tickMicrobe(s, feed)
  }
  near(focused.biomass, ordinary.biomass * 1.3)
  near(focused.food[0].remaining, ordinary.food[0].remaining)
  near(focused.reserve + focused.biomass / 7.5, ordinary.reserve + ordinary.biomass / 7.5)
  const gap = focused.biomass - ordinary.biomass
  tickMicrobe(ordinary, idle)
  tickMicrobe(focused, idle)
  near(focused.biomass - ordinary.biomass, gap)
  for (let i = 0; i < 150; i++) {
    tickMicrobe(ordinary, idle)
    tickMicrobe(focused, idle)
  }
  near(focused.reserve, 0)
  near(focused.biomass, ordinary.biomass)
  near(focused.energy, ordinary.energy)
})

test('1B focus accelerates active capture in both routes without increasing passive production', () => {
  for (const route of ['light', 'mineral'] as const) {
    const [ordinary, focused] = pair('1B', route)
    tickMicrobe(ordinary, idle)
    tickMicrobe(focused, idle)
    near(focused.biomass, ordinary.biomass)
    near(focused.energy, ordinary.energy)
    const before = ordinary.biomass
    tickMicrobe(ordinary, click)
    tickMicrobe(focused, click)
    assert.ok(ordinary.biomass > before)
    near(focused.biomass - before, (ordinary.biomass - before) * 1.25)
  }
})

test('1C focus accelerates assembly and contact, but releasing the key restores normal integration', () => {
  const [ordinary, focused] = pair('1C', 'mineral')
  for (const s of [ordinary, focused]) tickMicrobe(s, feed)
  assert.ok(ordinary.nucleus > 0)
  near(focused.nucleus, ordinary.nucleus * 1.25)
  for (const s of [ordinary, focused]) {
    s.nucleus = 1
    s.food = []
    s.partner = { x: 70, y: 0, vx: 0, vy: 0, angle: 0, r: 17 }
    tickMicrobe(s, click)
  }
  assert.ok(ordinary.bond > 0)
  near(focused.bond, ordinary.bond * 1.25)
  for (const s of [ordinary, focused]) {
    s.bond = 0.8
    tickMicrobe(s, idle)
  }
  assert.ok(ordinary.bond > 0.8)
  near(focused.bond, ordinary.bond)
})

test('1A–1C mobility shortens the route-specific cooldown without changing impulse or energy cost', () => {
  for (const stage of ['1A', '1B', '1C'] as const) {
    for (const route of ['light', 'mineral'] as const) {
      const base = createMicrobe(stage, 43, route)
      const mobile = createMicrobe(stage, 43, route)
      mobile.bonus = 'mobility'
      tickMicrobe(base, dash)
      tickMicrobe(mobile, dash)
      assert.ok(base.cooldown > 0)
      near(mobile.cooldown, base.cooldown * 0.7)
      near(mobile.energy, base.energy)
      assert.deepEqual(mobile.player, base.player)
    }
  }
})

test('1D focus and mobility apply only to the player and expire upon adhesion', () => {
  for (const adhesion of [true, false]) {
    for (const family of [true, false]) {
      const world = createWorld(43)
      world.adhesion = adhesion
      world.bonus = 'focus'
      const cell = family ? { ...world.player, id: 9999 } : world.player
      if (family) world.family.push(cell)
      const eligible = !family && !adhesion
      swim(world, cell, feed)
      const duration = FEED_TIME * (eligible ? 0.75 : 1)
      near(cell.feeding, FIXED_DT / duration)
      let ticks = 1
      while (cell.feeding && ticks < 100) {
        swim(world, cell, feed)
        ticks++
      }
      assert.equal(ticks, Math.ceil(duration / FIXED_DT))
      const mass = cell.biomass
      world.bonus = 'mobility'
      swim(world, cell, dash)
      near(cell.cooldown, DASH_COOLDOWN * (eligible ? 0.7 : 1))
      near(cell.biomass, mass)
    }
  }
})
