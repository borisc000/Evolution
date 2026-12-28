import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  aggregateSize,
  aggregates,
  createOrigin,
  enableAssembly,
  inheritanceOf,
  originReadout,
  tickOrigin,
  validAssembly,
  type Origin,
} from '../src/campaign/origin.ts'
import { streamAxis, testDuration } from '../src/campaign/assembly.ts'
import type { EarlyInput } from '../src/campaign/types.ts'

const idle: EarlyInput = { x: 0, y: 0, aim: null, feed: false, dash: false }
const feed = { ...idle, feed: true }
const restore = (s: Origin): Origin => JSON.parse(JSON.stringify(s))
const loose = (s: Origin) => s.motes.filter((p) => p.phase === 'loose').length
function start() {
  const s = createOrigin('0A', 43)
  enableAssembly(s)
  return s
}
function advance(s: Origin, ticks: number, input = idle) {
  for (let i = 0; i < ticks; i++) tickOrigin(s, input)
}
function gather(choice: 'mint' | 'balance') {
  const s = start()
  for (let frame = 0; frame < 60 * 180 && s.bonds < aggregates; frame += 6) {
    const { mint, amber } = inheritanceOf(s)
    const color = choice === 'mint' || mint < amber ? 'mint' : 'amber'
    const distance = (p: { x: number; y: number }) => Math.hypot(p.x - s.player.x, p.y - s.player.y)
    const target = s.motes
      .filter((p) => p.phase === 'free' && p.kind === color)
      .sort((a, b) => distance(a) - distance(b))[0]
    advance(s, 6, { ...feed, aim: { x: target.x, y: target.y }, dash: frame % 288 === 0 })
  }
  assert.equal(s.bonds, aggregates)
  assert.ok(!s.complete)
  assert.ok(validAssembly(s))
  return s
}

test('spontaneous reversible contacts do not produce passive progress', () => {
  const s = start()
  advance(s, 2)
  const first = s.assembly!.links.slice()
  assert.ok(first.length > 0)
  advance(s, 270)
  const later = s.assembly!.links
  assert.ok(later.length > 0)
  assert.ok(first.some((l) => !later.some((q) => q.a === l.a && q.b === l.b)))
  assert.equal(originReadout(s).progress, 0)
  assert.equal(s.motes.filter((p) => p.phase === 'free').length, s.motes.length)
})

test('inertia allows a late contact after releasing the field, then a weak chain breaks up', () => {
  const s = start()
  advance(s, 320, feed)
  const before = loose(s)
  assert.ok(before > 0 && before < aggregateSize)
  advance(s, 80)
  assert.ok(loose(s) > before)
  advance(s, 1200)
  assert.equal(loose(s), 0)
  assert.equal(s.bonds, 0)
})

test('the stream contains more molecules but strains unfinished groups faster', () => {
  const fast = start(),
    calm = start()
  const upper = fast.motes.filter((p) => Math.abs(p.y - streamAxis(p.x, 0)) < 75)
  const lower = calm.motes.filter((p) => Math.abs(p.y - 121) < 75)
  assert.ok(upper.length > lower.length)
  advance(fast, 300, { ...feed, aim: { x: 0, y: -121 } })
  advance(calm, 300, { ...feed, aim: { x: 0, y: 120 } })
  assert.ok(fast.assembly!.surge > calm.assembly!.surge)
  assert.ok(fast.assembly!.strain > calm.assembly!.strain)
  const sample = restore(fast)
  advance(fast, 80, { ...feed, dash: true })
  advance(sample, 80, feed)
  assert.ok(fast.assembly!.strain < sample.assembly!.strain)
})

test('held attraction cannot complete the reversal, even across a save and reload', () => {
  const s = gather('mint')
  assert.ok(inheritanceOf(s).mint > 36)
  assert.equal(inheritanceOf(s).segments, 6)
  advance(s, 300, feed)
  assert.ok(!s.complete)
  assert.equal(s.assembly!.test, 0)
  advance(s, 126)
  assert.ok(s.assembly!.reversal === 1 && !s.complete)
  tickOrigin(s, feed)
  assert.equal(s.assembly!.test, 0)
  advance(s, 90)
  const snapshot = restore(s)
  advance(s, testDuration * 60 - 91)
  assert.ok(!s.complete)
  tickOrigin(s, idle)
  advance(snapshot, testDuration * 60 - 90)
  assert.deepEqual(snapshot, s)
  assert.ok(s.complete)
  assert.equal(originReadout(s).progress, 1)
  for (let i = 0; i < aggregates; i++) {
    const group = s.motes.filter(
      (p) => p.phase === 'bond' && Math.floor(p.slot / aggregateSize) === i,
    )
    assert.equal(group.length, aggregateSize)
    for (const p of group) assert.ok(Math.hypot(p.x - group[0].x, p.y - group[0].y) < 23)
  }
  assert.equal(createOrigin('0B', 43, s).lipids, 6)
})

test('mixed groups carry all 48 kinds and positions to a larger initial membrane', () => {
  const s = gather('balance')
  advance(s, testDuration * 60)
  assert.ok(s.complete)
  const { mint, amber } = inheritanceOf(s)
  assert.equal(mint + amber, aggregates * aggregateSize)
  assert.ok(Math.min(mint, amber) >= 20)
  const proto = createOrigin('0B', 43, s)
  assert.deepEqual(proto.inheritance, { mint, amber, segments: 8 })
  assert.equal(proto.lipids, 8)
  assert.equal(proto.motes.filter((p) => p.phase === 'wall').length, 8)
  for (const p of s.motes.filter((p) => p.phase === 'bond')) {
    const copy = proto.motes.find((q) => q.phase === 'bond' && q.slot === p.slot)!
    assert.equal(copy.kind, p.kind)
    assert.ok(Math.abs(p.x - s.player.x - (copy.x - proto.player.x)) < 1e-9)
    assert.ok(Math.abs(p.y - s.player.y - (copy.y - proto.player.y)) < 1e-9)
  }
})

test('old saves retain previous aggregates and corrupted contact records are rejected', () => {
  const s = createOrigin('0A', 43)
  advance(s, 390, feed)
  assert.ok(s.bonds > 0 && loose(s) > 0)
  const before = s.motes.map((p) => [p.kind, p.phase, p.x, p.y])
  enableAssembly(s)
  assert.ok(validAssembly(s))
  assert.deepEqual(
    s.motes.map((p) => [p.kind, p.phase, p.x, p.y]),
    before,
  )
  const again = restore(s)
  enableAssembly(again)
  assert.deepEqual(again, s)
  again.assembly!.links.push({ a: 0, b: 999999, life: 10 })
  assert.equal(validAssembly(again), false)
})
