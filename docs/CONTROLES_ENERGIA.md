# Controles de energía del conjunto

## Baterías desde el menú secundario

Haz clic derecho sobre cualquier batería de una máquina. El menú conserva el control individual y añade **Encender todas las baterías** y **Apagar todas las baterías**. Ambas órdenes recorren las piezas del mismo montaje, incluidas las uniones de rotores y servos y las baterías de varios paquetes. Una batería que solo está apoyada o cerca pertenece a otro montaje.

Estas dos órdenes cambian los interruptores de las baterías. Conservan la carga y las órdenes de las máquinas. El paso normal de energía decide qué mecanismos pueden seguir funcionando con la alimentación resultante. El control individual de batería conserva su comportamiento anterior.

## Tecla E

La acción **Interactuar** usa **E** de manera predeterminada y sigue siendo configurable en Teclado y Mando.

- Al apuntar a una batería, E controla todas las baterías de su montaje. Si alguna está apagada, las enciende todas; si todas están encendidas, las apaga. No inicia una secuencia de brazo, una cinta ni un vuelo por apuntar a su batería.
- Al apuntar a un mecanismo, E controla sus baterías y los mecanismos del montaje. Si el estado es mixto, intenta encenderlos todos. Si todos están activos, los apaga. Los rotores seleccionados o una selección múltiple tienen prioridad sobre la pieza apuntada; sin pieza apuntada se usa la selección existente.
- Las cintas usan sus controladores de transporte; los brazos usan su secuencia guardada; los servos conservan sus reglas de eje o conjunto; los drones usan sus órdenes de encendido y apagado. Las pinzas del brazo siguen su secuenciador. Los láseres conservan la necesidad de una pareja enfrentada.
- Encender requiere el montaje, apoyo, carga y energía que ya exige cada mecanismo. E no enseña posturas al brazo, recarga una batería ni evita una sobrecarga. Un mensaje indica el mecanismo que no pudo iniciar.
- E conserva la prioridad de los diálogos, la mesa de trabajo y las confirmaciones de colocación. No envía órdenes de energía al escribir, dentro de menús o durante la pausa. Mantener la tecla o soltarla no repite la orden. **Shift + E** sigue girando por caras una pieza sostenida.

Apagar un dron usa **Apagar**, que interrumpe su empuje. Para un descenso controlado se mantiene la orden **Aterrizar** de su menú.

## Alcance y cables

El alcance de E se obtiene de las uniones mecánicas y de la selección explícita. Un cable que comparte un depósito con otra máquina no añade esa máquina a la orden. Los depósitos y las baterías remotas conservan sus propios interruptores; para usarlos como suministro deben estar encendidos. Esto permite detener una máquina sin apagar el depósito común de otras instalaciones.

Las pruebas certificadas de campaña conservan sus controles existentes. Las acciones nuevas no alteran las reglas de certificación.

## Integración con tutoriales

`mechanismPowerScope(subject)` acepta un ID de pieza, una pieza apuntada, un grupo, una lista o un objeto `{rotorIds}`. Devuelve los grupos conectados, sus baterías y controladores, los estados de los controladores, `active` y `batteriesActive`. Los estados se leen del montaje actual, no de la última tecla pulsada. `externalBatterySummary(subject)` continúa mostrando el suministro eléctrico efectivo, incluidos los cables.

`setMechanismPower(subject, enabled, {batteriesOnly})` es la entrada central de las nuevas órdenes. Devuelve `true` cuando se aplicó la orden completa y `false` cuando el montaje no pudo completarla o no está permitido. Si una máquina no puede arrancar, las demás conservan los resultados de sus controladores existentes; el mensaje evita informar que todo está funcionando. No modifica cantidades, identidades ni energía almacenada al cambiar un interruptor.

## Verificación

`node --test tests/mechanism-power-controls.test.cjs` ejecuta controles reales del juego con DOM y GPU simulados. Comprueba alcance entre grupos unidos, paquetes distintos, menú de batería, E, estado mixto, selección de rotores, cables compartidos, carga conservada y prioridades de entrada. También hace funcionar una cinta con un cubo real y comprueba su avance y consumo de energía, e inicia y detiene los controladores del brazo y del dron. Es una prueba de lógica y Cannon; no sustituye una revisión visual en el navegador.
