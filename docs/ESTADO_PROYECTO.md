# Q-bits — punto de continuación

## Al retomar

Comprueba la rama, el estado local y la revisión remota. El juego es estático. El banco usa Cannon.js 0.6.2 y el render propio WebGL. La campaña, el banco y el editor comparten piezas, mecanismos y colisiones.

**Rendimiento del banco.** Seis acopladores liberan 1.524 piezas en una sala de 2.000. Las pilas apoyadas entran en reposo por contactos y recuperan su física al recibir un impacto, quedar sin base o pasar a la mano. Las piezas sueltas dormidas del banco de alta densidad conservan su pose física y la seleccionada muestra sus gestos. F3 muestra la cadencia del navegador y el p95 entre cuadros. El primer impacto simultáneo y los 60 FPS sostenidos siguen abiertos. [Mediciones y protocolo](REPOSO_PILAS.md).

**CPU de desarme y reposo, 30 de noviembre.** La matriz de Cannon registra solo los pares escritos. El grafo de rotores guarda las conexiones existentes y la sala dormida reutiliza la comprobación física entre subpasos. La prueba de seis desarmes instantáneos superó la meta del 50 %. El primer impacto y la CPU total del navegador en reposo siguen por encima de esa meta. [Perfiles, picos y comparación reproducible](CPU_DESARME_REPOSO.md).

**P95 al girar la cámara, 30 de noviembre.** Los lotes de piezas dormidas conservan su geometría al entrar y salir de la vista. Al recorrer 2.000 piezas desarmadas, el ensayo con reloj fijo bajó de 30,72 a 11,65 ms P95. Benchmark muestra **Trabajo p95 (ms)** y **RAF p95 (ms)**. El objetivo de 2 ms sigue abierto. [Resultados de Chromium, controles de reposo y primer impacto](CPU_CAMARA_P95.md).

**Benchmark jugable y controles táctiles.** Después de la carga inicial, Benchmark abre una sala temporal con acopladores, drones y una toma sobre una cinta. Se pueden recorrer las máquinas, variar la carga o ejecutar cuatro fases medidas en el dispositivo. El interruptor **Emociones de los cubos** permite comparar dos pasadas con la misma carga y cámara fija. También está en Configuración → Rendimiento. La palanca táctil, el giro por arrastre y la carrera funcionan también en las escenas jugables. [Uso y lectura de resultados](MANUAL_BANCO_PRUEBAS.md#benchmark-jugable).

**CPU al construir, 30 de noviembre.** Con una placa de 1.000 cubos en la mano sobre otra de 1.000, la guía de caída pasó de nueve millones a mil comparaciones con posibles apoyos en la primera proyección. Validar un acoplador de catálogo requiere 812 pruebas geométricas detalladas frente a las 33.060 anteriores. El presupuesto de 2 ms P95 sigue abierto en el navegador y durante impactos masivos. [Tiempos, controles y reproducción](CPU_GUIA_CONSTRUCCION.md).

**Desarme y traslado.** El menú secundario y la sacudida admiten familias por tipo, colocación de lotes en el suelo, contenedor de piezas mixtas y traslado del mecanismo completo. El acoplador de 254 piezas cabe en un solo contenedor de mecanismo. El plano consume las piezas reservadas al confirmar el destino. [Controles y destinos](FAMILIAS_QBITS.md#elegir-qué-recuperar) · [Mediciones del desarme](DESARME_TRANSACCIONAL.md).

**Brazo en vuelo.** El dron estabiliza el chasis durante la toma con el brazo invertido. La pinza nueva de catálogo parte en 8 u y se ajusta con su propia barra. Las pruebas a 60, 120 y 240 Hz cubren recogida en una parada, continuación de la ruta, aterrizaje y traslado en tierra de cuatro piezas soldadas de 2 u cada una. [Controles del brazo](BRAZO_QBITS.md).

**HUB de entregas, 1 de diciembre.** Las escenas admiten seis bandejas de pared con pedidos independientes. El envío requiere productos completos, apoyados y transportados de forma autónoma. El editor incluye una escena jugable con una toma y un acoplador cargado. Los receptores del puzle 01 y de las misiones de producción 19 y 20 verifican la carga antes de acreditarla. [Montaje y uso del HUB](EDITOR_ESCENAS.md#hub-de-entregas-autónomas).

**Dodecaedros, 1 de diciembre.** La moneda global reúne las investigaciones, licencias de mecanismos, torque y colores de neón en la tableta. Una unidad de materia aceptada produce un Dodecaedro; las fracciones se acumulan y la primera finalización de una misión añade 12. Las bandejas disuelven su carga y emiten cristales calipso de doce caras con reflejos blancos que siguen al jugador. El banco y Benchmark tienen saldo infinito y todas las mejoras, sin modificar el monedero finito de campaña, Puzle 01 y misiones del editor. La materia blanca sigue siendo un recurso físico. [Reglas, costes, guardado y comprobaciones](DODECAEDROS.md).

**Verificación de Dodecaedros.** La suite completa ejecutó 2.009 pruebas: 2.004 aprobadas, cero fallos y los cinco pendientes previos de colisiones rápidas. Los shaders y fixtures de enfoque pasan en GLES. Tres fotogramas del motor real verifican disolución, caras calipso, reflejos y vuelo, sin añadir cuerpos físicos. El navegador de revisión no pudo iniciar WebGL incluso con la versión publicada anterior; la partida visual y la disposición de la tableta en escritorio/móvil siguen pendientes de un navegador con WebGL. Las pruebas con DOM simulado no sustituyen esa revisión.

**Misiones A/C, bloque 4 de 5.** El menú ofrece Misiones y tienda. A integra al Primordial, mesa y suministro de 300 piezas, fabricación real, dos baterías, tres tipos de cinta, flechas de selección, apertura del HUB, demostraciones sin premio y reconstrucción independiente. Las cuatro tandas de cinco usan identidades finitas, conservan los guardados del banco/campaña y pagan una sola vez. La moneda aparece después de la primera entrega propia. E y el menú de baterías actúan sobre el conjunto mecánico; la estación de producción de campaña conserva su prioridad. [Reglas y verificación](MISIONES_AUTONOMAS.md) · [Canal físico del HUB](HUB_CANALES_MISION.md). C y sus desafíos siguen siendo el siguiente bloque; no confundir el modelo de contratos con el mapa integrado.

## Estado vigente

- **Banco.** La sala inicial mide 28 × 28 × 14 m y admite 2.000 piezas. El jugador puede construir por caras, editar cubos de un conjunto, configurar tomas de pared o techo y conectar acopladores. F2 muestra materia y contactos. F3 cuenta procesos. La tableta y el menú contextual permiten operar la simulación en marcha. [Manual del banco](MANUAL_BANCO_PRUEBAS.md).
- **Guardado y autoría.** Campaña y banco tienen continuidad propia. El editor coloca objetos en vivo y permite copiar o descargar escenas. Las piezas almacenadas en familias conservan identidad, masa y carga. [Editor de escenas](EDITOR_ESCENAS.md) · [Familias](FAMILIAS_QBITS.md).
- **Campaña.** El prólogo introduce al compañero mediante agarre, cuidado y devolución. La galería conecta las misiones 1 y 2. Los niveles 13–15 tratan la reconfiguración, 16–18 la autonomía y el torque, y 19–20 la producción. Las siguientes ofertas y los galpones de campaña dependen de la revisión jugable y el diseño narrativo. [Inicio y paseo](INICIO_Y_PASEO_20261124.md) · [Diseño de campaña](PROMPT_MAESTRO_CAMPANA.md).
- **Frecuencia.** 240 Hz sigue siendo el valor inicial. El jugador puede elegir y guardar 60, 120 o 240 Hz. El brazo del catálogo completa la recogida y la entrega a las tres frecuencias. Un cubo libre a 6 m/s puede cruzar un panel de 2 mm tanto a 60 como a 120 Hz. La propuesta de barrido requiere comprobar colisiones relativas y cuerpos compuestos. [Evidencia por frecuencia](mediciones/frame-budget/README.md#frecuencia-y-estabilidad).
- **Reposo y mecanismos.** El índice de actividad sigue el sueño y despertar de Cannon. Los relojes de ánimo y la carga siguen avanzando en reposo. Los rotores aprovechan la topología existente y prueban los ejes de separación de forma incremental. Las comprobaciones estrictas comparan poses, velocidades, identidades, energía e inventarios con la revisión de referencia.
- **Sombras.** Las huellas suaves y los polígonos proyectados nítidos se dibujan en un lote por estilo. En el bloque de 1.000 cubos de la auditoría se reducen de 1.002 a 3 llamadas totales. Las capturas verifican altura, silueta, opacidad y superposición. [Comparación gráfica](mediciones/frame-budget/README.md#sombras).

## Decisiones que deben conservarse

- Tres geometrías: cubo → seis pirámides → doce tetraedros. La subdivisión termina ahí. El enganche es una pieza mecánica especializada.
- La materia conserva masa, origen, nombre y energía ponderada; dividir no multiplica fuerza de trabajo.
- El catálogo registra conocimiento y guarda planos que requieren piezas existentes.
- El NPC se presenta al principio curioso, cómplice y moderadamente satírico. Su lealtad y conocimiento real del plan quedan abiertos. Sus explicaciones importantes avanzan a petición del jugador.
- La autonomía exige trabajo productivo. Manipular piezas o cambiar órdenes/configuración reinicia la prueba; caminar y mirar no. Pausa y pestaña oculta congelan el tiempo.
- Torque I/II/III es una selección explícita con límites provisionales de 0,40/0,65/1,00 N·m. No aumenta automáticamente el ajuste de un mecanismo existente. La energía sigue calculándose físicamente.
- Los ejercicios comparables fijan equipamiento. El banco de pruebas mantiene el rango libre hasta 4 N·m.
- El taller añade estructura ligera con reserva de materia ligada a cada pieza y contrapartidas de agarre/carga. La coordinación avanzada sigue pendiente. Las correcciones de choques y rutas nunca se bloquean detrás de progreso.
- El Dodecaedro es la moneda de mejoras y desbloqueos. La materia entregada y la primera finalización de una misión generan recibos persistentes; rebobinar o repetir un pedido no vuelve a pagarlo. Una entrega guarda su recibo antes de consumir la carga y conserva los originales si falla la escritura. El saldo infinito y las mejoras del banco son temporales. El montaje inicial del editor puede preparar mecanismos sin conceder licencias al perfil del jugador.
- Potencia disipada no equivale a temperatura: todavía no existe un modelo temporal de sobrecalentamiento.
- Los materiales A/B son recursos inertes, separados del equipo Q-bit. Dos medias unidades forman un paquete conservando identidades y masa.
- Cada pedido utiliza una reserva finita. Reiniciar prepara un único lote de prueba y elimina sus entregas previas. El reloj no premia esperar ante una salida obstruida.

La continuidad narrativa, los experimentos anteriores, sus revisiones y las limitaciones de cada entrega están en el [historial hasta el 28 de noviembre de 2026](historial/ESTADO_PROYECTO_2026-11-28.md).
