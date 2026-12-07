# Canal pasivo de recepción para misiones

Una bandeja creada con `intake: true` incorpora un canal inclinado sobre su plataforma. La opción se guarda y se restaura con la bandeja. Las bandejas existentes y las creadas desde el catálogo conservan su plataforma habitual.

El canal permite que los productos salgan de una cinta de catálogo, desciendan por gravedad y se acumulen dentro de la bandeja. No añade transporte activo, no cambia velocidades a mano y no acredita una entrega: el HUB sigue comprobando el número, tipo, apoyo físico y autonomía de la carga antes de enviarla.

## Geometría y contactos

El canal mide 0,60 m de recorrido horizontal, 0,54 m de ancho y 0,032 m de espesor. Su entrada está 0,246 m sobre la superficie de la bandeja. Con la bandeja a 0,034 m del piso, la entrada queda a 0,28 m, ligeramente por debajo de la superficie de las cintas. Así el frente de un par no choca contra un escalón al entrar.

El dibujo y las colisiones comparten la pose de `QBitsDeliveryHub.intakeShape()` y las cajas de `QBitsDeliveryHub.intakeRims`. Los dos laterales, el tope trasero y las dos alas delanteras retienen las piezas dentro de la superficie colectora. La abertura entre las alas mide 0,64 m. El canal y los rebordes se desplazan con el cajón durante la apertura y el envío. Al restaurar una partida se reconstruyen a partir de la opción guardada `intake: true`.

El canal inclinado usa fricción y restitución cero para productos de misión. En la cubierta horizontal, Cannon usa los contactos habituales de la plataforma. Jolt aplica un coeficiente de fricción de deslizamiento de 0,04 y restitución cero a los productos en contacto con la cubierta. El producto pierde velocidad en esa superficie hasta que se apoya y el HUB verifica la carga.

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

## Recorridos C con las mismas tomas

La sala sigue midiendo 8 × 8 × 4 m. Las dos bandejas están en la pared este, con centros `u: -1.35` y `u: 1.35`, ambas a `v: 0.034` y con `intake: true`. Las tomas permanecen en `[-0.97, 2, -2.97]` y `[-0.97, 2, -1.71]` durante los tres contratos. El caudal de referencia es 12 cubos/minuto por toma activa. Las cintas mantienen su velocidad normal de catálogo.

| Contrato | Productos | Montaje de referencia | Piezas de construcción |
| --- | --- | --- | ---: |
| Primero | 2 tandas × 10 cubos sueltos | Cinco rectas, dos curvas y una batería; solo emite A | 233 |
| Segundo | 2 tandas × 10 pares | Acoplador, derecha, izquierda y una batería | 337 |
| Final | 3 tandas × 10 pares | Acoplador, derecha, cinco rectas, izquierda y una batería | 487 |

Para el primer contrato, la primera recta se coloca en `[-1.04, 0, -2.97]` sin giro. Se enlazan tres rectas seguidas, derecha, una recta, izquierda y una última recta. La salida queda en `[1.84, 0.228, -1.44]`, dentro del ancho del canal cercano. La segunda toma permanece visible y apagada.

El acoplador de los otros contratos se coloca en `[-0.095, 0, -2.34]` sin giro. Su salida C termina en `[0.85, 0.228, -2.34]`. La secuencia derecha–izquierda lleva al canal cercano en `[1.84, 0.228, -1.35]`; intercalar cinco rectas entre ambas curvas lleva al canal lejano en `[1.84, 0.228, 1.35]`. Las dos bandejas pueden permanecer visibles sin que la maquinaria atraviese sus volúmenes de carga. Una batería conectada al chasis alimenta el conjunto.

La toma se detiene al emitir la cuota exacta de cada tanda. La siguiente cuota comienza cuando la bandeja ya envió los productos y volvió a abrirse; así no llegan productos durante la retracción. El HUB puede mostrar avisos transitorios de movimiento o apoyo mientras la carga termina de asentarse. La entrega exige que la inspección final sea válida.

## Comprobaciones y alcance

`node --test tests/delivery-hub-intake.test.cjs tests/delivery-hub.test.cjs` comprueba persistencia, validación de la opción, correspondencia entre geometría y colisión, alcance del material, conservación de las bandejas existentes y entrega real de una tanda de cinco cubos. Los cubos proceden de la toma, atraviesan ambas curvas y se envían mediante el HUB. El montaje inicial usa las recetas reales del catálogo.

El fixture `tests/puzzle-ac-physical-fixture.cjs` detiene automáticamente cada toma al alcanzar su cuota y etiqueta sus productos para representar el suministro finito de misión. No coloca productos sobre la bandeja ni altera sus poses o velocidades. También contiene recorridos C hacia dos bandejas distintas para comprobar el acoplador y sus extensiones.

`node --test tests/puzzle-ac-physical.test.cjs` comprueba los dos envíos de diez cubos del primer contrato y los tres envíos de diez pares del final. Reconciliará todos los IDs emitidos con los entregados una sola vez y comprobará que solo quede la maquinaria en la escena, con batería y todas las cintas operativas. La corrida histórica del prototipo a 60 Hz validó las tandas finales a 95,30, 204,57 y 313,83 segundos de simulación; conservó el 66,77 % de una celda inicialmente cargada. El caudal elegido prioriza la estabilidad de las curvas; estos tiempos son datos de balance del prototipo.

La utilidad también acepta `modo cantidad caudal repeticiones frecuencia`. Por ejemplo, `node tests/puzzle-ac-physical-fixture.cjs CS 10 12 2 60` repite el primer contrato y `node tests/puzzle-ac-physical-fixture.cjs CF 10 12 3 60` repite el final. Una pasada adicional con pasos reales de 1/240 s envió los cinco cubos A y una tanda de diez pares al HUB lejano C.

Estas pruebas usan la lógica del juego y Cannon, con DOM y GPU simulados. La ejecución del render comprueba que la ruta de dibujo es válida; no certifica la apariencia visual ni sustituye una partida en el navegador.
