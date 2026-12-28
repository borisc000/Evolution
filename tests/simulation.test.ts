import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createWorld,
  step,
  chooseTrait,
  chooseDaughter,
  resumeWorld,
  habitatAt,
  FIXED_DT,
  HALF_WIDTH,
  HALF_HEIGHT,
  FEED_TIME,
  WARNING_TIME,
  DASH_COOLDOWN,
  distance,
  type World,
  type Input,
  type Trait,
} from '../src/sim/index.ts'

const idle: Input = { x: 0, y: 0, aim: null, dash: false, feed: false }
const swim = { ...idle, x: 1 }
const feed = { ...idle, feed: true }
const approx = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-7, `${a} ≠ ${b}`)

function empty(trait: Trait = 'base') {
  const w = createWorld(55)
  w.hunters = []
  w.food = []
  w.prey = []
  w.player.trait = trait
  return w
}

test('same seed, fixed time and JSON restoration reproduce the simulation', () => {
  const w = createWorld(171)
  const other = createWorld(171)
  assert.notDeepEqual(w.food, createWorld(172).food)
  step(w, feed, 1.5)
  for (let i = 0; i < 180; i++) step(other, feed, 1 / 120)
  // Events are transient and cover only the most recent call.
  assert.deepEqual({ ...w, events: [] }, { ...other, events: [] })
  step(w, swim, 1 / 120)
  const copy: World = JSON.parse(JSON.stringify(w))
  step(w, { ...swim, feed: true }, 15)
  step(copy, { ...swim, feed: true }, 15)
  assert.deepEqual(w, copy)
})

test('all three habitats are reachable, each with a distinct food distribution', () => {
  const w = empty()
  assert.equal(habitatAt(w.player), 'Laguna cálida')
  step(w, swim, 15)
  assert.equal(habitatAt(w.player), 'Fosa mineral')
  assert.equal(w.player.x, HALF_WIDTH - w.player.r)
  step(w, { ...idle, x: -1 }, 26)
  assert.equal(habitatAt(w.player), 'Bosque de algas')
  assert.ok(w.player.x >= w.player.r - HALF_WIDTH)
  assert.ok(Math.abs(w.player.y) < HALF_HEIGHT)
  const map = createWorld(10)
  assert.ok(map.food.filter((f) => f.x < -900).length > map.food.filter((f) => f.x > 900).length)
  assert.ok(map.prey.filter((f) => f.x > 900).length > map.prey.filter((f) => f.x < -900).length)
})

test('small nutrients are collected on contact and traits have measurable tradeoffs', () => {
  const sample = (trait: Trait) => {
    const w = empty(trait)
    w.food.push({ id: 999, x: 100, y: 0, r: 9 })
    step(w, idle, FIXED_DT)
    assert.equal(w.food.length, 1)
    assert.notEqual(w.food[0].id, 999)
    assert.equal(w.events[0].type, 'food')
    const gain = w.player.biomass - 18
    const energy = w.player.energy
    step(w, swim, 2)
    return { gain, distance: w.player.x, cost: energy - w.player.energy }
  }
  const base = sample('base')
  const fast = sample('speed')
  const filter = sample('filter')
  approx(sample('armor').gain, base.gain * 0.9)
  approx(filter.gain, base.gain * 1.5)
  approx(filter.distance, base.distance * 0.88)
  approx(fast.distance, base.distance * 1.3)
  approx(fast.cost, base.cost * 1.2)
})

test('capture requires a sustained hold and consumes a single prey exactly once', () => {
  const w = createWorld(13)
  const p = w.prey[0]
  step(w, feed, FEED_TIME / 2)
  assert.equal(w.player.target, p.id)
  assert.ok(w.player.feeding > 0.4 && w.player.feeding < 0.6)
  step(w, idle, FIXED_DT)
  assert.equal(w.player.feeding, 0)
  assert.equal(w.meals, 0)
  step(w, feed, FEED_TIME)
  assert.equal(w.meals, 1)
  assert.equal(w.events.filter((e) => e.type === 'meal').length, 1)
  assert.ok(!w.prey.some((q) => q.id === p.id))
  assert.equal(w.player.target, null)
  assert.equal(w.player.feeding, 0)
})

test('click aims first, E takes the nearest prey, and filtering extends reach', () => {
  const target = (aim: Input['aim'], trait: Trait = 'base') => {
    const w = empty(trait)
    w.prey = [
      { id: 997, x: -109, y: 0, r: 22, angle: 0 },
      { id: 998, x: 165, y: 0, r: 22, angle: 0 },
      { id: 999, x: 0, y: 220, r: 22, angle: 0 },
    ]
    step(w, { ...feed, aim }, FIXED_DT)
    return w.player.target
  }
  assert.equal(target({ x: 600, y: 0 }), 998)
  assert.equal(target(null), 997)
  assert.equal(target({ x: 0, y: 220 }), 997)
  assert.equal(target({ x: 0, y: 220 }, 'filter'), 999)
})

test('dash breaks capture, accelerates and respects its cooldown', () => {
  const w = createWorld(20)
  step(w, feed, 0.2)
  const boost = { ...swim, feed: true, dash: true }
  step(w, boost, FIXED_DT)
  assert.equal(w.player.cooldown, DASH_COOLDOWN)
  assert.equal(w.player.target, null)
  assert.ok(w.player.vx > 700)
  step(w, boost, 0.3)
  assert.ok(!w.events.some((e) => e.type === 'dash'))
  assert.equal(w.player.dash, 0)
})

test('hunter locks its attack line, can be dodged and deals damage once per lunge', () => {
  const scenario = (trait: Trait, dodge: boolean) => {
    const w = empty(trait)
    w.time = 7
    const hunter = createWorld(4).hunters[0]
    w.hunters = [hunter]
    hunter.x = -400
    hunter.y = 0
    step(w, idle, FIXED_DT)
    assert.equal(hunter.state, 'warn')
    assert.equal(w.events[0].type, 'warn')
    step(w, { ...idle, y: dodge ? 1 : 0 }, WARNING_TIME)
    assert.equal(hunter.angle, 0)
    assert.equal(hunter.state, 'attack')
    const energy = w.player.energy
    step(w, idle, 0.6)
    assert.equal(hunter.state, 'recover')
    return energy - w.player.energy - 0.6
  }
  approx(scenario('base', false), 24)
  approx(scenario('armor', false), 12)
  approx(scenario('base', true), 0)
})

function split(w: World, choice: 0 | 1) {
  w.player.biomass = 100
  step(w, idle, FIXED_DT)
  assert.equal(w.phase, 'trait')
  const time = w.time
  step(w, swim, 20)
  assert.equal(w.time, time)
  chooseTrait(w, 'filter')
  assert.equal(w.phase, 'daughter')
  assert.equal(w.daughters[0].trait, w.player.trait)
  assert.equal(w.daughters[1].trait, 'filter')
  const picked = w.daughters[choice].id
  const other = w.daughters[1 - choice].id
  chooseDaughter(w, choice)
  assert.equal(w.player.id, picked)
  assert.ok(w.family.some((c) => c.id === other))
  assert.equal(w.daughters.length, 0)
}

test('daughter choice persists across generations, adhesion wins once, then play continues', () => {
  const w = empty()
  chooseTrait(w, 'armor')
  chooseDaughter(w, 0)
  assert.equal(w.divisions, 0)
  split(w, 0)
  assert.equal(w.player.trait, 'base')
  assert.equal(w.family[0].trait, 'filter')
  const relative = w.family[0]
  split(w, 1)
  assert.equal(w.phase, 'won')
  assert.equal(w.adhesion, true)
  assert.equal(w.player.generation, 3)
  assert.equal(w.family[0].id, relative.id)
  resumeWorld(w)
  assert.equal(w.phase, 'playing')
  w.player.energy = 10
  step(w, idle, 0.1)
  assert.ok(w.player.energy > 10)
  split(w, 0)
  assert.equal(w.phase, 'playing')
  assert.equal(w.divisions, 3)
})

test('relatives can reproduce, inherit control after death, or die out', () => {
  const w = empty()
  split(w, 1)
  w.family[0].biomass = 100
  step(w, idle, FIXED_DT)
  assert.equal(w.family.length, 2)
  assert.equal(w.divisions, 1)
  assert.equal(w.phase, 'playing')
  const survivor = w.family[1]
  w.family[0].energy = 0
  w.player.energy = 0
  step(w, idle, FIXED_DT)
  assert.equal(w.player.id, survivor.id)
  assert.equal(w.events[0].type, 'inherit')
  w.player.energy = 0
  step(w, idle, FIXED_DT)
  assert.equal(w.phase, 'lost')
  assert.equal(w.events[0].type, 'lost')
  resumeWorld(w)
  assert.equal(w.phase, 'lost')
})

test('default run reaches both divisions using just swimming, capture and dodging', () => {
  const w = createWorld(43)
  while (w.phase === 'playing' && w.time < 140) {
    const c = w.player
    const target = w.prey.reduce((a, b) => (distance(c, a) < distance(c, b) ? a : b))
    const danger = w.hunters.find((h) => h.state === 'warn' && distance(c, h) < 550)
    const input = danger
      ? { ...feed, x: Math.sin(danger.angle), y: -Math.cos(danger.angle), dash: true }
      : { ...feed, x: target.x - c.x, y: target.y - c.y }
    step(w, input, FIXED_DT)
    if (w.player.biomass === 100) {
      if (w.divisions === 0) assert.ok(w.time > 30 && w.time < 70)
      chooseTrait(w, w.divisions === 0 ? 'speed' : 'armor')
      chooseDaughter(w, 1)
    }
  }
  assert.equal(w.phase, 'won')
  assert.equal(w.divisions, 2)
  assert.ok(w.meals > 0)
})

test('a successor has to finish growing even if a relative reached full biomass', () => {
  const w = empty()
  split(w, 1)
  while (w.family.length < 6) {
    w.family[0].biomass = 100
    step(w, idle, FIXED_DT)
  }
  w.family[0].energy = 100
  w.family[0].biomass = 100
  w.player.energy = 0
  step(w, idle, FIXED_DT)
  assert.equal(w.phase, 'playing')
  assert.equal(w.player.biomass, 95)
})
