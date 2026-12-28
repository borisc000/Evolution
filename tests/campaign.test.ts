import { symbiotic } from './helpers/symbiotic.ts'
import { lagoonPilot } from './helpers/lagoon.ts'
import { forage } from './helpers/forage.ts'
import { canStudy, selectTransport } from '../src/campaign/research.ts'
import { canDivide } from '../src/campaign/microbe.ts'
import { cloudPosition, goal, legs } from '../src/campaign/channel.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  newJourney,
  needsMembrane,
  selectMembrane,
  isOrigin,
  isPractice,
  nextStage,
  restartStage,
  restoreJourney,
  restoreLegacy,
  stages,
  stepEarly,
  type Early,
  type Session,
} from '../src/campaign/index.ts'
import { bonusHolder, chooseBonus, deferBonus, offerBonus } from '../src/campaign/bonus.ts'
import { wanted } from '../src/campaign/origin.ts'
import type { EarlyInput } from '../src/campaign/types.ts'
import {
  createWorld,
  distance,
  step,
  chooseDaughter,
  toggleLink,
  FIXED_DT,
  type Vec,
} from '../src/sim/index.ts'

const idle = { x: 0, y: 0, feed: false, dash: false, aim: null }

// Follow the closest visible resource, resampling the pointer at 10 Hz.
function navigate(s: Early, frame: number, choice: 1 | 2): EarlyInput {
  if (s.stage === '1C' && s.symbiosis) return symbiotic(s, choice)
  if (s.stage === '1B' && s.route && s.metabolism) return forage(s)
  if (s.stage === '0A' && s.bonds === 6) return idle
  if (s.stage === '1A' && s.cycle) {
    if (s.cycle.daughters.length === 2) return { ...idle, choice }
    if (s.fission) return idle
    if (canDivide(s)) return { ...idle, divide: true }
  }
  if (s.stage === '0B' && s.channel?.membrane) {
    const ch = s.channel
    const near = ch.travel >= legs[ch.leg].duration
    return {
      ...idle,
      aim: near ? goal(ch) : cloudPosition(ch),
      feed: true,
      dash: near && s.cooldown === 0,
    }
  }
  const p = s.player
  const targets: Vec[] = isOrigin(s)
    ? s.motes.filter((m) => m.phase === 'free' && wanted(s)[m.kind])
    : s.partner
      ? [s.partner]
      : s.stage === '1B'
        ? s.fields.filter((f) => !f.cooldown)
        : s.food
  const a = targets.reduce((a, b) => (distance(p, a) < distance(p, b) ? a : b), targets[0] ?? p)
  return {
    ...idle,
    aim: { x: a.x, y: a.y },
    feed: true,
    dash: isOrigin(s) && frame % 48 === 0,
    choice: s.stage === '1B' && !s.route ? choice : undefined,
  }
}

for (const choice of [1, 2] as const) {
  const route = choice === 1 ? 'light' : 'mineral'
  test('0A to adhesion, with a save and a retry at each stage: ' + route, () => {
    let run = newJourney()
    let reserve = 0
    for (const stage of stages) {
      assert.equal(run.game.stage, stage)
      assert.equal(nextStage(run), false)
      const retry = restoreJourney(JSON.stringify(run))!
      if (retry.game.stage === '1D') step(retry.game.world, idle, 0.1)
      else stepEarly(retry, { ...idle, choice, x: 1, feed: true }, 0.1)
      restartStage(retry)
      assert.deepEqual(retry, run)
      if (run.game.stage === '1D') break
      if (run.game.stage === '0B') assert.equal(run.game.bonds, 6)
      if (run.game.stage === '1A') assert.equal(run.game.reserve, reserve)
      if (run.game.stage === '1B') assert.equal(run.game.route, null)
      if (run.game.stage === '1C') assert.equal(run.game.route, route)
      const s = run.game
      for (let frame = 0; frame < 4800 && !s.complete; frame++) {
        if (needsMembrane(s)) assert.ok(selectMembrane(run, choice === 1 ? 'rapid' : 'retentive'))
        if (canStudy(s)) assert.ok(selectTransport(run, choice === 1 ? 'storage' : 'active'))
        stepEarly(run, navigate(s, frame, choice), 0.1)
      }
      if (s.stage === '0B') reserve = 4 * s.channel!.inside
      assert.ok(s.complete)
      run = restoreJourney(JSON.stringify(run))!
      assert.equal(nextStage(run), true)
    }
    assert.deepEqual(
      run.history.map((h) => h.stage),
      stages.slice(0, -1),
    )
    assert.equal(run.game.stage, '1D')
    const w = run.game.world
    assert.equal(w.metabolism, route)
    assert.equal(run.transport, choice === 1 ? 'storage' : 'active')
    assert.ok(run.study)
    assert.equal(run.study.metabolism?.phase, 'passed')
    assert.equal(run.study.biomass, 100)
    assert.equal(run.study.route, route)
    assert.equal(w.player.generation, 3)
    assert.equal(w.player.symbiont, choice)
    assert.equal(w.divisions, 0)
    let divisions = 0
    let linked = false
    let crossed = false
    for (let i = 0; i < 6000 && w.phase !== 'won' && w.phase !== 'lost'; i++) {
      const input = lagoonPilot(w)
      if (input === 'toggle') {
        assert.ok(toggleLink(w))
        linked ||= w.lagoon!.linked
        assert.ok(restoreJourney(JSON.stringify(run)))
      } else if (typeof input === 'number') {
        assert.equal(w.phase, 'daughter')
        assert.equal(w.daughters.length, 2)
        const sibling = w.daughters[1 - input]
        chooseDaughter(w, input)
        divisions++
        assert.equal(w.phase, 'playing')
        assert.equal(w.adhesion, false)
        assert.ok(w.family.includes(sibling))
        assert.equal(sibling.symbiont, choice)
        assert.ok(restoreJourney(JSON.stringify(run)))
      } else step(w, input, 0.1)
      crossed ||= !!w.lagoon?.crossed
    }
    assert.ok(linked && crossed, JSON.stringify([w.phase, w.time, w.divisions, w.lagoon]))
    assert.ok(divisions >= 2)
    assert.equal(w.lagoon?.linked, false)
    assert.ok(w.family.length > 0)
    assert.equal(w.phase, 'won')
    assert.equal(w.adhesion, true)
    assert.equal(w.divisions, 2)
    assert.equal(w.metabolism, route)
    assert.equal(nextStage(run), false)
    assert.equal(restoreJourney(JSON.stringify(run))!.game.stage, '1D')
  })
}

for (const reward of ['focus', 'mobility'] as const) {
  test('one ' + reward + ' per stage, with deferral, reload and no carryover', () => {
    let run = newJourney()
    for (const stage of stages.slice(0, -1)) {
      const game = run.game
      assert.equal(game.stage, stage)
      if (game.stage === '1D') throw Error('unexpected world')
      assert.equal(game.bonus, undefined)
      assert.ok(!chooseBonus(game, reward))
      assert.ok(!offerBonus(game, { ...idle, feed: true }))
      let count = 0
      for (let frame = 0; frame < 4800 && !game.complete; frame++) {
        if (needsMembrane(game))
          assert.ok(selectMembrane(run, reward === 'focus' ? 'rapid' : 'retentive'))
        const input = navigate(game, frame, reward === 'focus' ? 1 : 2)
        stepEarly(run, input, 0.1)
        assert.ok(!offerBonus(game, idle))
        if (!offerBonus(game, input)) continue
        count++
        assert.equal(bonusHolder(restoreJourney(JSON.stringify(run))!.game).bonus, 'ready')
        deferBonus(game)
        const saved = restoreJourney(JSON.stringify(run))!
        assert.equal(bonusHolder(saved.game).bonus, 'later')
        assert.ok(!offerBonus(saved.game, input))
        assert.ok(chooseBonus(game, reward))
        assert.ok(!chooseBonus(game, reward === 'focus' ? 'mobility' : 'focus'))
        assert.equal(bonusHolder(restoreJourney(JSON.stringify(run))!.game).bonus, reward)
        restartStage(saved)
        assert.equal(bonusHolder(saved.game).bonus, undefined)
      }
      assert.ok(game.complete)
      assert.equal(count, 1)
      assert.equal(game.bonus, undefined)
      assert.ok(nextStage(run))
      run = restoreJourney(JSON.stringify(run))!
    }
    assert.equal(run.game.stage, '1D')
    assert.equal(run.game.world.metabolism, reward === 'focus' ? 'light' : 'mineral')
    assert.equal(run.game.world.bonus, undefined)
  })
}

test('1D unlocks for hunting or grazing and keeps the choice only up to adhesion', () => {
  for (const grazing of [true, false]) {
    const run = newJourney(43, '1D', 'mineral')
    const game = run.game
    assert.equal(game.stage, '1D')
    const w = game.world,
      input = { ...idle, feed: true }
    w.meals = 1
    w.player.biomass = 39
    assert.equal(offerBonus(game, input), false)
    if (grazing) w.player.biomass++
    else w.meals++
    assert.equal(offerBonus(game, input), true)
    w.player.cooldown = 2
    assert.ok(chooseBonus(game, 'mobility'))
    assert.equal(w.player.cooldown, 1.4)
    assert.ok(!chooseBonus(game, 'focus'))
    for (let i = 0; i < 2; i++) {
      w.player.biomass = 100
      step(w, idle, FIXED_DT)
      chooseDaughter(w, 1)
      assert.equal(w.bonus, 'mobility')
    }
    assert.equal(w.adhesion, false)
    for (let i = 0; i < 600 && w.phase === 'playing'; i++) {
      const input = lagoonPilot(w)
      if (input === 'toggle') toggleLink(w)
      else if (typeof input !== 'number') step(w, input, 0.1)
    }
    assert.equal(w.adhesion, true)
    assert.equal(w.bonus, undefined)
    assert.equal(w.metabolism, 'mineral')
    assert.ok(!offerBonus(game, input))
  }
})

test('the two metabolic benefits are specific to their 1D habitats', () => {
  function sample(x: number, route?: 'mineral' | 'light', food = false) {
    const w = createWorld(43)
    w.player.x = x
    w.player.energy = 50
    w.metabolism = route
    w.food = food ? [{ x, y: 0, r: 8, id: 999 }] : []
    w.hunters = []
    step(w, idle, FIXED_DT)
    return w.player.energy
  }
  assert.ok(sample(0, 'light') > 50)
  assert.ok(sample(-1200, 'light') > 50)
  assert.equal(sample(1200, 'light'), sample(1200))
  assert.equal(sample(0, 'mineral', true), sample(0, undefined, true))
  const basal = sample(1200)
  const normal = sample(1200, undefined, true) - basal
  const mineral = sample(1200, 'mineral', true) - basal
  assert.ok(normal > 0 && Math.abs(mineral - 2 * normal) < 1e-8)
})

test('short frames keep commands until a fixed tick, with no repeated choice', () => {
  const run = newJourney(43, '1B')
  const cmd = { ...idle, choice: 2 as const, dash: true }
  assert.equal(stepEarly(run, cmd, FIXED_DT / 2), false)
  const resumed = restoreJourney(JSON.stringify(run))!
  assert.equal(stepEarly(resumed, cmd, FIXED_DT / 2), true)
  assert.equal(resumed.game.stage, '1B')
  assert.equal(resumed.game.route, 'mineral')
  assert.ok(resumed.game.cooldown > 1)
  restartStage(resumed)
  assert.deepEqual(resumed, newJourney(43, '1B'))
})

test('practice, campaign and the old unicellular slot are independent', () => {
  const campaign = newJourney()
  const legacy = restoreLegacy(JSON.stringify(createWorld(43)))!
  const s: Session = { active: newJourney(43, '1B'), campaign, legacy }
  assert.ok(isPractice(s))
  stepEarly(s.active, { ...idle, choice: 1 }, 0.1)
  assert.deepEqual(s.campaign, newJourney())
  assert.equal(legacy.game.stage, '1D')
  assert.deepEqual(legacy.game.world, createWorld(43))
  s.active = legacy
  assert.ok(!isPractice(s))
  s.active = campaign
  assert.ok(!isPractice(s))
  assert.equal(restoreLegacy(JSON.stringify(campaign)), null)
})

test('unsupported, truncated and invalid saves are rejected before rendering', () => {
  const run = newJourney()
  for (const raw of [
    null,
    '{',
    '{}',
    JSON.stringify({ ...run, version: 2 }),
    JSON.stringify({ ...run, remainder: 30 }),
    JSON.stringify({ ...run, game: { ...run.game, motes: null } }),
    JSON.stringify({ ...run, history: [null] }),
  ]) {
    assert.equal(restoreJourney(raw), null)
  }
})
