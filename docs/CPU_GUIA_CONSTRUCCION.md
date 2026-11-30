# CPU de construcción y límite observado con 2.000 piezas

La referencia es `68359b5` y el cambio de código es `20f4b1f`. La escena principal contiene una placa de 1.000 cubos en la mano sobre otra de 1.000. Se mantiene Ctrl y se mueve la mira. El banco usa el cuadro normal del juego, la guía translúcida, sombras suaves y cuatro pasos físicos por cuadro.

## Qué trabajo se eliminó

En la primera proyección de las dos placas niveladas, el juego comprobaba 9.000.000 de pares de punto y posible apoyo. De ellos, 31.968 pasaban a una prueba geométrica exacta. Ahora la guía consulta los apoyos bajo la huella de cada pieza y termina cuando una intersección real alcanza la máxima altura posible. Se comprobaron 1.000 pares y uno pasó a la prueba exacta. La distancia en ambas versiones fue de 0,815 m. Las pendientes, los huecos y las formas recortadas conservan la prueba con su geometría. El render envía juntas las piezas visibles consecutivas con la misma malla, conservando su orden de transparencia.

Al validar un acoplador de catálogo de 254 piezas, los ensayos exactos de intersección pasaron de 33.060 a 812. El árbol espacial del juego identifica qué pares pueden tocarse y el juego les aplica la tolerancia de montaje original. Estos recuentos proceden de invocaciones aisladas con contadores y quedaron fuera de las mediciones de tiempo.

## Tiempos observados

Medianas de tres pasadas por versión, en procesos nuevos y en orden alternado. Los milisegundos de CPU son tiempo de usuario y sistema del proceso de Node. El P95 es la duración transcurrida del cuadro en el percentil 95. Chromium usa WebGL con SwiftShader a 640 × 360. Las pasadas usaron una CPU asignada para Node y tres para Chromium. Hubo otras pruebas en núcleos distintos de la misma máquina. El P95 transcurrido incluye esperas de planificación y, en Chromium, esperas del render por software.

| Escena y medida, en ms | Referencia | Cambio | Variación |
|---|---:|---:|---:|
| Guía sobre 1.000 apoyos, CPU media por cuadro en Node | 1.479,26 | 16,05 | -98,9 % |
| Misma escena, P95 del cuadro en Node | 3.028,77 | 56,30 | -98,1 % |
| Misma escena, P95 de trabajo en Chromium | 716,90 | 25,10 | -96,5 % |
| Guía sobre piso libre, CPU media por cuadro en Node | 11,33 | 7,61 | -32,8 % |
| Guía sobre piso libre, P95 del cuadro en Node | 31,26 | 11,96 | -61,7 % |
| Colocar seis acopladores, CPU media por colocación en Node | 358,53 | 186,44 | -48,0 % |
| Primer segundo de caída masiva, CPU media por cuadro en Node | 148,99 | 145,09 | -2,6 % |
| Misma caída, P95 del cuadro en Node | 457,66 | 458,53 | +0,2 % |

Las placas completaron 240 pasos físicos en 60 cuadros medidos por pasada, después de 12 de calentamiento. Coincidieron los hashes de estado de las placas y del montaje. Las seis pasadas de Chromium entregaron la misma imagen final con 615 colores, sin errores WebGL ni tiempo de simulación descartado. Una segunda escena alternó enganches, cubos, tetraedros y pirámides. Sus dos capturas de 1.673 colores también coincidieron píxel por píxel. En el control de piso libre, el soporte se desplazó seis metros. La prueba de montaje coloca seis máquinas completas desde catálogo, con 1.524 piezas en total.

En el control de impacto se desarmaron seis acopladores y cayeron sus 1.524 piezas sobre una sala que ya contenía 476. Las seis pasadas coincidieron en poses e inventario. La dispersión de los tiempos de caída es grande. La generación de contactos y el cálculo de sus impulsos siguen dominando ese escenario. El perfil anterior midió 46,35 y 38,42 ms por cuadro respectivamente. [Perfil de la caída](CPU_CAMARA_P95.md#chromium-con-webgl).

La suite de lógica pasó 1.946 pruebas con cero fallos y conserva seis casos físicos pendientes de la referencia. Los shaders compilaron y enlazaron en OpenGL ES 3.2 y las comprobaciones de píxeles pasaron. Una prueba adicional recorrió el banco, usó los controles táctiles y completó las cuatro fases del benchmark con emociones activas e inactivas en Chromium con pantalla móvil emulada. Las mediciones de Chromium se realizaron en escritorio con render por software. El rendimiento en Android físico queda por medir.

## Cómo interpretar el límite

Un presupuesto de 2 ms P95 se comprueba por actividad y dispositivo. Pasar de 16 a 2 ms requiere ejecutar el mismo trabajo ocho veces más rápido, una reducción del 87,5 %. Una reducción del 100 % equivaldría a cero tiempo. Las ganancias sobre la guía se aplican mientras el jugador la usa. El tiempo en reposo, los giros de cámara y el choque masivo tienen otros costos. Para estimar el margen del siguiente cambio se puede medir qué parte de cada cuadro ocupa el subsistema afectado. Esa parte fija el ahorro máximo posible al eliminarlo por completo, aun en el caso ideal.

## Reproducción

Ejecutar desde la revisión nueva. Crear una copia de la referencia en `../baseline` y usar las mismas versiones de Node y Chromium en ambas pasadas. Sustituir el último argumento de cada prueba de lógica por `floor` o `mechanism` para ejecutar los controles.

```sh
git worktree add --detach ../baseline 68359b5
node tests/benchmark-construction.cjs ../baseline guide
node tests/benchmark-construction.cjs . guide
QBITS_CHROMIUM=/ruta/a/chromium node tests/benchmark-construction-browser.cjs ../baseline
QBITS_CHROMIUM=/ruta/a/chromium node tests/benchmark-construction-browser.cjs .
node tests/benchmark-assembler-stress.cjs --root=../baseline --hz=240 --samples=60
node tests/benchmark-assembler-stress.cjs --root=. --hz=240 --samples=60
```

[Muestras, hashes y controles por pasada](mediciones/construccion-20261130.json).
