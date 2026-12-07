# Mediciones de la migración física

## Referencia de Cannon

En `1783af0899d517c564abe2c71c908b7172e8c8fb`, `node --test --test-concurrency=6 tests/*.test.cjs` ejecutó 2.342 casos. Pasaron 2.337. Los 5 casos que el proyecto ya marcaba `TODO` no produjeron fallos bloqueantes. La suite incluye lógica real y Cannon 0.6.2 con interfaces gráficas y de audio simuladas. Se guardaron por separado las mediciones sobre el commit original de CPU, perfil por función y Chromium. El perfil y el ensayo de tiempos son corridas independientes.

La planta del commit original, con la preferencia predeterminada de 240 Hz y cuadros de 1/60 s por `advanceSimulation`, entregó sus seis piezas y abonó 18 dodecaedros a los 105 s simulados. Con la preferencia de 60 Hz emitió dos piezas, registró cero traslados por riel y cero créditos en 140 s. Este fallo se reprodujo antes de usar Jolt. El ensayo histórico de la planta de `tests/factory-plant.test.cjs` llama directamente a `stepSimulation(1/60)` con la preferencia predeterminada.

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
