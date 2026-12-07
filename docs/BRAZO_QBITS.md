# Brazo Q-bits — construir, enseñar y repetir

Implementado el 16 de noviembre de 2026. Controles de programación actualizados el 18 de noviembre. Brazo y cintas disponibles en el banco de pruebas.

**Empieza por [el manual paso a paso](MANUAL_BANCO_PRUEBAS.md)**, disponible también en P → Manual. Para probarlo sin construir el plano: mantén Q → Tab → Brazo Q-bits, suelta Q y haz clic. Puede funcionar separado, apoyado en el suelo; unirlo a una cinta no programa la toma ni la entrega.

## Primera prueba

1. Entra al **banco de pruebas** y abre **P → Mecanismos → Brazo Q-bits → Colocar blueprint del brazo**. También está en clic derecho sobre el suelo → **Formas guardadas → Mecanismos**.
2. Acerca **18 cubos normales y 8 enganches sueltos**, descansados y apoyados en el suelo. El radio inicial es 1,5 m. Son 26 piezas reales: no hace falta fabricar cuatro rotores previamente. El plano muestra los tipos pendientes.
3. Clic derecho en el blueprint → **Integrar cercanos**. Las piezas se colocan una a una, con comprobación de obstáculos. Antes del último encaje no existe un brazo activo. Al terminar hay una base de 4×3, cuatro rotores y cinco cuerpos rígidos articulados.
4. Acopla tu batería I, II o III a una cara libre de la base con **Shift** y actívala. Se conserva la energía real y el programa. La batería se construye aparte con el taller actual. Sin fuente externa activa se usan las reservas internas de los enganches y del agarre.
5. Pon un Q-bit suelto bajo la **cara inferior marcada en naranja**. Clic derecho sobre el brazo → **Configurar agarre y secuencia**. El plano inicial viene con A en la postura construida y B a 90° de giro de base.
6. Pulsa **Iniciar secuencia**. Espera un objeto compatible, lo toma, gira a B, lo libera y regresa a A. Desactiva **Repetir** para ejecutar una entrega y terminar en B. **Ir a A · sin tomar** y **Ir a B · sin tomar** permiten probar las posturas vacías sin sobrescribirlas. **Comprobar toma** explica distancia, alineación, filtro, peso, ocupación, energía y obstáculos, sin tomar ni consumir energía. **Detener** libera el objeto y frena las articulaciones.

**P** muestra el movimiento en directo. Detén el brazo, elige un eje, ajusta sus rpm y pulsa **Aplicar**. Puedes probar la postura sin cerrar el panel. La dirección de la cara activa viaja con el cubo de agarre.

## Muñeca inteligente en A

Al marcar A aparece una cuadrícula de **3 × 3 celdas de 9 cm**, centrada en la mira. Selecciona el brazo y mantén **Alt** para verla después. La zona acompaña a la base si el brazo está instalado sobre un dron o un riel. La casilla **Muñeca inteligente en A** viene activa también en brazos guardados. Puedes desactivarla en los ajustes del brazo para tomar únicamente frente a la cara naranja.

Prueba con un cubo desplazado una celda hacia un lado. Al iniciar la secuencia, la muñeca busca la pieza compatible más cercana a A que pueda alcanzar. Si necesita corregir la postura, mueve los ejes y comprueba el contacto físico antes de sujetar la carga. Una vez en B la suelta. Las posturas enseñadas se conservan para el siguiente ciclo.

Al recoger junto a un reborde, basta con que haya contacto con una parte despejada de la cara naranja. Si el reborde cubre toda la zona de contacto, la pinza queda abierta.

La pinza respeta el filtro, la carga máxima, los límites de los motores y los obstáculos. Si el objeto sale de la zona o lo recoge otro brazo durante el acercamiento, vuelve a buscar. Si los ejes no pueden llegar, acerca el objeto al centro de la cuadrícula o marca A en un lugar con más espacio. **Comprobar toma** permite consultar la zona con el brazo detenido.

### Costo de la búsqueda

Mientras espera, el brazo consulta los cuerpos cercanos hasta diez veces por segundo. Con el brazo apagado hay cero consultas de la muñeca. La alineación sigue un único objetivo y vuelve a comprobar su identidad antes de cerrar la pinza.

Con 2.000 piezas y A vacía, en 120 comprobaciones aisladas del controlador el p95 pasó de **13,31 ms** en `504beb2` a **0,11 ms**. El ensayo mide el controlador en Node con Cannon. La física del resto de la sala, la planificación de un movimiento y el dibujo del fotograma tienen costes propios. Se puede repetir con `node tests/benchmark-robot-wrist.cjs` y pasar la ruta de otra copia del repositorio para medir esa revisión.

## Elegir lo que toma

- **Cualquier sólido:** un objeto compatible frente al agarre, dentro del límite de carga.
- **Un color:** coincidencia con el color definido en el objeto; no depende de luces ni sombras. Resulta especialmente útil con los cuerpos de colores y los materiales de producción existentes.
- **Una pieza específica:** una instancia elegida de la lista. Incluye Q-bits, piezas de una estructura y cuerpos sólidos. Una copia distinta no se convierte en el objetivo original.
- **Tipo de pieza:** cubo, pirámide, triangular o enganche.
- **Forma aprendida:** selecciona una estructura de la sala, vuelve al panel y pulsa **Aprender forma seleccionada**. Compara sus piezas, pesos y disposición relativa; funciona aunque esté trasladada o girada.

Puedes preparar otro cubo con **Convertir cubo en agarre**. Conserva su materia y energía; no añade geometría física. Conecta una cadena de uno a cuatro rotores y pulsa **Usar este montaje como brazo**. No se admite un segundo controlador sobre los mismos ejes.

## Enseñar otra entrega

1. En **P → Mecanismos → Brazo Q-bits**, pulsa **Marcar A · tomar** y apunta a la cara del objeto.
2. Haz clic cuando la vista previa esté azul. En rojo, cambia el punto o la altura. La rueda ajusta en pasos de 2 cm y Shift + rueda en pasos de 0,5 cm. Esc o clic derecho vuelven al panel.
3. Pulsa **Marcar B · soltar**, apunta a la superficie de entrega y ajusta la altura de la pinza de acuerdo con el tamaño de la carga. Guarda con clic.
4. Para elegir desde dónde se acerca a A, pulsa **Marcar posición inicial**. La rueda sube y baja la pinza en vertical. Confirma con clic y usa **Ir a posición inicial** para probar. Al arrancar, el brazo visita esa postura una vez. **Quitar posición inicial** recupera el arranque directo hacia A.
5. Prueba **Ir a A** e **Ir a B** en vacío. La vista previa azul indica que la postura cabe. Al moverse, el brazo comprueba el recorrido desde donde está, con el tamaño de la carga que sostiene. Puede levantar el hombro antes de girar o rodear el obstáculo por el otro lado. Los desvíos más largos consumen más energía. Si el paso queda cerrado, el panel indica qué corregir.
6. Para ajustar cada articulación con los motores, abre **Rotores y ajuste manual**, elige el paso de **5° / 15° / 45° / 90°** y utiliza −/+. Puedes guardar la postura actual como A o B.

**Recorridos entre pedestales.** Marca A sobre la pieza y B sobre la superficie de entrega. Cuando la carga descansa en un soporte elevado, el brazo comprueba si puede levantarla antes de girar. Durante el traslado revisa el espacio por delante de las articulaciones y la carga. Si aparece un obstáculo, intenta otro recorrido. Cuando el paso queda cerrado, frena y muestra el bloqueo en P. Las posiciones enseñadas se conservan para reiniciar.

Mientras el brazo espera en A con los ejes frenados, los motores consumen 0 W. Mover un eje, intentar vencer una resistencia y sostener una pieza en la pinza consumen energía.

En **Rotores y ajuste manual** puedes configurar rpm, torque y capacidad antes de arrancar. **Ajustar ejes al límite de la pinza** sube los ejes que admiten menos que el ajuste de la pinza. Los motores conservan sus límites de torque. La luz de la base queda verde durante el movimiento, respira en verde cuando espera un objeto y queda roja si se traba. Mira el estado del panel para conocer el motivo.

El brazo nuevo del catálogo empieza con **8 u** de carga en la pinza. Un cubo adaptado manualmente empieza con 4 u. En P → Mecanismos, la barra **Carga máxima de la pinza (u)** se aplica al soltarla y permite elegir de 1 a 2.000 u. El valor cuenta solo el objeto recogido. Cada eje tiene su propio ajuste. El plano del banco usa motores de 12 rpm con 32 N·m y 512 u por eje. La base es directa. Hombro, codo y muñeca tienen reducción 3:1. La energía usa torque y rpm del eje del motor, conservando potencia mecánica y las pérdidas existentes. La reducción se deriva del controlador y también corrige brazos guardados; desaparece al desmontar ese controlador. La carga es el peso del objeto en la pinza. Un Q-bit estándar pesa 1 u. El límite combinado es el menor entre la pinza y sus ejes. Por ejemplo, una pinza de 4 u y un hombro de 2 u admiten hasta 2 u como máximo configurado. La masa de los eslabones y del objeto sigue influyendo en el torque y el consumo. El indicador de la pinza muestra el peso sostenido, el límite elegido y la cantidad de piezas del objeto. En Rotores y ajuste manual puedes consultar el límite combinado.

El alcance de toma es ajustable de 1,8 a 5 cm frente a la cara y empieza en 5 cm. Rechaza objetivos propios, objetos sujetos por otro agarre o por el jugador, huecos de formas y objetos tapados por una pared. El agarre usa una restricción física con fuerza limitada y consume energía al tomar y sostener. Los ejes frenados mantienen su postura; los que se mueven respetan el torque y el consumo de los rotores. Una carga excesiva, falta de energía, pérdida de agarre o trayecto bloqueado exige corregir la causa y reiniciar.

## Orientar el brazo para montar piezas

Puedes tomar el brazo desde la base, una articulación o la pinza para orientar el montaje. **Shift + W/S** lo inclina y **Shift + A/D** lo gira; la rueda acerca o aleja la mano. Levántalo hasta tener espacio alrededor para darle la vuelta y acceder a las caras donde montarás las hélices. Se conserva la postura entre sus cuatro ejes mientras lo sostienes.

La mano resuelve el giro junto con las articulaciones físicas, con esfuerzo limitado. Los cuerpos conservan su masa y sus colisiones. Una mesa, el suelo, las paredes o el techo limitan el recorrido; al retirar el brazo de la superficie vuelve a quedar espacio para girarlo. Una pequeña penetración previa puede corregirse moviéndolo hacia dentro de la sala. Soltar retira la sujeción temporal y el brazo vuelve a apoyarse físicamente.

## Trabajar desde un dron

Un brazo con hélices y alimentación suficiente puede ejecutar sus posturas mientras el conjunto vuela. Puedes despegar primero y usar **Ir a A**, **Ir a B** o **Iniciar secuencia**, o iniciar el brazo y después despegar. Terminar el movimiento, esperar un objeto o detener el brazo mantiene la sustentación y el consumo de las hélices. Los ejes siguen usando sus motores, torque y batería.

La estabilización automática que mantiene quieta la base de un brazo en el suelo se libera al despegar. El chasis permanece como cuerpo físico dinámico durante el vuelo; detenerlo o quedarse sin energía no lo deja suspendido por ese anclaje. Conserva las palas libres y orientadas hacia arriba. El peso del conjunto y del objeto sostenido, la potencia disponible y los anclajes fijos explícitos siguen limitando el vuelo. Para bajar, utiliza **Aterrizar** en los controles del dron.

En un dron con brazo, la altura, la posición y el rumbo se estabilizan tomando como referencia el chasis de las hélices al despegar. El brazo puede extenderse hacia el piso durante una parada de la ruta. Al aterrizar se usa el contacto real con el suelo.

La estabilización de actitud responde al empuje disponible y a la inercia del portador, dentro del mismo límite de torque asistido. Esto permite compensar una carga descentrada en la pinza sin fijar la orientación por código. El programa del brazo comprueba también el bastidor del propio dron: una postura que atraviesa sus piezas sigue bloqueada y debe volver a enseñarse con espacio libre.

## Guardar y recuperar

**Formas guardadas** contiene dos categorías: **Formas**, con las anteriores, y **Mecanismos**, con rotores, baterías, agarres y montajes articulados. Guardar una estructura con mecanismos conserva cuerpos, conexiones, filtros y posiciones enseñadas. Colocar una plantilla desde el catálogo crea un blueprint que requiere existencias; la duplicación explícita del banco sigue siendo una herramienta de prueba independiente.

Las repisas guardan el objeto real con sus identidades, energía, filtro y programa. Detén el brazo y suelta la carga antes de almacenarlo. Al retirarlo queda detenido. Exportación/importación de plantillas mantiene las conexiones; las referencias a una pieza específica dependen de que esa identidad siga existiendo en la sala. La recuperación del banco conserva el programa, no reanuda automáticamente una maniobra interrumpida.

## Verificación técnica

**Resultado final: 527 pruebas Node aprobadas, seis escenas GLES sin errores, sintaxis y diff correctos.** Las pruebas de Node ejecutan el juego y Cannon reales con DOM/GPU simulados. Incluyen ensamblaje natural completo desde piezas en el suelo, conservación, cancelación, guardado, repisas, filtros, obstáculos, control por interfaz, batería acoplada y ciclo físico de cuatro articulaciones. La prueba de referencia entrega un cubo aproximadamente a 0,85 m de su posición inicial y verifica el regreso y la repetición.

El render se comprueba aparte mediante captura/reproducción de órdenes reales en GLES: frente, lateral, cenital, detalle del agarre, blueprint y cuerpo de color elevado. Esto no constituye una partida completa en navegador. Chromium local sigue bloqueado por la creación de sockets del entorno; falta evaluar comodidad y equilibrio en el equipo del jugador.

Optimización: índice de piezas y componentes mecánicos reutilizado dentro de cada subpaso e invalidado al cambiar conexiones; posiciones y energía siempre actuales. Se cachea la geometría de los planos y la firma de formas. El agarre busca objetivos a 10 Hz durante la espera y solo una pieza del plano se monta a la vez, evitando la congestión de rutas encontrada en la primera prueba.

Benchmark reproducible: `node tests/benchmark-mechanical-cache.cjs`. Con 256 piezas y 20 rotores, mediana de tres repeticiones de CPU por subpaso: detenidos 4,992 → 3,157 ms (−36,8 %); accionados 9,054 → 4,082 ms (−54,9 %). Misma escena y semilla, 120 subpasos de calentamiento y 120 medidos a 1/240 s, Node 24.22.1. Posiciones, rotaciones, energía, RPM y torque finales idénticos entre variantes. No es una medición de FPS ni una promesa de rendimiento en otro dispositivo.

## Corrección de movimiento y guía — 16 de noviembre de 2026

La revisión de uso reprodujo el fallo al ajustar el hombro ±5°: la pinza caía y el programa terminaba bloqueado. El montaje inicial exige aproximadamente 6,55 N·m sobre el hombro vacío, por encima de los 4 N·m de transmisión directa. Además, los frenos activos añadían un bloqueo de seis ejes sobre una bisagra que ya restringía cinco; el solver no convergía al levantar el brazo.

La reducción 3:1 proporciona fuerza a cambio de velocidad, sin aumentar el límite del motor ni crear energía. Los frenos activos restringen solo el giro pendiente (una ecuación en lugar de seis). Se mantienen contactos, límites de carga, baterías, masa e identidades. Los botones nuevos permiten diagnóstico y prueba vacía antes de empezar una entrega. La verificación vigente y sus límites están al final de `ESTADO_PROYECTO.md`.
