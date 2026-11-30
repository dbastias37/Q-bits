# Bloque 0 · Resultado del cambio de motor

**Decisión del 30 de noviembre de 2026. Detener la migración y mantener Cannon 0.6.2 parcheado en el producto.** A 60 Hz, Chromium obtiene 4,13× con los 64 rotores y 1,68× con la pila. El criterio exigía al menos 2× en ambas escenas. Node sí supera el umbral en las dos. A 240 Hz el factor de la pila en Chromium es 1,63×.

Las 12 pruebas de capacidad pasan. Las adaptaciones comprobadas son el freno de postura y la cinta con velocidad de superficie. La bisagra con torque máximo, el bloqueo, el agarre cinemático, los rayos, el solapamiento, el material del piso y el sueño se expresan con API pública. [Matriz de capacidades y pruebas](README.md#capacidades-de-rapier-en-javascript).

## CPU de física

Milisegundos por cuadro de 1/60 s simulado. Cada fila usa 240 cuadros de calentamiento y tres ventanas de 60 cuadros medidos por motor, en orden alterno. Se muestra la mediana de las medias. El factor divide Cannon por Rapier. Node usa CPU de proceso y Chromium el reloj de CPU del hilo principal.

| Escena | Hz físicos | Node Cannon | Node Rapier | Factor | Chromium Cannon | Chromium Rapier | Factor |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.000 dormidos | 60 | 0,59 | 0,73 | 0,81× | 1,21 | 1,21 | 1,00× |
| 2.000 dormidos | 240 | 2,31 | 2,26 | 1,02× | 1,87 | 1,91 | 0,98× |
| 64 rotores | 60 | 5,38 | 0,46 | 11,66× | 3,56 | 0,86 | 4,13× |
| 64 rotores | 240 | 20,91 | 1,75 | 11,96× | 10,94 | 2,55 | 4,30× |
| Pila de 400 | 60 | 24,47 | 8,37 | 2,92× | 19,70 | 11,70 | 1,68× |
| Pila de 400 | 240 | 107,36 | 33,18 | 3,24× | 59,35 | 36,50 | 1,63× |
| Chasis de cuatro ruedas | 60 | 0,41 | 0,06 | 7,02× | 0,28 | 0,35 | 0,79× |
| Chasis de cuatro ruedas | 240 | 1,12 | 0,21 | 5,46× | 0,68 | 0,46 | 1,46× |

Los tiempos de referencia del juego completo incluyen otros sistemas. Este A/B usa la misma geometría y el mismo mando de motor sobre el mundo físico de cada implementación. El benchmark conserva la calibración de Cannon del juego, incluida su configuración de 24 iteraciones del solver, y la configuración predeterminada de Rapier de cuatro iteraciones externas y una PGS interna. Ambos ejecutan uno o cuatro subpasos por cuadro según la frecuencia. [Escenas y método](README.md#carga-física-y-decisión).

## Control de la pila con 400 cuerpos despiertos

Al terminar la suelta natural de un segundo en Node, Rapier había dormido los 400 cubos. En Cannon dormían 0 a 60 Hz y 16 a 240 Hz. El control repite la caída y el apilamiento con el sueño deshabilitado en esos cuerpos para los dos motores. El verificador exige 400 activos al principio y al final de cada ventana.

| Entorno | Hz físicos | Cannon, ms | Rapier, ms | Factor |
| --- | ---: | ---: | ---: | ---: |
| Node | 60 | 26,63 | 8,91 | 2,99× |
| Node | 240 | 108,43 | 39,28 | 2,76× |
| Chromium | 60 | 16,23 | 12,73 | 1,27× |
| Chromium | 240 | 61,38 | 39,88 | 1,54× |

## Render, dispositivo gráfico y presentación

Chromium 158.0.8127.0 en Linux, WebGL2, ANGLE/Vulkan con SwiftShader y lienzo visible de 640 × 360 a escala 1. Ambos motores dibujan con el mismo Three.js, las mismas instancias y la misma cámara. El tiempo de render incluye leer poses, preparar matrices y enviar el dibujo. La columna GPU es el tiempo de la consulta WebGL en el dispositivo de software. La cadencia observada incluye el compositor y la planificación de la máquina compartida.

| Escena | Hz físicos | Motor | CPU render, ms | GPU por software, ms | Intervalo de cuadro, ms | P95 del intervalo, ms | Muestras GPU válidas / 180 |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 2.000 dormidos | 60 | Cannon | 0,79 | 130,09 | 147,77 | 316,65 | 127 / 180 |
| 2.000 dormidos | 60 | Rapier | 1,99 | 150,47 | 147,77 | 283,32 | 144 / 180 |
| 2.000 dormidos | 240 | Cannon | 0,62 | 63,37 | 65,28 | 100,00 | 169 / 180 |
| 2.000 dormidos | 240 | Rapier | 0,73 | 37,97 | 40,83 | 66,66 | 174 / 180 |
| 64 rotores | 60 | Cannon | 0,24 | 47,27 | 50,00 | 100,00 | 180 / 180 |
| 64 rotores | 60 | Rapier | 0,28 | 35,72 | 40,83 | 83,33 | 180 / 180 |
| 64 rotores | 240 | Cannon | 0,23 | 32,04 | 37,78 | 66,66 | 180 / 180 |
| 64 rotores | 240 | Rapier | 0,30 | 37,46 | 39,17 | 66,67 | 180 / 180 |
| Pila de 400 | 60 | Cannon | 0,30 | 60,20 | 64,44 | 99,99 | 176 / 180 |
| Pila de 400 | 60 | Rapier | 0,39 | 45,83 | 60,00 | 100,00 | 180 / 180 |
| Pila de 400 | 240 | Cannon | 0,26 | 53,79 | 71,66 | 116,66 | 180 / 180 |
| Pila de 400 | 240 | Rapier | 0,33 | 42,81 | 48,61 | 83,33 | 180 / 180 |
| Chasis de cuatro ruedas | 60 | Cannon | 0,16 | 10,61 | 16,67 | 16,67 | 180 / 180 |
| Chasis de cuatro ruedas | 60 | Rapier | 0,25 | 10,21 | 16,67 | 16,67 | 180 / 180 |
| Chasis de cuatro ruedas | 240 | Cannon | 0,21 | 9,34 | 16,67 | 16,67 | 180 / 180 |
| Chasis de cuatro ruedas | 240 | Rapier | 0,23 | 10,23 | 16,67 | 16,67 | 180 / 180 |

Se conservan por separado tiempos síncronos de pared, tiempos de hilo, intervalos rAF, consultas GPU válidas y consultas vencidas o disjuntas. Los valores de GPU usan las muestras disponibles de cada corrida. La columna P95 muestra la mediana de los tres percentiles 95 por corrida. La meta de 60 FPS con 8.000 piezas queda pendiente de validación en una GPU física y en una versión que ejecute los sistemas de juego.

## Comportamiento y alternativa

Los dos motores conservaron las 64 bisagras activas de los rotores y el grupo de lastre. El chasis mantuvo cuatro ruedas en giro. Tras cinco segundos, recorrió 1,71 m con Cannon y 1,70 m con Rapier a 60 Hz. A 240 Hz recorrió 1,71 y 1,68 m respectivamente. Los 2.000 cubos de la escena dormida estaban en reposo antes y después de la ventana medida. La distinta entrada en sueño de la pila y las diferencias en las poses finales importan para una futura prueba de paridad.

**Alternativa recomendada.** Conservar el solver actual y perfilar por separado la generación de contactos y su resolución durante la caída de los 400 cubos. Para evaluar la mejora gráfica, reutilizar este renderer instanciado sobre la física Cannon y compararlo con el WebGL del producto en la misma cámara, resolución y GPU física. Las pruebas de suelo, ruedas, freno, cintas y energía deben acompañar cualquier cambio posterior. El spike vive bajo su propia entrada y trabaja con escenas de prueba en memoria.

Para retomar una migración haría falta comparar también los julios por rotor y pieza, la identidad de los componentes y la recuperación de guardados de campaña y banco.

## Reproducción y evidencia

Base del producto `0585f9159788032cc8e079b34ea300ad73ff013a`. Node v24.22.3, CPU AMD EPYC 9V74 80-Core Processor, Three.js r187, Rapier 0.21.0 y Playwright Core 1.65.1. El navegador se ejecutó con `QBITS_SWIFTSHADER=1`. Hay 48 corridas por entorno en las cuatro escenas y 12 adicionales por entorno para la pila despierta. [Comandos](README.md#reproducir) · [Node](results/node.json) · [Chromium](results/chromium.json) · [Control Node](results/node-awake.json) · [Control Chromium](results/chromium-awake.json).

El exportador reprodujo la geometría registrada y se cotejaron las poses y anclajes de las cuatro escenas a ambas frecuencias. En la página estática se probaron el selector de escenas, el cambio a 240 Hz, el reinicio y la medición desde el botón. Pasaron las 12 pruebas de capacidad, las 1.832 regresiones del juego en CI y las comprobaciones de shaders y píxeles en GLES/Mesa.
