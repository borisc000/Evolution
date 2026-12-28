import type { Microbe } from '../../src/campaign/microbe.ts'
import type { EarlyInput } from '../../src/campaign/types.ts'
import type { Vec } from '../../src/sim/world.ts'

// Aim at visible landmarks only. Resample the pointer every few frames as
// the plumes drift. This pilot is shared by campaign tests and captures.
export function forage(s: Microbe): EarlyInput {
  const m = s.metabolism!
  const distance = (p: Vec) => Math.hypot(s.player.x - p.x, s.player.y - p.y)
  const closer = (a: Vec, b: Vec) => (distance(a) <= distance(b) ? a : b)
  const [a, b] = s.fields
  const light = s.route === 'light'
  const energy = light ? closer(a, b) : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  const carbon = s.food.reduce<Vec>(closer, s.food[0])
  const refuel =
    s.biomass >= 100 || s.energy < 38 || s.reserve >= 2.25 || (m.source > 0 && s.energy < 77)
  const hunt =
    m.phase === 'crisis' ? !light : m.phase === 'warning' ? !light || s.reserve >= 3.5 : refuel
  const target = hunt ? energy : carbon
  return { x: 0, y: 0, feed: true, aim: { x: target.x, y: target.y }, dash: false }
}
