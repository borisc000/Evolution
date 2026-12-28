import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createWorld,
  enableLagoon,
  validLagoon,
  toggleLink,
  chooseDaughter,
  chooseTrait,
  lagoonPartner,
  lagoonTarget,
  lagoonReadout,
  step,
  resumeWorld,
  distance,
  DIGEST_TIME,
  FEED_TIME,
  FIXED_DT as dt,
  BREAK_RANGE,
  type World,
  type Input,
} from '../src/sim/index.ts'
import { updateLink } from '../src/sim/lagoon.ts'
import { lagoonPilot } from './helpers/lagoon.ts'

const idle: Input = { x: 0, y: 0, feed: false, dash: false, aim: null }
const feed = { ...idle, feed: true }
function empty() {
  const w = createWorld(43)
  w.player.symbiont = 2
  enableLagoon(w)
  w.food = []
  w.hunters = []
  w.prey = []
  return w
}
function capture() {
  const w = empty()
  w.prey = [{ id: w.nextId++, x: 122, y: 0, angle: 0, r: 25 }]
  return w
}
function divide(w: World, index: 0 | 1) {
  w.player.biomass = 100
  const variation = w.player.nextTrait
  step(w, idle, dt)
  assert.equal(w.phase, 'daughter')
  assert.equal(w.daughters.length, 2)
  assert.equal(w.daughters[0].trait, w.player.trait)
  assert.equal(w.daughters[1].trait, variation)
  assert.notEqual(w.daughters[0].trait, variation)
  assert.ok(validLagoon(w))
  const sibling = w.daughters[1 - index]
  chooseDaughter(w, index)
  assert.ok(w.family.includes(sibling))
  return sibling
}
function pair() {
  const w = empty()
  divide(w, 1)
  divide(w, 1)
  assert.equal(w.phase, 'playing')
  assert.equal(w.adhesion, false)
  assert.equal(w.divisions, 2)
  assert.ok(toggleLink(w))
  return w
}

test('aborting capture releases a live prey with no reward and no second claimant', () => {
  const w = capture()
  const before = w.player.biomass
  step(w, feed, 0.75)
  assert.ok(w.player.feeding > 0)
  assert.equal(w.player.target, w.prey[0].id)
  step(w, idle, dt)
  assert.equal(w.player.target, null)
  assert.equal(w.player.feeding, 0)
  assert.equal(w.player.vacuole, undefined)
  assert.equal(w.prey.length, 1)
  assert.ok(w.prey[0].vx! > 0)
  assert.equal(w.player.biomass, before)
  assert.equal(w.meals, 0)
})

test('a vacuole owns the prey until digestion, transfers once and round trips mid-meal', () => {
  const w = capture()
  const id = w.prey[0].id
  step(w, feed, FEED_TIME)
  assert.equal(w.prey.length, 0)
  assert.equal(w.player.vacuole?.prey.id, id)
  assert.equal(w.player.target, null)
  assert.equal(w.meals, 0)
  const mass = w.player.biomass
  step(w, idle, DIGEST_TIME / 2)
  assert.ok(Math.abs(w.player.vacuole!.progress - 0.5) < 1e-9)
  assert.ok(validLagoon(w))
  const copy: World = JSON.parse(JSON.stringify(w))
  step(w, idle, DIGEST_TIME / 2 - dt)
  assert.equal(w.player.biomass, mass)
  const energy = w.player.energy
  step(w, idle, dt)
  assert.ok(w.player.biomass > mass && w.player.energy > energy)
  assert.equal(w.player.vacuole, undefined)
  assert.equal(w.meals, 1)
  assert.equal(w.events.filter((e) => e.type === 'meal').length, 1)
  assert.equal(w.prey.length, 1)
  assert.notEqual(w.prey[0].id, id)
  step(copy, idle, DIGEST_TIME / 2)
  assert.deepEqual(copy, w)
})

test('both steady swimming and the escape impulse cost mobility while digesting', () => {
  const w = capture()
  step(w, feed, FEED_TIME)
  for (const dash of [false, true]) {
    const loaded = structuredClone(w)
    const free = structuredClone(w)
    delete free.player.vacuole
    const input = { ...idle, x: 1, dash }
    const time = dash ? 0.1 : 1
    step(loaded, input, time)
    step(free, input, time)
    assert.ok(loaded.player.x < free.player.x * 0.75)
    if (dash) assert.ok(loaded.player.cooldown > free.player.cooldown)
  }
})

test('variation predates division; sisters move, feed and pass on the selected symbiont branch', () => {
  const w = empty()
  const sister = divide(w, 1)
  const oldX = sister.x
  w.food.push({ x: sister.x - 240, y: 0, id: w.nextId++, r: 7 })
  step(w, idle, 1.4)
  assert.ok(sister.x < oldX && sister.biomass > 10)
  assert.equal(sister.symbiont, 2)
  assert.equal(w.player.symbiont, 2)
  sister.biomass = 100
  const variation = sister.nextTrait
  step(w, idle, dt)
  assert.equal(w.family.length, 2)
  assert.equal(w.divisions, 1)
  assert.ok(w.family.some((c) => c.trait === variation))
  assert.ok(w.family.every((c) => c.symbiont === 2))
  assert.ok(validLagoon(w))
})

test('Q is reversible, transfers in both directions conserve energy and a hard pull breaks the tether', () => {
  const w = pair()
  const a = w.player,
    b = lagoonPartner(w)!
  for (const sign of [-1, 1]) {
    a.energy = 50 - sign * 35
    b.energy = 50 + sign * 35
    updateLink(w)
    assert.ok(w.lagoon!.flow * sign > 0)
    assert.ok(Math.abs(w.lagoon!.flow) <= 6)
    assert.equal(w.lagoon!.flow, b.energyFlow)
    assert.ok(Math.abs(a.energy + b.energy - 100) < 1e-10)
  }
  assert.ok(toggleLink(w))
  assert.equal(w.lagoon!.flow, 0)
  assert.equal(w.phase, 'playing')
  assert.equal(b.energyFlow, 0)
  assert.ok(toggleLink(w))
  b.x = a.x - 290
  b.y = a.y
  updateLink(w)
  assert.ok(w.lagoon!.tension > 0)
  step(w, { ...idle, dash: true, x: 1 }, 0.18)
  assert.ok(!w.lagoon!.linked && w.lagoon!.broken > 0)
  assert.ok(!w.adhesion && a.energy > 0 && b.energy > 0)
  b.x = a.x + BREAK_RANGE + 1
  assert.equal(toggleLink(w), false)
})

test('an attachment formed on the far bank cannot skip the crossing', () => {
  const w = pair(),
    l = w.lagoon!,
    p = l.passage!,
    b = lagoonPartner(w)!
  w.player.x = p.end.x - 260
  b.x = p.end.x - 50
  step(w, idle, 0.2)
  assert.ok(!l.entered && !l.crossed)
  assert.equal(l.progress, 0)
  assert.ok(toggleLink(w))
  assert.equal(w.phase, 'playing')
  assert.equal(w.adhesion, false)
})

test('both cells must arrive and disconnect alive, before optional independent play', () => {
  const w = pair()
  const b = lagoonPartner(w)!
  assert.ok(lagoonTarget(w))
  for (let frame = 0; frame < 500 && !w.lagoon!.crossed; frame++) {
    const command = lagoonPilot(w)
    assert.equal(typeof command, 'object')
    step(w, command as Input, 0.1)
  }
  assert.equal(w.lagoon!.crossed, true)
  assert.equal(w.lagoon!.progress, 1)
  assert.equal(w.phase, 'playing')
  assert.equal(w.adhesion, false)
  assert.ok(lagoonReadout(w).hint.includes('Q'))
  assert.ok(toggleLink(w))
  assert.equal(w.phase, 'won')
  assert.equal(w.adhesion, true)
  assert.ok(!w.lagoon!.linked)
  assert.equal(b.energyFlow, 0)
  assert.ok(w.player.energy > 0 && b.energy > 0)
  assert.ok(validLagoon(w))
  resumeWorld(w)
  step(w, { ...idle, y: 1 }, 1.6)
  assert.ok(w.family.includes(b))
  assert.ok(distance(w.player, b) > 230)
  assert.equal(w.adhesion, true)
})

test('if a partner dies the survivor can join another living relative', () => {
  const w = pair()
  const b = lagoonPartner(w)!
  b.energy = 0
  step(w, idle, dt)
  assert.equal(w.phase, 'playing')
  assert.equal(w.adhesion, false)
  assert.ok(!w.lagoon!.linked)
  assert.notEqual(lagoonPartner(w)!.id, b.id)
  assert.ok(validLagoon(w))
})

test('a surviving sister cannot inherit progress made by a failed crossing', () => {
  const w = pair()
  const survivor = lagoonPartner(w)!
  w.family = [survivor]
  step(w, idle, dt)
  assert.ok(w.lagoon!.entered)
  w.player.energy = 0
  step(w, idle, dt)
  assert.equal(w.player, survivor)
  assert.equal(w.lagoon!.entered, false)
  assert.equal(w.lagoon!.linked, false)
  assert.ok(validLagoon(w))
  const newSister = divide(w, 0)
  assert.equal(lagoonPartner(w), newSister)
  assert.ok(toggleLink(w))
})

test('migration is idempotent, keeps completed records and rejects damaged saves', () => {
  const w = createWorld(11)
  w.player.biomass = 100
  step(w, idle, dt)
  assert.equal(w.phase, 'trait')
  enableLagoon(w)
  assert.equal(w.phase, 'daughter')
  assert.ok(w.daughters.every((d) => d.symbiont === 1))
  const snapshot = structuredClone(w)
  enableLagoon(w)
  assert.deepEqual(w, snapshot)
  assert.ok(validLagoon(w))
  const old = createWorld(43)
  for (let i = 0; i < 2; i++) {
    old.player.biomass = 100
    step(old, idle, dt)
    chooseTrait(old, 'filter')
    chooseDaughter(old, 1)
  }
  assert.equal(old.phase, 'won')
  enableLagoon(old)
  assert.ok(old.adhesion && validLagoon(old))
  const invalid = pair()
  invalid.lagoon!.partner = 99999
  assert.ok(!validLagoon(invalid))
  const duplicate = capture()
  duplicate.player.vacuole = { prey: duplicate.prey[0], progress: 0.15 }
  assert.ok(!validLagoon(duplicate))
  const skipped = pair()
  skipped.lagoon!.crossed = true
  assert.ok(!validLagoon(skipped))
})
