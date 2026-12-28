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

export function emit(w: World, type: EventType, p: Vec): void {
  w.events.push({ type, x: p.x, y: p.y })
}

function heading(a: Vec, b: Vec): number {
  return Math.atan2(b.y - a.y, b.x - a.x)
}

function turn(from: number, to: number, max: number): number {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  return from + Math.min(max, Math.max(-max, delta))
}

function advance(p: Food, angle: number, speed: number): void {
  p.x += Math.cos(angle) * speed * DT
  p.y += Math.sin(angle) * speed * DT
  keepInside(p)
}

function nearEdge(p: Food): boolean {
  return Math.abs(p.x) > HALF_WIDTH - p.r - 65 || Math.abs(p.y) > HALF_HEIGHT - p.r - 65
}

const center = { x: 0, y: 0 }

export function drift(w: World): void {
  for (const p of w.prey) {
    if (nearEdge(p)) p.angle = turn(p.angle, heading(p, center), 2.5 * DT)
    else p.angle += Math.sin(w.time * 1.4 + p.id) * DT * 0.65
    if (p.id !== w.player.target && !w.family.some((c) => c.target === p.id)) {
      advance(p, p.angle, 15 + (p.id % 17))
    }
  }
}

function eat(w: World, c: Cell, kind: 'food' | 'prey', index: number): void {
  const p = w[kind][index]
  const big = kind === 'prey'
  const gain = !big && c.trait === 'filter' ? 1.5 : 1
  c.energy = Math.min(100, c.energy + (big ? 9 : 3) * gain)
  const yieldFactor = c.trait === 'armor' ? 0.9 : gain
  c.biomass = Math.min(100, c.biomass + (big ? 5 : 1.5) * yieldFactor)
  if (c === w.player) {
    if (big) w.meals++
    emit(w, big ? 'meal' : 'food', p)
  }
  w[kind].splice(index, 1)
  replenish(w, kind, Math.round(p.x / ((HALF_WIDTH * 2) / 3)))
}

function release(c: Cell): void {
  c.target = null
  c.feeding = 0
}

export function reach(c: Cell): number {
  return c.r + (c.trait === 'filter' ? 116 : 72)
}

// A held button binds to one prey. Crossing another prey never steals partial progress.
function capture(w: World, c: Cell, aim: Vec | null): void {
  let i = c.target === null ? -1 : w.prey.findIndex((p) => p.id === c.target)
  if (i < 0) {
    release(c)
    let best = Infinity
    const aimAngle = aim ? heading(c, aim) : 0
    for (let j = 0; j < w.prey.length; j++) {
      const p = w.prey[j]
      // A single prey cannot be digested by several relatives at once.
      if (p.id === w.player.target || w.family.some((relative) => relative.target === p.id)) continue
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
  c.angle = turn(c.angle, heading(c, p), 14 * DT)
  c.feeding = Math.min(1, c.feeding + DT / FEED_TIME)
  const inward = Math.min(1, DT * (0.65 + 2 * c.feeding))
  // Pull the prey into the leading edge, avoiding a sudden turn as it crosses the centre.
  p.x += (c.x + Math.cos(c.angle) * 37 - p.x) * inward
  p.y += (c.y + Math.sin(c.angle) * 37 - p.y) * inward
  if (c.feeding >= 1 - 1e-9) {
    eat(w, c, 'prey', i)
    release(c)
  }
}

export function swim(w: World, c: Cell, input: Input): void {
  c.hurt = countdown(c.hurt)
  c.grace = countdown(c.grace || 0)
  c.dash = countdown(c.dash)
  c.cooldown = countdown(c.cooldown)
  const moving = input.x !== 0 || input.y !== 0
  const direction = moving ? Math.atan2(input.y, input.x) : input.aim ? heading(c, input.aim) : c.angle
  if (input.dash && c.cooldown === 0 && c.energy > 4) {
    c.dash = 0.22
    c.cooldown = DASH_COOLDOWN
    c.energy -= 4
    c.angle = direction
    release(c)
    emit(w, 'dash', c)
  }
  if (input.feed && !c.dash) capture(w, c, input.aim)
  else release(c)

  if (c.dash) {
    c.vx = Math.cos(c.angle) * 830
    c.vy = Math.sin(c.angle) * 830
  } else {
    const speedFactor = c.trait === 'speed' ? 1.3 : c.trait === 'filter' ? 0.88 : 1
    const maxSpeed = 205 * speedFactor * (c.feeding > 0 ? 0.25 : 1)
    const speed = moving ? maxSpeed : 0
    c.vx += (speed * Math.cos(direction) - c.vx) * 8 * DT
    c.vy += (speed * Math.sin(direction) - c.vy) * 8 * DT
    if (!c.feeding) c.angle = turn(c.angle, direction, DT * 9)
  }
  c.x += c.vx * DT
  c.y += c.vy * DT
  keepInside(c)
  const swimCost = 1.65 * (c.trait === 'speed' ? 1.2 : 1)
  c.energy = Math.max(0, c.energy - DT * (moving ? swimCost : 1))
  const sweep = c.r + (c.trait === 'filter' ? 28 : 0)
  for (let i = w.food.length - 1; i >= 0; i--) {
    const p = w.food[i]
    if (Math.abs(c.x - p.x) < sweep + p.r && distance(c, p) < sweep + p.r) eat(w, c, 'food', i)
  }
}

function countdown(seconds: number): number {
  return seconds <= DT + 1e-10 ? 0 : seconds - DT
}

export function hunt(w: World, h: Hunter, cells: Cell[]): void {
  h.timer = countdown(h.timer)
  if (h.state === 'roam') {
    let target = w.player
    for (const c of w.family) {
      if (distance(h, c) < distance(h, target)) target = c
    }
    const d = distance(h, target)
    if (w.time < 6 && d < 435) {
      h.angle = heading(target, h)
      advance(h, h.angle, 240)
    } else if (w.time >= 6 && d < 475 && !target.hurt && !target.grace) {
      h.angle = heading(h, target)
      h.state = 'warn'
      h.timer = WARNING_TIME
      emit(w, 'warn', h)
    } else {
      if (nearEdge(h)) h.angle = turn(h.angle, heading(h, center), DT * 1.8)
      else if (w.time >= 6 && d < 825) h.angle = turn(h.angle, heading(h, target), DT * 2)
      else h.angle += Math.sin(w.time * 0.52 + h.id) * DT * 0.5
      advance(h, h.angle, 84)
    }
  } else if (h.state === 'warn') {
    // The heading is locked for the entire warning and charge.
    if (h.timer <= 0) {
      h.state = 'attack'
      h.timer = 0.6
    }
  } else if (h.state === 'attack') {
    advance(h, h.angle, LUNGE_RANGE / 0.6)
    for (const c of cells) {
      if (c.dash || c.hurt || c.grace || distance(h, c) > c.r + 50) continue
      c.hurt = 1.55
      c.energy = Math.max(0, c.energy - (c.trait === 'armor' ? 12 : 24))
      c.vx += Math.cos(h.angle) * 480
      c.vy += Math.sin(h.angle) * 480
      release(c)
      if (c === w.player) emit(w, 'hurt', c)
    }
    if (h.timer <= 0) {
      h.state = 'recover'
      h.timer = 4.5
    }
  } else {
    if (nearEdge(h)) h.angle = turn(h.angle, heading(h, center), DT * 2)
    advance(h, h.angle, 47)
    if (h.timer <= 0) h.state = 'roam'
  }
}
