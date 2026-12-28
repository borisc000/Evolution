import { symbiotic } from './symbiotic.ts'
import { forage } from './forage.ts'
import { canDivide } from '../../src/campaign/microbe.ts'
import { cloudPosition, goal, driftDuration } from '../../src/campaign/channel.ts'
import { wanted } from '../../src/campaign/origin.ts'
import type { EarlyInput } from '../../src/campaign/types.ts'
import { isOrigin, type Early } from '../../src/campaign/index.ts'
import { distance, type Vec } from '../../src/sim/index.ts'

export const idle = { x: 0, y: 0, feed: false, dash: false, aim: null }

// Follow the closest visible resource, resampling the pointer at 10 Hz.
export function navigate(s: Early, frame: number, choice: 1 | 2): EarlyInput {
  if (s.stage === '1C' && s.symbiosis) return symbiotic(s, choice)
  if (s.stage === '1B' && s.route && s.metabolism) return forage(s)
  if (s.stage === '0A' && s.bonds === 6) return idle
  if (s.stage === '1A' && s.cycle) {
    if (s.cycle.daughters.length === 2) return { ...idle, choice }
    if (s.fission) return idle
    if (canDivide(s)) return { ...idle, divide: true }
  }
  if (s.stage === '0B' && s.channel?.membrane) {
    const ch = s.channel
    const near = ch.travel >= driftDuration(ch)
    return {
      ...idle,
      aim: near ? goal(ch) : cloudPosition(ch),
      feed: true,
      dash: near && s.cooldown === 0,
    }
  }
  const p = s.player
  const targets: Vec[] = isOrigin(s)
    ? s.motes.filter((m) => m.phase === 'free' && wanted(s)[m.kind])
    : s.partner
      ? [s.partner]
      : s.stage === '1B'
        ? s.fields.filter((f) => !f.cooldown)
        : s.food
  const a = targets.reduce((a, b) => (distance(p, a) < distance(p, b) ? a : b), targets[0] ?? p)
  return {
    ...idle,
    aim: { x: a.x, y: a.y },
    feed: true,
    dash: isOrigin(s) && frame % 48 === 0,
    choice: s.stage === '1B' && !s.route ? choice : undefined,
  }
}
