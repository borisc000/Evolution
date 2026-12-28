import type { Cell, Food } from '../sim/world.ts'

export const nodeCount = 160
const step = 1 / 120

// A damped elastic ring rides on the large swimming waves. Nutrient patches
// tug locally, while nearby hunters push in the opposite direction. The
// response propagates to adjacent nodes and persists after contact ends.
export class Cortex {
  readonly offset = new Float32Array(nodeCount)
  private velocity = new Float32Array(nodeCount)
  private force = new Float32Array(nodeCount)
  private remainder = 0

  advance(dt: number, cell: Cell, heading: number, food: Food[], predators: Food[]) {
    this.remainder += Math.min(0.1, dt)
    if (this.remainder < step) return
    this.force.fill(0)
    this.stimulate(cell, heading, food, cell.trait === 'filter' ? 256 : 224, 23)
    this.stimulate(cell, heading, predators, 282, -19)
    while (this.remainder >= step - 1e-10) {
      this.remainder -= step
      this.integrate()
    }
  }

  private stimulate(
    cell: Cell,
    heading: number,
    particles: Food[],
    range: number,
    strength: number,
  ) {
    const tau = Math.PI * 2
    for (const p of particles) {
      const dx = p.x - cell.x,
        dy = p.y - cell.y
      const d2 = dx * dx + dy * dy
      if (d2 >= range * range) continue
      const intensity = strength * Math.min(1, (range - Math.sqrt(d2)) / (range - cell.r))
      const turn = (Math.atan2(dy, dx) - heading) / tau
      const index = (turn - Math.floor(turn)) * nodeCount
      // Compact support around the local contact, including across node 0.
      for (let i = Math.ceil(index - 15); i <= index + 15; i++) {
        const weight = 1 - ((i - index) / 15) ** 2
        this.force[(i + nodeCount) % nodeCount] += intensity * weight * weight
      }
    }
  }

  private integrate() {
    const u = this.offset
    for (let i = 0; i < nodeCount; ++i) {
      const tension = u[(i + nodeCount - 1) % nodeCount] + u[(i + 1) % nodeCount] - 2 * u[i]
      const force = 16 * Math.tanh(this.force[i] / 16)
      this.velocity[i] += step * (2700 * tension + 132 * (force - u[i]) - 13 * this.velocity[i])
    }
    for (let i = 0; i < nodeCount; ++i) u[i] += this.velocity[i] * step
  }
}
