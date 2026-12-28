import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cloudPosition, driftDuration, goal, legs } from '../src/campaign/channel.ts'
import {
  needsMembrane,
  newJourney,
  nextStage,
  restartStage,
  restoreJourney,
  retryComparison,
  selectMembrane,
  stepEarly,
  type Journey,
} from '../src/campaign/index.ts'
import { insideCount, sectors } from '../src/campaign/origin.ts'

const feed = { x: 0, y: 0, aim: null, feed: true, dash: false }

function vesicle(run: Journey) {
  const s = run.game
  assert.equal(s.stage, '0B')
  return s
}

function reload(run: Journey) {
  const restored = restoreJourney(JSON.stringify(run))
  assert.ok(restored)
  return restored
}

// v0.3 saved the wall and stored nutrients as individual particles. Keep
// the stage entry, too, because restarting a migrated save must still work.
function oldSave(lipids: number, nutrients: number, complete = false) {
  const run = newJourney(47, '0B')
  const s = vesicle(run)
  delete s.channel
  delete s.aperture
  run.history.push({ stage: '0A', seconds: 31 })
  run.entry = structuredClone(s)
  for (const m of s.motes) {
    if (m.phase !== 'free') continue
    if (m.kind === 'mint' && s.lipids < lipids) {
      m.phase = 'wall'
      m.slot = s.lipids++
    } else if (m.kind === 'amber' && s.nutrients < nutrients) {
      m.phase = 'store'
      m.slot = s.nutrients++
    }
  }
  s.time = 29
  s.complete = complete
  s.held = complete ? 3 : 0
  return run
}

test('an unfinished v0.3 wall and its restart both migrate to the new 0B', () => {
  const run = reload(oldSave(13, 4))
  const s = vesicle(run)
  assert.equal(s.channel?.seed, run.seed)
  assert.equal(s.time, 29)
  assert.equal(s.lipids, 13)
  assert.equal(s.nutrients, 4)
  assert.equal(needsMembrane(s), false)
  assert.equal(selectMembrane(run, 'rapid'), false)
  stepEarly(run, feed, 0.1)
  assert.ok(s.time > 29)
  restartStage(run)
  const start = vesicle(run)
  assert.equal(start.channel?.seed, run.seed)
  assert.equal(start.time, 0)
  assert.equal(start.lipids, 6)
  assert.equal(start.nutrients, 0)
  assert.deepEqual(run.history, [{ stage: '0A', seconds: 31 }])
})

test('a sealed v0.3 wall goes straight to the choice and credits stored nutrients', () => {
  function begin(nutrients: number) {
    const run = reload(oldSave(sectors, nutrients))
    assert.ok(needsMembrane(run.game))
    assert.equal(nextStage(run), false)
    assert.ok(selectMembrane(run, 'rapid'))
    const s = vesicle(run)
    assert.equal(s.channel?.membrane, 'rapid')
    assert.equal(s.channel.time, 0)
    assert.equal(s.channel.leg, 0)
    return s.channel.inside
  }
  assert.ok(begin(7) > begin(0))
})

test('a finished v0.3 save advances without replay and keeps its original reserve', () => {
  const run = reload(oldSave(sectors, 10, true))
  assert.equal(vesicle(run).channel, undefined)
  assert.equal(needsMembrane(run.game), false)
  assert.equal(retryComparison(run), false)
  assert.ok(nextStage(run))
  const game = run.game
  assert.equal(game.stage, '1A')
  assert.equal(game.reserve, 2)
  assert.deepEqual(run.history.at(-1), { stage: '0B', seconds: 29 })
})

test('an active crossing needs its checkpoint, valid leg and readable samples', () => {
  const run = reload(oldSave(sectors, 3))
  assert.ok(selectMembrane(run, 'retentive'))
  const ch = vesicle(run).channel!
  assert.equal(restoreJourney(JSON.stringify({ ...run, crossing: undefined })), null)
  ch.leg = legs.length
  assert.equal(restoreJourney(JSON.stringify(run)), null)
  ch.leg = 0
  ch.samples[0].inflow = NaN
  assert.equal(restoreJourney(JSON.stringify(run)), null)
})

// Use the same pointer controls on both attempts. Aim at the moving
// plume, then swim across the dilute stretch to each landing circle.
function cross(run: Journey, stopAtLeg: number = legs.length) {
  const s = vesicle(run)
  const ch = s.channel!
  const visited = new Set<number>()
  const budget = legs.reduce((sum, leg) => sum + leg.duration + 15, 0) * 10
  for (let frame = 0; frame < budget && !s.complete && ch.leg < stopAtLeg; ++frame) {
    visited.add(ch.leg)
    const aim = ch.travel < driftDuration(ch) ? cloudPosition(ch) : goal(ch)
    stepEarly(run, { ...feed, aim }, 0.1)
  }
  if (stopAtLeg < legs.length) assert.equal(ch.leg, stopAtLeg)
  else assert.ok(s.complete)
  return [...visited]
}

test('repeat the same crossing with the other membrane and carry the last reserve into 1A', () => {
  const run = newJourney(43, '0B')
  const s = vesicle(run)
  for (let frame = 0; frame < 600 && !needsMembrane(s); frame++) {
    const distance = (p: typeof s.player) => Math.hypot(s.player.x - p.x, s.player.y - p.y)
    const target = s.motes
      .filter((m) => m.phase === 'free' && m.kind === 'mint')
      .reduce((a, b) => (distance(a) < distance(b) ? a : b))
    const aim = { x: target.x, y: target.y }
    stepEarly(run, { ...feed, aim, dash: frame % 48 === 0 }, 0.1)
  }
  assert.ok(needsMembrane(s))
  const closed = structuredClone(s)
  stepEarly(run, feed, 1)
  assert.deepEqual(s, closed)
  assert.ok(selectMembrane(run, 'rapid'))
  assert.equal(selectMembrane(run, 'retentive'), false)
  assert.equal(retryComparison(run), false)
  assert.deepEqual(cross(run), [0, 1, 2])
  const first = s.channel!
  assert.deepEqual(run.crossing, closed)
  assert.equal(first.samples[0].t, 0)
  assert.equal(first.samples.at(-1)?.inside, first.inside)
  assert.equal(first.samples.at(-1)?.t, first.time)

  const repeat = reload(run)
  assert.ok(retryComparison(repeat))
  assert.deepEqual(repeat.previous, {
    membrane: 'rapid',
    seed: first.seed,
    seconds: first.time,
    final: first.inside,
    insideCount: insideCount(s),
    samples: first.samples,
  })
  assert.deepEqual(repeat.crossing, closed)
  assert.equal(vesicle(repeat).time, closed.time)
  const second = vesicle(repeat).channel!
  assert.equal(second.membrane, 'retentive')
  assert.equal(second.seed, first.seed)
  assert.deepEqual(
    second.samples.map((p) => p.inside),
    [first.samples[0].inside],
  )
  assert.deepEqual(cross(repeat, 1), [0])
  const resumed = reload(repeat)
  assert.deepEqual(cross(resumed), [1, 2])
  cross(repeat)
  assert.deepEqual(resumed, repeat)
  assert.deepEqual(resumed.previous?.samples, first.samples)
  assert.ok(second.time > first.time)
  assert.ok(second.inside > first.inside)
  assert.ok(second.inside >= legs.at(-1)!.minimum)

  const again = reload(resumed)
  assert.ok(retryComparison(again))
  assert.equal(vesicle(again).channel?.membrane, 'rapid')
  assert.equal(again.previous?.membrane, 'retentive')
  assert.deepEqual(again.previous?.samples, second.samples)
  restartStage(again)
  assert.deepEqual(again, newJourney(run.seed, '0B'))

  assert.ok(nextStage(resumed))
  const cell = resumed.game
  assert.equal(cell.stage, '1A')
  assert.equal(cell.reserve, 4 * second.inside)
  assert.equal(resumed.previous, undefined)
  assert.equal(resumed.crossing, undefined)
  assert.deepEqual(resumed.history, [{ stage: '0B', seconds: vesicle(repeat).time }])
  assert.equal(retryComparison(resumed), false)
  const restarted = reload(resumed)
  stepEarly(restarted, feed, 0.5)
  restartStage(restarted)
  assert.deepEqual(restarted.game, cell)
})

test('still water exchanges solute but cannot depart, and a missed landing can be recovered', () => {
  const run = reload(oldSave(sectors, 0))
  assert.ok(selectMembrane(run, 'rapid'))
  const s = vesicle(run)
  const ch = s.channel!
  stepEarly(run, { ...feed, feed: false }, 18)
  assert.ok(ch.inside > legs[0].fill)
  assert.equal(ch.travel, -1)
  assert.ok(!s.complete)
  stepEarly(run, feed, 0.1)
  // Leave the plume, spend time in dilute water, and reach the goal empty.
  stepEarly(run, { ...feed, aim: { x: 0, y: 166 } }, 10)
  assert.ok(ch.inside < legs[0].minimum)
  stepEarly(run, { ...feed, aim: goal(ch) }, 6)
  assert.equal(ch.leg, 0)
  assert.ok(!s.complete)
  assert.ok(ch.samples.some((p) => p.inflow > p.outflow))
  assert.ok(ch.samples.some((p) => p.inflow < p.outflow))
  cross(run)
  assert.ok(s.complete)
  assert.ok(nextStage(run))
  assert.deepEqual(reload(run).notebook?.current.samples, ch.samples)
})

test('the same direct shortcut gives the two membranes different outcomes', () => {
  function shortcut(membrane: 'rapid' | 'retentive') {
    const run = reload(oldSave(sectors, 0))
    assert.ok(selectMembrane(run, membrane))
    const s = vesicle(run)
    const ch = s.channel!
    for (let i = 0; i < 900 && !s.complete; i++) {
      const sign = Math.sign(goal(ch).x)
      const load = ch.travel < 0
      stepEarly(
        run,
        load ? { ...feed, aim: cloudPosition(ch) } : { ...feed, feed: false, x: sign },
        0.1,
      )
      if (!load && s.player.x * sign > 206) break
    }
    return s
  }
  const rapid = shortcut('rapid')
  const retentive = shortcut('retentive')
  assert.ok(!rapid.complete)
  assert.equal(rapid.channel!.leg, 1)
  assert.ok(retentive.complete)
  assert.ok(retentive.channel!.inside > rapid.channel!.inside)
})

test('a 0.7 crossing resumes on its original course, even for the second membrane', () => {
  const run = reload(oldSave(sectors, 0))
  const ch = vesicle(run).channel!
  delete ch.tidal
  assert.ok(selectMembrane(run, 'rapid'))
  assert.equal(driftDuration(ch), 22)
  const mid = cloudPosition(ch, 0.5)
  assert.equal(Math.abs(mid.y), 133)
  const resumed = reload(run)
  cross(resumed)
  assert.ok(retryComparison(resumed))
  const comparison = vesicle(resumed).channel!
  assert.deepEqual(cloudPosition(comparison, 0.5), mid)
  assert.equal(driftDuration(comparison), 22)
})

test('all three tidal routes meander and preserve both ends for the direct shortcut', () => {
  const run = newJourney(43, '0B')
  const ch = vesicle(run).channel!
  for (let i = 0; i < legs.length; i++) {
    ch.leg = i
    const finish = goal(ch)
    assert.equal(cloudPosition(ch, 0).x, -finish.x)
    const end = cloudPosition(ch, 1)
    assert.ok(Math.abs(end.y) < 1e-7)
    assert.ok(Math.abs(Math.abs(end.x - finish.x) - legs[i].end) < 1e-7)
    const x = Array.from(
      { length: 121 },
      (_, j) => cloudPosition(ch, j / 120).x * Math.sign(finish.x),
    )
    assert.ok(x.some((v, j) => j > 0 && v < x[j - 1]))
  }
})
