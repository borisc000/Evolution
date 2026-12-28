# Referencias de la etapa unicelular

La versión 0.2 de Evolution usa el [primer boceto](conceptos/boceto.png) como referencia para la escala, el color y la distribución del campo de observación. La bicapa se dibuja con dos hileras de partículas, los canales se muestran en ámbar y la cromatina se representa con hebras de puntos violetas.

## Código estudiado

Se descargaron y revisaron las partes pertinentes de estos seis proyectos. Los enlaces fijan las revisiones consultadas. Evolution incluye su propia implementación en TypeScript y Three.js. El repositorio y el HTML portátil no contienen los proyectos de referencia, sus recursos gráficos ni sus ejecutables.

| Proyecto y fuente consultada | Licencia consultada | Qué se tomó en cuenta |
|---|---|---|
| [Particle Lenia, cuaderno de Google Research](https://github.com/google-research/self-organising-systems/blob/3d5547ca48b60ecac459834e2c05c9ff5df87991/notebooks/particle_lenia.ipynb) | Apache 2.0 | La respuesta depende de la densidad del vecindario. En [cloud.ts](../src/render/cloud.ts), los granos dispersos tienden a juntarse y los que tienen muchos vecinos se separan. Se usa una aproximación local con inercia. |
| [Particle Life, motor de Tom Mohr](https://github.com/tom-mohr/particle-life/blob/3681fcb9519d82a42b8fc454d52d1dd6bce2e32c/src/main/java/com/particle_life/Physics.java) | GPLv3 | Las fuerzas pueden depender del tipo de cada participante y del sentido de la interacción. En [currents.ts](../src/sim/currents.ts) una presa sigue una nube y a su vez desplaza sus nutrientes. Una cuadrícula limita la búsqueda de vecinos. |
| [Thrive, transporte y absorción](https://github.com/Revolutionary-Games/Thrive/blob/30161e867840151b90abb8129fb33ac26b6298a8/src/microbe_stage/CompoundCloudPlane.cs) | GPLv3 o posterior, con excepción para mods | En [motion.ts](../src/sim/motion.ts) se conserva la fracción disponible de cada nube. Rozarla permite captar una parte. Cruzar el centro recoge el resto. El motor usa paquetes de nutrientes y trazadores visuales. |
| [ProtoEvo, receptores de adhesión](https://github.com/DylanCope/ProtoEvo/blob/824796cc962267cc30a4931cbcbfb22705764809/core/src/com/protoevo/biology/nodes/AdhesionReceptor.java) | Sin licencia declarada en la revisión consultada | Referencia conceptual para [el primer vínculo](../src/sim/index.ts). La célula con más energía cede una fracción de la diferencia de reservas. El flujo se limita a cinco unidades por segundo por vínculo. |
| [Artistoo, actividad y adhesión del contorno](https://github.com/ingewortel/artistoo/tree/e997d81213a5dcdfc40ad976a18958f412f00cc9/src/hamiltonian) | MIT | Se comparó el modelo de actividad local con el [anillo elástico](../src/art/cortex.ts). Se mantuvo el anillo. Los 160 nodos conservan velocidad y transmiten el desplazamiento a los vecinos cuando cesa el estímulo. |
| [The Life Engine, coste de movilidad](https://github.com/MaxRobinsonTheGreat/LifeEngine/blob/15bb2fe444d3c5c0024dc92183fbda8249813fbb/src/Organism/Organism.js) | GPLv3 | Se contrastó el coste adicional de reproducción por movilidad con la especialización de Evolution. Se mantuvo el coste durante el nado de la velocista, visible en su gasto de energía. |

Moteborn y Gochitama siguen como referencias de diseño para los cambios de forma y especialización, según la [investigación inicial](Evolution-etapa-celular.pdf). No se atribuye a sus imágenes o código una licencia abierta.

## Cómo observar el resultado

1. Pulsa **V** al comenzar. El tiempo avanza a la mitad de la velocidad habitual y las etiquetas siguen las estructuras en movimiento.
2. Mantén **E**. La membrana despliega dos pseudópodos alrededor de la presa azul. La barra lateral muestra el progreso.
3. Nada hacia la nube ámbar y roza su borde. Los granos se desplazan y disminuyen desde la zona de contacto. Comprueba el cambio en energía y biomasa.
4. Tras dos divisiones, acércate a otra célula de tu linaje con reservas distintas. Un punto recorre la unión en el sentido del intercambio.

El modelo es una abstracción de juego. Una nube cuenta como un recurso divisible. Los puntos que la representan y las partículas suspendidas en el agua no añaden masa a la simulación por sí solos.
