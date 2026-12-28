// A reproducible timing probe. Steering is sampled at 10 Hz, physics at 60 Hz.
// Compare the bonuses on the same routes. Never skip a milestone or inject resources.
import assert from 'node:assert/strict'
import { navigate } from './helpers/navigate.ts'
import { lagoonPilot } from './helpers/lagoon.ts'
import { chooseBonus, offerBonus, type Reward } from '../src/campaign/bonus.ts'
import {
  newJourney,
  nextStage,
  stepEarly,
  needsMembrane,
  selectMembrane,
} from '../src/campaign/index.ts'
import { canStudy, selectTransport } from '../src/campaign/research.ts'
import { step, chooseDaughter, toggleLink } from '../src/sim/index.ts'
import { formatTime, splits } from '../src/campaign/timing.ts'

function measure(choice: 1 | 2, reward: Reward) {
  const run = newJourney(43)
  let choices = 0
  while (run.game.stage !== '1D') {
    const s = run.game
    for (let frame = 0; frame < 4800 && !s.complete; frame++) {
      if (needsMembrane(s)) assert.ok(selectMembrane(run, choice === 1 ? 'rapid' : 'retentive'))
      if (canStudy(s)) assert.ok(selectTransport(run, choice === 1 ? 'storage' : 'active'))
      const input = navigate(s, frame, choice)
      stepEarly(run, input, 0.1)
      if (offerBonus(s, input)) {
        assert.ok(chooseBonus(s, reward))
        choices++
      }
    }
    assert.ok(nextStage(run), s.stage)
  }
  const w = run.game.world
  for (let i = 0; i < 6500 && (w.phase === 'playing' || w.phase === 'daughter'); i++) {
    const input = lagoonPilot(w)
    if (input === 'toggle') assert.ok(toggleLink(w))
    else if (typeof input === 'number') chooseDaughter(w, input)
    else {
      step(w, input, 0.1)
      if (offerBonus(run.game, input)) {
        assert.ok(chooseBonus(run.game, reward))
        choices++
      }
    }
  }
  assert.equal(w.phase, 'won')
  assert.equal(choices, 6)
  const { times, total } = splits(run)
  return {
    vía: choice === 1 ? 'Luz' : 'Mineral',
    ventaja: reward === 'focus' ? 'Captación' : 'Movilidad',
    ...Object.fromEntries(Object.entries(times).map(([id, t]) => [id, formatTime(t)])),
    total: formatTime(total),
    objetivo: total >= 1200 && total <= 1800 ? 'Sí' : 'Revisar',
  }
}
console.table(
  ([1, 2] as const).flatMap((choice) => [measure(choice, 'focus'), measure(choice, 'mobility')]),
)
