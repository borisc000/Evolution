import type { Trait } from '../sim/world.ts'

export const traits = {
  base: ['Generalista', 'Metabolismo equilibrado', 'Sin especialización'],
  speed: ['Velocista', 'Nado un 30 % más rápido', 'Gasta un 20 % más al nadar'],
  filter: ['Filtradora', 'Un 50 % más de nutrientes por contacto', 'Nada un 12 % más lento'],
  armor: ['Acorazada', 'Recibe la mitad del daño', 'Gana un 10 % menos de biomasa'],
} satisfies Record<Trait, string[]>

// One daughter already keeps the parent's trait. Every other trait is available.
export function alternatives(active: Trait): Trait[] {
  return (Object.keys(traits) as Trait[]).filter((t) => t !== active)
}
