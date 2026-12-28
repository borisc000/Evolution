import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createMicrobe,
  daughterCenters,
  microbeReadout,
  tickMicrobe,
  type Microbe,
} from '../src/campaign/microbe.ts'
import {
  canSplit,
  enableSymbiosis,
  hostCapacity,
  nucleusCenters,
  oxygenAt,
  splitCarbon,
  splitEnergy,
  symbioticHit,
  validSymbiosis,
} from '../src/campaign/symbiosis.ts'
import type { EarlyInput, Route } from '../src/campaign/types.ts'
import { FIXED_DT as dt, type Vec } from '../src/sim/world.ts'
import { symbiotic } from './helpers/symbiotic.ts'

const idle: EarlyInput = { x: 0, y: 0, aim: null, feed: false, dash: false }
const feed = { ...idle, feed: true }
const divide = { ...idle, divide: true }
const restore = (s: Microbe): Microbe => JSON.parse(JSON.stringify(s))
const distance = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y)
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b)

function start(route: Route = 'light') {
  const s = createMicrobe('1C', 43, route)
  enableSymbiosis(s)
  return s
}

function command(s: Microbe, keys = false) {
  const input = symbiotic(s)
  const key = (d: number) => (Math.abs(d) > 18 ? Math.sign(d) : 0)
  if (keys && input.aim) {
    input.x = key(input.aim.x - s.player.x)
    input.y = key(input.aim.y - s.player.y)
    input.aim = null
  }
  return input
}

function frame(s: Microbe, input: EarlyInput) {
  tickMicrobe(s, input)
  const held = { ...input, choice: undefined, dash: false, divide: false }
  for (let i = 1; i < 6; i++) tickMicrobe(s, held)
}

test('proximity alone never links the partner; keeping all carbon cannot finish the envelope', () => {
  const s = start()
  const z = s.symbiosis!
  for (let i = 0; i < 300; ++i) {
    const { x, y } = s.partner!
    frame(s, { ...feed, aim: { x, y } })
  }
  assert.ok(!z.linked)
  assert.equal(s.bond, 0)
  assert.equal(z.transfer, 0)
  for (let i = 0; i < 600; ++i) frame(s, { ...symbiotic(s), choice: 1 })
  assert.equal(s.nucleus, 0.5)
  assert.equal(z.dna, 0)
  assert.match(microbeReadout(s).hint, /2/)
  tickMicrobe(s, divide)
  assert.equal(s.fission, 0)
})

test('the partner stores transfers in poor water and repays energy only in oxygen', () => {
  const s = start()
  const z = s.symbiosis!
  s.energy = 70
  s.reserve = 3
  Object.assign(s.player, { x: -306, y: 162, angle: 0 })
  Object.assign(s.partner!, { x: -306, y: 234 })
  tickMicrobe(s, { ...feed, choice: 2 })
  assert.ok(z.linked && z.transfer > 0)
  near(z.fuel, z.transfer * dt)
  near(s.reserve, 3 + (z.intake - z.transfer) * dt)
  assert.equal(z.oxygen, 0)
  assert.equal(z.respiration, 0)
  assert.equal(z.returnRate, 0)
  assert.equal(s.bond, 0)

  // Put the partner, not just the host, at the centre of the oxygen patch.
  const field = s.fields[0]
  Object.assign(s.player, { x: field.x, y: field.y - 71 })
  Object.assign(s.partner!, { x: field.x, y: field.y })
  const fuel = z.fuel,
    energy = s.energy
  tickMicrobe(s, feed)
  near(z.oxygen, oxygenAt(s, s.partner!))
  assert.ok(z.respiration > 0 && z.returnRate > 0 && s.bond > 0)
  near(z.fuel, fuel + (z.transfer - z.respiration) * dt)
  near(s.energy, energy + (z.returnRate - 0.58) * dt)
  const progress = s.bond
  tickMicrobe(s, { ...idle, choice: 1 })
  assert.equal(z.transfer, 0)
  assert.ok(z.returnRate > 0)
  assert.equal(s.bond, progress)
  assert.equal(z.mode, 'keep')
  tickMicrobe(s, { ...feed, choice: 2 })
  assert.ok(s.bond > progress)
})

test('focus benefits active organization and integration, while mobility shortens dash cooldown', () => {
  const a = start('mineral'),
    b = restore(a)
  b.bonus = 'focus'
  tickMicrobe(a, feed)
  tickMicrobe(b, feed)
  assert.ok(a.nucleus > 0)
  near(b.nucleus, 1.25 * a.nucleus)
  for (const s of [a, b]) {
    s.reserve = 2
    Object.assign(s.player, { x: -146, y: -45, angle: 0 })
    Object.assign(s.partner!, { x: -146, y: 26 })
    tickMicrobe(s, { ...feed, choice: 2 })
  }
  assert.ok(a.bond > 0)
  near(b.bond, 1.25 * a.bond)
  const previous = [a.bond, b.bond]
  b.bonus = 'mobility'
  for (const s of [a, b]) tickMicrobe(s, { ...idle, dash: true, x: 1 })
  near(b.cooldown, a.cooldown * 0.7)
  assert.deepEqual([a.bond, b.bond], previous)
})

for (const route of ['light', 'mineral'] as const) {
  const keys = route === 'mineral'
  test(
    '1C to two viable daughters by ' + (keys ? 'keyboard' : 'pointer') + ' with a mid-copy save',
    () => {
      const s = start(route)
      const z = s.symbiosis!
      let replay: Microbe | undefined
      let progress = 0
      let observedHalf = false,
        earlyAttempt = false,
        carbon = 0
      const initialId = s.nextId
      for (let i = 0; i < 3600 && !canSplit(s); ++i) {
        if (s.nucleus === 0.5 && s.bond < 0.5) observedHalf = true
        if (z.dna === 1 && !earlyAttempt) {
          tickMicrobe(s, divide)
          assert.equal(s.fission, 0)
          earlyAttempt = true
        }
        if (z.replication > 0.3 && !replay) replay = restore(s)
        const input = command(s, keys)
        for (let j = 0; j < 6; j++) {
          const sampled = j ? { ...input, choice: undefined } : input
          const stored = z.fuel
          tickMicrobe(s, sampled)
          if (replay) tickMicrobe(replay, sampled)
          carbon += z.intake * dt
          near(z.fuel, stored + (z.transfer - z.respiration) * dt)
          if (!z.oxygen) assert.equal(z.returnRate, 0)
          assert.ok(s.reserve >= 0 && s.reserve <= hostCapacity)
          if (z.linked) assert.ok(distance(s.partner!, s.player) <= s.player.r + 36)
          if (z.dna || z.replication) assert.ok(s.nucleus === 1 && s.bond === 1)
        }
        const readout = microbeReadout(s)
        assert.ok(readout.progress >= progress && readout.progress < 1)
        progress = readout.progress
        assert.ok(validSymbiosis(s))
      }
      assert.ok(observedHalf && earlyAttempt && replay && canSplit(s))
      assert.deepEqual(s, replay)
      near(carbon, s.nextId - initialId + s.food.reduce((sum, f) => sum + 1 - f.remaining, 0))
      assert.equal(z.replication, 1)
      assert.equal(z.dna, 1)
      assert.ok(z.copy && distance(s.partner!, z.copy) > s.partner!.r + z.copy.r)
      assert.ok(!canSplit({ ...s, energy: splitEnergy - 0.01 }))
      assert.ok(!canSplit({ ...s, reserve: splitCarbon - 0.01 }))
      frame(s, idle)
      assert.equal(s.fission, 0)
      frame(s, divide)
      assert.ok(s.fission > 0 && s.fission < 1)
      for (let i = 0; i < 130 && !z.daughters.length; i++)
        frame(s, { ...feed, aim: { x: 0, y: 0 } })
      assert.ok(!s.complete)
      assert.equal(s.fission, 1)
      assert.ok(s.time >= 240 && s.time <= 360, 'time ' + s.time)
      assert.ok(validSymbiosis(s))
      const daughters = z.daughters
      assert.deepEqual(
        daughters.map((d) => d.symbiont),
        ['original', 'copy'],
      )
      near(daughters[0].reserve + daughters[1].reserve, s.reserve)
      near(daughters[0].energy + daughters[1].energy, s.energy)
      const nuclei = nucleusCenters(s)
      for (const [i, d] of daughters.entries()) {
        assert.equal(d.dna, 1)
        near(distance(daughterCenters(s)[i], d), 0)
        assert.ok(distance(nuclei[i], d) < d.r)
        const partner = i ? z.copy : s.partner!
        assert.ok(distance(partner, d) + partner.r < d.r)
        assert.equal(symbioticHit(s, d), i + 1)
      }
      assert.equal(symbioticHit(s, s.player), undefined)
      const frozen = restore(s)
      tickMicrobe(s, { ...feed, aim: daughters[0] })
      assert.deepEqual(s, frozen)
      tickMicrobe(s, idle)
      for (const choice of [1, 2] as const) {
        const branch = restore(s)
        tickMicrobe(branch, keys ? { ...idle, choice } : { ...feed, aim: daughters[choice - 1] })
        assert.ok(branch.complete && validSymbiosis(branch))
        assert.equal(branch.symbiosis!.selected, choice)
        assert.equal(microbeReadout(branch).progress, 1)
        const saved = restore(branch)
        tickMicrobe(branch, { ...feed, x: 1, choice: choice === 1 ? 2 : 1 })
        assert.deepEqual(branch, saved)
      }
    },
  )
}

test('migration preserves the old partner and progress, even with no remaining precursors', () => {
  const s = createMicrobe('1C', 20, 'light')
  s.nucleus = 1
  s.bond = 0.72
  s.food = []
  s.energy = s.reserve = 0
  const partner = (s.partner = { x: 60, y: 10, vx: 0, vy: 0, r: 17, angle: 1 })
  enableSymbiosis(s)
  assert.equal(s.partner, partner)
  assert.ok(s.food.length > 0 && s.symbiosis!.linked)
  assert.equal(s.bond, 0.72)
  assert.equal(s.nucleus, 1)
  assert.ok(validSymbiosis(s))
  const saved = restore(s)
  enableSymbiosis(s)
  assert.deepEqual(s, saved)
  for (let frameNo = 0; frameNo < 3000 && !s.complete; frameNo++) frame(s, symbiotic(s, 2))
  assert.ok(s.complete)
  assert.equal(s.symbiosis!.selected, 2)
  const invalid = restore(s)
  invalid.symbiosis!.daughters[1].symbiont = 'original'
  assert.ok(!validSymbiosis(invalid))
  const missing = restore(s)
  missing.symbiosis!.copy = null
  assert.ok(!validSymbiosis(missing))
  const completed = createMicrobe('1C', 20, 'light')
  completed.complete = true
  enableSymbiosis(completed)
  assert.equal(completed.symbiosis, undefined)
})
