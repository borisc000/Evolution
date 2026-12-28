# Evolution · Del origen al protista

Juego de evolución para navegador de escritorio, hecho con Three.js y TypeScript. La campaña empieza con partículas libres y termina cuando dos generaciones de protistas pueden intercambiar energía.

**[Descargar Evolution 0.4.0 para jugar sin instalación](https://github.com/borisc000/Evolution/raw/refs/heads/main/demo/Evolution.html)** · [Ver las seis etapas](docs/capturas/etapas.png) · [Abrir el microscopio](docs/capturas/microscopio.png)

Guarda `Evolution.html` y ábrelo en un navegador de escritorio con WebGL 2 y aceleración gráfica. El juego incluye sus recursos en ese archivo y funciona sin conexión.

![Protocélula en el microscopio. Las flechas indican las entradas y salidas del soluto ámbar](docs/capturas/difusion.png)

## 0.4 · Una membrana, dos estrategias

Para ir directamente a la protocélula, abre **G** y elige **0B**. En la versión web también puedes abrir `/?practice=0B` para practicar sin alterar la campaña.

1. **Cierra la abertura.** Apunta hacia los lípidos turquesa con WASD y mantén **E**. También puedes mantener el clic sobre un lípido o un agregado violeta que se haya escapado. **Espacio** impide fugas de agregados durante el pulso. Cuantos más retengas, mayor será tu reserva inicial.
2. **Elige una [membrana](docs/capturas/membranas.png).** La rápida se llena antes en agua rica en soluto. La retentiva tarda más en llenarse y pierde menos al salir de la nube.
3. **Cruza el [Remanso, el Meandro y el Estrecho](docs/capturas/corriente.png).** Mantén **E** en el centro de la nube para iniciar cada tramo. Sigue su trayectoria punteada o toma el atajo al círculo. Necesitas un 20 %, un 27 % y un 34 % de reserva al llegar a cada destino. Si te falta, regresa a la nube. Al final de su recorrido se queda cerca del círculo.
4. **Observa qué cambia con V.** El ámbar representa un soluto neutro, el azul sigue la corriente y el violeta marca los agregados retenidos. E o el clic aceleran el intercambio en ambos sentidos. En agua pobre, prueba a soltar E y usar Espacio para perder menos soluto.
5. **Compara los resultados.** Al terminar, prueba la otra membrana. Volverás al momento del cierre con la misma semilla, la misma reserva y la ventaja que tenías entonces. El cuaderno compara los dos últimos cruces. Las maniobras pueden variar. Al pasar a 1A se utiliza la reserva del último intento y **N** permite volver a consultar las curvas.

![El cuaderno compara el mismo recorrido con ambas membranas](docs/capturas/cuaderno.png)

## Primera partida

Mueve el campo de atracción con **WASD** y mantén **E** cerca de las partículas turquesa y ámbar. También puedes mantener pulsado el botón izquierdo y guiar el campo con el ratón. Cuando reúnas cuatro de cada color, sigue atrayéndolas hasta que se estabilicen. El panel de la derecha muestra qué falta para completar la etapa. Pulsa **Enter** para avanzar una vez alcanzado el hito.

| Etapa | Hito | Qué pasa a la siguiente etapa |
|---|---|---|
| [0A · Química prebiótica](docs/capturas/origen.png) | Forma seis agregados de ocho partículas. | Las 48 partículas enlazadas pasan al interior de una vesícula. |
| [0B · Protocélula](docs/capturas/vesicula.png) | Cierra los 20 segmentos, elige la permeabilidad y cruza las tres corrientes. | La reserva final alimenta el crecimiento en 1A. |
| [1A · Célula procariota](docs/capturas/division.png) | Absorbe nubes ámbar y transforma la reserva en 100 de biomasa para dividirte. | Sigues a una de las hijas, con parte de la energía acumulada. |
| [1B · Especialización metabólica](docs/capturas/eleccion.png) | Elige luz o minerales. Completa el medidor aprovechando varias fuentes de energía. | El metabolismo se conserva en 1C y 1D. |
| [1C · Célula eucariota](docs/capturas/simbionte.png) | Reúne cuatro nubes violetas para organizar el núcleo. Mantén E cerca del microbio azul hasta integrarlo. | El núcleo y el endosimbionte permanecen visibles en el protista. |
| [1D · Protista complejo](docs/capturas/evolution.png) | Aliméntate, esquiva a los cazadores y completa dos divisiones en la laguna. | Se desbloquea la adhesión. Puedes seguir explorando y compartir energía con tu linaje. |

La secuencia condensa procesos biológicos en hitos de juego. El número de partículas, los tiempos y el orden de aparición de las estructuras son decisiones de diseño. La evolución real tiene múltiples ramificaciones y el origen de la vida sigue siendo un campo de investigación.

### Una ventaja durante cada etapa

Al lograr el primer objetivo parcial, el juego se pausa para que puedas elegir. **1** mejora la acción de E o del clic. **2** mejora el pulso o el impulso de Espacio. Puedes pulsar **Esc** para decidir después y **R** para abrir las opciones. La ayuda **H** incluye una nota científica y explica cómo se representa el fenómeno en el juego.

![Elección de una ventaja al estabilizar dos agregados](docs/capturas/ventajas.png)

| Etapa | Cómo desbloquearla | 1 · E o clic | 2 · Espacio |
|---|---|---|---|
| 0A | Estabiliza dos agregados | 25 % más alcance | Doble duración del pulso |
| 0B | Reúne 12 segmentos | 30 % menos tiempo de captación de lípidos y de carga en agua rica | Doble duración del pulso protector |
| 1A | Alcanza 35 de biomasa | Conversión de reserva un 30 % más rápida | 30 % menos tiempo de recarga |
| 1B | Llega al 40 % de especialización | Captación un 25 % más rápida | 30 % menos tiempo de recarga |
| 1C | Forma el 50 % del núcleo | Formación del núcleo e integración un 25 % más rápidas | 30 % menos tiempo de recarga |
| 1D | Logra dos capturas o alcanza 40 de biomasa | 25 % menos tiempo para engullir | 30 % menos tiempo de recarga |

Solo puedes elegir una vez por etapa. La elección se guarda al recargar y termina al superar o reiniciar la etapa. En 1D acompaña a la hija que controlas hasta el primer vínculo. La ruta metabólica se hereda por separado. El juego se detiene al cerrar la ventana o cambiar de pestaña.

### Dos rutas metabólicas

- **1 · Luz.** Sigue las manchas móviles y mantén E o el clic para especializarte. Quedarte quieto recupera energía sin avanzar la especialización. En 1B y 1C recuperas energía más rápido en reposo. En 1D puedes recuperar energía al detenerte en la laguna cálida o el bosque de algas.
- **2 · Minerales.** Visita las fuentes fijas y mantén E durante sus pulsos. El impulso tarda menos en recargarse en 1B y 1C. En 1D las nubes de alimento de la fosa mineral aportan el doble de energía.

### Supervivencia en 1D

Mantén E junto a una presa azul para engullirla. Cruza de lado la trayectoria roja de un cazador usando el impulso. Con 100 de biomasa [eliges un rasgo](docs/capturas/rasgos.png) para una hija y decides a cuál seguir. La otra busca alimento, esquiva cazadores y puede reproducirse por su cuenta. Si pierdes tu célula, continúas con un familiar vivo. Tras la segunda división, dos células próximas del linaje pueden compartir energía cuando sus reservas son distintas. Un punto señala la dirección del intercambio.

## Controles y guardado

| Acción | Control |
|---|---|
| Mover el campo o nadar | WASD o flechas |
| Atraer, absorber, captar, integrar o engullir | Mantener E |
| Desplazarse e interactuar en 0A–1C | Mantener el clic izquierdo |
| Apuntar a una presa en 1D | Mantener el clic izquierdo sobre ella |
| Pulso en 0A y 0B, impulso desde 1A | Espacio |
| Avanzar tras completar un hito | Enter o botón del panel |
| Consultar la ventaja de etapa | R |
| Elegir ventaja, membrana, metabolismo, rasgo o hija | Clic o teclas numéricas |
| Microscopio a media velocidad | V |
| Consultar el cuaderno tras el cruce | N |
| Acercar o alejar | Rueda del ratón |
| Ver etapas y abrir una práctica | G |
| Ver etapas en 0A–1C o mapa y linaje en 1D | Tab |
| Ayuda de la etapa, sonido, pausa | H, M, Esc |

La campaña se guarda en el navegador cada pocos segundos, al pausar y al avanzar. Cada navegador y origen mantiene su propio guardado si permite almacenamiento local. **G** permite practicar otra etapa sin modificar la campaña. La práctica es temporal. Si existe una partida compatible de la versión 0.2 en el mismo navegador y origen, también puedes abrirla por separado desde ese menú.

Los guardados de 0.3 en 0B conservan los segmentos reunidos y los nutrientes aportan reserva al elegir membrana. Si 0B ya estaba completa puedes avanzar directamente.

**Reiniciar etapa** recupera el estado de entrada, incluidos los recursos que heredaste. Reiniciar 1B permite volver a elegir la ruta. **Nueva campaña** pide confirmación antes de empezar otra vez en 0A.

## Bajo el microscopio

Las etiquetas siguen las estructuras mientras nadas. La generalista tiene un flagelo y la velocista tiene dos. La filtradora genera corrientes con sus cilios y la acorazada lleva placas que reducen el daño. En 1D la velocidad se expresa en diámetros de referencia de la célula por segundo de simulación.

El movimiento combina corrientes y fuerzas locales entre partículas. En 0B los agregados solo atraviesan la abertura. El soluto neutro sigue cruzando la bicapa cerrada. En 1D la membrana elástica de 160 nodos se deforma al acercarse a nutrientes y cazadores. El radio de interacción se mantiene estable incluso cuando la silueta se alarga.

### Cómo se calcula el flujo en 0B

La concentración exterior depende de la distancia al centro de una nube en movimiento. La corriente renueva el medio y la vesícula no agota la nube. Si el volumen se mantiene fijo, el modelo de intercambio pasivo usa `flujo neto = k × (exterior − interior)`. Las tasas del juego son 0,24 y 0,075 por segundo. El intercambio se integra a 60 pasos por segundo. Al igualarse las concentraciones, las entradas y salidas se compensan.

Los porcentajes expresan concentraciones relativas a una referencia del juego. Una unidad por segundo equivale a cien puntos porcentuales por segundo. El pulso, las ventajas, el último agregado protegido y la conversión de reserva a sustrato de 1A son reglas de juego. Una reserva del 50 % aporta dos unidades de sustrato. Las imágenes moleculares son esquemáticas.

- [Transporte pasivo · OpenStax Biology 2e](https://openstax.org/books/biology-2e/pages/5-2-passive-transport)
- [Competencia entre protocélulas modelo · Chen, Roberts y Szostak, Science](https://doi.org/10.1126/science.1100757)

## Desarrollo

Requiere Node.js 22.18+ o 24 LTS y un navegador de escritorio compatible con WebGL 2. Se recomienda aceleración gráfica.

```sh
npm ci
npm run dev
```

| Comando | Resultado |
|---|---|
| `npm test` | Pruebas de las dos rutas completas, guardado, corrientes, membrana, captura y supervivencia con Node Test Runner |
| `npm run build` | Comprueba tipos y genera un sitio estático en `dist/` |
| `npm run preview` | Sirve el último build localmente |
| `npm run portable` | Genera `portable/index.html`, un único archivo para abrir sin servidor |

La copia de [`demo/Evolution.html`](demo/Evolution.html) corresponde a la versión 0.4.0. Para actualizarla en una nueva versión, ejecuta `npm run portable` y copia `portable/index.html` a `demo/Evolution.html`.

Para medir el coste gráfico, añade `?tracers=2000` o `?tracers=10000` a la URL. Cambia el número de trazadores ambientales de Three.js en 0A–1C. El valor habitual es 4500. Las partículas de soluto y los cálculos de concentración son independientes de este ajuste.

## Investigación y diseño

La campaña retoma el [boceto inicial](docs/conceptos/boceto.png). Las [notas de desarrollo](docs/referencias.md) detallan los seis proyectos estudiados, los archivos y licencias consultados y las mecánicas que probamos en Evolution. Las reglas y el arte son propios. Los documentos de diseño también incluyen ideas para etapas futuras.

- [Plan de campaña actualizado y próximas fases](docs/Evolution-plan-de-campana.pdf)
- [Investigación de la etapa celular y demos de referencia](docs/Evolution-etapa-celular.pdf)
- [Propuesta de juego, etapas e hitos](docs/Evolution-propuesta-de-juego.pdf)
- [Boceto inicial](docs/conceptos/boceto.png) · [Concepto de la célula](docs/conceptos/etapa-unicelular.png) · [Concepto del selector de rasgos](docs/conceptos/selector-de-rasgos.png)

## Extender la campaña

- `src/campaign/index.ts` coordina las etapas, los hitos, las transferencias entre simulaciones y los guardados. La abertura de 0B se forma en `origin.ts`, la travesía se simula en `channel.ts` y el intercambio en `exchange.ts`. Las etapas 1A–1C se encuentran en `microbe.ts`. Comparten entradas, lecturas de progreso y un paso fijo. El dibujo está separado de la lógica de juego.
- `src/sim` contiene el estado serializable, la población autónoma, los recursos, la herencia y la simulación con pasos de 1/60 s. No importa Three.js ni utiliza el DOM. La semilla y el tiempo acumulado forman parte del estado. La ruta metabólica se aplica a todo el linaje de 1D.
- `src/render` proyecta el mundo con cámara ortográfica, partículas en shaders y capas de texturas animadas. La resolución gráfica puede variar sin cambiar el paso del motor ni el alimento disponible.
- `src/art` genera los organismos y el entorno con dibujo procedural. La vista de selección y la partida usan las mismas formas. Los gránulos alrededor de cada nutriente y las motas del agua son trazadores visuales. El motor cuenta cada nube como una unidad de alimento.
- `src/ui` presenta el mapa, los menús, la selección de variantes y los efectos sonoros. `src/main.ts` conecta entradas, persistencia, simulación y presentación.

El último hito de esta versión es el primer vínculo de 1D. La transición futura a una colonia puede tomar el linaje al desbloquear la adhesión y transferirlo a una simulación de grupos. Las etapas multicelular y posteriores aún no están implementadas. Al cambiar el formato de persistencia habrá que versionar el guardado y migrar los campos heredados.

## Créditos

Three.js (MIT), tipografía Manrope (SIL Open Font License). Los archivos de distribución incorporan los avisos de ambos proyectos. El arte se genera localmente y el sonido se sintetiza en el navegador.
