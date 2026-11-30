# Reposo de pilas en el banco de Q-bits

El banco se comparó contra la versión publicada `63020ea0` con seis acopladores de catálogo y 476 cubos adicionales. Los seis gestos liberan 1.524 piezas en el mismo instante de simulación. El ensayo conserva las 2.000 identidades, sus formas y masas y deja seleccionada la última pieza manipulada.

## Por qué costaba CPU

Cannon.js 0.6.2 combina el cuadrado de la velocidad lineal con el de la velocidad angular al reiniciar su temporizador de sueño. Una pequeña oscilación angular en una pieza de 9 cm podía mantener despierta la pila durante segundos. El ensayo de referencia a 60 Hz aún tenía 1.067 piezas despiertas a los 14 s. Un segundo costo aparecía incluso sin contactos. Al cargarse y entusiasmarse los cubos, sus gestos individuales volvían a activar la preparación de geometría y el dibujo de la sala. [Implementación de Cannon](https://schteppe.github.io/cannon.js/docs/files/src_objects_Body.js.html) · [Islas de simulación en Box2D](https://box2d.org/posts/2023/10/simulation-islands/).

## Cambios jugables

1. **Apoyos físicos.** Desde 128 grupos físicos en el banco, el juego compara seis poses previas cada 0,1 s de simulación. La tolerancia combina el desplazamiento y el giro a escala de la pieza, con un límite de 4,5 mm. Los contactos deben conducir hasta el piso horizontal con fricción y sostener el centro de masa dentro de la huella. Un apoyo retirado o un impacto nuevo devuelve el control a Cannon. Para vecinos ya asentados se usa la velocidad de cierre en el punto de contacto. El aire, las superficies inclinadas, los cuerpos guiados y los mecanismos activos conservan el tratamiento ordinario.
2. **Menos trabajo físico repetido.** El barrido espacial recorre los candidatos activos en el orden de Cannon. Las salas completamente dormidas reutilizan la ordenación y evitan el solucionador vacío. En caída libre se recoge el historial sin construir un grafo de apoyos hasta que alguna pieza cumple la ventana. El seguimiento de hélices y la búsqueda de baterías salen temprano cuando el trabajo está vacío.
3. **Presentación y diagnóstico.** Desde 256 grupos en el banco, las piezas sueltas dormidas conservan la pose física. La selección principal vuelve a mostrar el gesto. Cada pieza mantiene energía, ánimo y diálogo. El icono del censo queda fijo. F3 muestra la frecuencia de las llamadas de animación del navegador y el p95 de sus intervalos sobre hasta 120 muestras. La línea de `renderScene` indica cuántas veces se dibujó la sala. El guardado sigue disponible por botón, pausa, salida y tras el intervalo largo de diez minutos con actividad.

## CPU de proceso al asentarse

Mediana de tres ejecuciones independientes por versión y frecuencia. Cada dato tardío abarca 240 cuadros de entrada entre los segundos simulados 12 y 16. Node ejecutó el ciclo completo, el WASM del proyecto y Cannon con DOM/WebGL simulados. El presupuesto a 60 cuadros por segundo es 16,67 ms para todo el cuadro.

| Física | CPU anterior | CPU nueva | Reducción | Despiertas al s 14, antes → después | Contactos al s 16, antes → después |
|---|---:|---:|---:|---:|---:|
| 60 Hz | 47,59 ms | 9,49 ms | 80,1 % | 1067 → 7 | 4422 → 28 |
| 240 Hz | 180,24 ms | 15,02 ms | 91,7 % | 1160 → 32 | 4086 → 55 |

El primer medio segundo registró un costo mayor en esta serie. A 60 Hz físicos el consumo pasa de 75,60 a 81,11 ms de CPU por cuadro. A 240 Hz pasa de 117,92 a 146,18 ms. Las medianas de pared para los seis gestos en Node fueron 225,3 ms a 60 Hz y 163,4 ms a 240 Hz. Los gestos, la caída y el asentamiento son ventanas distintas.

## Cadencia observada en Chromium

WebGL 2, resolución de 960 × 540, sombras suaves, F2 y F3 abiertos, física a 60 Hz y renderizador SwiftShader por software. La CPU del hilo principal se leyó con `Performance.getMetrics` y `threadTicks`. La cadencia se obtuvo de los intervalos entre callbacks reales del navegador.

| Escena | CPU del hilo por cuadro, antes → después | Cadencia, antes → después | p95 entre cuadros, antes → después |
|---|---:|---:|---:|
| 2.000 piezas dormidas y cargadas, sin selección | 148,60 → 5,96 ms | 0,7 → 26,2 Hz | 3366,5 → 166,6 ms |
| 2.000 piezas dormidas con su carga inicial | 4,04 → 5,73 ms | 52,5 → 48,6 Hz | 16,8 → 49,9 ms |
| Pilas naturales y última pieza seleccionada | 309,44 → 187,06 ms | 0,8 → 1,1 Hz | 3433,2 → 1966,6 ms |

El control cargado partió con energía completa y avanzó 10 s hasta que aparecieron los gestos. En los 120 cuadros medidos hubo 120 dibujos de sala antes y 0 después. La prueba de las pilas soltó los seis mecanismos mediante los controles del juego, avanzó 14 s sin alterar los cuerpos y luego midió 48 cuadros reales. El disparo de los seis gestos tomó 355,9 ms de pared en esa corrida del navegador. Las colas de dibujo, la GPU por software y la planificación del host también entran en los tiempos de presentación. Los ensayos iniciales compartieron el host con otras verificaciones. No hubo una GPU física disponible en el ejecutor.

## Qué falta para sostener 60 FPS

El trabajo de la caída inicial a 60 Hz físicos aún tendría que bajar aproximadamente 4,9 veces para caber por sí solo en 16,67 ms en este banco de CPU. La siguiente medición debe separar generación de contactos, solución de impulsos y envío de la geometría en el mismo cuadro. En el caso gráfico de las pilas, conviene cronometrar una pasada de geometría estática en caché y una segunda pasada para las piezas móviles y la selección en una GPU física. El dato de aceptación será el intervalo p95 y p99 en una partida, incluyendo el gesto y el impacto.

## Cuánto cuestan las emociones

**Configuración → Rendimiento → Emociones de los cubos** suspende los temporizadores de ánimo, la interpolación de gestos y el director de diálogo espontáneo. El interruptor sigue la misma preferencia en el benchmark. La batería de cada pieza conserva su recuperación y el coste de su trabajo. Al despertar una pieza o cambiar su montaje se invalida el lote de piezas dormidas y cargadas.

Se repitió el ensayo tres veces por modo en el orden con, sin, sin, con, con, sin. En Node se midió CPU de proceso por cuadro de entrada, con física a 60 Hz. En Chromium se midió CPU del hilo principal por llamada de animación, con WebGL por software a 640 × 360 y física a 240 Hz. Para el reposo se cargaron al 100 % 2.000 cubos dormidos, sin selección, y se midieron 120 cuadros tras diez segundos simulados. Para la caída se desarmaron seis acopladores junto a 476 cubos, con 24 cuadros medidos. El tiempo de desarme abarca la ejecución de los seis gestos. El calendario de cuadros del navegador y los pasos de física que caben en ellos varían entre pasadas.

| Ensayo · mediana de tres pasadas por modo | Con emociones | Sin emociones |
| --- | ---: | ---: |
| Node · CPU por cuadro durante los primeros 0,5 s de caída (ms) | 78,13 | 78,28 |
| Node · CPU por cuadro entre los segundos simulados 12 y 16 (ms) | 7,76 | 6,67 |
| Chromium · CPU por cuadro con 2.000 piezas dormidas (ms) | 7,47 | 8,28 |
| Chromium · tiempo de los seis gestos (ms) | 156,4 | 107,7 |
| Chromium · CPU por cuadro durante la caída (ms) | 479,29 | 375,44 |
| Chromium · cuadros dibujados por segundo durante la caída | 1,07 | 1,22 |
| Chromium · p95 del intervalo durante la caída (ms) | 1983,3 | 1783,2 |

Con las piezas dormidas, ambas variantes reutilizaron la imagen durante los 120 cuadros de cada pasada. Apagar los ánimos no dio una mejora consistente en ese control. Durante la caída en Chromium la mediana de CPU del hilo principal bajó un 21,7 %, aunque las distribuciones variaron entre pasadas y la cadencia siguió lejos de 60 FPS. En Node el coste inicial de la caída apenas cambió y superó en ambos modos los 16,67 ms disponibles por cuadro. Estos resultados distinguen el coste emocional del trabajo que continúa durante el contacto de las piezas.

Los valores y condiciones de cada pasada están en [las mediciones del interruptor](mediciones/comparacion-emociones.json). Los comandos siguientes reproducen una pasada con emociones activadas. Para la otra, cambia `--emotions=on` por `--emotions=off`.

```sh
node tests/benchmark-assembler-settling.cjs --hz=60 --seconds=16 --emotions=on
export QBITS_CHROMIUM=/ruta/a/chromium QBITS_SOFTWARE_GL=1
node tests/benchmark-assembler-browser.cjs --mode=rest --charged=true --settle=10 --hz=240 --width=640 --height=360 --frames=120 --idle-warmup=16 --emotions=on
node tests/benchmark-assembler-browser.cjs --mode=instant --charged=true --hz=240 --width=640 --height=360 --frames=24 --idle-warmup=16 --emotions=on
```

En el móvil se puede repetir la comparación desde [Benchmark → Escena y acciones](MANUAL_BANCO_PRUEBAS.md#comparar-las-emociones-de-los-cubos).

## Reproducción

```sh
git worktree add --detach ../base 63020ea0
node tests/benchmark-assembler-settling.cjs --root=../base --hz=60 --seconds=16
node tests/benchmark-assembler-settling.cjs --hz=60 --seconds=16
QBITS_CHROMIUM=/ruta/a/chromium QBITS_SOFTWARE_GL=1 node tests/benchmark-assembler-browser.cjs --mode=pile --hz=60 --settle=14 --frames=48 --idle-warmup=6 --control=true
QBITS_CHROMIUM=/ruta/a/chromium QBITS_SOFTWARE_GL=1 node tests/benchmark-assembler-browser.cjs --mode=rest --charged=true --hz=60 --settle=10 --frames=120 --idle-warmup=10 --control=true
```

Para la segunda frecuencia, repetir el ensayo Node con `--hz=240`. En Chromium el parámetro `--root=../base` carga el candidato de referencia. Los datos incluyen los hashes del código, fases, muestras por medio segundo y segundos de simulación descartados. [Resultados de las mediciones](mediciones/reposo-pilas/resultados.json).
