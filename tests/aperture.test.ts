import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createChannel } from '../src/campaign/channel.ts'
import {
  aggregates,
  aggregateSize,
  createOrigin,
  deformVesicle,
  halfGap,
  insideCount,
  openingAngle,
  reach,
  sectorWidth,
  sectors,
  tickOrigin,
  wallAt,
  type Origin,
} from '../src/campaign/origin.ts'
import type { EarlyInput } from '../src/campaign/types.ts'

const idle: EarlyInput = { x: 0, y: 0, feed: false, dash: false, aim: null }
const feed = { ...idle, feed: true }
function start() {
  const s = createOrigin('0B', 43)
  s.channel = createChannel(43)
  return s
}
function advance(s: Origin, ticks: number, input = idle) {
  for (let i = 0; i < ticks; i++) tickOrigin(s, input)
}
const restore = (s: Origin): Origin => JSON.parse(JSON.stringify(s))

test('the gap tracks keyboard and mouse direction without synthesizing material', () => {
  const s = start()
  const initial = s.lipids
  advance(s, 30, { ...idle, y: -1 })
  assert.ok(Math.abs(openingAngle(s) + Math.PI / 2) < 1e-6)
  assert.equal(s.lipids, initial)
  advance(s, 30, { ...feed, aim: { x: 175, y: s.player.y } })
  assert.ok(Math.abs(openingAngle(s)) < 0.2)
  assert.equal(s.nutrients, 0)
  assert.equal(s.complete, false)
})

test('a group leaves through the gap only, then returns on a sustained click', () => {
  const s = start()
  advance(s, 110)
  assert.equal(insideCount(s), aggregates - 1)
  const lost = s.aperture!.groups.find((g) => !g.inside)!
  const bearing = Math.atan2(lost.y, lost.x)
  assert.ok(Math.hypot(lost.x, lost.y) > wallAt(s, bearing))
  assert.ok(Math.abs(bearing - openingAngle(s)) < halfGap(s))
  for (let i = 0; i < 60 && !lost.inside; i++) {
    tickOrigin(s, { ...feed, aim: { x: s.player.x + lost.x, y: s.player.y + lost.y } })
  }
  assert.ok(lost.inside)
  assert.equal(insideCount(s), aggregates)
  assert.equal(s.motes.filter((p) => p.phase === 'bond').length, aggregates * aggregateSize)
})

test('a pulse protects the opening and leaves room for returning groups', () => {
  const s = start()
  advance(s, 50)
  const open = restore(s)
  tickOrigin(s, { ...idle, dash: true })
  advance(s, 60)
  advance(open, 61)
  assert.equal(insideCount(s), aggregates)
  assert.equal(insideCount(open), aggregates - 1)
  tickOrigin(open, { ...feed, dash: true })
  advance(open, 45, feed)
  assert.equal(insideCount(open), aggregates)
})

test('the closed side blocks entry and a group is always retained', () => {
  const s = start()
  advance(s, 110)
  const gate = s.aperture!
  const lost = gate.groups.find((g) => !g.inside)!
  // Turn the occupied arc toward the same group and push it onto the wall.
  gate.heading = Math.PI
  lost.x = wallAt(s, 0) + 9
  lost.y = 0
  lost.vx = -100
  tickOrigin(s, feed)
  assert.ok(!lost.inside)
  assert.ok(Math.hypot(lost.x, lost.y) > wallAt(s, Math.atan2(lost.y, lost.x)))
  gate.heading = 0
  advance(s, 1200)
  assert.equal(insideCount(s), 1)
  assert.equal(s.complete, false)
})

test('holding E in one place cannot finish the membrane', () => {
  const s = start()
  const startLipids = s.lipids
  const available = s.motes.filter(
    (p) => p.phase === 'free' && p.kind === 'mint' && Math.hypot(p.x, p.y) < reach(s),
  ).length
  advance(s, 3600, feed)
  assert.equal(s.lipids, startLipids + available)
  assert.ok(s.lipids > startLipids && s.lipids < sectors)
  assert.ok(insideCount(s) > 0)
  assert.equal(s.complete, false)
})

test('a captured lipid follows the closer tip and the opposite one stays put', () => {
  const s = start()
  const gap = halfGap(s)
  for (let i = 0; i < 200 && !s.aperture?.growth; i++) tickOrigin(s, feed)
  const g = s.aperture!.growth!
  assert.ok(g)
  const otherTip = openingAngle(s) - g.side * halfGap(s)
  assert.ok(Math.abs(otherTip + g.side * gap) < 1e-9)
  assert.ok(halfGap(s) < gap)
  const resumed = restore(s)
  advance(s, 26)
  advance(resumed, 26)
  assert.deepEqual(s, resumed)
  assert.equal(s.aperture!.growth, undefined)
  assert.ok(Math.abs(gap - halfGap(s) - sectorWidth / 2) < 1e-10)
  assert.ok(Math.abs(openingAngle(s) - g.side * halfGap(s) - otherTip) < 1e-9)
})

test('the twentieth lipid seals the membrane without completing the stage', () => {
  const s = start()
  for (let i = 0; i < 1800 && s.lipids < sectors; i++) {
    const distance = (p: { x: number; y: number }) => Math.hypot(p.x - s.player.x, p.y - s.player.y)
    const target = s.motes
      .filter((p) => p.phase === 'free' && p.kind === 'mint')
      .sort((a, b) => distance(a) - distance(b))[0]
    tickOrigin(s, { ...feed, aim: { x: target.x, y: target.y } })
  }
  assert.equal(s.lipids, sectors)
  assert.equal(s.motes.filter((p) => p.phase === 'wall').length, sectors)
  assert.equal(halfGap(s), 0)
  assert.equal(s.nutrients, 0)
  assert.equal(s.complete, false)
  assert.equal(s.channel!.membrane, undefined)
  const inside = insideCount(s)
  assert.ok(inside > 0)
  const before = restore(s)
  for (let i = 0; i < 180; i++) deformVesicle(s)
  assert.equal(insideCount(s), inside)
  assert.equal(s.time, before.time)
  assert.deepEqual(s.player, before.player)
  assert.deepEqual(s.channel, before.channel)
  assert.deepEqual(
    s.motes.filter((p) => p.phase === 'free'),
    before.motes.filter((p) => p.phase === 'free'),
  )
  for (const g of s.aperture!.groups)
    if (g.inside) {
      assert.ok(Math.hypot(g.x, g.y) < wallAt(s, Math.atan2(g.y, g.x)))
    }
})
