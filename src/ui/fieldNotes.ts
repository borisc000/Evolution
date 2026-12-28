import type { StageId } from '../campaign/types.ts'

export const fieldNotes = {
  '0A': {
    title: 'Autoensamblaje',
    fact: 'En el agua, algunas moléculas se agrupan espontáneamente. Aún se investiga qué papel tuvieron esos grupos en el origen de la vida.',
    model:
      'Aquí estabilizas cada agregado con cuatro partículas turquesa y cuatro ámbar. Esa proporción es una regla del juego.',
  },
  '0B': {
    title: 'Permeabilidad selectiva',
    fact: 'Incluso cuando está cerrada, una membrana de lípidos deja pasar algunas moléculas con más facilidad que otras.',
    model:
      'En tu vesícula, los nutrientes escapan por los huecos. El juego detiene todas las fugas al completar los 20 segmentos.',
  },
  '1A': {
    title: 'Fisión binaria',
    fact: 'Muchas bacterias crecen, copian su ADN y se dividen. Cada célula hija recibe una copia del cromosoma.',
    model:
      'Las nubes ámbar alimentan tu crecimiento. En el juego, la división comienza automáticamente al reunir 100 unidades de biomasa.',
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
