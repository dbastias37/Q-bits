# Canal pasivo de recepción para misiones

Una bandeja creada con `intake: true` incorpora un canal inclinado sobre su plataforma. La opción se guarda y se restaura con la bandeja. Las bandejas existentes y las creadas desde el catálogo conservan su plataforma habitual.

El canal permite que los productos salgan de una cinta de catálogo, desciendan por gravedad y se acumulen dentro de la bandeja. No añade transporte activo, no cambia velocidades a mano y no acredita una entrega: el HUB sigue comprobando el número, tipo, apoyo físico y autonomía de la carga antes de enviarla.

## Geometría y contactos

El canal mide 0,60 m de recorrido horizontal, 0,54 m de ancho y 0,032 m de espesor. Su entrada está 0,246 m sobre la superficie de la bandeja. Con la bandeja a 0,034 m del piso, la entrada queda a 0,28 m, ligeramente por debajo de la superficie de las cintas. Así el frente de un par no choca contra un escalón al entrar.

El render y el cuerpo de colisión usan la misma pose de `QBitsDeliveryHub.intakeShape()`. El canal se desplaza con el cajón durante la apertura y el envío. Los contactos del canal con productos de misión usan fricción y restitución cero; la plataforma horizontal conserva su material habitual. No se modifica el solver de Cannon ni la fricción global.

Los grupos compuestos enteramente por piezas con `mood.automation.role === 'product'` reciben explícitamente el material predeterminado en su cuerpo y sus formas de colisión. Esto permite que Cannon seleccione el par de materiales del canal. `makeGroup` conserva ese comportamiento al reconstruir pares. Si un emisor etiqueta las piezas después de crear su grupo, debe llamar `applyHubProductMaterial(g)` después de asignar la etiqueta. Los conjuntos de construcción, grupos mixtos y productos de campaña que no llevan esa etiqueta conservan sus materiales anteriores.

## Recorrido A de referencia

Sala de 8 × 8 × 4 m. Bandeja este, `u: 0`, `v: 0.034`, `intake: true`. Toma de techo en `[0.41, 2, 0.99]`, 60 cubos/minuto, con cuota finita de cinco por tanda.

| Módulo | Origen del plano | Giro sobre Y | Piezas |
| --- | --- | --- | ---: |
| Cinta recta | `[0.58, 0, 0.99]` | 0° | 30 |
| Esquina izquierda | `[1.21, 0, 0.855]` | 0° | 41 |
| Esquina derecha | `[1.39, 0, 0.045]` | 90° | 41 |
| Batería en el chasis de la primera cinta | Una celda soldada | — | 1 |

La salida queda en `[1.84, 0.228, 0]`; la superficie de transporte está aproximadamente a 0,296 m. Las recetas ya incluyen los pies necesarios. El montaje requiere 113 piezas y una carga inicial de batería.

## Comprobaciones y alcance

`node --test tests/delivery-hub-intake.test.cjs tests/delivery-hub.test.cjs` comprueba persistencia, validación de la opción, correspondencia entre geometría y colisión, alcance del material, conservación de las bandejas existentes y entrega real de una tanda de cinco cubos. Los cubos proceden de la toma, atraviesan ambas curvas y se envían mediante el HUB. El montaje inicial usa las recetas reales del catálogo.

El fixture `tests/puzzle-ac-physical-fixture.cjs` detiene automáticamente cada toma al alcanzar su cuota y etiqueta sus productos para representar el suministro finito de misión. No coloca productos sobre la bandeja ni altera sus poses o velocidades. También contiene recorridos C hacia dos bandejas distintas para comprobar el acoplador y sus extensiones.

Estas pruebas usan la lógica del juego y Cannon a 60 Hz, con DOM y GPU simulados. La ejecución del render comprueba que la ruta de dibujo es válida; no certifica la apariencia visual ni sustituye una partida en el navegador.
