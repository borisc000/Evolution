import type { StageId } from '../campaign/types.ts'

export const fieldNotes = {
  '0A': {
    title: 'Autoensamblaje',
    fact: 'En el agua, algunas moléculas se agrupan espontáneamente. Aún se investiga qué papel tuvieron esos grupos en el origen de la vida.',
    model:
      'El campo y los colores son herramientas de juego. Con 12 motas de cada color empiezas 0B con siete segmentos. Con 20 de cada color, con ocho.',
  },
  '0B': {
    title: 'Permeabilidad selectiva',
    fact: 'Una bicapa cerrada puede dejar pasar moléculas pequeñas. En la difusión pasiva de este soluto neutro, el flujo neto va de mayor a menor concentración.',
    model:
      'El ámbar representa soluto y el azul, agua. E o el clic aceleran el intercambio en ambos sentidos. Suelta E en agua pobre y usa el pulso para reducir la pérdida.',
  },
  '1A': {
    title: 'Fisión binaria',
    fact: 'Muchas bacterias crecen, copian su ADN y se dividen. Cada célula hija recibe una copia del cromosoma.',
    model:
      'La corriente frena el cierre del tabique. Una hija recibe más energía y la otra, más carbono. Las proporciones y los tiempos son reglas del juego.',
  },
  '1B': {
    title: 'Fuentes de energía',
    fact: 'Los fotótrofos captan energía de la luz. Los quimiolitótrofos la obtienen al oxidar compuestos inorgánicos.',
    model:
      'Al elegir entre luz y minerales, decides en segundos una especialización que puede evolucionar a lo largo de muchas generaciones.',
  },
  '1C': {
    title: 'Endosimbiosis',
    fact: 'Las mitocondrias descienden de bacterias que pasaron a vivir dentro de otra célula y acabaron formando parte de ella.',
    model:
      'Aquí completas el núcleo antes de integrar al microbio azul. El orden en que ocurrieron estos procesos sigue en debate.',
  },
  '1D': {
    title: 'Selección natural',
    fact: 'Si un rasgo heredable ayuda a dejar más descendientes en un ambiente, puede volverse más frecuente con las generaciones.',
    model:
      'Aquí eliges un rasgo para una hija. En la naturaleza, las mutaciones pueden ser útiles, perjudiciales o neutras según el ambiente.',
  },
} satisfies Record<StageId, { title: string; fact: string; model: string }>
