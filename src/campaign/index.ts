import { enableSymbiosis, validSymbiosis } from './symbiosis.ts'
import { enableLagoon, validLagoon } from '../sim/index.ts'
import { createWorld, FIXED_DT, type Vec, type World } from '../sim/world.ts'
import {
  channelReadout,
  createChannel,
  startChannel,
  record,
  tickChannel,
  validChannel,
  validRecord,
  type Record0B,
} from './channel.ts'
import { enableMetabolism, validMetabolism } from './metabolism.ts'
import { isStrategy, type Strategy } from './research.ts'
import type { Membrane } from './exchange.ts'
import {
  aggregates,
  insideCount,
  sectors,
  createOrigin,
  enableAssembly,
  validAssembly,
  originFocus,
  originReadout,
  tickOrigin,
  type Origin,
} from './origin.ts'
import {
  createMicrobe,
  enableCycle,
  validCycle,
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
  crossing?: Origin
  previous?: Record0B
  transport?: Strategy
  // An immutable final reading, available from the tree after 1B.
  study?: Microbe
  notebook?: { current: Record0B; previous?: Record0B }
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
  if (!isOrigin(game)) return microbeReadout(game)
  return game.channel ? channelReadout(game) : originReadout(game)
}

export function metabolism(game: Simulation): Route | null {
  return game.stage === '1D' ? (game.world.metabolism ?? null) : game.route
}

function startStage(id: StageId, seed: number, route: Route | null, previous?: Early): Simulation {
  if (id === '0A' || id === '0B') {
    const origin = createOrigin(id, seed, previous && isOrigin(previous) ? previous : undefined)
    if (id === '0A') enableAssembly(origin)
    if (id === '0B') origin.channel = createChannel(seed)
    return origin
  }
  if (id === '1D') {
    const world = createWorld(seed)
    if (route) world.metabolism = route
    if (previous?.stage === '1C') {
      // Only divisions in the lagoon count towards the crossing. Older
      // campaigns can have a completed 1C without the second division.
      const z = previous.symbiosis
      const d = z?.selected && z.daughters[z.selected - 1]
      world.player.generation = d ? 3 : 2
      world.player.angle = d?.angle ?? previous.player.angle
      world.player.energy = d?.energy ?? Math.min(100, Math.max(60, previous.energy))
      // Stored organic carbon seeds the initial material in the lagoon.
      if (d) world.player.biomass += 4 * d.reserve
      world.player.symbiont = d?.symbiont === 'copy' ? 2 : 1
    }
    enableLagoon(world)
    return { stage: '1D', world }
  }
  const microbe = createMicrobe(
    id,
    seed,
    id === '1C' ? (route ?? 'light') : null,
    previous && !isOrigin(previous) ? previous : undefined,
  )
  if (previous?.stage === '0B') {
    microbe.player.x = previous.player.x
    microbe.player.y = previous.player.y
    microbe.player.angle = Math.atan2(previous.player.vy, previous.player.vx)
    microbe.reserve = previous.channel?.membrane
      ? 4 * previous.channel.inside
      : previous.nutrients / 5
  }
  if (id === '1A') enableCycle(microbe)
  if (id === '1B')
    enableMetabolism(
      microbe,
      previous?.stage === '1A' && previous.strategy ? previous.strategy : 'storage',
    )
  if (previous?.stage === '1B' && id === '1C') {
    // Keep the same swimmer in frame across this generational change.
    const { x, y, angle } = previous.player
    microbe.player.x = Math.max(-348, Math.min(348, x))
    microbe.player.y = Math.max(-213, Math.min(213, y))
    microbe.player.angle = angle
    microbe.energy = previous.energy
    microbe.reserve = previous.reserve
  }
  if (id === '1C') enableSymbiosis(microbe)
  return microbe
}

export function newJourney(seed = 43, id: StageId = '0A', route: Route | null = null): Journey {
  return { version: 1, seed, game: startStage(id, seed, route), history: [], remainder: 0 }
}

export function needsMembrane(s: Simulation) {
  return (
    s.stage === '0B' && !s.complete && !!s.channel && s.lipids >= sectors && !s.channel.membrane
  )
}

export function selectMembrane(run: Journey, kind: Membrane) {
  const s = run.game
  if (s.stage !== '0B' || !needsMembrane(s)) return false
  run.crossing = structuredClone(s)
  startChannel(s, kind)
  run.remainder = 0
  return true
}

export function retryComparison(run: Journey) {
  const s = run.game
  if (s.stage !== '0B' || !s.complete || !s.channel?.membrane || !run.crossing) return false
  run.previous = record(s)
  run.game = structuredClone(run.crossing)
  startChannel(run.game, s.channel.membrane === 'rapid' ? 'retentive' : 'rapid')
  run.remainder = 0
  return true
}

export function restartStage(run: Journey) {
  delete run.crossing
  delete run.previous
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
  if (current.stage === '1A' && current.strategy) run.transport = current.strategy
  if (current.stage === '1B' && current.metabolism) {
    run.study = structuredClone(current)
  }
  run.history.push({ stage: current.stage, seconds: current.time })
  if (current.stage === '0B' && current.channel?.membrane) {
    run.notebook = { current: record(current) }
    if (run.previous) run.notebook.previous = run.previous
  }
  delete run.crossing
  delete run.previous
  run.entry = structuredClone(following)
  run.game = following
  run.remainder = 0
  return true
}

// Return whether a single-use command was sampled. It must survive short
// animation frames, including when the microscope slows time by half.
export function stepEarly(run: Journey, input: EarlyInput, dt: number): boolean {
  const game = run.game
  if (
    game.stage === '1D' ||
    game.complete ||
    needsMembrane(game) ||
    !Number.isFinite(dt) ||
    dt <= 0
  )
    return false
  run.remainder += dt
  let sampled = false
  while (run.remainder >= FIXED_DT - 1e-10 && !game.complete) {
    run.remainder = Math.max(0, run.remainder - FIXED_DT)
    const commands =
      sampled && (input.dash || input.choice || input.divide)
        ? { ...input, dash: false, choice: undefined, divide: false }
        : input
    if (!isOrigin(game)) tickMicrobe(game, commands)
    else if (game.channel?.membrane) tickChannel(game, commands)
    else tickOrigin(game, commands)
    sampled = true
    if (needsMembrane(game)) {
      run.remainder = 0
      break
    }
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
    if (run.transport !== undefined && !isStrategy(run.transport)) return null
    if (
      run.study !== undefined &&
      (!run.study?.complete ||
        !run.study.metabolism ||
        (run.transport && run.study.strategy !== run.transport) ||
        !validGame(run.study) ||
        (run.game.stage !== '1C' && run.game.stage !== '1D') ||
        run.study.route !== metabolism(run.game))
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
    // A completed 0.3 crossing still advances at its original exchange rate.
    for (const s of [run.game, run.entry]) {
      if (s?.stage === '0A' && !s.complete && !s.assembly) enableAssembly(s)
      if (s?.stage === '1A' && !s.complete && !s.cycle) enableCycle(s)
      if (s?.stage === '0B' && !s.complete && !s.channel) s.channel = createChannel(run.seed)
      if (s?.stage === '1B' && !s.complete && !s.metabolism) {
        enableMetabolism(s, run.transport ?? 'storage')
        if (!validMetabolism(s)) return null
      }
      if (s?.stage === '1C' && !s.complete && s.symbiosis === undefined) {
        enableSymbiosis(s)
        if (!validSymbiosis(s)) return null
      }
      if (s?.stage === '1D' && s.world.lagoon === undefined) {
        enableLagoon(s.world)
        if (!validLagoon(s.world)) return null
      }
      if (s?.stage === '1B' && run.transport && s.strategy !== run.transport) return null
    }
    // 0.7 has a reliable finish time only while still on its victory page.
    const world = run.game.stage === '1D' ? run.game.world : null
    if (world?.phase === 'won' && world.adhesion && world.adhesionAt === undefined)
      world.adhesionAt = world.time
    if (run.crossing && (!needsMembrane(run.crossing) || !validGame(run.crossing))) return null
    if (run.game.stage === '0B' && run.game.channel?.membrane && !run.crossing) return null
    if (run.previous && (!run.crossing || !validRecord(run.previous))) return null
    if (
      run.notebook &&
      (!validRecord(run.notebook.current) ||
        (run.notebook.previous && !validRecord(run.notebook.previous)))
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
    if (state.assembly && !validAssembly(state)) return false
    if (state.channel && (state.stage !== '0B' || !validChannel(state.channel))) return false
    if (state.aperture) {
      const { groups, previous, growth } = state.aperture
      if (
        !Array.isArray(groups) ||
        groups.length !== aggregates ||
        !Number.isFinite(previous?.x + previous?.y) ||
        !groups.every((g) => Number.isFinite(g.x + g.y + g.vx + g.vy + g.grace))
      )
        return false
      if (growth && !state.motes.some((p) => p.phase === 'edge')) return false
    }
    if (
      state.channel?.membrane &&
      (!state.aperture || state.lipids !== sectors || !insideCount(state))
    )
      return false
  } else {
    if (!Array.isArray(state.fields) || !Array.isArray(state.food)) return false
    if (state.strategy !== undefined && !isStrategy(state.strategy)) return false
    if (state.depleted !== undefined && typeof state.depleted !== 'boolean') return false
    if (
      state.symbiosis !== undefined &&
      (state.stage !== '1C' || !state.symbiosis || !validSymbiosis(state))
    )
      return false
    if (state.cycle && !validCycle(state)) return false
    if (state.metabolism !== undefined && (!state.metabolism || !validMetabolism(state)))
      return false
  }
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
    (w.lagoon === undefined || (!!w.lagoon && validLagoon(w))) &&
    (w.adhesionAt === undefined ||
      (w.adhesion &&
        Number.isFinite(w.adhesionAt) &&
        w.adhesionAt >= 0 &&
        w.adhesionAt <= w.time)) &&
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
