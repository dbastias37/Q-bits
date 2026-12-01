# Dodecaedros — moneda global de Q-bits

El **Dodecaedro** es la unidad de intercambio para investigaciones y desbloqueos. La esencia se representa con pequeños sólidos de doce caras pentagonales, calipso translúcido y reflejos blancos. El monedero se comparte entre la campaña, el Puzle 01 y las misiones creadas en este navegador.

La materia de construcción, los cuerpos de carga y la energía mantienen sus funciones. Tomar piezas, dividirlas, fabricar o recolectar materia no acredita dinero por sí solo. La conversión en esencia sucede al aceptar una entrega válida; completar una misión también da una recompensa.

## Cómo se obtiene

| Acción | Recompensa |
| --- | --- |
| Entregar una bandeja aprobada | 1 Dodecaedro por unidad de materia aceptada |
| Completar por primera vez un nivel de campaña | 12 Dodecaedros |
| Completar por primera vez el Puzle 01 | 12 Dodecaedros, además de sus entregas |
| Completar por primera vez todos los pedidos de un HUB | 12 Dodecaedros, además de sus entregas |
| Repetir un envío o una misión que ya tiene recibo | Sin una segunda recompensa |

El pago de una bandeja sucede al finalizar su validación, cuando la carga se retira de la simulación. Una bandeja incorrecta, incompleta, con piezas de más o manipulada a mano conserva sus productos y no acredita esencia. Se mantienen las comprobaciones de entrega autónoma del HUB y de los receptores de campaña.

El valor depende de la materia, no del número de fragmentos. Dos medias unidades producen un Dodecaedro; seis pirámides de un sexto o doce tetraedros de un doceavo producen lo mismo que su cubo original. Las fracciones se acumulan en el monedero hasta completar una unidad, sin redondear cada envío hacia arriba. El residuo aparece en el aviso de recepción cuando una entrega todavía no completa una unidad.

Por ejemplo, una bandeja de cinco cubos de una unidad acredita **5 Dodecaedros**. Cinco entregas iguales acreditan **25**, más **12** al completar por primera vez el pedido: **37 Dodecaedros** en total. Cambiar el peso de las piezas cambia el valor de la materia entregada.

En piezas aligeradas se cuenta también la reserva de materia ligada a su identidad. Las entregas de producción conservan su registro de unidades e identidades aceptadas. El personal Q-bit que transporta un cuerpo en el Puzle 01 continúa en la escena; la recompensa corresponde al cuerpo entregado.

## Monedero y tableta

El icono del dodecaedro aparece junto al saldo en la esquina superior. Al pulsarlo se abre **Mejoras y desbloqueos** en la tableta. El botón **Dodecaedros** de la cabecera lleva al mismo lugar.

Las investigaciones se compran una vez. Instalar o retirar una adaptación ya investigada sigue siendo una operación de la mesa de trabajo: necesita la pieza física y respeta sus condiciones de materia, energía y compatibilidad. El acceso al monedero desde cualquier parte no traslada ni transforma a distancia una pieza.

### Investigaciones

| Investigación | Dodecaedros | Condición |
| --- | ---: | --- |
| Sensor configurable | 8 | Mesa I |
| Mesa de trabajo II | 24 | Mesa I |
| Batería II | 20 | Mesa II |
| Estructura ligera II | 20 | Mesa II |
| Movimiento II | 20 | Mesa II |
| Mesa de trabajo III | 48 | Mesa II |
| Batería III | 32 | Mesa III y batería II |
| Estructura ligera III | 32 | Mesa III y estructura ligera II |
| Movimiento III | 32 | Mesa III y movimiento II |

Las capacidades físicas existentes se conservan: batería II/III con 30/40 unidades frente a 20 de base; estructura ligera II/III con el 90/80 % de la masa en la pieza y el resto reservado; movimiento II/III con el 110/120 % de la velocidad base y su coste de energía correspondiente. Las mejoras físicas no corrigen choques ni rutas: esas correcciones siguen siendo generales.

### Desbloqueos

| Desbloqueo | Dodecaedros | Resultado |
| --- | ---: | --- |
| Licencia de mecanismos | 24 | Habilita las capacidades de los mecanismos disponibles |
| Torque II | 24 | Permite seleccionar hasta 0,65 N·m |
| Torque III | 36 | Requiere Torque II y permite seleccionar hasta 1,00 N·m |
| Neón calipso | 8 | Color calipso para las líneas luminosas de las rutas |
| Neón violeta | 8 | Color violeta para las líneas luminosas de las rutas |
| Neón ámbar | 8 | Color ámbar para las líneas luminosas de las rutas |

Seleccionar un color comprado lo aplica a las rutas; también puede recuperarse el color original. El precio se paga al desbloquear, no cada vez que se elige el color.

Los mecanismos y límites de torque adquiridos por progreso anterior continúan disponibles. Comprar torque no modifica automáticamente los motores existentes: el jugador elige el nivel. Los ejercicios certificados conservan su equipamiento y sus límites. Los planos siguen requiriendo piezas existentes.

## Banco de pruebas y misiones

| Contexto | Saldo y capacidades |
| --- | --- |
| Banco de pruebas normal | Saldo **∞**, todas las investigaciones y desbloqueos disponibles, mesa de nivel III |
| Benchmark | El mismo acceso libre y temporal del banco |
| Campaña | Monedero finito y compras persistentes |
| Puzle 01 | Monedero finito y recibos de entrega propios |
| Escena o misión abierta desde el editor | Monedero finito, aunque utilice la sala del banco |

La vista de banco se calcula sobre el perfil real sin escribir créditos infinitos, investigaciones gratuitas ni recompensas en el monedero persistente. Salir del banco o del benchmark devuelve las capacidades correspondientes a la campaña. Las entregas de prueba pueden mostrar la animación, pero no alteran el saldo real.

Durante el montaje inicial de una escena, el editor permite preparar los mecanismos que trae la misión. Ese equipamiento no concede licencias ni saldo al perfil del jugador. Al ejecutar el pedido, los nuevos mecanismos y los cambios explícitos de torque respetan los desbloqueos disponibles; iniciar o agarrar una máquina preparada por el autor conserva su configuración.

## Guardado y recibos

El monedero utiliza el perfil existente `qbits.workshop.v1` de `localStorage`. Los créditos anteriores pasan a denominarse Dodecaedros; se conservan las investigaciones y recompensas válidas anteriores. La versión física de las adaptaciones de las piezas sigue siendo la misma.

El saldo se reconstruye a partir de recibos y compras válidas. No se toma un número de saldo incluido en un archivo como fuente independiente de dinero. El monedero se guarda al acreditar una recompensa, comprar o seleccionar un color, fuera de los estados de escena que se pueden rebobinar.

- Cada nivel de campaña registra una única recompensa de finalización.
- Los receptores de producción y el Puzle 01 registran la posición de cada entrega dentro de su pedido.
- Cada HUB guarda un identificador de pedido y recibos por bandeja. Guardar, cargar o reiniciar ese pedido conserva su identidad.
- Crear un pedido distinto desde la configuración genera una nueva identidad; volver a ejecutar el mismo pedido mantiene sus recibos.
- Una instantánea anterior del mundo no rebobina los recibos del monedero. La entrega repetida puede completar de nuevo el ensayo, pero no vuelve a pagarlo.

Las entregas guardan el recibo antes de retirar la carga. Si el navegador rechaza la escritura, se conserva tanto la materia original como el saldo anterior y se puede reintentar. En la última entrega del HUB o del Puzle 01, el pago y la bonificación de misión se guardan en la misma operación. Las compras, los colores y las recompensas de finalización de campaña mantienen su aviso de disponibilidad solo durante la sesión si no se pueden guardar. El monedero es local al navegador; no se añade un servicio de cuentas ni sincronización entre equipos.

## Representación y coste del efecto

`assets/js/dodecahedron-fx.js` contiene la geometría regular y un conjunto reutilizable de decoraciones. Al enviar una bandeja del HUB, la imagen de la carga se contrae, toma color calipso y desaparece durante la retirada. Los cristales salen del punto de entrega, giran y se atraen hacia la posición actual del jugador. La pausa y la pestaña oculta congelan su tiempo de simulación. Cambiar de escena elimina los efectos pendientes.

La representación usa **20 vértices, 12 caras pentagonales y 30 aristas**. Tres tonos planos de calipso y dos trazos blancos por cristal producen el aspecto de gema. El icono `assets/dodecaedro.svg` se proyecta desde esa misma geometría.

El efecto tiene un máximo ordinario de **32 cristales** y de **12 por recompensa**. Su cantidad visual representa un pago; no determina el importe. La moneda se acredita al confirmar la entrega, independientemente de cuánto tarde la decoración en llegar al jugador.

No se crean cuerpos de Cannon, contactos ni piezas para la animación. Los triángulos y los puntos de brillo reutilizan su almacenamiento. La integración envía tres lotes de caras y un lote de reflejos: como máximo cuatro llamadas de dibujo adicionales mientras haya cristales activos. El tamaño del efecto no crece con miles de unidades de recompensa.

## Verificación

Las pruebas específicas están en:

- `tests/dodecahedron-economy.test.cjs`: recibos, fracciones, migración, compras y separación del banco.
- `tests/dodecahedron-integration.test.cjs`: entregas reales con Cannon, rechazo de cargas, continuidad del HUB, producción, Puzle 01 y monedero compartido.
- `tests/dodecahedron-fx.test.cjs`: topología regular, geometría finita, límite de cristales, seguimiento del jugador, pausa y reutilización de memoria.
- `tests/capture-dodecahedron-frame.cjs` y `tests/validate-dodecahedron-gles.py`: entrega autónoma de cinco cubos, captura de las llamadas reales del motor y ejecución de sus shaders en GLES para obtener tres fotogramas de la disolución y el vuelo.

Ejecución de los grupos y de la suite completa:

```bash
node --test tests/dodecahedron-economy.test.cjs tests/dodecahedron-integration.test.cjs tests/dodecahedron-fx.test.cjs
node --test tests/*.test.cjs
python3 tests/validate-focus-gles.py
python3 tests/validate-dodecahedron-gles.py /tmp/qbits-dodecahedron
```

La captura GLES requiere Node y `libEGL.so.1` con soporte de render sin ventana. Escribe los comandos, tres PNG y `report.json` en el directorio indicado. La pasada verificada con Mesa llvmpipe compiló los dos shaders y enlazó el programa sin errores GPU; mantuvo siete cuerpos físicos durante los tres fotogramas, a 0,10, 0,35 y 0,75 segundos tras aceptar la bandeja. Se inspeccionaron los fotogramas: muestran la contracción de los cubos, las caras calipso y los reflejos blancos de los cristales en vuelo.

Las pruebas ordinarias de integración usan DOM/GPU simulados. La captura GLES ejecuta de verdad los shaders y las llamadas de dibujo del motor, pero mantiene simulados el DOM y la entrada; no certifica la interfaz del navegador. La inspección del SVG tampoco sustituye una partida. La revisión en navegador debe comprobar una bandeja aprobada y una rechazada, el viaje de los cristales al caminar, la pausa, el saldo de campaña, el banco infinito y la tableta a tamaño de escritorio y móvil. Los resultados de esa pasada y de la suite completa se registran en la entrega del cambio.
