import {
  distance,
  FIXED_DT as dt,
  HALF_HEIGHT,
  HALF_WIDTH,
  keepInside,
  random,
  type Cell,
  type Lagoon,
  type Trait,
  type Vec,
  type World,
} from './world.ts'

export const DIGEST_TIME = 3.8
export const LINK_RANGE = 305
export const BREAK_RANGE = 353
const rest = 213
const variants: Trait[] = ['base', 'speed', 'filter', 'armor']

// Variation is assigned at birth, before the player knows the next habitat.
// The symbiont identifier follows the chosen lineage, including cousins.
export function markBranch(w: World, c: Cell, inherited: 1 | 2) {
  c.symbiont = inherited
  const choices = variants.filter((t) => t !== c.trait)
  c.nextTrait = choices[Math.floor(random(w) * choices.length)]
}

export function lagoonPartner(w: World) {
  return w.family.find((c) => c.id === w.lagoon?.partner)
}

function detach(w: World, broken = false) {
  const l = w.lagoon!
  const relative = lagoonPartner(w)
  if (relative) relative.energyFlow = 0
  l.linked = false
  l.tension = l.flow = 0
  l.broken = broken ? 2.5 : 0
  if (!w.adhesion) {
    l.entered = l.crossed = false
    l.progress = 0
  }
}

// Open the channel ahead of this actual division. Leave room on the other
// bank for both centres, even if the mother divided against a map edge.
export function crossing(w: World, relative: Cell) {
  const l = w.lagoon!
  detach(w)
  l.partner = relative.id
  const side = w.player.x > 0 ? -1 : 1
  const y = Math.max(-820, Math.min(820, w.player.y))
  l.passage = {
    start: { x: w.player.x + side * 355, y },
    end: { x: w.player.x + side * 1915, y },
    halfWidth: 355,
  }
}

export function inPassage(w: World, p: Vec) {
  const gate = w.lagoon?.passage
  return (
    !!gate &&
    Math.abs(p.y - gate.start.y) <= gate.halfWidth &&
    (p.x - gate.start.x) * (p.x - gate.end.x) <= 0
  )
}

// Advection clears food into the banks instead of silently deleting it.
export function bankCurrent(w: World, p: Vec) {
  const gate = w.lagoon?.passage
  if (!gate || !inPassage(w, p)) return 0
  const offset = p.y - gate.start.y
  return (offset < 0 ? -1 : 1) * (105 - (72 * Math.abs(offset)) / gate.halfWidth)
}

export function lagoonTarget(w: World): Vec | undefined {
  const l = w.lagoon,
    g = l?.passage
  if (!l || !g || w.adhesion) return
  const partner = lagoonPartner(w)
  if (!partner || !l.linked || l.crossed) return partner
  const sign = Math.sign(g.end.x - g.start.x)
  if (!l.entered) return { x: g.start.x - sign * 125, y: g.start.y }
  return { x: g.end.x + sign * (rest + 55), y: g.end.y }
}

export function toggleLink(w: World): boolean {
  const l = w.lagoon
  if (!l || w.phase !== 'playing' || w.divisions < 2 || w.player.energy <= 0) return false
  w.events.length = 0
  if (l.linked) {
    const other = lagoonPartner(w)
    if (!other || other.energy <= 0 || distance(w.player, other) > BREAK_RANGE) {
      detach(w, true)
      return false
    }
    if (l.crossed && !w.adhesion) {
      w.adhesion = true
      w.adhesionAt = w.time
      delete w.bonus
      w.phase = 'won'
      w.events.push({ type: 'won', x: w.player.x, y: w.player.y })
    }
    detach(w)
    if (w.adhesion) l.partner = null
    return true
  }
  const mate = w.adhesion ? nearest(w) : lagoonPartner(w)
  if (!mate || mate.energy <= 0 || distance(w.player, mate) > LINK_RANGE) return false
  l.partner = mate.id
  l.linked = true
  l.broken = 0
  return true
}

function nearest(w: World) {
  let closest: Cell | undefined
  for (const c of w.family) {
    if (c.energy > 0 && (!closest || distance(c, w.player) < distance(closest, w.player)))
      closest = c
  }
  return closest
}

export function restorePartner(w: World, changedHost = false) {
  const l = w.lagoon!
  if (changedHost || (l.partner !== null && !lagoonPartner(w))) {
    detach(w)
    l.partner = null
  }
  if (l.partner === null && !w.adhesion && w.divisions >= 2) {
    const c = nearest(w)
    if (c) crossing(w, c)
  }
}

// Conductance is limited by both the gradient and throughput. The same
// amount is debited and credited before metabolism resumes on the next tick.
export function updateLink(w: World) {
  const l = w.lagoon!
  for (const c of w.family) c.energyFlow = 0
  l.broken = Math.max(0, l.broken - dt)
  if (!l.linked) return
  const a = w.player,
    b = lagoonPartner(w)
  if (!b || a.energy <= 0 || b.energy <= 0) {
    detach(w)
    return
  }
  const d = distance(a, b)
  if (d > BREAK_RANGE) {
    detach(w, true)
    return
  }
  const dx = d ? (b.x - a.x) / d : 1,
    dy = d ? (b.y - a.y) / d : 0
  // Membranes repel on contact. The elastic link resists extension, but a
  // hard dash or an impact can still stretch it past the rupture length.
  const extension = d - rest
  const delta = extension < 0 ? extension * 0.15 : extension * dt * 0.65
  a.x += dx * delta
  a.y += dy * delta
  b.x -= dx * delta
  b.y -= dy * delta
  keepInside(a)
  keepInside(b)
  l.tension = Math.max(0, extension / (BREAK_RANGE - rest))
  l.flow = b.energyFlow = Math.max(-6, Math.min(6, (b.energy - a.energy) * 0.45))
  a.energy += l.flow * dt
  b.energy -= l.flow * dt

  const g = l.passage
  if (!g || w.adhesion || l.crossed) return
  const sign = Math.sign(g.end.x - g.start.x)
  const x = (a.x - g.start.x) * sign,
    y = (b.x - g.start.x) * sign
  const inBand = Math.max(Math.abs(a.y - g.start.y), Math.abs(b.y - g.start.y)) <= g.halfWidth
  if (!inBand) l.entered = false
  else if (Math.max(x, y) <= 195 && Math.min(x, y) >= -560) l.entered = true
  l.progress = l.entered
    ? Math.max(0, Math.min(1, Math.min(x, y) / Math.abs(g.end.x - g.start.x)))
    : 0
  l.crossed = l.progress === 1
}

export function lagoonReadout(w: World) {
  const l = w.lagoon!,
    c = w.player
  const progress = w.adhesion
    ? 1
    : w.divisions < 2
      ? (w.divisions + c.biomass / 100) * 0.38
      : 0.76 + 0.22 * l.progress
  const text = (status: string, hint: string) => ({ status, hint, progress })
  if (w.phase === 'lost')
    return text('Linaje perdido', 'Vuelve a intentarlo con la reserva de tu linaje.')
  if (w.adhesion)
    return text(
      'Vínculo completado',
      l.linked ? 'Q suelta el vínculo.' : 'Usa Q junto a una pariente para volver a unirte.',
    )
  if (w.divisions >= 2) {
    const b = lagoonPartner(w)
    if (!b) return text('Recupera el linaje', 'Crece hasta dividirte y vuelve a tener una hermana.')
    if (l.broken) return text('Vínculo roto', 'Acércate a tu hermana y pulsa Q para reunirte.')
    if (!l.linked)
      return text(
        'Primer vínculo',
        distance(c, b) <= LINK_RANGE
          ? 'Pulsa Q para unirte a la pariente señalada.'
          : 'Acércate a la pariente señalada y pulsa Q.',
      )
    if (l.crossed)
      return text('Ambas cruzaron', 'Pulsa Q para soltar el vínculo y completar el cruce.')
    if (l.tension > 0.64)
      return text('Vínculo en tensión', 'Reduce la velocidad y espera a tu pariente.')
    return l.entered
      ? text('Cruza la zona pobre', 'Sigue la flecha sin impulsarte. Ambas deben salir.')
      : text('Entrada al paso', 'Lleva a tu pariente a la entrada señalada.')
  }
  if (c.vacuole)
    return text(
      'Digestión en curso',
      'La vacuola limita tu velocidad e impulso. Busca nutrientes ámbar.',
    )
  if (c.target !== null)
    return text(
      'Captura en curso',
      'Suelta E o el clic antes del cierre para dejar escapar la presa.',
    )
  return text(
    'Divisiones ' + w.divisions + '/2',
    'Recoge ámbar y mantén E junto a presas azules para crecer.',
  )
}

export function validLagoon(w: World) {
  const l = w.lagoon
  const fraction = (n: number) => Number.isFinite(n) && n >= 0 && n <= 1
  if (
    !l ||
    typeof w.adhesion !== 'boolean' ||
    w.phase === 'trait' ||
    !Array.isArray(w.family) ||
    !Array.isArray(w.daughters) ||
    w.daughters.length !== (w.phase === 'daughter' ? 2 : 0) ||
    !Array.isArray(w.prey) ||
    !w.player ||
    !Number.isInteger(w.divisions) ||
    w.divisions < 0 ||
    !fraction(l.progress) ||
    !fraction(l.tension) ||
    !Number.isFinite(l.flow) ||
    Math.abs(l.flow) > 6 ||
    !Number.isFinite(l.broken) ||
    l.broken < 0 ||
    typeof l.linked !== 'boolean' ||
    typeof l.entered !== 'boolean' ||
    typeof l.crossed !== 'boolean'
  )
    return false
  const cells = [w.player, ...w.family, ...w.daughters]
  const ids = new Set<number>()
  for (const p of w.prey) {
    if (!p || !Number.isInteger(p.id) || ids.has(p.id)) return false
    ids.add(p.id)
  }
  for (const c of cells) {
    if (
      !c ||
      (c.symbiont !== 1 && c.symbiont !== 2) ||
      !c.nextTrait ||
      !variants.includes(c.nextTrait) ||
      c.nextTrait === c.trait ||
      !variants.includes(c.trait) ||
      c.symbiont !== w.player.symbiont ||
      ![c.x, c.y, c.energy, c.biomass, c.r, c.vx, c.vy, c.angle].every(Number.isFinite) ||
      c.energy < 0 ||
      c.energy > 100 ||
      !fraction(c.biomass / 100) ||
      !fraction(c.feeding) ||
      !Number.isInteger(c.id) ||
      ids.has(c.id)
    )
      return false
    ids.add(c.id)
    if (c.vacuole !== undefined) {
      const v = c.vacuole
      if (
        !v ||
        !fraction(v.progress) ||
        v.progress >= 1 ||
        !v.prey ||
        c.target !== null ||
        c.feeding !== 0 ||
        !Number.isInteger(v.prey.id) ||
        ids.has(v.prey.id) ||
        !(v.prey.r > 0) ||
        ![v.prey.x, v.prey.y, v.prey.r, v.prey.angle].every(Number.isFinite)
      )
        return false
      ids.add(v.prey.id)
    }
  }
  const g = l.passage
  if (
    g !== undefined &&
    (!g?.start ||
      !g.end ||
      !(g.halfWidth > 0) ||
      !Number.isFinite(g.start.x + g.start.y + g.end.x + g.end.y + g.halfWidth) ||
      g.start.y !== g.end.y ||
      g.start.x === g.end.x ||
      Math.abs(g.start.y) + g.halfWidth > HALF_HEIGHT ||
      Math.max(Math.abs(g.start.x), Math.abs(g.end.x)) > HALF_WIDTH)
  )
    return false
  if (l.partner !== null && (!lagoonPartner(w) || w.divisions < 2)) return false
  if (l.linked && l.partner === null) return false
  if (!l.linked && (l.tension || l.flow)) return false
  if (l.crossed !== (l.progress === 1) || (!l.entered && l.progress > 0)) return false
  if (!w.adhesion && l.entered && !l.linked) return false
  if (w.divisions >= 2 && !w.adhesion && (!g || (w.family.length && l.partner === null)))
    return false
  if (w.adhesion && (w.divisions < 2 || !l.crossed)) return false
  if (w.phase === 'won' && !w.adhesion) return false
  return true
}

export function initialLagoon(w: World): Lagoon {
  return {
    partner: null,
    linked: false,
    tension: 0,
    flow: 0,
    progress: w.adhesion ? 1 : 0,
    entered: w.adhesion,
    crossed: w.adhesion,
    broken: 0,
  }
}
