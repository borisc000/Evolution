export type Membrane = 'rapid' | 'retentive'

const permeability: Record<Membrane, number> = { rapid: 0.24, retentive: 0.075 }

/**
 * A fixed local reservoir drives a neutral solute across a game membrane.
 * The returned concentration is the end of the step. Fluxes are step averages
 * in normalized concentration per second, or instantaneous values at dt = 0.
 */
export function exchange(
  inside: number,
  outside: number,
  membrane: Membrane,
  active: boolean,
  focus: boolean,
  pulse: boolean,
  dt: number,
): { inside: number; inflow: number; outflow: number; net: number } {
  const gradient = outside - inside
  let rate = permeability[membrane]
  if (active) rate *= 1.6
  if (active && focus && gradient > 0) rate /= 0.7
  if (pulse && gradient < 0) rate *= 0.14

  // Exact relaxation for a constant reservoir. expm1 keeps short steps accurate.
  // The step closes a fraction of the gap, so it cannot cross equilibrium.
  const seconds = Number.isFinite(dt) && dt > 0 ? dt : 0
  const fraction = -Math.expm1(-rate * seconds)
  const next = fraction === 1 ? outside : inside + gradient * fraction
  const net = gradient * (seconds ? Math.min(rate, fraction / seconds) : rate)

  // The incoming rate is constant. Integrate the changing outgoing rate via
  // mass balance so both directions remain visible at nonzero equilibrium.
  const inflow = rate * outside
  const outflow = inflow - net
  return { inside: next, inflow, outflow, net }
}
