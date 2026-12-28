import type { Simulation } from './index.ts'
import type { Input, StageBonus } from '../sim/world.ts'

export type Reward = Extract<StageBonus, 'focus' | 'mobility'>

export function bonusHolder(game: Simulation) {
  return game.stage === '1D' ? game.world : game
}

export function bonusOpen(game: Simulation) {
  return game.stage === '1D'
    ? game.world.phase === 'playing' && !game.world.adhesion
    : !game.complete && (game.stage !== '1B' || !!game.route)
}

export function reachedMilestone(game: Simulation) {
  switch (game.stage) {
    case '0A':
      return game.bonds >= 2
    case '0B':
      return game.lipids >= 12
    case '1A':
      return game.biomass >= 35
    case '1B':
      return game.biomass >= 40 - 1e-8
    case '1C':
      return game.nucleus >= 0.5 - 1e-8
    case '1D':
      return game.world.meals >= 2 || game.world.player.biomass >= 40 || game.world.divisions > 0
  }
}

// Milestones are earned in play. Resting, clock time and the presence of an
// autonomous relative alone never prompt a choice. Store the offer on the
// current stage so that deferring it survives a reload and a division.
export function offerBonus(game: Simulation, input: Input | 'inspect') {
  const holder = bonusHolder(game)
  if (holder.bonus || !bonusOpen(game) || !reachedMilestone(game)) return false
  if (input !== 'inspect' && !input.feed && !input.dash && !input.x && !input.y) return false
  holder.bonus = 'ready'
  return true
}

export function deferBonus(game: Simulation) {
  const holder = bonusHolder(game)
  if (holder.bonus === 'ready') holder.bonus = 'later'
}

export function chooseBonus(game: Simulation, choice: Reward) {
  const holder = bonusHolder(game)
  if (!bonusOpen(game) || (holder.bonus !== 'ready' && holder.bonus !== 'later')) return false
  if (choice === 'mobility') {
    // Scale any remaining cooldown as well as future ones. Origin stages
    // instead lengthen subsequent pulses, without altering their cooldown.
    if (game.stage === '1D') game.world.player.cooldown *= 0.7
    else if (game.stage !== '0A' && game.stage !== '0B') game.cooldown *= 0.7
  }
  holder.bonus = choice
  return true
}
