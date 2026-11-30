# CPU durante el desarme y el reposo

Comparación con `2dc35b82`, usando seis acopladores de catálogo, 1.524 piezas liberadas, 476 cubos adicionales y física a 240 Hz. Se conservaron los ajustes de emociones, colisiones, frecuencia y límite de materia. La medición de navegador en reposo usa 2.000 cubos independientes, cargados y dormidos.

## Qué ocupaba la CPU

Durante los gestos, el perfil V8 señaló el redimensionamiento de la matriz triangular de Cannon al incorporar cada cuerpo. Con 2.000 cuerpos el triángulo supera 1,99 millones de casillas. Ahora una página de 1 KiB almacena los pares escritos de su región. El motor conserva los contactos del paso anterior, los huecos del arreglo y el mismo índice por par. Cuando un consumidor pide el arreglo público se materializa el contenido completo.

En la caída, el perfil instrumentado de la referencia registró 43,2 ms por cuadro buscando los puntos de contacto, 39,9 ms resolviendo sus fuerzas y 16,1 ms descartando pares distantes. Son tiempos inclusivos de pared. La optimización reutiliza el cálculo de inercia de cada ecuación, calcula los límites de las cajas usando la simetría de sus esquinas y descarta destinos distantes al colocar piezas por etapas. El gesto también reutiliza la copia privada de cada ánimo y el índice de propietarios sobrevive a los cambios de articulaciones.

En reposo, una sala pasiva se valida una vez dentro del avance síncrono. Las piezas mantienen sus propios relojes, carga y ánimo. Los cambios de topología y los despertares invalidan el lote. La mira reutiliza un resultado solo tras comprobar la geometría de la sala. El HUD evita escrituras idénticas y mide el lienzo antes de modificar el DOM.

## Resultados

Medianas de seis pasadas por versión para el gesto instantáneo y la caída. El resto usa tres pasadas por versión. Se alternó el orden y cada pasada se ejecutó en su propio proceso. Los milisegundos de CPU de Node suman tiempo de usuario y sistema. El p95 usa tiempo transcurrido y muestra el costo de los cuadros lentos. En el ensayo por etapas el presupuesto existente de 2 ms permite que cambie el número de cuadros necesarios para terminar.

| Medida | Referencia | Cambio | Reducción |
|---|---:|---:|---:|
| CPU de los eventos de seis desarmes instantáneos | 204,58 ms | 89,00 ms | 56,5 % |
| Tiempo transcurrido de los seis gestos completos | 237,02 ms | 112,36 ms | 52,6 % |
| CPU por cuadro durante el primer segundo de caída | 164,44 ms | 156,88 ms | 4,6 % |
| p95 por cuadro durante la caída | 331,25 ms | 268,53 ms | 18,9 % |
| CPU de todos los cuadros hasta completar el desarme por etapas | 27,66 s | 15,82 s | 42,8 % |
| CPU por cuadro durante el desarme por etapas | 12,21 ms | 8,53 ms | 30,1 % |
| p95 por cuadro durante el desarme por etapas | 28,33 ms | 22,73 ms | 19,8 % |
| CPU por cuadro en reposo estable, sin selección | 2,85 ms | 2,10 ms | 26,3 % |
| CPU por cuadro en reposo estable, marcador de selección animado | 4,62 ms | 3,22 ms | 30,5 % |
| CPU por cuadro al girar la cámara con selección | 22,70 ms | 22,74 ms | ≈ 0 % |

En el ensayo fijo, las dos revisiones produjeron exactamente las mismas posiciones, orientaciones, velocidades y estados de sueño tras el primer segundo de caída. El inventario conservó las identidades, formas, masas, nombres y energías durante los gestos. Las seis colas por etapas terminaron y conservaron las 2.000 piezas. Los ensayos con reloj fijo completaron todos los pasos programados.

La transición al reposo tiene picos distintos del reposo estable. En los 60 cuadros medidos al colocar toda la materia desarmada en el suelo, la CPU media por cuadro pasó de 7,75 a 7,52 ms. El p95 de pared subió de 36,38 a 38,11 ms y varió ampliamente entre pasadas. En una prueba adicional de caída natural de 12 segundos simulados, sin recolocación, coincidieron los recuentos de contactos y de piezas despiertas en las 24 observaciones. En los últimos cuatro segundos de esa prueba se midieron 22,52 y 19,94 ms de CPU por cuadro. Al finalizar aún había 24 piezas despiertas.

### Chromium con WebGL

Chromium 143, SwiftShader, 640 × 360, sombras suaves, emociones activadas y monitores cerrados. Se precalienta la escena durante diez segundos simulados y se miden 240 callbacks por pasada. El ensayo finaliza la animación de arranque antes de entrar en la escena. El control de cámara exige que volver a mirar genere un dibujo.

| Reposo con la cámara fija | Referencia | Cambio |
|---|---:|---:|
| CPU del hilo principal por cuadro | 4,29 ms | 3,93 ms |
| CPU de JavaScript por cuadro | 2,32 ms | 1,88 ms |
| CPU del hilo principal por segundo de reloj | 211,93 ms | 209,55 ms |
| Duración del callback del juego, mediana | 5,20 ms | 1,70 ms |
| Duración del callback del juego, p95 | 16,00 ms | 8,80 ms |
| Intervalo entre cuadros, p95 | 33,40 ms | 33,20 ms |

La mejora del callback fue mayor que la reducción del hilo completo. La duración del callback incluye las esperas, y las pasadas con reloj real pueden ejecutar distinto número de pasos. El JSON conserva los pasos, el tiempo de simulación descartado y los máximos. Estas medidas corresponden al equipo de prueba. El consumo global de un teléfono Android requiere una prueba directa en ese equipo.

## Reproducción

Usar un directorio de referencia en `../baseline` con la revisión indicada y el mismo ejecutable de Node para las dos versiones. Para Chromium, definir `QBITS_CHROMIUM` y, para reproducir SwiftShader, `QBITS_SOFTWARE_GL=1`. Pasar `--root=../baseline` y `--root=.` al mismo ensayo de navegador para aplicar la misma preparación.

```sh
node tests/benchmark-assembler-stress.cjs --root=../baseline --hz=240 --samples=60
node tests/benchmark-assembler-stress.cjs --root=. --hz=240 --samples=60
node tests/benchmark-assembler-settling.cjs --root=. --hz=240 --seconds=12
node ../baseline/tests/benchmark-staged-assembler.cjs --hz=240
node tests/benchmark-staged-assembler.cjs --hz=240
node tests/benchmark-rest-render.cjs --base=../baseline --hz=240
node tests/benchmark-assembler-browser.cjs --root=. --mode=rest --monitors=off --charged=true --hz=240 --width=640 --height=360 --settle=10 --idle-warmup=24 --frames=240
node tests/compare-rest-render-browser.cjs --base=../baseline
```

La comparación gráfica conserva los píxeles en diez estados con sombras suaves y diez con sombras nítidas. Incluye selección, giro, teletransporte, cambio de ánimo, despertar y retirada. El siguiente objetivo de rendimiento es el primer impacto entre muchas piezas, especialmente el cálculo de contactos y el solucionador.

[Datos de las pasadas](mediciones/reposo-pilas/cpu-desarme-reposo-20261130.json) · [Cannon 0.6.2, World](https://app.unpkg.com/cannon@0.6.2/files/docs/files/src_world_World.js.html) · [Análisis de rendimiento en Chrome](https://developer.chrome.com/docs/devtools/performance/reference) · [Lecturas y escrituras de layout](https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing) · [Discusión de rendimiento de Cannon en el foro de three.js](https://discourse.threejs.org/t/rapier-vs-cannon-performance/53475)
