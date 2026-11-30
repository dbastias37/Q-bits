# CPU de guardado, desarme y reposo con 2.000 piezas

La referencia es `120450c669e55bf4130a8e5856be6f7b1434c0b7`, la versión publicada después de la PR #65. Seis acopladores de 254 piezas y otros 476 cubos completan el banco. Se aplican seis sacudidas en un mismo turno. La prueba mantiene el límite de piezas, la gravedad, la frecuencia física seleccionada, la tolerancia y las iteraciones de Cannon.

## Qué cambió

- **Guardado.** El bucle de animación dejó de consultar el autoguardado. Una edición o interacción programa un único plazo de diez minutos. La pausa con Esc y el botón Guardar conservan los cambios pendientes. También hay guardado al ocultar o cerrar la pestaña y en los hitos de campaña. Repetir Guardar después de una pausa conserva la copia y su fecha. El juego comprueba si otra pestaña cambió la ranura. Se reutiliza el JSON validado y se hidrata una copia independiente del mundo en memoria.
- **Física.** Los cuatro perfiles de materia comparten cálculos de orientación, ejes y caras durante la detección de contactos. Un módulo estático de WebAssembly de 4.604 bytes acelera las operaciones geométricas y la resolución de lotes grandes. JavaScript sigue disponible si el módulo no carga. Se conserva el orden de las ecuaciones y el cálculo de torque de cada rotor. Se registran las relaciones de apoyo para despertar las cargas al retirar su base, y un mundo totalmente dormido evita trabajo de integración redundante.
- **Dibujo e interacción.** El banco puede conservar la imagen presentada cuando la cámara y las piezas sueltas ya dormidas siguen en la misma posición. Comprueba selección, vista, geometría, estado y preferencias. El marcador seleccionado sigue animándose. Un giro o un despertar actualizan el dibujo. El censo se recalcula al cambiar la estructura, las búsquedas de la mira descartan volúmenes fuera de alcance y los sistemas de rutas y sensores omiten recorridos cuando carecen de trabajo.

## Guardado

Con 2.000 piezas y una sola edición, los diez minutos simulados pasaron de 40 escrituras a una, de 42,39 MB a 1,06 MB. Los primeros 120 callbacks de animación pasaron de 120 consultas de autoguardado a cero. Con datos cambiados, abrir la pausa pasó de 191,07 a 89,75 ms de reloj y de 202,19 a 96,29 ms de CPU en la mediana de 16 pausas por versión. Es una operación síncrona que confirma la escritura antes de devolver el control. Se usó almacenamiento en memoria, por lo que el tiempo de escritura de un navegador en disco puede variar. [Datos del guardado](guardado.json).

## Reposo y cámara

CPU de proceso por fotograma, mediana de tres pares alternados, con 2.000 piezas dormidas ya apoyadas y separadas. Sombras suaves, física a 60 Hz, 120 pasos de calentamiento y 180 pasos de medición. La física avanzó los 180 pasos en los tres casos.

| Escena | Anterior | Nueva | Reducción |
|---|---:|---:|---:|
| Cámara quieta, sin selección | 10,85 ms | 2,24 ms | 79 % |
| Cámara quieta, último cubo seleccionado | 10,65 ms | 4,15 ms | 61 % |
| Cámara girando, selección visible | 26,25 ms | 16,49 ms | 37 % |

El primer caso reutilizó la imagen en los 180 pasos medidos. Los otros dos dibujaron 180 veces. Estas medidas usan Cannon real y DOM/WebGL simulados. En Chromium coincidieron 20 pares de imágenes con sombras suaves y nítidas, incluido el lienzo presentado después de omitir el dibujo. [Tiempos de CPU](render.json) · [Comparación de píxeles](render-pixeles.json).

## Desarme simultáneo y recuperación

Medianas de tres corridas por revisión y frecuencia. Cada ventana contiene 72 cuadros con entrada fija a 60 Hz. CPU mide el proceso Node. El p95 mide el tiempo transcurrido dentro del cuadro. Esta serie usa el estilo limpio sin sombras. Mide desde la suelta, incluyendo el calentamiento de las cachés.

| Física | Escena | CPU anterior → nueva | p95 anterior → nuevo |
|---|---|---:|---:|
| 60 Hz | Seis máquinas armadas | 7,76 → 6,40 ms | 17,99 → 22,46 ms |
| 60 Hz | Caída durante 1,2 s | 78,62 → 66,57 ms | 144,58 → 158,92 ms |
| 60 Hz | Pila natural entre 2 y 3,2 s | 71,53 → 49,78 ms | 148,90 → 104,05 ms |
| 60 Hz | Reposo sin selección | 6,47 → 4,57 ms | 10,66 → 15,51 ms |
| 60 Hz | Reposo con un cubo seleccionado | 5,63 → 2,83 ms | 9,82 → 5,89 ms |
| 240 Hz | Seis máquinas armadas | 13,01 → 13,27 ms | 33,67 → 26,78 ms |
| 240 Hz | Caída durante 1,2 s | 185,98 → 148,20 ms | 413,55 → 503,15 ms |
| 240 Hz | Pila natural entre 2 y 3,2 s | 232,24 → 155,31 ms | 477,56 → 246,24 ms |
| 240 Hz | Reposo sin selección | 7,78 → 7,41 ms | 16,03 → 36,37 ms |
| 240 Hz | Reposo con un cubo seleccionado | 7,73 → 5,09 ms | 19,94 → 10,62 ms |

A 60 Hz físicos, los seis gestos ocuparon 178,40 → 171,96 ms de reloj. A 240 Hz ocuparon 165,69 → 248,01 ms en estas corridas. En cinco pares adicionales enfocados en la entrada a 240 Hz, los seis gestos pasaron de 117,43 a 126,23 ms de reloj y de 104,80 a 117,49 ms de CPU. El candidato fue más lento en tres pares y más rápido en dos. El ajuste de tamaño de la matriz de contactos de Cannon fue el mayor coste observado en ambas revisiones. [Corridas y perfiles de los gestos](gestos.json). Los picos de la caída aumentaron en ambas frecuencias a pesar de reducirse la CPU media. Cada una de las 72 actualizaciones de caída excedió 16,67 ms. Los 2.000 IDs y la materia se conservaron. El control de 64 rotores contrasta además el estado de los motores, poses, consumo y guardado. [Datos de física y controles](cpu.json).

En los primeros 1,2 segundos la caída conservó la misma huella de poses y velocidades a cada frecuencia. A los 3,2 segundos, con física a 60 Hz, registrar los soportes cambió el sueño de 12 piezas. La mayor diferencia de posición fue de 1,48 mm. Desactivar exclusivamente el seguimiento de soportes reprodujo la huella anterior. Las dos repeticiones adicionales de la versión final, una por frecuencia, se incluyen aparte de las medianas. La primera serie aisló los archivos del juego en curso identificados por su SHA-256. El código físico medido corresponde a la revisión `7b4adf7`. El cliente final `033097f` incorpora las guardas de presentación para los adornos de la interfaz y los eventos del ratón sin movimiento. La carga vuelve a caer al retirar su base, y las pilas siguen simulándose después del gesto.

Al dejar la pila donde cayó durante ocho segundos simulados, la última ventana de medio segundo pasó de 59,86 a 43,56 ms de CPU por cuadro. En la versión nueva todavía había 1.068 cuerpos despiertos y 4.216 contactos. Los 30 cuadros de esa ventana excedieron el presupuesto.

La caída a 60 Hz físicos todavía cuesta 66,57 ms de CPU por cuadro. Para entrar en 16,67 ms haría falta reducir aproximadamente el 75 % del coste que queda. La generación de contactos y las iteraciones del solver merecen la siguiente prueba. Separar las pilas físicamente independientes permitiría medir si cada una converge antes de las demás. La condición de aceptación incluye retirar soportes, despertar piezas y transportar carga con cintas y brazos.

En el modo por etapas se guardó el orden de la cola y se entregaron las 2.000 piezas. En una corrida a 240 Hz físicos se necesitaron 33,43 s simulados, con 9,09 ms de CPU por cuadro, p95 de 17,16 ms y 113 de 2.006 cuadros fuera de presupuesto. A 60 Hz se necesitaron 37,18 s simulados, con 7,89 ms de CPU por cuadro y p95 de 42,49 ms. La cola limita la emisión por tiempo de reloj, así que se conserva el inventario aunque el tiempo de entrega varíe entre corridas.

## Presentación en Chromium

Chromium ejecutó el bucle de animación de la página con F2 y F3 abiertos, sombras suaves a 960 × 540 y ANGLE/SwiftShader. En un control de 2.000 cubos dormidos sin selección, la CPU del hilo principal pasó de 222,41 a 9,10 ms por callback. El candidato final avanzó 27 subpasos en 16 callbacks, hizo cero envíos de dibujo y volvió a dibujar al girar la cámara. Chromium entregó 33,33 callbacks/s y el intervalo p95 fue de 50 ms. El p95 dentro del callback sí bajó de 271,6 a 12,2 ms. Un evento de puntero con desplazamiento cero emitido por el navegador al recalcular el HUD ya no invalida la imagen.

En la caída simultánea, la versión final entregó 0,79 callbacks/s, con 45 subpasos, 4.554 contactos y los 16 callbacks sobre 16,67 ms. La mediana de trabajo dentro del callback bajó a 116,7 ms (dos referencias de 216,4–267,6 ms), pero su p95 subió a 838,5 ms (referencias de 557,1–558,5 ms). Con ventanas de 16 callbacks, el p95 y el p99 coinciden con el máximo medido. No se certificaron 60 FPS estables en esta prueba. Los resultados de GPU física dependen del equipo y quedan por medir.

Al impedir exclusivamente la descarga del módulo WebAssembly, el cliente JavaScript arrancó y los seis desarmes conservaron las 2.000 piezas. [Mediciones de navegador, huellas de fuentes y prueba de arranque](navegador.json).

## Reproducción

Desde la raíz del repositorio, con Node y la referencia en un directorio vecino:

```sh
git worktree add --detach ../qbits-fast-base 120450c
node tests/benchmark-save-policy.cjs ../qbits-fast-base
node tests/benchmark-save-policy.cjs .
node tests/benchmark-save-policy.cjs . --pause
node tests/benchmark-rest-render.cjs --base=../qbits-fast-base
node tests/benchmark-assembler-stress.cjs --root=../qbits-fast-base --hz=60 --natural=true
node tests/benchmark-assembler-stress.cjs --hz=60 --natural=true
node tests/benchmark-assembler-settling.cjs --seconds=8
node tests/benchmark-frame-budget.cjs --case=mixed-2000 --hz=60
```

Para medir la cadencia de presentación, usar el mismo navegador, resolución, frecuencia física y ajustes en las dos revisiones. El ensayo abre F2 y F3. En una máquina con GPU física se omite `QBITS_SOFTWARE_GL` y se comprueba el renderizador que devuelve WebGL.

```sh
QBITS_CHROMIUM=/ruta/a/chromium node tests/benchmark-assembler-browser.cjs --hz=60 --frames=16 --width=960 --height=540 --idle-warmup=36 --output=candidato.json
```
