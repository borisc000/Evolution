import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  aggregates,
  aggregateSize,
  cargo,
  createOrigin,
  originFocus,
  originReadout,
  partsPerColor,
  pulseCooldown,
  retention,
  sectors,
  tickOrigin,
  wanted,
  type Origin,
} from '../src/campaign/origin.ts'
import type { EarlyInput } from '../src/campaign/types.ts'
import type { Vec } from '../src/sim/world.ts'

const idle: EarlyInput = { x: 0, y: 0, aim: null, feed: false, dash: false }
const feed = { ...idle, feed: true }
const restore = (s: Origin): Origin => JSON.parse(JSON.stringify(s))

function advance(s: Origin, ticks: number, input: EarlyInput) {
  for (let i = 0; i < ticks; ++i) tickOrigin(s, input)
}

// Simulate a player moving through the visible shoals with WASD or
// following individual particles with the mouse button held down.
function finish(s: Origin, pointer: boolean) {
  const path = [
    [-200, 145],
    [-311, 67],
    [-252, -155],
    [-50, -127],
    [165, -154],
    [295, -29],
    [213, 140],
    [23, 157],
  ]
  let waypoint = 0
  const initial = s.motes.map((p) => [p.id, p.kind])
  for (let frame = 0; frame < 60 * 70 && !s.complete; ++frame) {
    const { x, y } = originFocus(s)
    let aim: Vec | null = null
    if (pointer) {
      aim = { x, y }
      const need = wanted(s)
      let best = Infinity
      for (const p of s.motes) {
        if (p.phase !== 'free' || !need[p.kind]) continue
        const d = Math.hypot(x - p.x, y - p.y)
        if (d < best) {
          best = d
          aim = { x: p.x, y: p.y }
        }
      }
    }
    const [gx, gy] = path[waypoint]
    if (Math.hypot(gx - x, gy - y) < 32) waypoint = (waypoint + 1) % path.length
    const key = (d: number) => (!pointer && Math.abs(d) > 18 ? Math.sign(d) : 0)
    tickOrigin(s, {
      ...feed,
      aim,
      x: key(gx - x),
      y: key(gy - y),
      dash: !pointer && frame % 291 === 0,
    })
    const info = originReadout(s)
    assert.ok(info.progress >= 0 && info.progress <= 1)
    assert.ok(info.meters.every((m) => m.value >= 0 && m.value <= m.max))
    assert.ok(s.wall.every((n) => n.r > 30 && n.r < 100))
  }
  assert.equal(s.complete, true)
  assert.equal(originReadout(s).progress, 1)
  assert.ok(s.time >= 28 && s.time <= 60, s.stage + ' duration ' + s.time)
  assert.deepEqual(
    s.motes.map((p) => [p.id, p.kind]),
    initial,
  )
  const saved = restore(s)
  tickOrigin(s, { ...feed, x: -1, dash: true })
  assert.deepEqual(s, saved)
}

for (const pointer of [false, true]) {
  test('0A and 0B can be completed using ' + (pointer ? 'the pointer' : 'the keyboard'), () => {
    const start = createOrigin('0A', 43)
    finish(start, pointer)
    assert.equal(start.bonds, aggregates)
    const products = start.motes.filter((p) => p.phase === 'bond')
    assert.equal(products.length, aggregateSize * aggregates)
    for (let i = 0; i < aggregates; i++) {
      const group = products.filter((p) => Math.floor(p.slot / aggregateSize) === i)
      assert.equal(group.filter((p) => p.kind === 'mint').length, partsPerColor)
      assert.equal(group.filter((p) => p.kind === 'amber').length, partsPerColor)
    }
    const proto = createOrigin('0B', 52, start)
    for (const p of products) {
      const carried = proto.motes.find((q) => q.phase === 'bond' && q.slot === p.slot)!
      assert.equal(carried.kind, p.kind)
      assert.ok(Math.abs(carried.x - proto.player.x - (p.x - start.player.x)) < 1e-9)
      assert.ok(Math.abs(carried.y - proto.player.y - (p.y - start.player.y)) < 1e-9)
    }
    finish(proto, pointer)
    assert.equal(proto.motes.filter((p) => p.phase === 'wall').length, sectors)
    assert.equal(proto.motes.filter((p) => p.phase === 'store').length, cargo)
    assert.ok(proto.held >= retention)
  })
}

test('idle particles drift without progress and seeded play survives a JSON round trip', () => {
  for (const stage of ['0A', '0B'] as const) {
    const s = createOrigin(stage, 7)
    const t = createOrigin(stage, 7)
    advance(s, 480, idle)
    advance(t, 480, idle)
    assert.equal(originReadout(s).progress, 0)
    assert.deepEqual(t, s)
    advance(t, 173, feed)
    const saved = restore(t)
    const move = { ...feed, aim: { x: 156, y: -130 }, dash: true }
    advance(saved, 327, move)
    advance(t, 327, move)
    assert.deepEqual(t, saved)
  }
})

test('unfinished aggregates need active stabilization even with all the particles present', () => {
  const s = createOrigin('0A', 41)
  for (let i = 0; i < 600 && !s.held; ++i) tickOrigin(s, feed)
  assert.ok(s.held > 0)
  const held = s.held
  advance(s, 200, idle)
  assert.equal(s.held, held)
  assert.equal(s.bonds, 0)
  advance(s, 100, feed)
  assert.equal(s.bonds, 1)
})

test('an open vesicle loses stored nutrients unless a pulse is protecting it', () => {
  const s = createOrigin('0B', 41)
  for (let i = 0; i < 600 && s.leak < 2.3; i++) tickOrigin(s, feed)
  assert.ok(s.leak >= 2.3 && s.lipids < sectors && s.nutrients > 0)
  const unprotected = restore(s)
  const stored = s.nutrients
  tickOrigin(s, { ...idle, dash: true })
  assert.equal(s.cooldown, pulseCooldown)
  advance(s, 60, idle)
  advance(unprotected, 61, idle)
  assert.equal(s.nutrients, stored)
  assert.equal(unprotected.nutrients, stored - 1)
  assert.ok(s.leak > unprotected.leak)
  tickOrigin(s, { ...idle, dash: true })
  assert.ok(s.cooldown < pulseCooldown - 1)
  advance(s, 100, idle)
  assert.equal(s.nutrients, stored - 1)
})
