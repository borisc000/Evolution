import { createWorld, FIXED_DT, type Vec, type World } from '../sim/world.ts'
import { createOrigin, originFocus, originReadout, tickOrigin, type Origin } from './origin.ts'
import {
  createMicrobe,
  microbeFocus,
  microbeReadout,
  tickMicrobe,
  type Microbe,
} from './microbe.ts'
import type { EarlyInput, EarlyId, Readout, Route, StageId } from './types.ts'

export const stages = ['0A', '0B', '1A', '1B', '1C', '1D'] as const
export type Early = Origin | Microbe
export type Simulation = Early | { stage: '1D'; world: World }
export interface Journey {
  version: 1
  seed: number
  game: Simulation
  // Keep only this stage’s entry state. A retry restores inherited resources
  // and positions, without duplicating the whole history of the simulation.
  entry?: Simulation
  history: { stage: EarlyId; seconds: number }[]
  remainder: number
}

export type Session = {
  campaign: Journey
  legacy: Journey | null
  active: Journey
}

export function isPractice(s: Session) {
  return s.active !== s.campaign && s.active !== s.legacy
}

export function isOrigin(game: Early): game is Origin {
  return game.stage === '0A' || game.stage === '0B'
}

export function focus(game: Early): Vec {
  return isOrigin(game) ? originFocus(game) : microbeFocus(game)
}

export function readings(game: Early): Readout {
  return isOrigin(game) ? originReadout(game) : microbeReadout(game)
}

export function metabolism(game: Simulation): Route | null {
  return game.stage === '1D' ? (game.world.metabolism ?? null) : game.route
}

function startStage(id: StageId, seed: number, route: Route | null, previous?: Early): Simulation {
  if (id === '0A' || id === '0B') {
    return createOrigin(id, seed, previous && isOrigin(previous) ? previous : undefined)
  }
  if (id === '1D') {
    const world = createWorld(seed)
    if (route) world.metabolism = route
    if (previous?.stage === '1C') {
      // Follow a daughter of the 1A fission. The protist milestone only counts
      // divisions made in the lagoon. Keep a viable reserve across the jump.
      world.player.generation = 2
      world.player.energy = Math.min(100, Math.max(60, previous.energy))
    }
    return { stage: '1D', world }
  }
  const microbe = createMicrobe(
    id,
    seed,
    id === '1C' ? (route ?? 'light') : null,
    previous && !isOrigin(previous) ? previous : undefined,
  )
  if (previous?.stage === '0B') microbe.reserve = previous.nutrients / 5
  return microbe
}

export function newJourney(seed = 43, id: StageId = '0A', route: Route | null = null): Journey {
  return { version: 1, seed, game: startStage(id, seed, route), history: [], remainder: 0 }
}

export function restartStage(run: Journey) {
  run.game = run.entry
    ? structuredClone(run.entry)
    : startStage(run.game.stage, run.seed, metabolism(run.game))
  run.remainder = 0
}

export function nextStage(run: Journey) {
  const current = run.game
  if (current.stage === '1D' || !current.complete) return false
  const id = stages[stages.indexOf(current.stage) + 1]
  const following = startStage(id, run.seed, current.route, current)
  run.history.push({ stage: current.stage, seconds: current.time })
  run.entry = structuredClone(following)
  run.game = following
  run.remainder = 0
  return true
}

// Return whether a single-use command was sampled. It must survive short
// animation frames, including when the microscope slows time by half.
export function stepEarly(run: Journey, input: EarlyInput, dt: number): boolean {
  const game = run.game
  if (game.stage === '1D' || game.complete || !Number.isFinite(dt) || dt <= 0) return false
  run.remainder += dt
  let sampled = false
  while (run.remainder >= FIXED_DT - 1e-10 && !game.complete) {
    run.remainder = Math.max(0, run.remainder - FIXED_DT)
    const commands =
      sampled && (input.dash || input.choice) ? { ...input, dash: false, choice: undefined } : input
    if (isOrigin(game)) tickOrigin(game, commands)
    else tickMicrobe(game, commands)
    sampled = true
  }
  if (game.complete) {
    run.remainder = 0
    delete game.bonus
  }
  return sampled
}

export const campaignKey = 'evolution.campaign.1'
export const legacyKey = 'evolution.unicellular.1'

export function restoreJourney(data: string | null): Journey | null {
  if (!data) return null
  try {
    const run: Journey = JSON.parse(data)
    if (
      run?.version !== 1 ||
      !Number.isFinite(run.seed) ||
      !stages.includes(run.game?.stage) ||
      !Array.isArray(run.history) ||
      !Number.isFinite(run.remainder)
    )
      return null
    if (run.remainder < 0 || run.remainder >= FIXED_DT || !validGame(run.game)) return null
    if (run.entry && (run.entry.stage !== run.game.stage || !validGame(run.entry))) return null
    if (
      !run.history.every(
        (h, i) =>
          h.stage === stages[stages.indexOf(run.game.stage) - run.history.length + i] &&
          Number.isFinite(h.seconds) &&
          h.seconds >= 0,
      )
    )
      return null
    return run
  } catch {
    return null
  }
}

function validGame(state: Simulation) {
  if (state.stage === '1D') return validWorld(state.world)
  if (!Number.isFinite(state.time) || typeof state.complete !== 'boolean') return false
  if (isOrigin(state)) {
    if (!Array.isArray(state.motes) || !Array.isArray(state.wall)) return false
  } else if (!Array.isArray(state.fields) || !Array.isArray(state.food)) return false
  const p = focus(state)
  return Number.isFinite(p.x + p.y) && readings(state).meters.every((g) => Number.isFinite(g.value))
}

function validWorld(w: World) {
  return !!(
    w?.player &&
    ['playing', 'trait', 'daughter', 'won', 'lost'].includes(w.phase) &&
    Array.isArray(w.daughters) &&
    Array.isArray(w.events) &&
    Array.isArray(w.family) &&
    Array.isArray(w.prey) &&
    Array.isArray(w.food) &&
    Array.isArray(w.hunters) &&
    Number.isFinite(w.time)
  )
}

// Old saves can be resumed separately from the new six-stage campaign.
export function restoreLegacy(data: string | null): Journey | null {
  if (!data) return null
  try {
    const world = JSON.parse(data)
    if (!validWorld(world) || world.phase === 'lost') return null
    return { version: 1, seed: 43, game: { stage: '1D', world }, history: [], remainder: 0 }
  } catch {
    return null
  }
}
