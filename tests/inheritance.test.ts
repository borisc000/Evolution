import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  newJourney,
  nextStage,
  restartStage,
  restoreJourney,
  stepEarly,
} from '../src/campaign/index.ts'
import { landmark, passageCopy } from '../src/render/passage.ts'
import { radiusOn } from '../src/render/kinship.ts'
import { symbiotic } from './helpers/symbiotic.ts'

for (const choice of [1, 2] as const) {
  test('the lens, inherited contents and retry follow 1C daughter ' + choice, () => {
    const run = newJourney(43, '1C', choice === 1 ? 'light' : 'mineral')
    const s = run.game
    assert.ok(s.stage === '1C')
    for (let i = 0; i < 3800 && !s.complete; i++) stepEarly(run, symbiotic(s, choice), 0.1)
    assert.ok(s.complete)
    const d = s.symbiosis!.daughters[choice - 1]
    assert.deepEqual(landmark(s), { x: d.x, y: d.y, radius: d.r })
    const save = restoreJourney(JSON.stringify(run))!
    assert.ok(nextStage(save))
    const game = save.game
    assert.equal(game.stage, '1D')
    assert.match(passageCopy(s, game).line, choice === 1 ? /original/ : /réplica/)
    const w = game.world
    assert.equal(w.player.symbiont, choice)
    assert.equal(w.player.generation, 3)
    assert.equal(w.player.angle, d.angle)
    assert.equal(w.player.energy, d.energy)
    assert.equal(w.player.biomass, 18 + 4 * d.reserve)
    assert.equal(w.divisions, 0)
    const restored = restoreJourney(JSON.stringify(save))!
    restartStage(restored)
    assert.deepEqual(restored.game, game)
  })
}

test('diffuse light supplies the resting host in 1C but does not supply carbon', () => {
  const idle = { x: 0, y: 0, feed: false, aim: null, dash: false }
  for (const route of ['light', 'mineral'] as const) {
    const run = newJourney(42, '1C', route)
    const s = run.game
    assert.ok(s.stage === '1C')
    const e = s.energy
    stepEarly(run, idle, 2)
    assert.equal(s.energy > e, route === 'light')
    assert.equal(s.reserve, 0)
    assert.equal(s.nucleus, 0)
    assert.equal(s.bond, 0)
  }
})

test('tether attachment intersects a rotated contour at its surface, including vertices', () => {
  const pose = {
    angle: Math.PI / 2,
    scale: 1.5,
    outline: new Float32Array([-40, -20, 40, -20, 40, 20, -40, 20]),
  }
  assert.equal(radiusOn(pose, 0), 30)
  assert.equal(radiusOn(pose, Math.PI / 2), 60)
  assert.equal(radiusOn(pose, Math.PI), 30)
  assert.ok(Math.abs(radiusOn(pose, Math.atan2(40, 20)) - Math.hypot(60, 30)) < 1e-7)
})
