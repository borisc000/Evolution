# Evolution · Vida unicelular

Aventura de supervivencia y evolución para navegador de escritorio, hecha con Three.js, TypeScript y Vite. Guía a una célula por el bosque de algas, la laguna cálida y la fosa mineral. Cada zona tiene distinta abundancia de presas y nutrientes.

## La primera partida

Empiezas en la laguna frente a una presa dorada. Mantén **E** hasta completar la captura. Los puntos pequeños se absorben al tocarlos. Para evitar una embestida, cruza la línea roja de lado con un impulso. La partida espera el primer movimiento, impulso o intento de captura.

Al llegar a 100 de biomasa eliges una variante para una hija y decides a cuál seguir. La otra busca alimento, esquiva cazadores y puede reproducirse por su cuenta. Si pierdes tu célula, continúas con un familiar vivo. Dos divisiones desbloquean el intercambio de energía cuando dos células del linaje están próximas y sus reservas difieren lo suficiente. Puedes seguir explorando después de este hito.

| Acción | Control |
|---|---|
| Nadar | WASD o flechas |
| Engullir una presa cercana | Mantener E o el clic principal apuntando a la presa |
| Impulso, con recarga de 2,5 segundos | Espacio |
| Acercar o alejar el microscopio | Rueda del ratón |
| Consultar mapa y familia | Tab |
| Elegir un rasgo o una hija | Clic o teclas numéricas |
| Ayuda, sonido, pausa | H, M, Esc |

El progreso se guarda localmente cada pocos segundos y al pausar, si el navegador permite almacenamiento. Cada navegador y origen mantiene su propia partida. El menú de pausa permite reiniciar. La reproducción y las especializaciones son abstracciones jugables de un protista ficticio.

## Desarrollo

Requiere Node.js 22.18+ o 24 LTS y un navegador de escritorio compatible con WebGL 2. Se recomienda aceleración gráfica.

```sh
npm ci
npm run dev
```

| Comando | Resultado |
|---|---|
| `npm test` | Pruebas deterministas de la simulación con Node Test Runner |
| `npm run build` | Comprueba tipos y genera un sitio estático en `dist/` |
| `npm run preview` | Sirve el último build localmente |
| `npm run portable` | Genera `portable/index.html`, un único archivo para abrir sin servidor |

## Extender la campaña

- `src/sim` contiene el estado serializable, la población autónoma, los recursos, la herencia y la simulación con pasos de 1/60 s. No importa Three.js ni utiliza el DOM. La semilla y el tiempo acumulado forman parte del estado.
- `src/render` proyecta el mundo con cámara ortográfica, partículas en shaders y capas de texturas animadas. La resolución gráfica puede variar sin cambiar el paso del motor ni el alimento disponible.
- `src/art` genera los organismos y el entorno con dibujo procedural. La vista de selección y la partida usan las mismas formas. Los destellos pequeños alrededor de un nutriente son trazadores visuales.
- `src/ui` presenta el mapa, los menús, la selección de variantes y los efectos sonoros. `src/main.ts` conecta entradas, persistencia, simulación y presentación.

La demo termina en el primer vínculo. La transición futura a una colonia puede tomar el linaje al desbloquear la adhesión y transferirlo a una simulación de grupos. Las etapas multicelular y posteriores aún no están implementadas. Al cambiar el formato de persistencia habrá que versionar el guardado y migrar los campos heredados.

## Créditos

Three.js (MIT), tipografía Manrope (SIL Open Font License). Los archivos de distribución incorporan los avisos de ambos proyectos. El arte se genera localmente y el sonido se sintetiza en el navegador.
