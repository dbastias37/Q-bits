# Misiones A y C · integración del aprendizaje y la entrega

## Bloque 4/5: misión A

La entrada **Misiones A · C** del menú y la pestaña **Misiones y tienda** de la tableta abren las misiones sin sustituir la campaña, el prólogo ni el banco de pruebas. A utiliza una sala vacía de 8 × 8 × 4 m, el Primordial, dos tomas con funciones identificadas y un HUB de pared. El canal del HUB pertenece al receptor; tiene geometría física y mueve la carga por gravedad. No existe atracción ni teletransporte al receptor.

La misión entrega una dotación total de **300 piezas**: **208 cubos y 72 enganches para construcción**, y **20 cubos reservados para el pedido**. La propuesta inicial de 100 piezas no permitía construir las tres clases de cintas actuales. Las cantidades proceden de sus recetas reales:

| Módulo | Cubos | Enganches | Total |
| --- | ---: | ---: | ---: |
| Recta | 18 | 12 | 30 |
| Curva izquierda | 29 | 12 | 41 |
| Curva derecha | 29 | 12 | 41 |
| Batería I | 1 | 0 | 1 |

Los contenedores de suministro contienen piezas con identidad, masa, nombre, procedencia y carga. Comprar un mecanismo reserva esas identidades. Confirmar el plano inicia el montaje nativo con exactamente esas piezas. Cancelar libera la reserva. Un cambio de receta o peso entre reserva y confirmación se rechaza antes de transferir el inventario. Si falla la creación de un cuerpo, las piezas regresan al suministro. Un blueprint nunca crea copias gratuitas.

### Secuencia del Primordial

1. Bienvenida, toma y HUB; explicación a petición del jugador.
2. Colocar la mesa y solicitar el material de construcción una sola vez.
3. Examinar la recta, comprobar su material y colocar el blueprint.
4. Retirar dos cubos del suministro y convertirlos en baterías sobre la mesa, con la herramienta real del taller.
5. Unir las baterías, conectarlas a la recta, separar ambas y reconectar las mismas identidades.
6. Construir y conectar la curva izquierda y la derecha. Una mera proximidad no acredita conexión.
7. Seleccionar la línea completa desde el menú de la cinta. Las flechas quedan impresas sobre sus superficies únicamente mientras está seleccionado el conjunto completo.
8. Pulsar el botón físico del HUB y esperar su apertura.
9. Observar el rechazo de una entrega manual animada, una entrega correcta por las cintas y un ciclo autónomo. Cada demostración utiliza la física y la verificación del HUB; recupera sus piezas y no paga moneda.
10. Elegir **Repetir por mi cuenta**: se recupera la sala inicial y el jugador vuelve a colocar la mesa, pedir material, fabricar y conectar su instalación. La ayuda permanece disponible.
11. Abrir el HUB, encender la instalación e iniciar las cuatro tandas de cinco productos. La primera tanda real habilita la explicación y los controles visibles de dodecaedros.

El motor del mentor observa resultados físicos. Leer, esperar o pulsar un botón no sustituye una acción de fabricación, conexión o entrega. El diálogo importante permanece hasta que el jugador continúa. Las pistas se suspenden durante lectura, escritura, manipulación y menús.

### Autonomía y recuperación

Durante una prueba se puede caminar, mirar, inspeccionar, seleccionar, pausar y consultar al Primordial. Los controles manuales de energía, cinta y batería se bloquean. El menú contextual ofrece inspección, ayuda y **Detener y editar**. Los sensores conservan sus órdenes automáticas; una orden automática no se convierte en intervención del jugador.

Los atajos Q y N utilizan la misma reserva de la tienda. El pincel gratuito por caras del banco queda desactivado en la misión; se retiran cubos existentes y se unen físicamente. El Primordial conserva su cuerpo fijo al recuperar la partida y no admite conversión, cableado, corte ni unión como material. Los atajos de reinicio, borrado y duplicación rechazados no invalidan la entrega que sigue en marcha.

La masa y los parámetros físicos de la misión son fijos. Las preferencias de agarre, selección y cámara siguen disponibles. El suministro de productos tiene una cuota finita y se detiene entre tandas. Un producto de pedido no puede utilizarse como material de compra ni se borra por el temporizador de limpieza de las tomas del banco.

**Detener y editar** recupera el punto físico anterior al intento. El jugador también dispone de puntos de aprendizaje. Se guarda el mundo junto al mismo estado del mentor: recuperar sólo la lista de instrucciones dejaría al jugador sin las piezas o conexiones que esa instrucción espera.

A tiene una ranura independiente en `qbits.automation.v1`. No escribe el contenido de la misión en la ranura del banco ni en el progreso de campaña. La copia actual y un conjunto limitado de puntos de recuperación se guardan juntos para contener el uso de almacenamiento local. Las reservas sin confirmar y los montajes todavía animándose difieren el guardado; se informa al jugador.

El monedero queda fuera de los puntos de control. Las claves de recibo son estables por misión, contrato y tanda. Una primera finalización de A concede **32 dodecaedros**: 20 por materia y 12 por completar el pedido. Repetir una entrega después de recuperar un punto ya pagado no vuelve a acreditar moneda. Un fallo al guardar el pago conserva la carga en el HUB.

### Métricas locales

Se registran el tiempo activo hasta la primera entrega, solicitudes de ayuda, reintentos, materia utilizada por los montajes y episodios sin entrega. No se envía telemetría a un servicio externo. La tableta muestra los valores de la misión. El bloque C amplía la clasificación de causas y los desafíos opcionales.

### Comprobaciones de A

- `tests/automation-mission-shop.test.cjs`: 13 casos sobre stock, identidad, formas, peso, julios, reservas, cancelación, destinos, fallos de cuerpo, batería real y guardado.
- `tests/automation-mission-mentor.test.cjs`: acciones reales de aprendizaje, demostraciones, moneda diferida y lectura natural del diálogo.
- `tests/automation-mission-run.test.cjs`: las cuatro tandas físicas, guardar/cargar después de la primera, conservar veinte IDs de producto, pago único y recuperación sin duplicar moneda.
- `tests/automation-mission-isolation.test.cjs`: siete recorridos de controles reales, protección del NPC, atajos sin materia gratuita, salida, guardado independiente, retorno al banco y rechazo de Puzle 01 dentro de una misión.
- `tests/delivery-hub-intake.test.cjs`: canal opcional, persistencia, equivalencia entre render y colisión, alcance del material y tanda real de cinco cubos.
- `tests/boot.test.cjs`: los tres módulos de misión son dependencias reales del arranque; un archivo ausente impide comenzar y ofrece reintentar.

El harness ejecuta el motor y Cannon con DOM/GPU simulados. Se inspeccionaron además cuatro fotogramas del motor real sobre GLES: sala inicial, línea instalada, flechas y canal de entrada; no hubo errores GPU. El navegador de revisión no inicia WebGL ni siquiera en la versión publicada anterior a este bloque, de modo que una partida visual, la voz y la disposición final de la tableta en navegador permanecen pendientes de un dispositivo compatible. Esa limitación no se presenta como una partida aprobada.

## Bloque 5/5

La integración de C incorpora dos destinos, contratos por etapas, suministros de 50 y 100 piezas, almacenamiento, depósitos, planos y tres desafíos secundarios elegidos por el jugador. Las reglas concretas y la evidencia de C se añaden con ese bloque; la presencia de su módulo de contratos por sí sola no significa que el mapa esté implementado.
