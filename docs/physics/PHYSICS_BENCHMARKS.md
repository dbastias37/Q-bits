# Mediciones de la migración física

## Dos mil cubos tras corregir el HUB y los contactos

Para el código de la [revisión c9a2882](https://github.com/dbastias37/Q-bits/commit/c9a28822cd199af8c1af2c2de2916db189323f1d) se midió la CPU del proceso Node por paso. La simulación corrió a 60 Hz, con 150 pasos de calentamiento y tres series de 60 pasos por escenario y motor. El host compartido también ejecutaba las regresiones. La tabla muestra la media de las tres series. [Registro de las doce mediciones y huellas de las fuentes](measurements/paired-cpu-c9a2882.json.gz).

| Escenario | Cannon, ms CPU/paso | Jolt, ms CPU/paso |
|---|---:|---:|
| Caída de 2.000 cubos | 34,40 | 54,76 |
| Reposo de 2.000 cubos | 0,89 | 1,34 |

## Suite completa del primer candidato (524bf80)

El mismo árbol de código y pruebas se ejecutó completo con ambos motores en Node. La batería abarca el juego con sus máquinas, pruebas de lógica independientes y casos que construyen Cannon directamente. El adaptador de Jolt utilizó el WASM distribuido con el juego. [Revisión 524bf80](https://github.com/dbastias37/Q-bits/commit/524bf809a8d53f498c40433c925b1e6152f76412)

| Motor | Casos | Aprobados | Fallos | TODO |
|---|---:|---:|---:|---:|
| [Cannon](measurements/cannon-524bf80.json.gz) | 2.345 | 2.340 | 0 | 5 |
| [Jolt](measurements/jolt-524bf80.json.gz) | 2.345 | 2.322 | 18 | 5 |

Con Jolt, 13 casos fallaron al comprobar un resultado observable del juego y 5 al exigir una observación interna propia de Cannon. El registro identifica los nombres, la primera aserción fallida, las ubicaciones y los casos TODO. [Fallos detallados de Jolt](measurements/jolt-524bf80.json.gz)

Por separado, los 13 casos de equivalencia, cambio de motor y ciclo de vida pasaron. La planta entregó los seis identificadores originales y abonó 18 créditos a los 105,0 s con Cannon y 106,6 s con Jolt al ritmo predeterminado de 240 Hz. La prueba histórica del pase amplio llama directamente a un paso de 1/60 s y sigue pendiente con Jolt. [Registro de las 13 pruebas](measurements/mechanisms-524bf80.log.gz)

## Rendimiento del primer candidato (524bf80)

Estas mediciones se ejecutaron sobre el [commit 524bf80](https://github.com/dbastias37/Q-bits/commit/524bf809a8d53f498c40433c925b1e6152f76412), con el host compartido también ocupado por las suites amplias. Se usaron 2.000 cubos, 60 Hz de simulación, 150 pasos de calentamiento y tres repeticiones de 60 pasos por motor y escenario. La CPU es la del proceso. «Mundo» mide la física incluida la sincronización. Los percentiles corresponden al paso completo del juego, sin dibujo. RSS incluye el heap. Jolt reservó además una memoria lineal WASM de 128 MiB, incluida en el espacio del proceso. [Datos originales](measurements/final-2000.json.gz)

| Escena | Motor | CPU ms/paso | Mundo ms/paso | Total p95 ms | Total p99 ms | RSS MiB | Heap JS MiB |
|---|---|---:|---:|---:|---:|---:|---:|
| Caída | Cannon | 33,33 | 46,03 | 98,97 | 124,17 | 290,41 | 128,78 |
| Reposo | Cannon | 0,53 | 0,05 | 1,50 | 7,79 | 258,74 | 118,71 |
| Caída | Jolt | 46,96 | 91,74 | 231,97 | 287,14 | 273,73 | 91,90 |
| Reposo | Jolt | 1,23 | 0,87 | 5,52 | 15,27 | 260,23 | 106,41 |

Se midió por separado el mismo candidato con cámara en movimiento a 640 × 360, Chromium/SwiftShader y afinidad a dos núcleos lógicos. Cada motor dibujó 90 cuadros en dos sesiones, tras 20 RAF de calentamiento por sesión. La columna «mínimo» es el inverso del intervalo más largo de RAF. Es un ensayo de presentación por software en un host compartido. [Datos del navegador](measurements/final-camera.json.gz)

| Motor | Dibujos/s | Mínimo RAF en Hz | RAF p95 ms | RAF p99 ms | CPU principal ms/RAF |
|---|---:|---:|---:|---:|---:|
| Cannon | 1,03 | 0,34 | 2016,60 | 2933,10 | 5,56 |
| Jolt | 1,13 | 0,41 | 1566,60 | 2466,60 | 9,40 |

## Control pareado anterior de 2.000 piezas

En el [árbol público 2fb6086](https://github.com/dbastias37/Q-bits/commit/2fb608667f4a514aa05fdf322679ab9c884a6b7c) se repitieron la caída y el reposo en el mismo núcleo lógico. La semilla fue 731, la frecuencia 60 Hz y el orden de los motores se invirtió en la segunda repetición. Cada una de las tres repeticiones por motor y escenario arrancó su propio proceso. Se descartaron 150 pasos de calentamiento y se midieron los 60 siguientes. La tabla presenta las medianas de esas repeticiones. «Mundo» incluye el paso físico y su sincronización; «total» incluye el paso del juego. El renderizado se midió por separado. [Muestras por paso y huellas de las fuentes](measurements/paired-2000-current.json.gz)

| Escena | Motor | CPU ms/paso | Mundo ms/paso | Total p95 ms | Total p99 ms | RSS MiB | Heap JS MiB | WASM MiB |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Reposo | cannon | 0.50 | 0.04 | 0.78 | 1.44 | 258.15 | 113.66 | — |
| Reposo | jolt | 1.23 | 0.56 | 4.72 | 8.87 | 258.01 | 121.78 | 128 |
| Caída | cannon | 30.95 | 31.75 | 58.39 | 116.84 | 290.67 | 129.65 | — |
| Caída | jolt | 36.97 | 35.55 | 64.13 | 113.37 | 273.20 | 107.34 | 128 |

Se midió la presentación en Chromium sobre el mismo árbol, con SwiftShader a 640 × 360 y cámara en movimiento. Cada motor dibujó 90 cuadros en dos sesiones. Cada sesión descartó 20 RAF de calentamiento y midió 45. El host compartido ejecutaba las suites de regresión; la variación entre sesiones queda registrada. El control previo con menos carga del host se encuentra en el apartado de la revisión 4ad1f48. [Registro del navegador](measurements/paired-2000-camera-current.json.gz)

| Motor | Dibujos/s | Peor RAF (Hz) | RAF p95 ms | RAF p99 ms | CPU principal ms/RAF |
|---|---:|---:|---:|---:|---:|
| cannon | 0.97 | 0.29 | 2899.90 | 3416.50 | 5.31 |
| jolt | 0.86 | 0.32 | 2249.90 | 3133.20 | 8.69 |

## Referencia de Cannon

En `1783af0899d517c564abe2c71c908b7172e8c8fb`, `node --test --test-concurrency=6 tests/*.test.cjs` ejecutó 2.342 casos. Pasaron 2.337. Los 5 casos que el proyecto ya marcaba `TODO` no produjeron fallos bloqueantes. La suite incluye lógica real y Cannon 0.6.2 con interfaces gráficas y de audio simuladas. Se guardaron por separado las mediciones sobre el commit original de CPU, perfil por función y Chromium. El perfil y el ensayo de tiempos son corridas independientes.

La planta del commit original, con la preferencia predeterminada de 240 Hz y cuadros de 1/60 s por `advanceSimulation`, entregó sus seis piezas y abonó 18 dodecaedros a los 105 s simulados. Con la preferencia de 60 Hz emitió dos piezas, registró cero traslados por riel y cero créditos en 140 s. Este fallo se reprodujo antes de usar Jolt. El ensayo histórico de la planta de `tests/factory-plant.test.cjs` llama directamente a `stepSimulation(1/60)` con la preferencia predeterminada.

## Nueva medición de 2.000 piezas en la revisión 4ad1f48

Las ocho fuentes medidas coinciden byte por byte con `4ad1f48`. GitHub publicó ese mismo árbol `9a0a0c8b806cc83e2bd6249af4fc5ddd14f2e76b` como commit `52e30ede80d9490c5010bd4d0a17182a0b9bfd6a` en la rama `physics-jolt`. Esta revisión incorpora cambios posteriores al barrido inicial. [Revisión pública medida](https://github.com/dbastias37/Q-bits/commit/52e30ede80d9490c5010bd4d0a17182a0b9bfd6a) Se repitieron los dos escenarios con los mismos 150 pasos de calentamiento y 60 pasos medidos por repetición. Los percentiles de pared de esta corrida reflejan una fuerte competencia por el procesador. La CPU del proceso se obtiene del contador de tiempo de ejecución de Node. RSS, heap y capacidad de WASM se expresan en MiB y se solapan, por lo que se informan por separado. [Datos y huellas de revisión](measurements/release-2000.json.gz)

| Escena | Motor | CPU ms/paso | Total p95 ms | Total p99 ms | RSS MiB | Heap JS MiB | WASM MiB | Despiertos al final |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Reposo | cannon | 0.59 | 4.94 | 13.69 | 259.3 | 125.3 | — | 0 |
| Reposo | jolt | 1.52 | 13.10 | 18.27 | 256.4 | 116.5 | 128 | 0 |
| Caída | cannon | 34.24 | 110.89 | 185.36 | 303.3 | 118.1 | — | 1600 |
| Caída | jolt | 68.36 | 455.83 | 572.87 | 325.8 | 155.6 | 128 | 1914 |

Tras soltar 2.000 piezas desde sus posiciones iniciales, Cannon terminó el intervalo con 8.800 puntos de contacto y Jolt con 9.796. Las pruebas compararon la misma escena inicial aun cuando sus estados finales difirieron. En este ensayo ninguno completó la caída dentro de 16,67 ms por paso de juego. La generación del escenario y la inicialización del WASM se miden antes del intervalo cronometrado.

Para separar el efecto de la carga compartida se volvió a medir la cámara en movimiento con 2.000 cubos en el árbol público `52e30ed`, una vez concluidas las dos suites completas del entorno. Se usaron 20 RAF de calentamiento y dos repeticiones de 45 RAF, 90 dibujos por motor, con WebGL 2 por software y la misma resolución. [Medición de la revisión pública](measurements/release-camera.json.gz)

| Motor | FPS de dibujo | Peor RAF (Hz) | RAF p95 ms | RAF p99 ms | CPU principal ms/RAF |
|---|---:|---:|---:|---:|---:|
| cannon | 4.76 | 3.16 | 300.00 | 316.70 | 4.50 |
| jolt | 4.78 | 1.67 | 499.90 | 599.90 | 5.03 |

## Optimización del puente de contactos de Jolt

Se aislaron dos versiones del adaptador sobre la misma simulación de caída de 2.000 cubos. La reutilización de datos de contacto redujo la mediana de CPU por paso de 40.21 a 35.18 ms (12.5 %). La mediana del p95 total pasó de 73.73 a 64.66 ms. Los seis ensayos terminaron con los mismos 8,085 puntos de contacto. Se ejecutaron sobre el núcleo lógico 6, alternando el orden A/B, con la misma semilla y WASM, 150 pasos de calentamiento y 60 pasos de medición. La corrección posterior de CCD caja/plano se mantuvo fuera de las dos variantes. [Datos íntegros del ensayo A/B](measurements/contacts-ab.json.gz)

## Comparación en Node

El mismo código de juego se ejecutó con ambos motores sobre una copia fija de la rama de trabajo. El JSON conserva los SHA-256 de las fuentes concretas para identificar la revisión de desarrollo. Semilla 731, 60 Hz, 150 pasos de calentamiento y 60 pasos medidos en cada una de tres repeticiones independientes. El orden Cannon/Jolt se invirtió en la segunda repetición. Para medir la caída se soltó de nuevo el mismo conjunto de cubos al terminar el calentamiento. Cada ensayo arrancó un proceso Node 24.22.3 sobre AMD EPYC 9V45 con afinidad al núcleo lógico 7. El host fue compartido. La columna CPU suma usuario y sistema por paso del juego. P95 abarca todo `stepSimulation` y las columnas Jolt separan `JoltInterface.Step` de la sincronización con JavaScript. Se muestra la mediana entre las tres repeticiones. El DOM y la GPU se simularon.

| Piezas | Escena | CPU Cannon ms | CPU Jolt ms | P95 Cannon ms | P95 Jolt ms | Paso nativo Jolt ms | Sincronización Jolt ms |
|---:|---|---:|---:|---:|---:|---:|---:|
| 100 | Reposo | 0.18 | 0.36 | 0.16 | 0.21 | 0.00 | 0.29 |
| 100 | Caída | 1.51 | 1.69 | 6.80 | 6.80 | 1.16 | 0.81 |
| 250 | Reposo | 0.08 | 0.33 | 0.24 | 1.31 | 0.00 | 0.16 |
| 250 | Caída | 2.76 | 3.40 | 10.20 | 11.79 | 2.22 | 1.41 |
| 500 | Reposo | 0.24 | 0.44 | 0.40 | 1.71 | 0.00 | 0.11 |
| 500 | Caída | 6.21 | 5.27 | 26.80 | 16.27 | 3.71 | 2.12 |
| 1000 | Reposo | 0.29 | 0.74 | 0.77 | 4.39 | 0.00 | 0.45 |
| 1000 | Caída | 16.46 | 25.40 | 48.07 | 89.30 | 23.61 | 10.28 |
| 2000 | Reposo | 0.57 | 1.23 | 1.52 | 6.15 | 0.00 | 0.54 |
| 2000 | Caída | 38.04 | 60.26 | 103.37 | 180.52 | 63.64 | 26.95 |

Cada registro incluye cuerpos activos, contactos, restricciones, memoria RSS del proceso, heap JS, capacidad de la memoria WASM y latencias. `wasmBytes` es el tamaño del búfer reservado. El equipo no dispone de un contador de memoria física por cuerpo.

## Medición en Chromium con WebGL

Chromium 158.0.8127.0, WebGL 2 con ANGLE/SwiftShader, 640 × 360, resolución al 100 %, estilo limpio, sombras desactivadas y límite de dibujo de 60 FPS. Cada combinación usa una sesión nueva, 30 RAF de calentamiento y 60 RAF medidos, con tres repeticiones y orden alternado. El banco comprueba que el motor solicitado siga activo al terminar cada muestra. Los FPS se calculan con dibujos de escena por tiempo transcurrido. La columna «peor RAF» expresa el inverso del mayor intervalo observado entre dos callbacks. Los percentiles se calculan con las 180 muestras por combinación. Se indica la mediana de segundos de simulación descartados por el reloj durante cada intervalo. El host también ejecutaba verificaciones automatizadas. Estas cifras describen el renderizador por software del entorno.

| Piezas | Motor | Dibujos/s | Peor RAF (Hz) | RAF p95 ms | RAF p99 ms | CPU hilo principal ms/RAF | Segundos descartados |
|---:|---|---:|---:|---:|---:|---:|---:|
| 100 | cannon | 10.9 | 5.0 | 166.7 | 199.9 | 2.3 | 1.9 |
| 100 | jolt | 9.1 | 3.5 | 216.7 | 250.0 | 3.1 | 2.0 |
| 250 | cannon | 0.0 | 59.5 | 16.7 | 16.8 | 1.0 | 0.0 |
| 250 | jolt | 0.0 | 59.5 | 16.7 | 16.8 | 1.2 | 0.0 |
| 500 | cannon | 0.0 | 29.9 | 16.8 | 33.3 | 1.2 | 0.0 |
| 500 | jolt | 0.0 | 20.0 | 16.8 | 16.8 | 1.5 | 0.0 |
| 1000 | cannon | 0.0 | 20.0 | 16.8 | 16.8 | 1.5 | 0.0 |
| 1000 | jolt | 0.0 | 20.0 | 16.8 | 33.4 | 1.7 | 0.0 |
| 2000 | cannon | 0.0 | 29.9 | 16.8 | 33.4 | 1.9 | 0.0 |
| 2000 | jolt | 0.0 | 20.0 | 16.8 | 33.4 | 2.6 | 0.0 |

El máximo configurable del juego para `partLimit` es 2.000. La prueba de 5.000 piezas queda fuera del rango de la versión auditada. No se modificó el límite durante las mediciones. Ninguna de estas cifras certifica 60 FPS en el equipo del jugador ni el consumo del proceso de GPU en su máquina.

## Mecanismos y cargas de trabajo

Estas escenas se ejecutaron con 100 piezas, 60 pasos de calentamiento y tres repeticiones de 60 pasos. Los equipos que usan menos de 100 piezas llevan piezas adicionales a distancia. La prueba registra qué mecanismos permanecen activos y el estado final del inventario. Comparar tiempos no acredita equivalencia de comportamiento de los mecanismos. [Mediciones por escenario](measurements/paired-mechanisms.json.gz)

| Escena | CPU Cannon ms/paso | CPU Jolt ms/paso | Total p95 Cannon ms | Total p95 Jolt ms |
|---|---:|---:|---:|---:|
| Placas soldadas | 0.16 | 0.17 | 0.28 | 0.26 |
| Articulaciones pasivas | 1.91 | 2.72 | 5.29 | 5.26 |
| Rotores activos | 3.10 | 3.42 | 8.18 | 6.75 |
| Cintas activas y carga | 0.82 | 1.06 | 2.44 | 3.54 |
| Brazo con rutina repetida | 1.16 | 1.12 | 3.05 | 2.73 |
| Dron con altura ordenada de 35 cm | 0.24 | 0.28 | 0.87 | 1.19 |
| Cubos con velocidad horizontal de 0,8 m/s | 1.62 | 1.21 | 6.02 | 4.44 |
| Cubos apilados a intervalos de 9 cm | 1.34 | 0.96 | 7.03 | 3.35 |
| Creación y eliminación de 32 cuerpos por paso | 3.37 | 6.66 | 8.25 | 18.60 |

### Planta autónoma del menú

La prueba abrió la planta mediante su API del menú con la frecuencia inicial de 240 Hz. La línea completa tuvo 44 cuerpos en los seis ensayos. Tras 1.200 pasos de calentamiento se midieron 1.920 pasos de juego por repetición, tres por motor y en orden alternado. En los primeros 13 segundos simulados, cada prueba emitió dos piezas y registró un traslado. Los tiempos siguientes corresponden al funcionamiento inicial. Los ensayos de equivalencia cubren el pedido entero. [Muestras de la planta](measurements/plant-performance.json.gz) · [Prueba ejecutable](../../tests/physics/plant-benchmark.mjs)

| Motor | CPU ms/paso | Paso de juego p95 ms | Paso de juego p99 ms |
|---|---:|---:|---:|
| cannon | 2.53 | 16.04 | 26.49 |
| jolt | 2.34 | 15.06 | 24.67 |

## Escena con cámara en movimiento

Con cámara fija, una sala en reposo puede reutilizar su última imagen y producir cero dibujos nuevos durante el intervalo. Para medir dibujo continuo, el mismo juego se ejecutó también con un barrido de cámara determinista de ±0,14 radianes, a igual resolución y sin tocar la física. Cada combinación tuvo 12 RAF de calentamiento y dos repeticiones de 30 RAF. Los intervalos de RAF incluyen la presentación por SwiftShader. [Mediciones con la cámara en movimiento](measurements/paired-camera.json.gz)

| Piezas | Motor | Dibujos en 60 RAF | FPS de dibujo | Peor RAF (Hz) | RAF p95 ms | RAF p99 ms | CPU principal ms/RAF |
|---:|---|---:|---:|---:|---:|---:|---:|
| 100 | cannon | 60 | 5.7 | 2.4 | 366.6 | 416.7 | 2.8 |
| 100 | jolt | 60 | 5.8 | 2.5 | 299.9 | 400.1 | 3.1 |
| 250 | cannon | 60 | 7.4 | 3.3 | 216.6 | 300.0 | 3.2 |
| 250 | jolt | 60 | 7.0 | 3.2 | 233.3 | 316.7 | 5.2 |
| 500 | cannon | 60 | 7.4 | 3.2 | 249.9 | 316.7 | 4.0 |
| 500 | jolt | 60 | 7.3 | 3.5 | 216.6 | 283.3 | 4.2 |
| 1000 | cannon | 60 | 7.0 | 3.8 | 233.3 | 266.6 | 3.9 |
| 1000 | jolt | 60 | 7.0 | 4.0 | 216.7 | 250.0 | 4.8 |
| 2000 | cannon | 60 | 0.7 | 0.2 | 3766.6 | 4299.9 | 6.6 |
| 2000 | jolt | 60 | 0.7 | 0.3 | 2783.3 | 3150.0 | 7.8 |

Una sesión de 2.000 piezas con cámara en movimiento agotó el plazo inicial de 45 s durante la recogida y entregó un solo RAF. Para esa densidad se volvió a ejecutar el par completo con un plazo de 120 s y las mismas escenas, calentamiento y cantidad de cuadros. La muestra interrumpida se conserva en el JSON inicial. [Repetición de cámara a 2.000 piezas](measurements/camera-2000-repeat.json.gz)

## Contratos de resultado

En la prueba de caída libre se comparan 24 posiciones antes del primer contacto y sus velocidades, con límites definidos de 1 mm y 0,01 m/s. El cubo terminó apoyado en el suelo con los dos motores. La cinta recta llegó al extremo al mismo paso de 60 Hz, a los 2,5667 s. El débito de la batería fue de 0,499200 J con Cannon y 0,499203 J con Jolt. La muñeca inteligente completó su ciclo en 3,783 s con Cannon y 3,867 s con Jolt. La carga quedó a 7,86 mm y 10,22 mm de B, respectivamente, dentro del radio original de 45 mm. En la planta con la frecuencia predeterminada de 240 Hz, una corrida posterior con Jolt registró sus tres traslados, los seis identificadores y 18 créditos a los 104,2 s simulados. El original con Cannon completó a los 105 s. En la validación posterior con los cambios de reposo, Jolt cerró la misma planta a los 106,6 s y soltó la carga de la muñeca a 9,86 mm de B. Los débitos de la cinta y sus tiempos de llegada se reprodujeron. [Registro de los escenarios pareados](measurements/mechanisms-524bf80.log.gz)

En un primer pase de las suites de la rama de trabajo con el adaptador de Jolt se ejecutaron 2.344 casos, con 2.236 aprobados, 103 fallidos y 5 TODO. Entre ellos había pruebas de física real, pruebas de JS independientes, pruebas que inspeccionan detalles internos exclusivos de Cannon y errores de instrumentación. El archivo incluye la ubicación y el nombre de cada fallo. Los resultados pertenecen a las huellas de versión guardadas en él. [Primer pase completo](measurements/jolt-full.json.gz)

En el árbol público `52e30ed` el runner de Jolt registró 2.338 resultados. Pasaron 2.258, quedaron 75 fallos y 5 TODO. El proceso de `robot-wrist-sensor.test.cjs` recibió SIGKILL y el runner registró un resultado de archivo. Al dividir la prueba por nombre, seis de sus siete casos pasaron. En el caso de 120 Hz la pinza quedó bloqueada y la comparación de identidad intentó imprimir dos grafos de objetos físicos. Con la misma aserción de identidad expresada como un booleano y los IDs en el mensaje se obtuvo el fallo legible. Una repetición posterior a los cambios del adaptador pasó los siete casos. El total cuenta los resultados que emitió Node; el runner puede terminar un archivo antes de enumerar todos sus casos. El resumen contiene las pruebas fallidas y la huella SHA-256 de cada fuente física. [Segunda ejecución completa de Jolt](measurements/jolt-release.json.gz)

En el mismo árbol, la suite original con Cannon registró 2.344 casos, 2.339 aprobados, 0 fallos y 5 TODO. [Segunda ejecución completa de Cannon](measurements/cannon-release.json.gz)

Se repitieron los 75 casos que habían fallado en esa revisión, con las correcciones posteriores del adaptador y la misma condición de identidad en la prueba de muñeca. Pasaron 44 y 31 siguieron fallando. Esta repetición focalizada incluye contratos del juego y detalles de implementación de Cannon. Entre los pendientes observados están el paso de una carga por las tres entradas/salidas del acoplador con extensiones, un arrastre simultáneo con giro contra pared delgada y el segundo corte de piezas sobre cinta. [Repetición de 75 casos](measurements/recheck.json.gz)

## Verificación de las correcciones

En cada revisión, ambos motores ejecutaron los mismos archivos del juego y de las pruebas. El manifiesto incluye las huellas de los recursos, los tests y el HTML, con el algoritmo de cálculo. La plantilla de pruebas montó el WASM real de Jolt en cada mundo del juego. Los casos de lógica que no crean un mundo físico y los que instancian Cannon directamente cuentan en el total histórico.

| Fuentes archivadas | Motor | Casos | Aprobados | Fallos | TODO |
|---|---|---:|---:|---:|---:|
| [Antes de corregir el apoyo de cargas](measurements/sources-verified.json.gz) | [cannon](measurements/cannon-verified.json.gz) | 2.344 | 2.339 | 0 | 5 |
| [Antes de corregir el apoyo de cargas](measurements/sources-verified.json.gz) | [jolt](measurements/jolt-verified.json.gz) | 2.344 | 2.299 | 40 | 5 |
| [Con apoyo de cargas y alimentadores](measurements/sources-confirmed.json.gz) | [cannon](measurements/cannon-confirmed.json.gz) | 2.345 | 2.340 | 0 | 5 |
| [Con apoyo de cargas y alimentadores](measurements/sources-confirmed.json.gz) | [jolt](measurements/jolt-confirmed.json.gz) | 2.345 | 2.313 | 27 | 5 |

En la primera de estas dos revisiones, de los 40 fallos de Jolt, 10 aserciones medían directamente la implementación de Cannon. Cinco interceptaban GSSolver para observar impactos, tres examinaban sus ecuaciones de fricción, una contaba invocaciones de su broadphase y otra exigía que la optimización de lógica conservara un lote dormido. En 29 casos falló un contrato observable del juego. Otro caso rechazó un cuerpo dinámico con masa cero que la referencia aceptaba. Cada registro conserva la aserción que detuvo el caso y su clasificación. [Detalle de Jolt](measurements/jolt-verified.json.gz)

En la revisión con apoyo de cargas y alimentadores, 17 aserciones fallaron al comprobar resultados del juego, 10 al observar detalles específicos de Cannon y 0 al adaptar entradas del escenario. Las dos revisiones se identifican por sus fuentes, ya que incluyen cambios posteriores al commit base de cada manifiesto. [Detalle de Jolt](measurements/jolt-confirmed.json.gz)

### Rozamiento de las piezas y caída desde el techo

En una prueba A/B, un cubo arrancó a 1 m/s junto a una placa de ocho piezas. Tras 0,75 s quedó a +0,86 mm de su origen horizontal con Cannon, a +71,18 mm con el adaptador anterior y a −2,89 mm tras aplicar al contacto con el suelo el presupuesto de fricción del juego. En las cinco suites de colocación, cargas, alimentadores, orugas y corte, esta última variante mejoró de 82 a 84 aprobados de 87, incluida la carga restaurada de una pinza. [Comparación de las variantes](measurements/friction-ab.json.gz)

La caída vertical desde un alimentador produce contactos inelásticos en cada vértice de apoyo en Cannon. Se comprobó la proyección del centro sobre la cara de contacto para reproducir el apoyo cuando el barrido continuo de Jolt reporta únicamente una esquina. A 60, 120 y 240 Hz, con cuatro perfiles soltados desde tres metros, Jolt acumuló 0,93 s de reposo para el cubo y la pirámide, y 1,00 s para el tetraedro y el acoplador. En el perfil de 60 Hz se reprodujo el tiempo de Cannon. [Ensayo de los cuatro perfiles](../../tests/ceiling-feeder.test.cjs)

### Tracción de ruedas y giro con orugas

Dos ruedas cuadradas sin oruga impulsaron el mismo chasis durante tres segundos. Cannon lo desplazó −0,58 mm. El adaptador anterior avanzó 473,75 mm. Al distribuir el presupuesto de fricción según la masa de las ruedas y sus puntos de apoyo, Jolt avanzó 144,85 mm en el ensayo con corrección de velocidad de impacto. El límite histórico para esta configuración es 200 mm. Un ensayo separado localizó una diferencia en el giro del chasis de nueve ejes a 120 Hz. Enviar a Jolt las correcciones de posición de los ejes de la oruga recuperó ambos giros, la espera y la marcha atrás. Los 23 casos de orugas pasaron en conjunto. [Comparación de ruedas y proyección de ejes](measurements/wheel-ab.json.gz)

### Revalidación posterior de los 27 fallos

Sobre una nueva copia de las fuentes, se repitieron exclusivamente los casos que habían fallado en el pase amplio. Pasaron 10 y fallaron 17. De los fallos de esta repetición, 12 se produjeron en aserciones sobre resultados del juego y 5 en comprobaciones internas de Cannon. El listado identifica el punto exacto donde se detuvo cada caso. [Resultados de los 27 casos](measurements/confirmed-recheck.json.gz) · [Fuentes de la repetición](measurements/sources-recheck.json.gz)

## Reproducción y datos

```sh
node --test tests/*.test.cjs
node --test tests/physics/equivalence.test.mjs
QBITS_TEST_ENGINE=cannon QBITS_PLANT_HZ=60 node --test --test-name-pattern=plant tests/physics/equivalence.test.mjs
node --import ./tests/physics/preload-jolt.mjs --test tests/conveyor-runtime.test.cjs tests/robot-wrist-sensor.test.cjs tests/factory-plant.test.cjs
node tests/physics/benchmark.mjs --scenes=independent,drop --sizes=100,250,500,1000,2000 --repetitions=3 --warmup=150 --samples=60 --output=paired-physics.json
node tests/physics/benchmark.mjs --scenes=welded,few-articulated,many-mechanisms,factory,robot,drone,move,stack,churn --sizes=100 --warmup=60 --samples=60 --repetitions=3 --output=paired-mechanisms.json
QBITS_CHROMIUM=/ruta/chromium node tests/benchmark-cpu-browser.cjs --engine-pair=true --scales=100,250,500,1000,2000 --kinds=independent --hz=60 --viewport=640x360 --warmup=30 --frames=60 --repetitions=3 --timeout-ms=45000 --output=paired-browser.json
QBITS_CHROMIUM=/ruta/chromium node tests/benchmark-cpu-browser.cjs --engine-pair=true --camera=sweep --scales=100,250,500,1000,2000 --kinds=independent --hz=60 --viewport=640x360 --warmup=12 --frames=30 --repetitions=2 --timeout-ms=45000 --output=paired-camera.json
```

[CPU de referencia](measurements/cannon-timing.json.gz) · [Perfil de referencia](measurements/cannon-profile.json.gz) · [Chromium de referencia](measurements/cannon-browser.json.gz) · [Comparación de pasos físicos](measurements/paired-physics.json.gz) · [Comparación en Chromium](measurements/paired-browser.json.gz).
