import {
  distance,
  lagoonPartner,
  lagoonTarget,
  LINK_RANGE,
  type World,
  type Input,
  type Vec,
} from '../../src/sim/index.ts'

export function lagoonPilot(w: World): Input | 'toggle' | 0 | 1 {
  if (w.phase === 'daughter') return 1
  const p = w.player
  const l = w.lagoon!
  const partner = lagoonPartner(w)
  const target = lagoonTarget(w)
  if (partner && target) {
    if ((!l.linked && distance(p, partner) <= LINK_RANGE) || l.crossed) return 'toggle'
    return { x: target.x - p.x, y: target.y - p.y, feed: false, dash: false, aim: null }
  }
  const alert = w.hunters.find((h) => h.state === 'warn' && distance(p, h) < 540)
  if (alert) {
    const side =
      Math.sin(alert.angle) * (alert.x - p.x) + Math.cos(alert.angle) * (p.y - alert.y) < 0 ? -1 : 1
    return {
      x: -side * Math.sin(alert.angle),
      y: side * Math.cos(alert.angle),
      dash: alert.timer < 0.6,
      feed: false,
      aim: null,
    }
  }
  const closer = <T extends Vec>(a: T, b: T) => (distance(p, a) < distance(p, b) ? a : b)
  const prey = w.prey.length ? w.prey.reduce(closer) : p
  const food = w.food.length ? w.food.reduce(closer) : p
  const aim = p.vacuole ? food : prey
  return { x: aim.x - p.x, y: aim.y - p.y, feed: true, dash: false, aim: null }
}
