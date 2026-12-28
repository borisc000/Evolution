// Units are world units and seconds. Keep all randomness in the saved world.
export const HALF_WIDTH = 2700
export const HALF_HEIGHT = 1300
export const FIXED_DT = 1 / 60
export const DASH_COOLDOWN = 2.5
export const WARNING_TIME = 1.05
export const LUNGE_RANGE = 610
export const FEED_TIME = 1.25

export type Trait = 'base' | 'speed' | 'filter' | 'armor'
export interface Vec {
  x: number
  y: number
}
export interface Input extends Vec {
  aim: Vec | null
  feed: boolean
  dash: boolean
}
export interface Food extends Vec {
  id: number
  r: number
  // Unabsorbed fraction of a nutrient cloud. Missing means a full cloud.
  remaining?: number
  // Older snapshots lack momentum. On their first tick they start at rest.
  vx?: number
  vy?: number
}
export interface Prey extends Food {
  angle: number
  spin?: number
}
export interface Cell extends Prey {
  vx: number
  vy: number
  energy: number
  // Units per second exchanged with the player. Positive means this cell donates.
  energyFlow?: number
  biomass: number
  generation: number
  trait: Trait
  feeding: number
  target: number | null
  dash: number
  cooldown: number
  hurt: number
  grace: number
  // Campaign 1D. A closed vacuole owns the prey until digestion is complete.
  vacuole?: { prey: Prey; progress: number }
  symbiont?: 1 | 2
  nextTrait?: Trait
}
export type Lagoon = {
  partner: number | null
  linked: boolean
  tension: number
  flow: number
  broken: number
  entered: boolean
  progress: number
  crossed: boolean
  passage?: { start: Vec; end: Vec; halfWidth: number }
}
export interface Hunter extends Prey {
  state: 'roam' | 'warn' | 'attack' | 'recover'
  timer: number
}

// food = nutrient, meal = captured prey, warn = committed attack direction,
// split = daughters created, inherit = control transferred after a death.
export type EventType =
  | 'food'
  | 'meal'
  | 'dash'
  | 'hurt'
  | 'warn'
  | 'split'
  | 'inherit'
  | 'won'
  | 'lost'
export type StageBonus = 'ready' | 'later' | 'focus' | 'mobility'
export interface World {
  lagoon?: Lagoon
  bonus?: StageBonus
  // The 1B metabolic pathway belongs to this lineage, including its descendants.
  metabolism?: 'light' | 'mineral'
  time: number
  phase: 'playing' | 'trait' | 'daughter' | 'won' | 'lost'
  player: Cell
  family: Cell[]
  food: Food[]
  prey: Prey[]
  hunters: Hunter[]
  divisions: number
  meals: number
  daughters: Cell[]
  events: (Vec & { type: EventType })[]
  adhesion: boolean
  adhesionAt?: number
  rng: number
  nextId: number
  remainder: number
}

export function habitatAt(pos: Vec): string {
  if (pos.x < -HALF_WIDTH / 3) return 'Bosque de algas'
  if (pos.x > HALF_WIDTH / 3) return 'Fosa mineral'
  return 'Laguna cálida'
}

export function random(w: World): number {
  w.rng = (Math.imul(w.rng, 1664525) + 1013904223) >>> 0
  return w.rng / 4294967296
}

export function distance(a: Vec, b: Vec): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function keepInside(p: Food): void {
  const xLimit = HALF_WIDTH - p.r
  const yLimit = HALF_HEIGHT - p.r
  p.x = Math.min(xLimit, Math.max(-xLimit, p.x))
  p.y = Math.min(yLimit, Math.max(-yLimit, p.y))
}

export function newCell(id: number, pos: Vec, trait: Trait, generation: number): Cell {
  return {
    id,
    x: pos.x,
    y: pos.y,
    r: 100,
    angle: -0.34,
    vx: 0,
    vy: 0,
    energy: 78,
    biomass: 18,
    trait,
    generation,
    feeding: 0,
    target: null,
    dash: 0,
    cooldown: 0,
    hurt: 0,
    grace: 0,
  }
}

function spawnHunter(w: World, x: number, y: number, angle: number): void {
  w.hunters.push({ id: w.nextId++, x, y, angle, r: 95, state: 'roam', timer: 0 })
}

// Replenish a habitat away from the player instead of popping fresh food in front of them.
export function replenish(w: World, kind: 'food' | 'prey', zone: number, initial = false): void {
  let x = 0
  let y = 0
  for (let i = 0; i < 16; i++) {
    x = ((zone + (random(w) - 0.5) * 0.94) * HALF_WIDTH * 2) / 3
    y = (random(w) - 0.5) * (HALF_HEIGHT - 48) * 2
    if (initial ? Math.abs(x) > 770 || Math.abs(y) > 460 : distance({ x, y }, w.player) > 820) break
  }
  const id = w.nextId++
  if (kind === 'prey') {
    w.prey.push({ id, x, y, r: 21 + random(w) * 8, angle: random(w) * Math.PI * 2 })
  } else {
    w.food.push({ id, x, y, r: 7 + random(w) * 6 })
  }
}

export function createWorld(seed: number): World {
  const w: World = {
    time: 0,
    phase: 'playing',
    rng: seed >>> 0,
    remainder: 0,
    nextId: 2,
    player: newCell(1, { x: 0, y: 0 }, 'base', 1),
    family: [],
    prey: [],
    food: [],
    hunters: [],
    daughters: [],
    events: [],
    divisions: 0,
    meals: 0,
    adhesion: false,
  }
  const prey = [
    [170, -58, 25],
    [-405, 172, 27],
    [-552, -272, 24],
    [385, 135, 30],
  ]
  for (const [x, y, r] of prey) {
    w.prey.push({ id: w.nextId++, x, y, r, angle: random(w) * Math.PI * 2 })
  }
  const trail = [
    [231, -95],
    [289, -132],
    [322, -101],
    [352, -150],
    [376, -139],
    [411, -173],
    [432, -148],
    [-198, -257],
    [-270, -275],
    [-368, -191],
    [-300, 189],
    [226, 362],
    [-650, 121],
  ]
  for (const [x, y] of trail) w.food.push({ id: w.nextId++, x, y, r: 7 + random(w) * 6 })
  // Dense nutrients in the forest, larger prey in the mineral trench.
  for (const [zone, nutrients, meals] of [
    [-1, 85, 9],
    [0, 43, 14],
    [1, 32, 28],
  ]) {
    for (let i = 0; i < nutrients; i++) replenish(w, 'food', zone, true)
    for (let i = 0; i < meals; i++) replenish(w, 'prey', zone, true)
  }
  spawnHunter(w, 751, -328, 2.65)
  spawnHunter(w, -1400, 480, 1.1)
  spawnHunter(w, -625, -915, -0.9)
  spawnHunter(w, 1040, 860, -1.9)
  spawnHunter(w, 1850, -530, 2.1)
  spawnHunter(w, 2180, 540, 0.2)
  return w
}
