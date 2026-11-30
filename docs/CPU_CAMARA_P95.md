# P95 al girar la cámara entre 2.000 piezas

Un giro de cámara desalojaba lotes de geometría de 32 piezas dormidas cuando cambiaba cuál de ellas quedaba a la vista. El perfil de CPU de V8 también señaló la proyección de las esquinas de muchas piezas para ubicar la etiqueta de selección. Ambos costos aparecen incluso con cero contactos activos.

El render mantiene los vértices de cada lote y recalcula los tramos visibles en su orden original. En WebGL con instancias, las páginas compuestas de cubos comparten el envío de poses. Las páginas mixtas pueden reutilizar la configuración de sus atributos de vértice. La etiqueta reutiliza las esquinas en coordenadas de mundo mientras la pieza conserva su pose. El juego vuelve a comprobar la geometría al mover, despertar, transformar o retirar una pieza. Conservar también las piezas fuera de vista aumenta el tamaño de algunos buffers mixtos. Cada página contiene como máximo 32 piezas y se construyen como máximo dos páginas por dibujo.

## Comparación con la revisión `a55a14f`

Se usó el bucle de juego con Cannon a 240 Hz, emociones activadas y sombras suaves para los ensayos de cámara. Las tablas muestran las medianas de tres pasadas por versión. En la primera tabla, Node ejecuta Cannon con DOM y WebGL simulados, sin instancias. Se precalientan 120 cuadros y se miden 180 cuadros con 720 pasos físicos. La caída usa el protocolo de seis acopladores y sesenta cuadros con sombras desactivadas.

| Escena y medida | Antes | Después | Variación |
|---|---:|---:|---:|
| Giro entre piezas desarmadas, CPU media por cuadro (ms) | 15,61 | 6,68 | -57,2 % |
| Giro entre piezas desarmadas, P95 de trabajo (ms) | 30,72 | 11,65 | -62,1 % |
| Cámara fija sin selección, P95 de trabajo (ms) | 5,51 | 5,31 | -3,6 % |
| Cámara fija con selección, P95 de trabajo (ms) | 7,28 | 8,04 | +10,4 % |
| Primer segundo de caída, P95 de trabajo (ms) | 316,46 | 218,51 | -31,0 % |

El control más largo de cámara fija con selección, de 600 cuadros por pasada, obtuvo un P95 de 5,28 → 4,91 ms. Los resultados del primer impacto varían entre pasadas. Las seis pasadas conservaron los mismos hashes de poses, velocidades, sueño e inventario al terminar la caída.

## Chromium con WebGL

Chromium 143 con SwiftShader a 640 × 360, perfil limpio por pasada. Todos los valores son milisegundos por callback. El tiempo de trabajo mide duración transcurrida. DevTools mide por separado la CPU de JavaScript y la del hilo principal. El control de giro conserva 120 muestras, después de 48 de calentamiento. El de cámara fija conserva 240 después de 24. La cámara sigue la misma secuencia de ángulos en cada pasada. El reloj real y el render por software pueden generar diferentes cantidades de pasos y deuda descartada. Los datos incluyen ambos valores, el intervalo RAF y los máximos por pasada.

| Escena | Trabajo P95 antes → después | CPU JavaScript media antes → después | CPU total del hilo principal media antes → después |
|---|---:|---:|---:|
| Giro entre piezas desarmadas | 265,90 → 19,00 | 8,68 → 6,82 | 54,20 → 57,36 |
| Giro entre cubos independientes | 22,10 → 19,90 | 6,66 → 5,71 | 55,52 → 48,56 |
| Cubos independientes, cámara fija | 3,50 → 3,70 | 1,90 → 1,94 | 5,84 → 6,08 |

Al girar entre las piezas desarmadas en Chromium, los picos de envío de dibujo bajaron y el hilo principal consumió algo más de CPU media por callback. En reposo, la diferencia de 0,2 ms en el P95 quedó dentro de la dispersión de las pasadas.

El objetivo global de 2 ms de trabajo P95 sigue abierto. La pantalla Benchmark permite comprobarlo en el dispositivo del jugador con **Trabajo p95 (ms)**. F3 informa la cadencia RAF. A 60 Hz el intervalo nominal entre callbacks es de 16,67 ms. El perfil independiente de la caída midió 46,35 ms por cuadro en la generación de contactos y 38,42 ms en el solucionador. Estos son los siguientes candidatos a optimización para piezas en movimiento.

## Reproducción

Usar una copia de la referencia en `../baseline`. Para Chromium, definir `QBITS_CHROMIUM` y `QBITS_SOFTWARE_GL=1`. Alternar referencia y candidato en procesos nuevos. La suite local contó 1.944 aprobadas, cero fallos y seis casos físicos ya marcados como pendientes a frecuencias reducidas. Se verificaron los shaders de enfoque y el descarte de geometría en GLES. El archivo de datos conserva los hashes del juego y las 26 comprobaciones de píxeles equivalentes que incluyen bordes de cámara, selección, teletransporte, despertar y retirada.

```sh
node tests/benchmark-rest-render.cjs --base=../baseline --hz=240 --output=/tmp/camara.json
node tests/benchmark-assembler-browser.cjs --root=. --mode=pan --material=dismantled --monitors=off --charged=true --hz=240 --width=640 --height=360 --settle=10 --idle-warmup=48 --frames=120
node tests/benchmark-assembler-stress.cjs --root=. --hz=240 --samples=60
node tests/compare-rest-render-browser.cjs --base=../baseline
```

Para el control de cubos independientes, omitir `--material=dismantled`. Para la cámara fija, usar `--mode=rest --idle-warmup=24 --frames=240`.

[Datos de las pasadas](mediciones/reposo-pilas/camara-p95-20261130.json) · [Assarsson y Möller, coherencia entre fotogramas en el descarte de geometría](https://doi.org/10.1080/10867651.2000.10487517) · [MDN, lotes de dibujo y atributos de vértice estáticos](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) · [Foro de three.js, comparación de motores en distintas escenas](https://discourse.threejs.org/t/rapier-vs-cannon-performance/53475)
