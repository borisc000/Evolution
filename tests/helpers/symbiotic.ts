import type { Microbe } from '../../src/campaign/microbe.ts'
import { canSplit } from '../../src/campaign/symbiosis.ts'
import type { EarlyInput } from '../../src/campaign/types.ts'
import type { Vec } from '../../src/sim/world.ts'

// Follow visible food and oxygen patches, switching expenditure at each
// milestone. No direct writes to the cell, resources or simulation clock.
export function symbiotic(s: Microbe, daughter: 1 | 2 = 1): EarlyInput {
  const idle = { x: 0, y: 0, aim: null, dash: false, feed: false }
  const z = s.symbiosis!
  if (z.daughters.length) return { ...idle, choice: daughter }
  if (s.fission) return idle
  if (canSplit(s)) return { ...idle, divide: true }

  const distance = (p: Vec) => Math.hypot(p.x - s.player.x, p.y - s.player.y)
  const nearer = (a: Vec, b: Vec) => (distance(a) <= distance(b) ? a : b)
  const food = s.food.reduce<Vec>(nearer, s.food[0])
  const oxygen = s.fields.reduce<Vec>(nearer, s.fields[0])
  const keep =
    s.nucleus < 0.5 ||
    (s.bond >= 0.5 && s.nucleus < 1) ||
    (s.bond === 1 && z.dna < 1) ||
    (z.dna === 1 && z.replication === 1)
  const gather = s.reserve < 0.9 || (z.intake > 0 && s.reserve < 4.5)
  const target = keep || gather ? food : !z.linked ? s.partner! : oxygen
  const mode = keep ? 'keep' : 'share'
  return {
    ...idle,
    feed: true,
    aim: { x: target.x, y: target.y },
    choice: z.mode === mode ? undefined : keep ? 1 : 2,
  }
}
