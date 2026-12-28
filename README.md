# Evolution · Vida unicelular

Aventura de supervivencia y evolución para navegador de escritorio, hecha con Three.js, TypeScript y Vite. Guía a una célula por el bosque de algas, la laguna cálida y la fosa mineral. Cada zona tiene distinta abundancia de presas y nutrientes.

**[Descargar Evolution 0.2.0 para jugar sin instalación](https://github.com/borisc000/Evolution/raw/refs/heads/main/demo/Evolution.html)** · [Ver el microscopio](docs/capturas/microscopio.png) · [Ver la selección de rasgos](docs/capturas/rasgos.png)

Guarda `Evolution.html` y ábrelo en un navegador de escritorio compatible con WebGL 2. El juego incluye sus recursos en ese archivo y funciona sin conexión.

![Partida en la laguna cálida con presas azules y una nube de nutrientes](docs/capturas/evolution.png)

## La primera partida

Empiezas frente a una presa azul con flagelo. Pulsa **V** para acercarte y observar a media velocidad. Mantén **E** para ver cómo la membrana se extiende alrededor de la presa y se cierra. Vuelve a pulsar **V** para recuperar la velocidad normal. Las nubes ámbar se absorben gradualmente desde el borde de contacto. Atraviésalas para recoger todos los nutrientes.

La célula se estira al acelerar, el flagelo sigue los giros con retraso y los nutrientes se arremolinan a tu paso. Para evitar una embestida, cruza la línea roja de lado con un impulso. La partida espera el primer movimiento, impulso o intento de captura.

Al llegar a 100 de biomasa eliges una variante para una hija y decides a cuál seguir. La otra busca alimento, esquiva cazadores y puede reproducirse por su cuenta. Si pierdes tu célula, continúas con un familiar vivo. Dos divisiones desbloquean el intercambio de energía cuando dos células del linaje están próximas y sus reservas son distintas. Un punto señala hacia dónde fluye la energía. Puedes seguir explorando después de este hito.

| Acción | Control |
|---|---|
| Nadar | WASD o flechas |
| Engullir una presa cercana | Mantener E o el clic principal apuntando a la presa |
| Impulso, con recarga de 2,5 segundos | Espacio |
| Activar o cerrar el microscopio a media velocidad | V |
| Acercar o alejar en cada vista | Rueda del ratón |
| Consultar mapa y familia | Tab |
| Elegir un rasgo o una hija | Clic o teclas numéricas |
| Ayuda, sonido, pausa | H, M, Esc |

El progreso se guarda localmente cada pocos segundos y al pausar, si el navegador permite almacenamiento. Cada navegador y origen mantiene su propia partida. El menú de pausa permite reiniciar. La reproducción y las especializaciones son abstracciones jugables de un protista ficticio.

## Bajo el microscopio

![Membrana, núcleo y flagelo durante una captura](docs/capturas/microscopio.png)

Las etiquetas siguen las estructuras mientras nadas. La generalista tiene un flagelo y la velocista tiene dos. La filtradora genera corrientes con sus cilios y la acorazada lleva placas que reducen el daño. La velocidad se expresa en diámetros de referencia de la célula por segundo de simulación.

El movimiento combina corrientes, fuerzas locales entre partículas y una membrana elástica de 160 nodos. Los nutrientes atraen la membrana y los cazadores cercanos la comprimen. Los vecinos de cada nodo transmiten parte de esa deformación. El radio de interacción del juego sigue siendo estable, incluso cuando la silueta se alarga. Los orgánulos y la cromatina son una interpretación visual de la biología celular.

## Desarrollo

Requiere Node.js 22.18+ o 24 LTS y un navegador de escritorio compatible con WebGL 2. Se recomienda aceleración gráfica.

```sh
npm ci
npm run dev
```

| Comando | Resultado |
|---|---|
| `npm test` | Pruebas de corrientes, membrana, captura, supervivencia y progresión con Node Test Runner |
| `npm run build` | Comprueba tipos y genera un sitio estático en `dist/` |
| `npm run preview` | Sirve el último build localmente |
| `npm run portable` | Genera `portable/index.html`, un único archivo para abrir sin servidor |

La copia de [`demo/Evolution.html`](demo/Evolution.html) corresponde a la versión 0.2.0. Para actualizarla en una nueva versión, ejecuta `npm run portable` y copia `portable/index.html` a `demo/Evolution.html`.

## Investigación y diseño

La versión 0.2 retoma el [boceto inicial](docs/conceptos/boceto.png). Las [notas de desarrollo](docs/referencias.md) detallan los seis proyectos estudiados, los archivos y licencias consultados y las mecánicas que probamos en Evolution. Las reglas y el arte son propios. Los documentos de diseño también incluyen ideas para etapas futuras.

- [Investigación de la etapa celular y demos de referencia](docs/Evolution-etapa-celular.pdf)
- [Propuesta de juego, etapas e hitos](docs/Evolution-propuesta-de-juego.pdf)
- [Boceto inicial](docs/conceptos/boceto.png) · [Concepto de la célula](docs/conceptos/etapa-unicelular.png) · [Concepto del selector de rasgos](docs/conceptos/selector-de-rasgos.png)

## Extender la campaña

- `src/sim` contiene el estado serializable, la población autónoma, los recursos, la herencia y la simulación con pasos de 1/60 s. No importa Three.js ni utiliza el DOM. La semilla y el tiempo acumulado forman parte del estado. Las partidas de la versión 0.1 se leen con velocidades iniciales nulas para los objetos sin esos datos.
- `src/render` proyecta el mundo con cámara ortográfica, partículas en shaders y capas de texturas animadas. La resolución gráfica puede variar sin cambiar el paso del motor ni el alimento disponible.
- `src/art` genera los organismos y el entorno con dibujo procedural. La vista de selección y la partida usan las mismas formas. Los gránulos alrededor de cada nutriente y las motas del agua son trazadores visuales. El motor cuenta cada nube como una unidad de alimento.
- `src/ui` presenta el mapa, los menús, la selección de variantes y los efectos sonoros. `src/main.ts` conecta entradas, persistencia, simulación y presentación.

La demo termina en el primer vínculo. La transición futura a una colonia puede tomar el linaje al desbloquear la adhesión y transferirlo a una simulación de grupos. Las etapas multicelular y posteriores aún no están implementadas. Al cambiar el formato de persistencia habrá que versionar el guardado y migrar los campos heredados.

## Créditos

Three.js (MIT), tipografía Manrope (SIL Open Font License). Los archivos de distribución incorporan los avisos de ambos proyectos. El arte se genera localmente y el sonido se sintetiza en el navegador.
