import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createOrigin,
  originReadout,
  pulseCooldown,
  pulseDuration,
  reach,
  tickOrigin,
  type Origin,
} from '../src/campaign/origin.ts'
import type { EarlyInput } from '../src/campaign/types.ts'

const idle: EarlyInput = { x: 0, y: 0, feed: false, aim: null, dash: false }
const feed = { ...idle, feed: true }
const click = { ...feed, aim: { x: 0, y: 0 } }
const pulse = { ...idle, dash: true }

function advance(s: Origin, ticks: number, input: EarlyInput = idle) {
  for (let i = 0; i < ticks; i++) tickOrigin(s, input)
}

test('0A focus attracts motes in the extra 25% of the field only while feeding', () => {
  const base = createOrigin('0A', 43)
  const focused = createOrigin('0A', 43)
  focused.bonus = 'focus'
  assert.equal(reach(focused), reach(base))
  const p = focused.motes.find((m) => {
    const d = Math.hypot(m.x, m.y)
    return d > reach(base) && d < reach(base) * 1.25
  })!
  const other = base.motes[p.id]
  tickOrigin(base, feed)
  tickOrigin(focused, feed)
  assert.equal(reach(focused), reach(base) * 1.25)
  assert.ok(Math.hypot(p.x, p.y) < Math.hypot(other.x, other.y))
  tickOrigin(base, { ...click, dash: true })
  tickOrigin(focused, { ...click, dash: true })
  assert.equal(reach(focused), reach(base) * 1.25)
  tickOrigin(base, idle)
  tickOrigin(focused, idle)
  assert.equal(reach(focused), reach(base))
})

test('0B focus shortens the actual interval between two intakes by 30% within one tick', () => {
  const base = createOrigin('0B', 43)
  const focused = createOrigin('0B', 43)
  focused.bonus = 'focus'
  for (const s of [base, focused]) {
    for (let i = 0; i < 60 && !s.intake; i++) tickOrigin(s, click)
  }
  assert.ok(base.intake > 0)
  assert.equal(base.time, focused.time)
  assert.equal(reach(base), reach(focused))
  assert.equal(focused.intake, base.intake * 0.7)
  const initial = base.lipids + base.nutrients
  const fastTicks = Math.ceil(focused.intake * 60)
  advance(focused, fastTicks - 1, feed)
  assert.equal(focused.lipids + focused.nutrients, initial)
  tickOrigin(focused, feed)
  advance(base, fastTicks, feed)
  assert.equal(focused.lipids + focused.nutrients, initial + 1)
  assert.equal(base.lipids + base.nutrients, initial)
})

test('mobility doubles each pulse without changing the cooldown or range', () => {
  for (const stage of ['0A', '0B'] as const) {
    const base = createOrigin(stage, 43)
    const boosted = createOrigin(stage, 43)
    boosted.bonus = 'mobility'
    tickOrigin(base, pulse)
    tickOrigin(boosted, pulse)
    assert.equal(boosted.pulse, pulseDuration * 2)
    assert.equal(reach(boosted), reach(base))
    assert.equal(boosted.cooldown, pulseCooldown)
    assert.deepEqual(boosted.wall, base.wall)
    const frames = Math.round(pulseDuration * 60)
    advance(base, frames)
    advance(boosted, frames)
    assert.equal(base.pulse, 0)
    assert.ok(boosted.pulse > 0)
    advance(boosted, frames - 1)
    assert.ok(boosted.pulse > 0)
    tickOrigin(boosted, pulse)
    assert.equal(boosted.pulse, 0)
    assert.ok(boosted.cooldown > 0)
  }
})

test('0B mobility keeps a leaky membrane sealed for the additional pulse time', () => {
  const base = createOrigin('0B', 41)
  for (let i = 0; i < 600 && base.leak < 2.3; i++) tickOrigin(base, feed)
  assert.ok(base.nutrients > 0 && base.leak >= 2.3)
  const stored = base.nutrients
  const boosted: Origin = JSON.parse(JSON.stringify(base))
  boosted.bonus = 'mobility'
  for (const s of [base, boosted]) {
    tickOrigin(s, pulse)
    advance(s, 135)
  }
  assert.equal(base.nutrients, stored - 1)
  assert.equal(boosted.nutrients, stored)
  advance(boosted, 95)
  assert.equal(boosted.nutrients, stored - 1)
})

test('neither bonus creates passive progress or carries over to the next stage', () => {
  for (const bonus of ['focus', 'mobility'] as const) {
    const start = createOrigin('0A', 43)
    start.bonus = bonus
    const proto = createOrigin('0B', 43, start)
    assert.equal(proto.bonus, undefined)
    proto.bonus = bonus
    for (const s of [start, proto]) {
      tickOrigin(s, pulse)
      advance(s, 300)
      assert.equal(originReadout(s).progress, 0)
      assert.equal(s.complete, false)
      assert.equal(s.intake, 0)
    }
  }
})
