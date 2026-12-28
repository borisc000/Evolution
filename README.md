# Evolution · Del origen al protista

Juego de evolución para navegador de escritorio, hecho con Three.js y TypeScript. La campaña empieza con partículas libres y termina cuando dos protistas emparentados cruzan una zona pobre y sobreviven al separarse.

**[Descargar Evolution 0.9.0 para jugar sin instalación](https://github.com/borisc000/Evolution/raw/refs/heads/main/demo/Evolution.html)** · [Ver las seis etapas](docs/capturas/etapas.png) · [Abrir el microscopio](docs/capturas/vacuola.png)

Guarda `Evolution.html` y ábrelo en un navegador de escritorio con WebGL 2 y aceleración gráfica. El juego incluye sus recursos en ese archivo y funciona sin conexión.

## 0.9 · Rendimiento de la laguna

Para probar la etapa final, pulsa **G** y elige la práctica de **1D**. Con **F3** puedes ver los cuadros por segundo y los milisegundos por cuadro. La versión web permite entrar directamente con `/?practice=1D&fps=1`. El contador usa el tiempo real entre cuadros, incluso al observar a media velocidad.

En **Esc** puedes cambiar la resolución. **Original** conserva la resolución completa de la 0.8 y elimina la bajada automática durante las escenas exigentes. **Extra** dibuja un 50 % más de píxeles por eje y exige más a la GPU. Ambos modos usan la misma cantidad de partículas. Los ajustes se guardan por separado de la campaña.

- Las corrientes y estelas de los 17.300 trazadores de la laguna se calculan en un Web Worker. Si el navegador bloquea el hilo auxiliar, el juego usa el mismo cálculo en el hilo principal.
- La GPU anima las presas en grupo. Cada una conserva su membrana, 143 partículas internas y 42 en el flagelo. Las nubes reutilizan la lista de partículas cercanas para calcular densidad y fuerzas en el mismo cuadro.
- El microscopio compone las células directamente sobre la laguna. Así evita transferir sus texturas completas a WebGL en cada actualización. Las colonias conservan su imagen original y la GPU omite las zonas transparentes entre las cadenas.

## 0.8 · Marea salina

Con **X** sales de la campaña para una expedición opcional. También puedes abrirla desde **G**, desde la pausa o después del primer vínculo. Elige **1 · Estuario** para aprender en 90 segundos o **2 · Mar abierto** para afrontar corrientes más intensas en 66 segundos. La versión web admite `/?expedition=estuary` y `/?expedition=storm`.

![El frente salino azul se acerca a la célula y la nube ámbar contiene osmolitos](docs/capturas/estuario.png)

### Seis muestras en tres mareas

1. Sigue la nube ámbar con el clic izquierdo o con **WASD** y **E**. Al llegar el frente azul aumenta la concentración exterior y la célula pierde agua. Captar osmolitos ayuda a recuperar volumen.
2. Cuando vuelva el agua diluida, la célula se hinchará. Pulsa **Espacio** o haz clic en **Abrir canales** al aumentar la tensión. Liberar osmolitos reduce la entrada de agua. **V** permite [observar el intercambio](docs/capturas/osmosis.png) a media velocidad.
3. Registra una muestra en agua salina y otra en agua diluida por cada marea. Necesitas dos segundos seguidos en equilibrio en cada medio. Mantén el volumen entre el 90 y el 110 % y acerca la concentración interior a la exterior. Por debajo del 80 % o por encima del 120 % pierdes integridad. Puedes recuperarla al volver al equilibrio.
4. Al terminar, compara las seis mediciones y la [curva de volumen](docs/capturas/muestras.png). **Enter** repite el recorrido y **X** vuelve al punto de partida. El mejor tiempo en equilibrio de cada recorrido se conserva en memoria hasta salir de la expedición.

La expedición usa su propia célula, reloj y controles. La campaña queda detenida y su guardado permanece intacto. Puedes terminar las seis etapas sin abrir la expedición.

### Ritmo y continuidad de la campaña

- En 0A, al reunir más agregados cobra importancia dónde atraes las motas. Arriba llegan antes y abajo se estabilizan antes. En 0B, la nube retrocede en las curvas. Puedes seguirla o cruzar por fuera si tu membrana retiene suficiente soluto. En 1A necesitas más carbono para llegar a la fisión y la copia del ADN dura más.
- La ventaja de captación se activa con **E** o el clic. La ventaja de movilidad modifica el pulso o el impulso de **Espacio**. El panel indica el control y la recarga durante el juego.
- Al cambiar de etapa, el entorno se transforma antes que la membrana y su contenido. La cámara conserva el foco en la [célula elegida](docs/capturas/relevo.png). Puedes mantener una dirección durante el cambio y continuar nadando al final. El juego espera tu elección de metabolismo en 1B.
- **G** muestra los tiempos de cada etapa y del recorrido completo. El reloj cuenta segundos simulados del intento conservado. Las pausas, las transiciones, los intentos descartados y la exploración tras el primer vínculo quedan fuera del total.

## 0.7 · Simbiosis y linaje

Pulsa **G** para practicar una etapa sin alterar tu campaña. En la web puedes ir directamente a `/?practice=1C` o `/?practice=1D`. **V** acerca el microscopio, **H** explica la observación actual y **T** muestra los rasgos heredados.

![Un microbio aerobio recibe carbono y devuelve energía al hospedador en una zona con oxígeno](docs/capturas/simbionte.png)

### 1C · Dos genomas, dos hijas

1. **Organiza la envoltura.** Recoge carbono de las nubes ámbar con **E**. En modo **1 · Guardar**, mantén E para invertir las reservas en tu célula. Alterna entre ambas tareas cuando una de las estructuras alcance el 50 %.
2. **Alimenta al asociado.** Activa **2 · Compartir** y mantén **E** cerca del microbio azul. Llévalo a los pares de puntos turquesa. Si le falta oxígeno puede guardar alimento, pero la respiración aerobia se detiene. Observa los flujos de carbono y energía al entrar y salir de la zona.
3. **Duplica y reparte.** Tras completar el núcleo y la asociación, usa 1 y 2 para [copiar el ADN y duplicar el simbionte](docs/capturas/replica.png). Con ambas copias, 20 de energía y 1 de carbono, pulsa **F**. Separa las [dos hijas](docs/capturas/reparto.png) y elige una con el ratón o el teclado.
4. **Sigue la marca.** La hija 1 recibe el simbionte original con un anillo blanco y el 56 % de la energía restante. La hija 2 recibe la réplica con dos anillos y el 56 % del carbono. Esa marca identifica la rama del simbionte en 1D. Cada unidad de carbono heredada aporta cuatro unidades de biomasa inicial.

El origen bacteriano de las mitocondrias tiene amplio respaldo. El orden de aparición del núcleo y de la endosimbiosis sigue en discusión. La secuencia de 1C propone un escenario ficticio. Tanto los anillos como los tiempos de replicación y el intercambio de energía son convenciones de juego.

### 1D · El primer vínculo

- **Captura y digestión.** Mantén **E** o el clic junto a una presa azul. Si aparece un cazador puedes soltarla antes del cierre. Una vez en la [vacuola](docs/capturas/vacuola.png), la presa limita la velocidad y la fuerza del impulso. Sus nutrientes se incorporan al terminar la digestión.
- **Variación heredable.** Al reunir 100 de biomasa y terminar la digestión verás [dos hijas con sus rasgos y costes](docs/capturas/rasgos.png). Elige a cuál seguir. Su hermana busca alimento, evita ataques y puede dividirse por su cuenta. Si pierdes a tu célula, continúas con una pariente viva.
- **Cooperación.** Tras dos divisiones en la laguna, busca a la pariente marcada en el [mapa de Tab](docs/capturas/parentesco.png). Acércate y pulsa **Q**. Entra por la puerta ámbar. Sigue la flecha hasta que ambas crucen la puerta verde. Un impulso brusco puede romper el vínculo. Si eso ocurre, vuelve a enlazarte y repite el cruce desde la entrada.
- **Separación.** Pulsa **Q** en la otra orilla para separarte con ambas células vivas. Puedes seguir explorando tras completar la campaña y formar otros vínculos temporales.

![Dos hermanas avanzan por el paso pobre en nutrientes con un vínculo entre las membranas](docs/capturas/vinculo.png)

La flecha ámbar del vínculo señala el sentido del intercambio. Se transfiere energía desde la célula con mayor reserva, con un máximo de seis unidades por segundo. Lo que cede una lo recibe la otra. El modelo simplifica el transporte de alimento y permite explorar la cooperación entre organismos autónomos.

## 0.6 · Energía, carbono y herencia

Abre **G** y selecciona **1B** para probar la especialización metabólica. En la versión web también puedes abrir `/?practice=1B`. La práctica deja intacta la campaña. Elige una de las [dos muestras](docs/capturas/eleccion.png) haciendo clic en el agua o pulsando **1** o **2**.

- **1 · Fototrofía.** Sigue las manchas verdes. La luz activa los pigmentos y **E** intensifica la captación. Acumula carbono antes de la sombra. En la oscuridad la célula puede consumir esa reserva para obtener energía.
- **2 · Quimiolitotrofía.** Mantén **E** en la zona de trama cruzada. Allí coinciden un donador inorgánico de electrones, en coral, y un aceptor, en azul. Si solo hay uno, la reacción se detiene. La corriente desplaza esta interfaz.
- **En ambas rutas** recoge carbono orgánico de las nubes ámbar. La biomasa aumenta al incorporar ese carbono y gastar energía. A partir de 45 de biomasa tienes 18 segundos para prepararte. Acumula 20 segundos de resistencia con al menos 12 de energía y el aporte de tu ruta. Si pierdes el aporte, conservas los segundos logrados. Termina con 100 de biomasa y al menos 20 de energía.

### Tres decisiones para el linaje

Pulsa **T** para consultar el árbol. La campaña conserva una variante de cada fila. Estas elecciones son independientes de la ventaja temporal de **R**.

![Árbol del linaje con las dos primeras elecciones y las dos rutas posibles para la hija](docs/capturas/arbol.png)

| Etapa | Variante 1 | Variante 2 |
|---|---|---|
| 0B · Membrana | Intercambio rápido. El soluto entra y sale deprisa. | Retención. La reserva tarda en llenarse y se pierde más despacio. |
| 1A · Captación | Transporte activo. Con energía suficiente, E capta carbono un 50 % más rápido. En 1B mantener E tiene un coste incluso fuera de la fuente y el depósito admite 4 unidades. | Reserva de carbono. El crecimiento es un 12 % más lento. En 1B caben 7 unidades y cada una rinde más energía durante la sombra. |
| 1B · Metabolismo | [Fototrofía](docs/capturas/luz.png). Sigue la iluminación móvil. | [Quimiolitotrofía](docs/capturas/interfaz.png). Sigue la coincidencia de los reactivos. |

En 1A se abre el árbol al agotar la primera nube de carbono. Puedes posponer la decisión con **Esc** y recuperarla con **T** antes de la fisión. La hija hereda el rasgo que elijas. Al entrar directamente en 1B o sin una elección previa, empiezas con Reserva de carbono. Puedes cambiarla en **T** hasta elegir metabolismo.

### Qué indica el balance celular

**B** muestra lo que entra, lo que consume la célula y lo que dedica a crecimiento por segundo. Si captas energía sin carbono disponible, la ficha registra el primer episodio con sus valores. En **V** aparece al ocurrir y puedes cerrarla con **Esc**. Conservas el balance final al pasar a 1C y 1D.

![La célula capta energía pero deja de formar biomasa cuando falta carbono](docs/capturas/balance.png)

La barra de energía resume la capacidad de realizar trabajo. El ATP se regenera y se consume. Ambas rutas del juego usan carbono orgánico, una decisión del modelo. En la naturaleza hay organismos que emplean otras fuentes de carbono, como el CO₂. Las tasas, capacidades y umbrales del juego usan unidades de simulación.

## 0.55 · De los primeros agregados a dos hijas

Para probar la nueva química abre **G** y elige **0A**. Para ir al ciclo celular elige **1A**. También puedes abrir `/?practice=0A` o `/?practice=1A` en la versión web. La práctica conserva tu campaña.

1. **Forma seis agregados en 0A.** Mueve el campo con WASD y mantén E cerca de ocho motas. La corriente superior trae partículas y puede romper los enlaces débiles. En el remanso inferior los grupos se estabilizan antes. Mantén el clic sobre una mota para favorecer su color.
2. **Suelta el campo durante cuatro segundos.** La corriente cambia de sentido y los seis grupos flotan por sí solos. Si vuelves a atraerlos se reinicia esta prueba. Sus 48 motas mantienen su color y su distribución dentro de la [vesícula](docs/capturas/traspaso.png). Empiezas con seis segmentos de membrana, siete si reuniste al menos 12 motas de cada color y ocho si reuniste al menos 20 de cada color.
3. **Decide qué hacer con el carbono en 1A.** Tras la travesía de 0B, absorbe carbono de las nubes ámbar con E. **1** dedica parte de la reserva al crecimiento y **2** lo detiene para guardar carbono y recuperar energía. Al alcanzar 55 de biomasa empieza la [copia del ADN](docs/capturas/copia.png). El microscopio muestra la separación de las copias.
4. **Elige el lugar y el momento para dividirte.** Necesitas dos copias separadas, 100 de biomasa, 40 de energía y 2 de reserva. Pulsa **F** para iniciar la fisión. La corriente retrasa el cierre del tabique fuera de los dos refugios circulares.
5. **Elige una [hija](docs/capturas/hijas.png) con el ratón o con 1 y 2.** La primera recibe más energía y la segunda más carbono. La [cámara sigue a la elegida](docs/capturas/linaje.png) hasta 1B. Empieza en el lugar donde se separó con su parte de la energía y el carbono disponibles.

![El tabique se forma entre las dos copias de ADN durante la fisión](docs/capturas/division.png)

### Cómo cambia la escala

Al completar un hito, la cámara acerca la muestra y encuadra el nuevo hábitat alrededor del mismo punto. Cada transición explica qué conserva el linaje. En 0B → 1A hay un salto de tiempo y escala. La aparición de células capaces de copiar su ADN sigue siendo una cuestión abierta.

Puedes activar **V** al alcanzar el hito para observarlo todo el tiempo que quieras. **Enter** permite avanzar o saltar la animación. Al final de 0B el juego espera a que elijas **N** para comparar membranas o **Enter** para continuar. Si activas la reducción de movimiento del sistema, un fundido breve sustituye al recorrido de cámara.

## 0B · Una membrana, dos estrategias

![Protocélula en el microscopio. Las flechas indican las entradas y salidas del soluto ámbar](docs/capturas/difusion.png)

Para ir directamente a la protocélula, abre **G** y elige **0B**. En la versión web también puedes abrir `/?practice=0B` para practicar sin alterar la campaña.

1. **Cierra la abertura.** Apunta hacia los lípidos turquesa con WASD y mantén **E**. También puedes mantener el clic sobre un lípido o un agregado violeta que se haya escapado. **Espacio** impide fugas de agregados durante el pulso. Cuantos más retengas, mayor será tu reserva inicial.
2. **Elige una [membrana](docs/capturas/membranas.png).** La rápida se llena antes en agua rica en soluto. La retentiva tarda más en llenarse y pierde menos al salir de la nube.
3. **Cruza el [Remanso, el Meandro y el Estrecho](docs/capturas/corriente.png).** Mantén **E** en el centro de la nube para iniciar cada tramo. Sigue su trayectoria punteada o toma el atajo al círculo. Necesitas un 20 %, un 27 % y un 34 % de reserva al llegar a cada destino. Si te falta, regresa a la nube. Al final de su recorrido se queda cerca del círculo.
4. **Observa qué cambia con V.** El ámbar representa un soluto neutro, el azul sigue la corriente y el violeta marca los agregados retenidos. E o el clic aceleran el intercambio en ambos sentidos. En agua pobre, prueba a soltar E y usar Espacio para perder menos soluto.
5. **Compara los resultados.** Al terminar, abre el cuaderno con **N** y prueba la otra membrana. Volverás al momento del cierre con la misma semilla, la misma reserva y la ventaja que tenías entonces. El cuaderno compara los dos últimos cruces. Las maniobras pueden variar. Al pasar a 1A se utiliza la reserva del último intento y **N** permite volver a consultar las curvas.

![El cuaderno compara el mismo recorrido con ambas membranas](docs/capturas/cuaderno.png)

## La campaña

| Etapa | Hito | Qué pasa a la siguiente etapa |
|---|---|---|
| [0A · Química prebiótica](docs/capturas/origen.png) | Mantén seis agregados al soltar el campo. | La mezcla determina si empiezas con 6, 7 u 8 segmentos. |
| [0B · Protocélula](docs/capturas/vesicula.png) | Cierra los 20 segmentos, elige la permeabilidad y cruza las tres corrientes. | La reserva final alimenta el crecimiento en 1A. |
| [1A · Célula procariota](docs/capturas/division.png) | Crece, reparte las dos copias del ADN e inicia la fisión. | La hija elegida conserva su posición, energía y carbono. |
| [1B · Especialización metabólica](docs/capturas/eleccion.png) | Reúne carbono y energía, resiste la corriente y completa el crecimiento. | El metabolismo se conserva en 1C y 1D. |
| [1C · Célula eucariota](docs/capturas/simbionte.png) | Organiza el núcleo, alimenta al asociado, replica ambos y completa el reparto. | La hija elegida conserva su energía, transforma su reserva en biomasa y transmite el marcador del simbionte. |
| [1D · Protista complejo](docs/capturas/evolution.png) | Sigue dos divisiones y acompaña a una pariente por la zona pobre. | La pareja puede separarse y sobrevivir. El linaje sigue activo tras el hito. |

La secuencia condensa procesos biológicos en hitos de juego. El número de partículas, los tiempos y el orden de aparición de las estructuras son decisiones de diseño. La evolución real tiene múltiples ramificaciones y el origen de la vida sigue siendo un campo de investigación.

### Una ventaja durante cada etapa

Al lograr el primer objetivo parcial, el juego se pausa para que puedas elegir. **1** mejora la acción de E o del clic. **2** mejora el pulso o el impulso de Espacio. Puedes pulsar **Esc** para decidir después y **R** para abrir las opciones. La ayuda **H** incluye una nota científica y explica cómo se representa el fenómeno en el juego.

![Elección de una ventaja al estabilizar dos agregados](docs/capturas/ventajas.png)

| Etapa | Cómo desbloquearla | 1 · E o clic | 2 · Espacio |
|---|---|---|---|
| 0A | Estabiliza dos agregados | 25 % más alcance | Doble duración del pulso |
| 0B | Reúne 12 segmentos | 30 % menos tiempo de captación de lípidos y de carga en agua rica | Doble duración del pulso protector |
| 1A | Alcanza 35 de biomasa | Conversión de reserva un 30 % más rápida | 30 % menos tiempo de recarga |
| 1B | Alcanza 40 de biomasa | Captación un 25 % más rápida | 30 % menos tiempo de recarga |
| 1C | Forma el 50 % del núcleo | Formación del núcleo e integración un 25 % más rápidas | 30 % menos tiempo de recarga |
| 1D | Logra dos capturas o alcanza 40 de biomasa | 25 % menos tiempo para engullir | 30 % menos tiempo de recarga |

Solo puedes elegir una vez por etapa. La elección se guarda al recargar y termina al superar o reiniciar la etapa. En 1D acompaña a la hija que controlas hasta el primer vínculo. La ruta metabólica se hereda por separado. El juego se detiene al cerrar la ventana o cambiar de pestaña.

### Qué conserva el linaje después de 1B

Con fototrofía, el reposo recupera energía más rápido en 1C y permite recargar en la laguna y el bosque de algas en 1D. Con quimiolitotrofía, el impulso se recarga antes en 1B y 1C. En 1D las nubes de alimento de la fosa mineral aportan el doble de energía. En las dos últimas etapas se aplican estos efectos simplificados.

## Controles y guardado

| Acción | Control |
|---|---|
| Mover el campo o nadar | WASD o flechas |
| Atraer, absorber, captar, integrar o engullir | Mantener E |
| Desplazarse e interactuar en 0A–1C | Mantener el clic izquierdo |
| Apuntar a una presa en 1D | Mantener el clic izquierdo sobre ella |
| Pulso en 0A y 0B, impulso desde 1A | Espacio |
| Crecer o reservar carbono en 1A | 1 o 2 |
| Guardar o compartir carbono en 1C | 1 o 2 |
| Iniciar la división en 1A o 1C | F |
| Unir o soltar el vínculo en 1D | Q |
| Avanzar tras un hito u omitir la transición | Enter o botón del panel |
| Consultar la ventaja de etapa | R |
| Elegir ventaja, membrana, metabolismo o hija | Clic o teclas numéricas |
| Microscopio a media velocidad | V |
| Árbol del linaje | T |
| Balance celular de 1B, también en etapas posteriores | B |
| Consultar el cuaderno tras el cruce | N |
| Acercar o alejar | Rueda del ratón |
| Ver etapas, tiempos y prácticas | G |
| Entrar o salir de Marea salina | X |
| Liberar osmolitos en Marea salina | Espacio |
| Ver etapas en 0A–1C o mapa y linaje en 1D | Tab |
| Ayuda de la etapa, sonido, pausa | H, M, Esc |

La campaña se guarda en el navegador cada pocos segundos, al pausar y al avanzar. Cada navegador y origen mantiene su propio guardado si permite almacenamiento local. **G** permite practicar otra etapa sin modificar la campaña. La práctica es temporal. Si existe una partida compatible de la versión 0.2 en el mismo navegador y origen, también puedes abrirla por separado desde ese menú.

Los cruces de 0B iniciados en 0.7 mantienen su recorrido y su duración originales, incluso al comparar membranas. En partidas antiguas que ya siguieron explorando después del primer vínculo se desconoce el tiempo exacto de finalización. En ese caso solo aparecen los tiempos conocidos.

Una campaña de 0.6 en 1C conserva el progreso del núcleo, del asociado y de las reservas. Si ya terminó la etapa, avanza directamente. En 1D se conservan las victorias y las ramas vivas. Si la partida estaba en la selección de rasgo, pasa a la elección entre dos hijas con variantes ya asignadas.

En las partidas de 0.55 que ya están en 1B se mantienen ruta, energía, carbono, posición, biomasa y tiempo. Los guardados con 1B terminada pueden avanzar. Las observaciones se registran a partir de esta versión.

Al cargar una partida de 0.4 se conservan las partículas y las reservas. Si ya empezó la fisión, el tabique continúa su avance. Al comenzar una transición se guarda la entrada a la etapa siguiente. Recargar durante el cambio recupera esa entrada.

Los guardados de 0.3 en 0B conservan los segmentos reunidos y los nutrientes aportan reserva al elegir membrana. Si 0B ya estaba completa puedes avanzar directamente.

**Reiniciar etapa** recupera el estado de entrada, incluidos los recursos que heredaste. Reiniciar 1B permite volver a elegir la ruta. **Nueva campaña** pide confirmación antes de empezar otra vez en 0A.

## Bajo el microscopio

Las etiquetas siguen las estructuras mientras nadas. La generalista tiene un flagelo y la velocista tiene dos. La filtradora genera corrientes con sus cilios y la acorazada lleva placas que reducen el daño. En 1D la velocidad se expresa en diámetros de referencia de la célula por segundo de simulación.

El movimiento combina corrientes y fuerzas locales entre partículas. En 0B los agregados solo atraviesan la abertura. El soluto neutro sigue cruzando la bicapa cerrada. En 1D la membrana elástica de 160 nodos se deforma al acercarse a nutrientes y cazadores. El radio de interacción se mantiene estable incluso cuando la silueta se alarga.

### Cómo se calcula el flujo en 0B

La concentración exterior depende de la distancia al centro de una nube en movimiento. La corriente renueva el medio y la vesícula no agota la nube. Si el volumen se mantiene fijo, el modelo de intercambio pasivo usa `flujo neto = k × (exterior − interior)`. Las tasas del juego son 0,24 y 0,075 por segundo. El intercambio se integra a 60 pasos por segundo. Al igualarse las concentraciones, las entradas y salidas se compensan.

Los porcentajes expresan concentraciones relativas a una referencia del juego. Una unidad por segundo equivale a cien puntos porcentuales por segundo. El pulso, las ventajas, el último agregado protegido y la conversión de reserva a sustrato de 1A son reglas de juego. Una reserva del 50 % aporta dos unidades de sustrato. Las imágenes moleculares son esquemáticas.

### Cómo se representa la ósmosis

La expedición usa agua y solutos en unidades relativas al estado inicial. La concentración interior es la cantidad de soluto dividida por el volumen. El flujo de agua es proporcional a la diferencia entre esa concentración y la exterior. El radio cambia con la raíz cúbica del volumen. Para registrar una muestra, el frente debe haber pasado, el volumen debe estar en la franja estable y las concentraciones deben diferir como máximo en 0,10 unidades. La gráfica registra cuatro valores por segundo.

La regulación mediante osmolitos y canales sensibles a la tensión se inspira en respuestas celulares reales. La célula, las corrientes y los umbrales conforman un modelo de juego simplificado. Los canales se abren por decisión del jugador y se omiten la presión hidrostática y el coste energético del transporte.

### Lecturas

- [Bacterial responses to osmotic challenges · Janet M. Wood](https://doi.org/10.1085/jgp.201411296)
- [Mitochondrial Evolution · Michael W. Gray](https://doi.org/10.1101/cshperspect.a011403)
- [Transporte en masa y fagocitosis · OpenStax Biology 2e](https://openstax.org/books/biology-2e/pages/5-4-bulk-transport)
- [Metabolismo procariota · OpenStax Biology 2e](https://openstax.org/books/biology-2e/pages/22-3-prokaryotic-metabolism)
- [ATP y trabajo celular · OpenStax Biology 2e](https://openstax.org/books/biology-2e/pages/6-4-atp-adenosine-triphosphate)
- [El origen de la vida celular · Schrum, Zhu y Szostak](https://doi.org/10.1101/cshperspect.a002212)
- [División procariota · OpenStax Biology 2e](https://openstax.org/books/biology-2e/pages/10-5-prokaryotic-cell-division)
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
| `npm test` | Pruebas de ambas rutas, guardado, química, fisión, cámara y supervivencia con Node Test Runner |
| `npm run pace` | Cronometra cuatro recorridos de campaña con ambas vías y las dos ventajas de etapa |
| `npm run build` | Comprueba tipos y genera un sitio estático en `dist/` |
| `npm run preview` | Sirve el último build localmente |
| `npm run portable` | Genera `portable/index.html`, un único archivo para abrir sin servidor |

La copia de [`demo/Evolution.html`](demo/Evolution.html) corresponde a la versión 0.9.0. Para actualizarla en una nueva versión, ejecuta `npm run portable` y copia `portable/index.html` a `demo/Evolution.html`.

Para medir el coste gráfico, añade `?tracers=2000` o `?tracers=10000` a la URL. Cambia el número de trazadores ambientales de Three.js en toda la campaña. Los valores habituales son 4.500 en 0A–1C y 17.300 en 1D. Las partículas de soluto y los cálculos de concentración son independientes de este ajuste.

### Comprobaciones de 0.9

En Chromium sin conexión se probaron las transiciones, los controles, el modo de movimiento reducido y las dos rutas hasta la victoria. Con los mismos controles, los guardados de entrada a la laguna, digestión y travesía coincidieron en 0.8 y en 0.9 tanto con el hilo auxiliar activo como con este bloqueado.

Las mediciones usan Chromium con SwiftShader en una ventana de 1920 × 1080. El área de juego ocupa 1500 × 1080 y el panel ocupa el resto. Para comparar a resolución constante se desactivó la reducción automática de la 0.8. Ambas versiones usaron 17.300 trazadores, los mismos guardados y la tecla E mantenida. Se promediaron dos series de 60 intervalos por escena y versión, invirtiendo el orden y descartando 12 cuadros iniciales por serie.

| Escena de 1D | 0.8, ms por cuadro | 0.9, ms por cuadro | Reducción del tiempo |
|---|---:|---:|---:|
| Entrada a la laguna | 59,0 | 47,9 | 19 % |
| Travesía con una pariente | 94,4 | 65,1 | 31 % |

El tiempo medio que ocupó la función de animación en el hilo principal bajó de 17,0 a 10,6 ms al entrar y de 18,5 a 11,6 ms en la travesía. Esta medida excluye el trabajo asíncrono de los gráficos.

SwiftShader procesa los gráficos por software. Estas cifras permiten comparar versiones en el mismo entorno. El objetivo de 60 FPS, que requiere unos 16,7 ms por cuadro, queda por verificar en una GPU física.

### Comprobaciones de 0.8

El piloto automático de `npm run pace` usa la semilla 43, actualiza la dirección diez veces por segundo y simula a 60 pasos por segundo. En 0B sigue la nube hasta el final. En la ruta de luz elige intercambio rápido y reserva de carbono. En la mineral elige retención y transporte activo. El total se calcula antes de redondear cada etapa. El objetivo de 20 a 30 minutos debe comprobarse también con jugadores.

| Ruta | Ventaja | 0A | 0B | 1A | 1B | 1C | 1D | Total |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Luz | Captación | 01:57 | 02:59 | 03:07 | 04:33 | 04:12 | 06:08 | 22:59 |
| Luz | Movilidad | 02:06 | 03:02 | 03:16 | 04:33 | 04:36 | 05:35 | 23:11 |
| Mineral | Captación | 01:57 | 03:03 | 02:53 | 04:00 | 04:10 | 05:43 | 21:49 |
| Mineral | Movilidad | 02:06 | 03:08 | 03:01 | 04:00 | 04:35 | 05:05 | 21:58 |

En Chromium sin conexión se completaron ambas expediciones, se repitió un intento fallido y se comprobó que la campaña conservaba exactamente el mismo guardado. Se verificaron las cinco transiciones de etapa y el cierre de la vesícula, el modo de movimiento reducido y la recuperación de 1.191 capturas de estado anteriores.

En la 0.8, el ajuste automático de resolución en 0A–1C y en la expedición afectaba al fondo de Three.js. Los textos, la célula y las partículas que representan recursos conservan su resolución. A 1920 × 1080 con SwiftShader se midieron 60 intervalos tras 107 cuadros de calentamiento. Con 2.000 y 10.000 trazadores, las medias fueron 38,1 y 41,1 ms en 0B y 42,2 y 41,9 ms en el Estuario. La prueba por software queda por debajo de 60 fps. El rendimiento con una GPU física queda por medir.

### Comprobaciones de 0.7

Los recorridos automáticos con semilla 43 miden tiempo simulado sin pausas. El ritmo con jugadores aún está por comprobar.

| Recorrido | 1C | 1D |
|---|---:|---:|
| Luz, integración rápida y simbionte original | 4 min 11 s | 5 min 40 s |
| Interfaz química, impulso frecuente y réplica | 4 min 36 s | 5 min 06 s |

En Chromium a 1920 × 1080 con SwiftShader, las medias de 60 intervalos fueron de 42,8 y 46,7 ms por cuadro en 1C con 2.000 y 10.000 trazadores, respectivamente. En 1D fueron de 57,2 y 54,7 ms. Es una medición por software con variación entre ejecuciones. Falta validar 60 fps en una GPU física. Los mismos controles produjeron estados idénticos con ambas densidades de trazadores.

### Comprobaciones de 0.6

- Las pruebas de 1B cubren las cuatro combinaciones de captación y metabolismo. El piloto de campaña, con semilla 43 y sin contar pausas, tardó 241 segundos en 1B con transporte activo e interfaz química y 274 segundos con reserva y luz. Falta medir el ritmo con jugadores.
- En Chromium sin conexión se probaron el árbol, el balance, la interfaz de escritorio desde 1280 × 720, los guardados de 0.55 y las dos rutas. En una muestra de 60 intervalos por ajuste a 1920 × 1080 en 1B, el renderizado por software con SwiftShader promedió 40,0 ms por cuadro con 2.000 trazadores y 52,2 ms con 10.000. La misma secuencia de puntero y zoom produjo estados de juego idénticos. Falta comprobar el objetivo de 60 fps con una GPU física.

## Investigación y diseño

La campaña retoma el [boceto inicial](docs/conceptos/boceto.png). Las [notas de desarrollo](docs/referencias.md) detallan los seis proyectos estudiados, los archivos y licencias consultados y las mecánicas que probamos en Evolution. Las reglas y el arte son propios. Los documentos de diseño también incluyen ideas para etapas futuras.

- [Plan de campaña actualizado y próximas fases](docs/Evolution-plan-de-campana.pdf)
- [Investigación de la etapa celular y demos de referencia](docs/Evolution-etapa-celular.pdf)
- [Propuesta de juego, etapas e hitos](docs/Evolution-propuesta-de-juego.pdf)
- [Boceto inicial](docs/conceptos/boceto.png) · [Concepto de la célula](docs/conceptos/etapa-unicelular.png) · [Concepto del selector de rasgos](docs/conceptos/selector-de-rasgos.png)

## Extender la campaña

- `src/campaign/index.ts` coordina las etapas, los hitos, las transferencias entre simulaciones y los guardados. Las asociaciones reversibles de 0A se calculan en `assembly.ts`. La abertura de 0B se forma en `origin.ts`, la travesía se simula en `channel.ts` y el intercambio en `exchange.ts`. Las etapas 1A–1C se encuentran en `microbe.ts`. El ciclo de 1A y el reparto de reservas están en `cycle.ts`. En 1B, `metabolism.ts` calcula los aportes y la crisis. `research.ts` registra los hallazgos y gestiona la herencia. En 1C, `symbiosis.ts` regula el intercambio, la duplicación y el reparto. Comparten entradas, lecturas de progreso y un paso fijo. El dibujo está separado de la lógica de juego.
- `src/expedition` mantiene separados el modelo osmótico de paso fijo, la capa visual, los controles y los informes. La expedición reutiliza la cámara y el contexto de Three.js sin acceder al estado de campaña.
- `src/sim` contiene el estado serializable, la población autónoma, los recursos, la herencia y la simulación con pasos de 1/60 s. No importa Three.js ni utiliza el DOM. La semilla y el tiempo acumulado forman parte del estado. La ruta metabólica se aplica a todo el linaje de 1D. `motion.ts` controla la digestión y `lagoon.ts` gestiona las ramas, el vínculo y la travesía.
- `src/render` proyecta el mundo con cámara ortográfica, partículas en shaders y capas de texturas animadas. `passage.ts` alinea el organismo de las dos escenas durante cada transición. `kinship.ts` ancla ambos extremos del vínculo a los contornos de ese cuadro. La resolución gráfica puede variar sin cambiar el paso del motor ni el alimento disponible.
- `src/art` genera los organismos y el entorno con dibujo procedural. La vista de selección y la partida usan las mismas formas. Los gránulos alrededor de cada nutriente y las motas del agua son trazadores visuales. El motor cuenta cada nube como una unidad de alimento.
- `src/ui` presenta el mapa, los menús, la selección de variantes y los efectos sonoros. `src/main.ts` conecta entradas, persistencia, simulación y presentación.

El último hito de esta versión es el primer vínculo de 1D. La transición futura a una colonia puede tomar el linaje al desbloquear la adhesión y transferirlo a una simulación de grupos. Las etapas multicelular y posteriores aún no están implementadas. Al cambiar el formato de persistencia habrá que versionar el guardado y migrar los campos heredados.

## Créditos

Three.js (MIT), tipografía Manrope (SIL Open Font License). Los archivos de distribución incorporan los avisos de ambos proyectos. El arte se genera localmente y el sonido se sintetiza en el navegador.
