import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  newJourney,
  restoreJourney,
  restartStage,
  stepEarly,
  nextStage,
} from '../src/campaign/index.ts'
import {
  canStudy,
  canModelTransport,
  selectTransport,
  findings,
  currentBalance,
} from '../src/campaign/research.ts'
import { createMicrobe } from '../src/campaign/microbe.ts'
import { FIXED_DT } from '../src/sim/world.ts'

const feed = { x: 0, y: 0, dash: false, aim: null, feed: true }
test('a depleted cloud unlocks a heritable trait independently of reversible allocation and temporary bonuses', () => {
  const run = newJourney(91, '1A')
  const s = run.game
  assert.ok(s.stage === '1A' && s.cycle)
  assert.ok(!selectTransport(run, 'storage'))
  s.food[0].remaining = 0.01
  stepEarly(run, feed, 0.1)
  assert.ok(canStudy(s))
  assert.ok(selectTransport(run, 'storage'))
  assert.equal(selectTransport(run, 'active'), false)
  stepEarly(run, { ...feed, choice: 1 }, 0.1)
  assert.equal(s.strategy, 'storage')
  assert.equal(s.cycle.mode, 'growth')
  assert.ok(!s.bonus)
  const saved = restoreJourney(JSON.stringify(run))!
  assert.equal(findings(saved).strategy, 'storage')
  s.biomass = 100
  s.cycle.dna = s.cycle.segregation = 1
  s.reserve = 4
  s.energy = 80
  stepEarly(run, { ...feed, divide: true }, 20)
  assert.equal(s.cycle.daughters.length, 2)
  stepEarly(run, { ...feed, choice: 1 }, FIXED_DT)
  assert.ok(nextStage(run))
  assert.ok(!canModelTransport(run))
  assert.ok(!selectTransport(run, 'active'))
  const child = run.game
  assert.ok(child.stage === '1B')
  assert.equal(child.metabolism?.strategy, 'storage')
  assert.equal(child.reserve, s.cycle.daughters[0].reserve)
  stepEarly(run, { ...feed, choice: 2 }, 0.1)
  assert.equal(findings(run).route, 'mineral')
  restartStage(run)
  assert.equal(findings(run).route, null)
  assert.equal(findings(run).strategy, 'storage')
  assert.ok(!selectTransport(run, 'active'))
})

test('1B practice allows alternative strategies until the energy source is chosen', () => {
  const run = newJourney(43, '1B')
  assert.ok(canModelTransport(run))
  assert.equal(currentBalance(run), undefined)
  assert.ok(selectTransport(run, 'active'))
  stepEarly(run, { ...feed, choice: 1 }, 0.1)
  assert.ok(!selectTransport(run, 'storage'))
  const record = currentBalance(run)
  assert.ok(record?.metabolism?.observation)
  assert.equal(record.metabolism.observation.reserve, 0)
  assert.equal(findings(run).limited, true)
  const save = restoreJourney(JSON.stringify(run))!
  assert.deepEqual(currentBalance(save), record)
  assert.equal(findings(save).strategy, 'active')
  assert.ok(!restoreJourney(JSON.stringify({ ...save, transport: 'storage' })))
  assert.ok(!restoreJourney(JSON.stringify({ ...save, study: record })))
})

test('0.55 journeys retain progress on migration and completed 1B can still advance', () => {
  const old = newJourney(19, '1B')
  const g = createMicrobe('1B', 19, 'light')
  Object.assign(g, { time: 17, biomass: 42, energy: 36, reserve: 1.6 })
  old.game = g
  old.entry = createMicrobe('1B', 19, null)
  const upgraded = restoreJourney(JSON.stringify(old))!
  const state = upgraded.game
  assert.ok(state.stage === '1B' && state.metabolism)
  assert.equal(state.biomass, 42)
  assert.equal(state.energy, 36)
  assert.equal(state.reserve, 1.6)
  assert.equal(state.time, 17)
  assert.equal(state.route, 'light')
  assert.ok(state.food.length)
  restartStage(upgraded)
  assert.ok(canModelTransport(upgraded))
  g.complete = true
  g.biomass = 100
  const done = restoreJourney(JSON.stringify(old))!
  assert.ok(nextStage(done))
  assert.equal(done.game.stage, '1C')
  assert.ok(!currentBalance(done))
})

test('the membrane observation is backed by flow readings of both signs', () => {
  const run = newJourney(43, '0B')
  const s = run.game
  assert.ok(s.stage === '0B' && s.channel)
  const sample = { t: 0, inside: 0, outside: 1, inflow: 1, outflow: 0 }
  s.channel.samples.push(sample)
  assert.equal(findings(run).reversal, false)
  s.channel.samples.push({ ...sample, t: 1, inflow: 0, outflow: 1 })
  assert.equal(findings(run).reversal, true)
})
