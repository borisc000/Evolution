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
    fact: 'Los fotótrofos captan luz. Los quimiolitótrofos oxidan compuestos inorgánicos transfiriendo electrones a un aceptor.',
    model:
      'Ambas rutas usan carbono orgánico. La barra de energía resume el trabajo que puede realizar la célula.',
  },
  '1C': {
    title: 'Endosimbiosis',
    fact: 'Las mitocondrias descienden de bacterias que pasaron a vivir dentro de otra célula y acabaron formando parte de ella.',
    model:
      'El orden de aparición del núcleo y de la endosimbiosis sigue en debate. El intercambio de carbono por energía y las dos marcas son simplificaciones.',
  },
  '1D': {
    title: 'Fagocitosis y parentesco',
    fact: 'En la fagocitosis, la membrana rodea el alimento y forma una vesícula. Las enzimas digieren su contenido antes de que la célula aproveche los nutrientes.',
    model:
      'Cada hija ya tiene sus rasgos al nacer. El vínculo reversible representa una posible cooperación entre células autónomas. La energía resume el alimento transferido.',
  },
} satisfies Record<StageId, { title: string; fact: string; model: string }>
