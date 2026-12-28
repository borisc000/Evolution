import type { Journey } from './index.ts'
import type { Microbe } from './microbe.ts'
import { changeStrategy, type Strategy } from './metabolism.ts'

export type { Strategy }
export const isStrategy = (value: unknown): value is Strategy =>
  value === 'active' || value === 'storage'

// Growth vs. storage on the HUD is a reversible allocation. Transport is
// the heritable trait of this lineage, chosen after the first depleted cloud.
export function canStudy(s: Journey['game']): s is Microbe & { stage: '1A' } {
  return s.stage === '1A' && !!s.cycle && !!s.depleted && !s.fission && !s.strategy && !s.complete
}

export function canModelTransport(run: Journey) {
  const s = run.game
  return s.stage === '1B' && !!s.metabolism && !s.route && !run.transport
}

export function selectTransport(run: Journey, strategy: Strategy) {
  const s = run.game
  if (!isStrategy(strategy)) return false
  if (canStudy(s)) {
    s.strategy = strategy
    return true
  }
  // Standalone practice and old saves have no parental choice to inherit.
  if (s.stage === '1B' && canModelTransport(run)) {
    return changeStrategy(s, strategy)
  }
  return false
}

// Read the measured flow rather than awarding an observation for reaching a stage.
export function findings(run: Journey) {
  const g = run.game
  const crossing = g.stage === '0B' ? g.channel : run.notebook?.current
  const samples = crossing?.samples ?? []
  const reversal =
    samples.some((p) => p.inflow > p.outflow) && samples.some((p) => p.inflow < p.outflow)
  const depleted = g.stage === '1A' ? !!g.depleted : !!run.transport
  const strategy =
    g.stage === '1A' || g.stage === '1B' ? g.strategy : (run.transport ?? run.study?.strategy)
  const route = g.stage === '1D' ? g.world.metabolism : g.route
  const m = g.stage === '1B' ? g.metabolism : null
  return {
    membrane: crossing?.membrane,
    reversal,
    depleted,
    strategy,
    route,
    limited: m?.limited ?? run.study?.metabolism?.limited ?? false,
    survived: m?.phase === 'passed' || !!run.study,
  }
}

export function currentBalance(run: Journey) {
  const g = run.game
  return g.stage === '1B' && g.metabolism && g.route ? g : run.study
}
