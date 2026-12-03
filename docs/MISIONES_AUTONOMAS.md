# Misiones A y C · integración del aprendizaje y la entrega

## Bloque 4/5: misión A

La entrada **Misiones A · C** del menú y la pestaña **Misiones y tienda** de la tableta abren las misiones sin sustituir la campaña, el prólogo ni el banco de pruebas. A utiliza una sala vacía de 8 × 8 × 4 m, el Primordial, dos tomas con funciones identificadas y un HUB de pared. El canal del HUB pertenece al receptor; tiene geometría física y mueve la carga por gravedad. No existe atracción ni teletransporte al receptor.

La misión empieza con cinco Q-bits y el Primordial. La primera venta de mineral habilita la dotación de la tienda de **208 cubos y 72 enganches**. La ranura del condensador entrega la recompensa del mineral vendido. La toma del pedido tiene su propia reserva de **20 productos**. Las cintas se retiran ya armadas.

| Módulo | Cubos | Enganches | Total |
| --- | ---: | ---: | ---: |
| Recta | 18 | 12 | 30 |
| Curva izquierda | 29 | 12 | 41 |
| Curva derecha | 29 | 12 | 41 |
| Batería I | 1 | 0 | 1 |

La tienda reserva materia con identidad, masa, procedencia y carga. Al confirmar el emplazamiento, coloca los grupos rígidos finales con sus rodillos y conexiones. Al cancelar, la materia vuelve a estar disponible. Los Q-bits ganados en la granja también permiten a la tienda formar un componente que falte y que tenga el mismo peso.

### Granja mineral

1. Coloca la mesa de trabajo. En **Catálogo → Equipo** elige **Condensador de minerales**. Acércate a una pared, apunta el plano azul y confirma con clic. Puedes instalar hasta cuatro y alinear dos acercando sus bordes. Cada máquina tiene sus propios encajes, receptor y ranura.
2. Toma un Q-bit entero y suéltalo apuntando a uno de los cuatro encajes que rodean el disco. El cuarto enciende la máquina. Durante un minuto de juego activo, el azul llena el disco y las partículas giran detrás del vidrio hasta concentrarse en un cristal. La pausa detiene la cuenta.
3. Los cinco minerales caen por detrás del panel y se apoyan en la bandeja de la ranura inferior. Apunta a uno y haz clic para tomarlo o usa **Shift + clic** para recoger todo. Los cubos salen hacia ti y sobre el inventario aparece el tipo y la cantidad recibida. Abre **Inventario** junto a **Mesa** en la tableta, pulsa **I** o toca el botón de cuadrícula. Arrastra una pila entre la mochila y la barra rápida. Dos pilas intercambian sus casillas si sueltas una encima de la otra. También puedes elegir origen y destino con dos toques o con el teclado. Cada pila ocupa una sola casilla y el orden se guarda con la partida.
4. Pulsa **1–5** o gira la rueda para equipar. El **clic izquierdo** coloca una unidad en la superficie a la que apuntas. **Ctrl + clic** encaja una unidad junto a una cara. Para construir una figura, apunta al piso y pulsa **E**. La guía azul sigue activa mientras queden unidades. Marca con **Ctrl + clic** o mantén pulsado para trazar una fila. Puedes apilar sobre las caras azules. El **clic derecho** coloca el trazado completo con material de la pila y **Esc** lo descarta. Fuera del trazado, el **clic derecho** guarda lo que llevas en la mano. Con las manos libres, úsalo sobre un Q-bit suelto de 1 u o un mineral para recogerlo. **H** también recoge y **0** deja las manos libres. Mantén **Ctrl** y recorre con la mira los Q-bits, minerales o cargas sueltas de 1×1×1 que requieren un Q-bit. Las unidades visibles al alcance vuelan desde su posición al jugador y el inventario muestra el total por material. Con una pila equipada, se recoge al pasar a la siguiente unidad o al soltar **Ctrl**. **Shift + clic derecho** abre las órdenes de una pieza suelta. En pantalla táctil puedes usar los botones **Colocar** y **Guardar**.
5. Con un mineral seleccionado, haz clic en uno de los ocho puestos del panel. También puedes llevar un mineral físico en la mano y soltarlo sobre el puesto. Cuatro del mismo tipo en cualquier combinación de puestos activan el canje. Los sobrantes conservan su lugar. Cuando los ocho puestos se llenan sin cuarteto se disuelve un mineral distinto del predominante.
6. Retira los Q-bits de la ranura de esa máquina. La primera venta guiada de A habilita la dotación inicial. Usa los Q-bits de tu inventario para colocar piezas o como materia para fabricar máquinas.
7. Abre **Controles del condensador** o haz clic derecho en la máquina. En **Una tanda**, el modo inicial, la cosecha espera en la ranura hasta que la recojas. Pulsa el disco para empezar otra. **Activar automático** envía los minerales y los Q-bits al inventario y repite la cosecha con los cuatro Q-bits encajados. Si el inventario se llena, la ranura guarda el sobrante hasta que hagas espacio. Cada máquina recuerda su modo. **Cambiar a una tanda** deja terminar el ciclo en curso.

| Cuatro cubos de | Q-bits recibidos | Acabado |
| --- | ---: | --- |
| Cobre | 1 | Metal cobrizo |
| Plata | 5 | Metal plateado |
| Oro | 15 | Metal dorado |
| Rubí | 25 | Cristal rojo pulido |
| Esmeralda | 35 | Cristal verde pulido |
| Diamante | 50 | Cristal azul claro pulido |

La primera cosecha guiada de A incluye cuatro minerales iguales. En las cosechas siguientes se sortean las cinco unidades por separado. Las granjas de suelo de partidas anteriores conservan su bandeja, sus órdenes de transporte y sus recompensas originales. [Ver el disco activo junto a una máquina con cobre, plata y oro en el receptor](mediciones/granja-mineral/condensador-mural.mp4).

### Coste de colocar mecanismos

En siete montajes independientes por diseño se contó cada llamada a `world.addBody` desde la confirmación del pedido hasta la máquina terminada. La comparación utiliza la misión C y las mismas recetas en la revisión `2577931` y en esta versión.

| Mecanismo | Cuerpos insertados antes | Cuerpos insertados ahora |
| --- | ---: | ---: |
| Cinta recta de 30 piezas | 34 | 4 |
| Curva de 41 piezas | 45 | 4 |
| Acoplador de 254 piezas | 264 | 10 |

### Secuencia del Primordial

1. Bienvenida, toma y HUB; explicación a petición del jugador.
2. Colocar la mesa, designar la granja y vender la primera bandeja de cuatro minerales iguales.
3. Elegir una cinta recta en la tienda y colocar el tramo completo junto a la toma.
4. Retirar dos cubos del suministro y convertirlos en baterías sobre la mesa, con la herramienta real del taller.
5. Unir las baterías, conectarlas a la recta, separar ambas y reconectar las mismas identidades.
6. Construir y conectar la curva izquierda y la derecha. Una mera proximidad no acredita conexión.
7. Seleccionar la línea completa desde el menú de la cinta. Las flechas quedan impresas sobre sus superficies únicamente mientras está seleccionado el conjunto completo.
8. Pulsar el botón físico del HUB y esperar su apertura.
9. Observar el rechazo de una entrega manual animada, una entrega correcta por las cintas y un ciclo autónomo. Cada demostración utiliza la física y la verificación del HUB; recupera sus piezas y no paga moneda.
10. Elegir **Repetir por mi cuenta**. El jugador conserva la granja, los minerales y los Q-bits de la cosecha, y vuelve a colocar la mesa y la línea con la dotación del pedido.
11. Abrir el HUB, encender la instalación e iniciar las cuatro tandas de cinco productos. La primera tanda real habilita la explicación y los controles visibles de dodecaedros.

El motor del mentor observa resultados físicos. Leer, esperar o pulsar un botón no sustituye una acción de fabricación, conexión o entrega. El diálogo importante permanece hasta que el jugador continúa. Las pistas se suspenden durante lectura, escritura, manipulación y menús.

### Autonomía y recuperación

Durante una prueba se puede caminar, mirar, inspeccionar, seleccionar, pausar y consultar al Primordial. Los controles manuales de energía, cinta y batería se bloquean. El menú contextual ofrece inspección, ayuda y **Detener y editar**. Los sensores conservan sus órdenes automáticas; una orden automática no se convierte en intervención del jugador.

Los atajos Q y N utilizan la misma reserva de la tienda. El pincel gratuito por caras del banco queda desactivado en la misión; se retiran cubos existentes y se unen físicamente. El Primordial conserva su cuerpo fijo al recuperar la partida y no admite conversión, cableado, corte ni unión como material. Los atajos de reinicio, borrado y duplicación rechazados no invalidan la entrega que sigue en marcha.

La masa y los parámetros físicos de la misión son fijos. Las preferencias de agarre, selección y cámara siguen disponibles. El suministro de productos tiene una cuota finita y se detiene entre tandas. Un producto de pedido no puede utilizarse como material de compra ni se borra por el temporizador de limpieza de las tomas del banco.

**Detener y editar** recupera el punto físico anterior al intento. El jugador también dispone de puntos de aprendizaje. Se guarda el mundo junto al mismo estado del mentor: recuperar sólo la lista de instrucciones dejaría al jugador sin las piezas o conexiones que esa instrucción espera.

A tiene una ranura independiente en `qbits.automation.v1`. No escribe el contenido de la misión en la ranura del banco ni en el progreso de campaña. La copia actual y un conjunto limitado de puntos de recuperación se guardan juntos para contener el uso de almacenamiento local. Una reserva sin confirmar aplaza el guardado. Cada condensador mural guarda su pared y altura, equipo, tirada, tiempo, receptor y saldo de la ranura. El inventario conserva las identidades de las unidades retiradas. Al recuperar una partida anterior, se llenan los puestos con un tipo de mineral a la vez. Los demás minerales antiguos esperan en reserva. Un trayecto interrumpido se recalcula desde las posiciones físicas recuperadas.

El monedero queda fuera de los puntos de control. Las claves de recibo son estables por misión, contrato y tanda. Una primera finalización de A concede **32 dodecaedros**: 20 por materia y 12 por completar el pedido. Repetir una entrega después de recuperar un punto ya pagado no vuelve a acreditar moneda. Un fallo al guardar el pago conserva la carga en el HUB.

### Métricas locales

Se registran el tiempo activo hasta la primera entrega, solicitudes de ayuda, reintentos, materia utilizada por los montajes y episodios sin entrega. No se envía telemetría a un servicio externo. La tableta muestra los valores de la misión. El bloque C amplía la clasificación de causas y los desafíos opcionales.

### Comprobaciones de A

- `tests/automation-mission-shop.test.cjs`: 13 casos sobre stock, identidad, formas, peso, julios, reservas, cancelación, destinos, fallos de cuerpo, batería real y guardado.
- `tests/automation-mission-mentor.test.cjs`: acciones reales de aprendizaje, demostraciones, moneda diferida y lectura natural del diálogo.
- `tests/automation-mission-run.test.cjs`: las cuatro tandas físicas, guardar/cargar después de la primera, conservar veinte IDs de producto, pago único y recuperación sin duplicar moneda.
- `tests/automation-mission-isolation.test.cjs`: siete recorridos de controles reales, protección del NPC, atajos sin materia gratuita, salida, guardado independiente, retorno al banco y rechazo de Puzle 01 dentro de una misión.
- `tests/delivery-hub-intake.test.cjs`: canal opcional, persistencia, equivalencia entre render y colisión, alcance del material y tanda real de cinco cubos.
- `tests/boot.test.cjs`: los cuatro módulos de misión son dependencias reales del arranque; un archivo ausente impide comenzar y ofrece reintentar.

El harness ejecuta el motor y Cannon con DOM/GPU simulados. Se inspeccionaron además cuatro fotogramas del motor real sobre GLES: sala inicial, línea instalada, flechas y canal de entrada; no hubo errores GPU. El navegador de revisión no inicia WebGL ni siquiera en la versión publicada anterior a este bloque, de modo que una partida visual, la voz y la disposición final de la tableta en navegador permanecen pendientes de un dispositivo compatible. Esa limitación no se presenta como una partida aprobada.

## Bloque 5/5: taller C y desafíos opcionales

C se abre después de completar A. Conserva la historia del Primordial y vuelve a habilitar su acompañamiento para las lecciones nuevas. El acceso queda registrado por separado: volver a empezar A no elimina C. La moneda ya conocida permanece visible, mientras el tiempo hasta la primera entrega de C empieza de nuevo.

La sala mide 8 × 8 × 4 m. Tiene dos tomas de producto fijas, una toma de suministro y dos HUB en la pared este. Sólo se habilita la bandeja del contrato actual; el otro receptor se identifica como reservado. La mesa, los mecanismos, la repisa y el depósito los coloca el jugador. El montaje conserva colisiones y validación nativas, y el piso ofrece una referencia para la primera cinta o el acoplador.

### Materia y contratos

La dotación inicial de **600 piezas** separa **540 de construcción** —376 cubos, 124 enganches y 40 pirámides de peso 1— de **60 cubos de pedido**. Las pirámides tienen la materia que exige la receta real del acoplador; seis fragmentos de peso 1/6 no sustituyen seis piezas de peso 1. Se ajustó el presupuesto a las recetas existentes, sin reducir ficticiamente su coste.

| Contrato | Pedido y destino | Materia que sale de las tomas | Suministro al terminar |
| --- | --- | ---: | --- |
| C1 · Arranque | 2 tandas de 10 cubos; HUB cercano | 20 cubos, sólo primera toma | 50 piezas: 10 cubos, 20 enganches y 20 pirámides; plano del acoplador |
| C2 · Fabricación | 2 tandas de 10 pares; HUB cercano | 40 cubos, dos entradas sincronizadas | 100 piezas: 40 enganches de construcción y 60 cubos reservados para C3 |
| C3 · Ampliación | 3 tandas de 10 pares; HUB lejano | 60 cubos | Pedido principal completado |

Cada par contiene exactamente dos cubos originales de la reserva. No es la receta de paquetes de medias unidades A/B de los ejercicios de campaña. El HUB comprueba la composición, la cantidad, el intento, el origen de la reserva y la ausencia de manipulación. Las tomas trabajan a 12 cubos por minuto y paran al emitir su cuota de la tanda; esperan la reapertura física del receptor antes de continuar. Su demora entre tandas se guarda separada del temporizador propio de la toma.

Una solución física de referencia para C1 usa cinco rectas, una curva derecha, una izquierda y una batería I: **233 piezas**. C2 usa el acoplador, dos curvas y una batería: **337 piezas**. C3 añade cinco rectas entre las curvas: **487 piezas**. Esa cifra cubre geometría y batería; el recorrido continuo comprobado añade **dos cubos reales de cable** y un depósito de la dotación, por lo que utiliza **489 piezas de construcción**. El jugador puede proponer otra instalación; el código de misión no coloca estas soluciones ni transporta productos mediante cambios de posición. En la prueba continua, la batería conservó sólo 72,23 J después de C1 y C2; comprar y conectar el depósito permitió completar C3 sin rellenarla.

Las ampliaciones se conceden en transiciones verificadas de contrato. El total autorizado al final es 750 piezas: 120 se entregan y quedan 630 de construcción. «Construcción autorizada» no significa material suelto: incluye mecanismos, cables, contenedores y repisas. El guardado comprueba esa conservación y rechaza reservas, préstamos e identidades inconsistentes antes de sustituir el mundo actual.

### Licencias, energía y almacenamiento

| Elemento | Precio global | Dotación física de C |
| --- | ---: | --- |
| Mesa | Incluida | Una estación, reubicable |
| Repisa | 8 Dodecaedros | Una repisa de almacenamiento |
| Depósito | 24 Dodecaedros | Un depósito con 180000 J, sin recarga del banco |
| Plano del acoplador | 12 Dodecaedros, o recompensa de C1 | Conocimiento; el montaje sigue requiriendo sus 254 piezas |

Las licencias usan `QBitsWorkshop` y su monedero persistente. Los 32 Dodecaedros de A permiten obtener la repisa y el depósito. Reservar, girar la vista previa o cancelar no cobra. La compra de equipo sólo se confirma en un destino válido; si falla la escritura del monedero se retira el equipo creado y se conserva el saldo para reintentar.

El depósito no crea Q-bits ni recarga baterías al comprarse. Su contenido es una dotación finita explícita. Recuperar un punto de control conserva la menor carga restante; volver a colocar una dotación ausente recupera esa carga, no otros 180000 J. En misión desaparece la recarga gratuita propia del banco. Los cables se tienden con uno a ocho cubos normales existentes, a dos metros por cubo; al recogerlos vuelven sus mismas identidades y julios.

La repisa almacena piezas o mecanismos apagados mediante su menú físico. Retira sus cuerpos de la simulación y libera capacidad activa. Recuperar el contenido requiere espacio y restaura piezas, conexiones, configuración y carga. Las familias compactan cuerpos, pero sus piezas siguen contando en la población. El Primordial explica esta diferencia.

**Guardar plano de la selección** usa `saveMechanism`, el registro mecánico nativo. El plano aparece en la tienda con su identificador estable. La lección de despliegue sólo se completa cuando se construye ese mismo diseño con otra reserva real de material. Guardar conocimiento no almacena el mecanismo físico; para liberar espacio se usa la repisa, y para reutilizar su materia se desarma.

### Economía y desafíos

C paga una unidad de moneda por unidad de materia aceptada: **120 Dodecaedros**, más **12 una sola vez al terminar C3**. C1 y C2 conceden suministro y conocimiento, sin otro bonus de finalización. La primera finalización de C produce por tanto **132 Dodecaedros** antes de compras. Los recibos se guardan antes de retirar la carga; recuperar o repetir una tanda ya pagada no vuelve a cobrarla.

A y C ofrecen tres desafíos después de completar su pedido principal. Son opcionales, con 10, 20 y 30 productos de la receta final: cubos en A y pares en C. No tienen un límite de tiempo obligatorio. El jugador puede comparar sus mejores tiempos y repetir para mejorar la instalación.

Cada nivel utiliza un préstamo separado. Su manifiesto conserva identidades autorizadas y se reutiliza al repetir; los productos prestados no entran en el inventario de construcción ni pagan moneda por materia. La primera superación de cada nivel concede 12 Dodecaedros mediante una clave estable; las posteriores pagan cero. Devolver el préstamo deja disponible el taller y conserva el pedido principal completado.

### Observación, guardado y ayuda

El registro de contratos `QBitsAutomationMissions` se carga antes del juego y es utilizado por el adaptador: cuenta emisiones reales, tandas aceptadas, suministros, intentos y préstamos. No produce cuerpos ni toca el monedero por sí solo. Cada aceptación pasa primero por la inspección física del HUB y por la persistencia de su recibo.

Los puntos de control reúnen mundo, mentor, contrato, reservas y dotación. La telemetría local distingue tiempo activo, ayudas, reintentos, materia acumulada en montajes reutilizables e identidades utilizadas. Los atascos se cuentan como episodios, después de persistir tres segundos: toma obstruida, entrega manual, producto incorrecto, carga sin apoyo, cantidad incorrecta, sobrecarga, energía agotada, línea apagada o ausencia prolongada de llegadas. No se cuentan una vez por fotograma.

El Primordial continúa con repisa, conexión del depósito y guardado/despliegue del plano. Las explicaciones avanzan a petición del jugador. La finalización de estas lecciones habilita la graduación; los tres desafíos no bloquean el aprendizaje ni obligan a repetir la misión.

### Evidencia y alcance de la verificación

- `automation-mission-c-equipment.test.cjs` comprueba reserva/cancelación, persistencia fallida, destinos inválidos, dotación, carga al recuperar, repisa y capacidad activa, despliegue de un plano y cable nativo con los mismos IDs y julios.
- `automation-mission-c-mentor.test.cjs` recorre la continuación de A, la moneda ya conocida y las acciones físicas nuevas; rechaza guardados corruptos antes de reemplazar la sala.
- `automation-mission-c-progression.test.cjs` completa C1 con el motor, guarda entre tandas, recarga, recupera el intento y vuelve a entregar sus dos tandas sin duplicar moneda ni la ampliación de 50 piezas.
- `automation-mission-c-physical.test.cjs` recorre C1 → reciclaje real → C2 → ampliación, compra del depósito y cable → C3. Concilia las identidades emitidas y recibidas, comprueba los 132 Dodecaedros de C y completa dos veces el primer desafío, con un único premio de 12 y sin pago por productos prestados. Los préstamos de los otros niveles pasan por guardado, recarga, devolución y reutilización.
- `automation-missions.test.cjs` comprueba cuotas, composición, contratos, premios únicos, préstamos, reintentos y validación del registro puro.
- `puzzle-ac-physical.test.cjs` ejecuta las rutas de referencia en Cannon: C1 con dos tandas de diez cubos y C3 con tres tandas de diez pares. Es una prueba de geometría y transporte; la integración del suministro finito se verifica además con las pruebas de misión.

Estas pruebas ejecutan código de juego y física con DOM/GPU simulados. Además se inspeccionaron tres capturas GLES del estado real al terminar C3: instalación y depósito, línea completa con sus flechas y conexión al HUB lejano. Compilaron dos shaders y enlazó un programa, sin errores GPU; junto con A son siete fotogramas del motor inspeccionados. El bloqueo WebGL del navegador de revisión sigue limitando la certificación visual y manual de la tableta, la voz y la partida; una comprobación lógica o una captura GLES no se presenta como una partida de navegador aprobada.
