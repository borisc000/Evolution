import {
  FIXED_DT as DT,
  distance,
  keepInside,
  newCell,
  type Trait,
  type Input,
  type World,
  type Cell,
  type Vec,
} from './world.ts'
import { drift } from './currents.ts'
import { emit, hunt, swim, spill } from './motion.ts'
import { initialLagoon, crossing, markBranch, restorePartner, updateLink } from './lagoon.ts'
export {
  validLagoon,
  lagoonReadout,
  lagoonPartner,
  lagoonTarget,
  toggleLink,
  inPassage,
  DIGEST_TIME,
  LINK_RANGE,
  BREAK_RANGE,
} from './lagoon.ts'
export { currentAt } from './currents.ts'
export * from './world.ts'
export { reach } from './motion.ts'

function daughter(w: World, parent: Cell, trait: Trait, side: number): Cell {
  const c = newCell(w.nextId++, parent, trait, parent.generation + 1)
  c.x += side * 108
  c.angle = side < 0 ? Math.PI : 0
  c.energy = 35 + parent.energy * 0.5
  c.biomass = 10
  c.grace = 2
  if (w.lagoon) {
    markBranch(w, c, parent.symbiont ?? 1)
    c.energy += side * 6
  }
  keepInside(c)
  return c
}

export function chooseTrait(w: World, t: Trait): void {
  if (w.phase !== 'trait') return
  w.events.length = 0
  const c = w.player
  const left = daughter(w, c, c.trait, -1)
  const right = daughter(w, c, w.lagoon ? c.nextTrait! : t, 1)
  if (right.x - left.x < 216) {
    if (c.x < 0) right.x = left.x + 216
    else left.x = right.x - 216
  }
  w.daughters = [left, right]
  w.phase = 'daughter'
  emit(w, 'split', c)
}

// Opt in only for campaign worlds. Classical saves keep the original mechanics.
export function enableLagoon(w: World) {
  if (w.lagoon) return
  w.lagoon = initialLagoon(w)
  for (const c of [w.player, ...w.family, ...w.daughters]) {
    markBranch(w, c, c.symbiont ?? w.player.symbiont ?? 1)
    c.energyFlow = 0
  }
  if (w.phase === 'trait') chooseTrait(w, w.player.nextTrait!)
  if (!w.adhesion && w.divisions >= 2 && w.family.length) crossing(w, w.family[0])
}

export function chooseDaughter(w: World, index: 0 | 1): void {
  if (w.phase !== 'daughter') return
  w.events.length = 0
  w.player = w.daughters[index]
  w.family.push(w.daughters[1 - index])
  for (const relative of w.family) relative.energyFlow = 0
  w.daughters = []
  w.divisions++
  if (w.lagoon) {
    // Adhesion can be reused in free play. A mother's physical
    // attachment ends when her daughters become independent.
    if (w.adhesion) restorePartner(w, true)
    w.phase = 'playing'
    if (w.divisions >= 2 && !w.adhesion) crossing(w, w.family[w.family.length - 1])
    else restorePartner(w)
    return
  }
  if (w.divisions >= 2 && !w.adhesion) {
    w.adhesion = true
    w.adhesionAt = w.time
    delete w.bonus
    w.phase = 'won'
    emit(w, 'won', w.player)
  } else {
    w.phase = 'playing'
  }
}

export function resumeWorld(w: World): void {
  if (w.phase === 'won') {
    w.phase = 'playing'
    w.events.length = 0
  }
}

function steerFamily(w: World, c: Cell): Input {
  const d = distance(w.player, c)
  if (w.lagoon?.partner === c.id) {
    // A tethered relative steers independently. A short deadband keeps
    // both bodies at the membranes instead of steering into one another.
    const near = d < (w.lagoon.linked ? 214 : 230)
    return {
      x: near ? 0 : w.player.x - c.x,
      y: near ? 0 : w.player.y - c.y,
      feed: false,
      aim: null,
      dash: false,
    }
  }
  for (const h of w.hunters) {
    if (h.state === 'warn' && distance(c, h) < 420) {
      const side = Math.sin(h.angle) * (h.x - c.x) + Math.cos(h.angle) * (c.y - h.y) < 0 ? -1 : 1
      return {
        x: -Math.sin(h.angle) * side,
        y: Math.cos(h.angle) * side,
        aim: null,
        feed: false,
        dash: !!w.lagoon && h.timer < 0.55 && c.energy > 15,
      }
    }
  }

  // Keep an attached pair together when one of them needs energy.
  if (!w.lagoon && w.adhesion && d >= 190 && d < 420 && Math.abs(c.energy - w.player.energy) > 16) {
    return { x: w.player.x - c.x, y: w.player.y - c.y, aim: null, feed: false, dash: false }
  }

  let candidate: Vec = c
  let best = Infinity
  if (!c.vacuole)
    for (const p of w.prey) {
      if (w.player.target === p.id) continue
      const score = distance(c, p) * 0.68
      if (score < best) {
        best = score
        candidate = p
      }
    }
  for (const p of w.food) {
    const score = distance(c, p)
    if (score < best) {
      best = score
      candidate = p
    }
  }
  return { x: candidate.x - c.x, y: candidate.y - c.y, feed: true, aim: candidate, dash: false }
}

function shareEnergy(w: World): void {
  // Evaluate every link against the same reserves, then apply their sum once.
  // Limit total conductance even if a long-running lineage has many relatives.
  const fraction = Math.min(0.2 * DT, 1 / (1 + w.family.length))
  let received = 0
  for (const relative of w.family) {
    relative.energyFlow = 0
    if (!w.adhesion || w.player.energy <= 0 || relative.energy <= 0) continue
    if (distance(relative, w.player) > 225) continue
    const gradient = relative.energy - w.player.energy
    const transfer = Math.min(5 * DT, Math.max(-5 * DT, gradient * fraction))
    relative.energy -= transfer
    relative.energyFlow = transfer / DT
    received += transfer
  }
  w.player.energy += received
}

function tick(w: World, input: Input): void {
  w.time += DT
  drift(w)
  if (w.player.energy > 0) swim(w, w.player, input)
  for (const c of w.family) {
    if (c.energy > 0) swim(w, c, steerFamily(w, c))
  }
  if (w.lagoon) updateLink(w)
  else shareEnergy(w)
  const cells = [w.player, ...w.family]
  for (const h of w.hunters) hunt(w, h, cells)

  for (let i = w.family.length - 1; i >= 0; i--) {
    const c = w.family[i]
    if (c.energy <= 0) {
      spill(w, c)
      w.family.splice(i, 1)
    } else if (
      c.biomass >= 100 &&
      !c.vacuole &&
      c.id !== w.lagoon?.partner &&
      w.family.length < 6
    ) {
      w.family[i] = daughter(w, c, c.trait, -1)
      w.family.push(daughter(w, c, c.nextTrait ?? c.trait, 1))
    }
  }

  if (w.player.energy <= 0) {
    spill(w, w.player)
    if (!w.family.length) {
      if (w.lagoon) restorePartner(w)
      w.phase = 'lost'
      emit(w, 'lost', w.player)
      return
    }
    const next = w.family.reduce((a, b) => (a.energy > b.energy ? a : b))
    w.family.splice(w.family.indexOf(next), 1)
    // The new host spends reserves on recovery, leaving a final meal to earn.
    next.biomass = Math.min(95, next.biomass)
    next.energyFlow = 0
    for (const relative of w.family) relative.energyFlow = 0
    w.player = next
    // A survivor cannot inherit a physical attachment made by its predecessor.
    if (w.lagoon) restorePartner(w, true)
    w.player.hurt = 0
    w.player.grace = 2
    emit(w, 'inherit', next)
  } else if (w.lagoon) restorePartner(w)
  if (
    w.player.biomass >= 100 &&
    !w.player.vacuole &&
    (!w.lagoon || !w.family.length || w.divisions < 2 || w.adhesion)
  ) {
    w.phase = 'trait'
    w.player.target = null
    w.player.feeding = 0
    if (w.lagoon) chooseTrait(w, w.player.nextTrait!)
  }
}

// Fixed substeps also keep saves deterministic when the caller passes variable frame lengths.
export function step(w: World, input: Input, dt: number): void {
  w.events.length = 0
  if (w.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return
  w.remainder += dt
  while (w.remainder >= DT - 1e-10) {
    w.remainder -= DT
    if (w.remainder < 1e-10) w.remainder = 0
    tick(w, input)
    if (w.phase !== 'playing') {
      w.remainder = 0
      break
    }
  }
}
