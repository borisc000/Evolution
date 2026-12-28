import {
  DASH_COOLDOWN,
  FEED_TIME,
  FIXED_DT as DT,
  HALF_HEIGHT,
  HALF_WIDTH,
  LUNGE_RANGE,
  WARNING_TIME,
  distance,
  keepInside,
  replenish,
  type World,
  type Hunter,
  type Cell,
  type Food,
  type Vec,
  type Input,
  type EventType,
} from './world.ts'
import { currentAt, heading, steer } from './currents.ts'
import { DIGEST_TIME, inPassage } from './lagoon.ts'

export function emit(w: World, type: EventType, p: Vec): void {
  w.events.push({ type, x: p.x, y: p.y })
}

function nearEdge(p: Food): boolean {
  return Math.abs(p.x) > HALF_WIDTH - p.r - 65 || Math.abs(p.y) > HALF_HEIGHT - p.r - 65
}

function eat(w: World, c: Cell, kind: 'food' | 'prey', index: number, fraction = 1): void {
  const p = w[kind][index]
  const big = kind === 'prey'
  const available = p.remaining ?? 1
  const residue = available * (1 - fraction)
  // Count the final trace as part of this bite, and only respawn once.
  p.remaining = residue < 0.02 ? 0 : residue
  const portion = available - p.remaining
  const gain = portion * (!big && c.trait === 'filter' ? 1.5 : 1)
  const mineral = w.metabolism === 'mineral' && c.x > HALF_WIDTH / 3
  c.energy = Math.min(100, c.energy + (big ? 9 : mineral ? 6 : 3) * gain)
  const yieldFactor = c.trait === 'armor' ? 0.9 * portion : gain
  c.biomass = Math.min(100, c.biomass + (big ? 5 : w.lagoon ? 0.26 : 1.5) * yieldFactor)
  if (p.remaining > 0) return
  if (c === w.player) {
    if (big) w.meals++
    emit(w, big ? 'meal' : 'food', p)
  }
  w[kind].splice(index, 1)
  replenish(w, kind, Math.round(p.x / ((HALF_WIDTH * 2) / 3)))
}

function release(c: Cell, w?: World): void {
  if (w?.lagoon && c.target !== null) {
    const prey = w.prey.find((p) => p.id === c.target)
    if (prey) {
      const a = heading(c, prey)
      prey.vx = 175 * Math.cos(a)
      prey.vy = 175 * Math.sin(a)
      prey.angle = a
    }
  }
  c.target = null
  c.feeding = 0
}

function digest(w: World, c: Cell) {
  const v = c.vacuole
  if (!v) return
  v.progress += DT / DIGEST_TIME
  if (v.progress < 1 - 1e-9) return
  delete c.vacuole
  const size = v.prey.r / 25
  c.energy = Math.min(100, c.energy + 14 * size)
  c.biomass = Math.min(100, c.biomass + 1.96 * size * (c.trait === 'armor' ? 0.9 : 1))
  if (c === w.player) {
    w.meals++
    emit(w, 'meal', c)
  }
  replenish(w, 'prey', Math.round(v.prey.x / ((HALF_WIDTH * 2) / 3)))
}

export function spill(w: World, c: Cell) {
  if (!c.vacuole) return
  const prey = c.vacuole.prey
  prey.x = c.x
  prey.y = c.y
  w.prey.push(prey)
  delete c.vacuole
}

export function reach(c: Cell): number {
  return c.r + (c.trait === 'filter' ? 116 : 72)
}

function activeBonus(w: World, c: Cell) {
  return c === w.player && !w.adhesion ? w.bonus : undefined
}

// A held button binds to one prey. Crossing another prey never steals partial progress.
function capture(w: World, c: Cell, aim: Vec | null): void {
  let i = c.target === null ? -1 : w.prey.findIndex((p) => p.id === c.target)
  if (i < 0) {
    release(c, w)
    let best = Infinity
    const aimAngle = aim ? heading(c, aim) : 0
    for (let j = 0; j < w.prey.length; j++) {
      const p = w.prey[j]
      // A single prey cannot be digested by several relatives at once.
      if (p.id === w.player.target || w.family.some((relative) => relative.target === p.id))
        continue
      const d = distance(p, c)
      if (d > reach(c) + p.r) continue
      // Aim within a 90° cone; otherwise take the nearest reachable prey (also E).
      const inCone = aim && Math.cos(heading(c, p) - aimAngle) > Math.SQRT1_2
      const score = inCone ? distance(aim, p) - distance(aim, c) - 2 * reach(c) : d
      if (score < best) {
        i = j
        best = score
      }
    }
    if (i < 0) return
    c.target = w.prey[i].id
  }
  const p = w.prey[i]
  if (distance(p, c) > reach(c) + p.r + 28) {
    release(c)
    return
  }
  steer(c, heading(c, p), 8)
  const duration = FEED_TIME * (activeBonus(w, c) === 'focus' ? 0.75 : 1)
  c.feeding = Math.min(1, c.feeding + DT / duration)
  // Accelerate into the membrane along a slight spiral. Retain this velocity
  // on release, so an aborted capture doesn't instantly reverse the prey.
  const dx = c.x + Math.cos(c.angle) * 46 - p.x
  const dy = c.y + Math.sin(c.angle) * 46 - p.y
  const pull = 0.85 + 2.5 * c.feeding
  const curl = (p.id % 2 ? 1 : -1) * (1 - c.feeding) * 0.52
  const vx = p.vx ?? 0
  const vy = p.vy ?? 0
  p.vx = vx + (dx * pull - dy * curl - vx) * 10 * DT
  p.vy = vy + (dy * pull + dx * curl - vy) * 10 * DT
  p.x += p.vx * DT
  p.y += p.vy * DT
  keepInside(p)
  if (c.feeding >= 1 - 1e-9) {
    if (w.lagoon) {
      c.vacuole = { prey: p, progress: 0 }
      w.prey.splice(i, 1)
    } else eat(w, c, 'prey', i)
    release(c)
  }
}

export function swim(w: World, c: Cell, input: Input): void {
  if (c.vacuole) digest(w, c)
  c.hurt = countdown(c.hurt)
  c.grace = countdown(c.grace || 0)
  c.dash = countdown(c.dash)
  c.cooldown = countdown(c.cooldown)
  const moving = input.x !== 0 || input.y !== 0
  const direction = moving
    ? Math.atan2(input.y, input.x)
    : input.aim
      ? heading(c, input.aim)
      : c.angle
  if (input.dash && c.cooldown === 0 && c.energy > 4) {
    c.dash = 0.22
    c.cooldown =
      DASH_COOLDOWN * (activeBonus(w, c) === 'mobility' ? 0.7 : 1) * (c.vacuole ? 1.35 : 1)
    c.energy -= 4
    // The impulse responds to input immediately. The body turns into the wake.
    const impulse = c.vacuole ? 480 : 830
    c.vx = Math.cos(direction) * impulse
    c.vy = Math.sin(direction) * impulse
    release(c, w)
    if (!w.lagoon || c === w.player) emit(w, 'dash', c)
  }
  if (input.feed && !c.dash && !c.vacuole) capture(w, c, input.aim)
  else release(c, w)

  if (c.dash) {
    steer(c, Math.atan2(c.vy, c.vx), 14)
    c.vx *= 1 - 0.95 * DT
    c.vy *= 1 - 0.95 * DT
  } else {
    const speedFactor = c.trait === 'speed' ? 1.3 : c.trait === 'filter' ? 0.88 : 1
    const drag = w.lagoon?.linked && c === w.player ? 0.72 : 1
    const maxSpeed = 205 * speedFactor * (c.feeding > 0 ? 0.25 : c.vacuole ? 0.67 : 1) * drag
    const stroke = w.time * 9 + c.id
    const speed = moving ? maxSpeed * (1 + 0.075 * Math.sin(stroke)) : 0
    c.vx += (speed * Math.cos(direction) - c.vx) * 6.2 * DT
    c.vy += (speed * Math.sin(direction) - c.vy) * 6.2 * DT
    if (!c.feeding) steer(c, direction + (moving ? 0.055 * Math.sin(stroke) : 0), 8)
  }
  c.x += c.vx * DT
  c.y += c.vy * DT
  keepInside(c)
  const swimCost = 1.65 * (c.trait === 'speed' ? 1.2 : 1)
  const harvestingLight =
    w.metabolism === 'light' &&
    !moving &&
    !c.dash &&
    !c.feeding &&
    c.x <= HALF_WIDTH / 3 &&
    Math.hypot(c.vx, c.vy) < 40
  const cost = inPassage(w, c)
    ? (moving ? swimCost : 1) + 0.65
    : moving
      ? swimCost
      : harvestingLight
        ? -0.55
        : 1
  c.energy = Math.min(100, Math.max(0, c.energy - DT * cost))
  const sweep = c.r + (c.trait === 'filter' ? 28 : 0)
  for (let i = w.food.length - 1; i >= 0; i--) {
    const p = w.food[i]
    const radius = sweep + (c.feeding ? 145 : 72)
    if (Math.abs(c.x - p.x) > radius) continue
    const d = distance(c, p)
    // A grazing membrane absorbs only the overlapping fringe. Crossing the
    // dense core collects what remains, including during a high-speed dash.
    const gap = d - sweep - p.r
    if (gap <= 0) {
      eat(w, c, 'food', i)
      continue
    }
    if (gap < 48) {
      const overlap = 1 - gap / 48
      eat(w, c, 'food', i, -Math.expm1(-2.2 * overlap * overlap * DT))
      if (!p.remaining) continue
    }
    if (d < radius) {
      const falloff = (radius - d) / (radius - sweep)
      const suction = c.feeding ? ((160 + 680 * c.feeding) * falloff) / d : 0
      const wake = 0.45 * falloff
      p.vx = (p.vx ?? 0) + ((c.x - p.x) * suction + c.vx * wake) * DT
      p.vy = (p.vy ?? 0) + ((c.y - p.y) * suction + c.vy * wake) * DT
    }
  }
}

function countdown(seconds: number): number {
  return seconds <= DT + 1e-10 ? 0 : seconds - DT
}

const LUNGE_TIME = 0.6

function glide(h: Hunter, time: number, speed: number): void {
  const flow = currentAt(h, time)
  const vx = h.vx ?? 0
  const vy = h.vy ?? 0
  const pulse = 1 + 0.17 * Math.sin(time * 5 + h.id)
  h.vx = vx + (Math.cos(h.angle) * speed * pulse + flow.x * 0.5 - vx) * DT * 4
  h.vy = vy + (Math.sin(h.angle) * speed * pulse + flow.y * 0.5 - vy) * DT * 4
  h.x += h.vx * DT
  h.y += h.vy * DT
  keepInside(h)
}

function patrol(w: World, h: Hunter): void {
  let target = w.player
  for (const c of w.family) {
    if (distance(h, c) < distance(h, target)) target = c
  }
  const d = distance(h, target)
  const inward = Math.atan2(-h.y, -h.x)
  const opening = w.time < 6
  const pursuing = !opening && d < 825
  const canStrike = pursuing && d < 475 && !target.hurt && !target.grace
  let direction = h.angle + 0.085 * Math.sin(w.time * 0.52 + h.id)
  let speed = 84
  if (opening && d < 515) {
    // Sweep around the player, instead of flipping away on the opening frame.
    direction = heading(target, h) + Math.min(1.6, Math.max(0, (d - 310) / 125))
    speed = d < 390 ? 215 : 126
  } else if (canStrike || (pursuing && !nearEdge(h))) {
    direction = heading(h, target)
    speed = canStrike ? 21 : 105
  } else if (nearEdge(h)) {
    direction = inward
  }
  const remaining = steer(h, direction, canStrike ? 4.5 : 2.8)
  glide(h, w.time, speed)
  // Do all turning *before* drawing the warning. Its heading remains exact
  // throughout the attack, even if the target changes course or dies.
  if (canStrike && Math.abs(remaining) < 0.095) {
    h.state = 'warn'
    h.timer = WARNING_TIME
    h.vx = h.vy = h.spin = 0
    emit(w, 'warn', h)
  }
}

function chargeDistance(fraction: number): number {
  const t = Math.min(1, Math.max(0, fraction))
  return LUNGE_RANGE * t * t * (3 - 2 * t)
}

export function hunt(w: World, h: Hunter, cells: Cell[]): void {
  const oldTimer = h.timer
  h.timer = countdown(h.timer)
  if (h.state === 'roam') {
    patrol(w, h)
  } else if (h.state === 'warn') {
    if (h.timer <= 0) {
      h.state = 'attack'
      h.timer = LUNGE_TIME
    }
  } else if (h.state === 'attack') {
    // Integrate the exact distance of a smooth burst, not a frame-dependent speed.
    const delta =
      chargeDistance(1 - h.timer / LUNGE_TIME) - chargeDistance(1 - oldTimer / LUNGE_TIME)
    h.vx = (Math.cos(h.angle) * delta) / DT
    h.vy = (Math.sin(h.angle) * delta) / DT
    h.x += h.vx * DT
    h.y += h.vy * DT
    keepInside(h)
    for (const c of cells) {
      if (c.dash || c.hurt || c.grace || distance(h, c) > c.r + 50) continue
      c.hurt = 1.55
      c.energy = Math.max(0, c.energy - (w.lagoon ? 16 : 24) * (c.trait === 'armor' ? 0.5 : 1))
      c.vx += Math.cos(h.angle) * 480
      c.vy += Math.sin(h.angle) * 480
      release(c, w)
      if (c === w.player) emit(w, 'hurt', c)
    }
    if (h.timer <= 0) {
      h.state = 'recover'
      h.timer = 4.5
    }
  } else {
    const direction = nearEdge(h) ? Math.atan2(-h.y, -h.x) : h.angle + 0.11 * Math.sin(h.timer * 2)
    steer(h, direction, 1.7)
    glide(h, w.time, 47)
    if (h.timer <= 0) h.state = 'roam'
  }
}
