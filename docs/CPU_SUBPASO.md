# CPU al soltar piezas y actualizar circuitos

## Qué cambió

El perfil de V8 al soltar 120 cubos mostró trabajo repetido en el solver y en la comprobación de apoyos. Cannon consultaba la velocidad de los dos cuerpos en cada punto de contacto y cada consulta creaba un vector. La comprobación de reposo volvía a evaluar el mismo cuerpo y su base en cada punto de una cara. En una segunda escena, cada consulta eléctrica clonaba los codos de los cables y construía una cadena con todas las coordenadas.

- El solver JS y Wasm vuelve a evaluar todas las ecuaciones en cada iteración. Una corrección de impulso exactamente cero permite omitir las escrituras de velocidad de esa fila. Los sensores de torque conservan la suma de los impulsos. Los contactos de una misma pareja reutilizan la comprobación de apoyo dentro del mismo recorrido, y el cálculo de velocidad en el contacto reutiliza un vector. Los paquetes SAT solo se copian a Wasm si cambió el casco o su pose en esa posición del búfer.
- Los cables guardan la longitud de la polilínea y las coordenadas de la última consulta. Un cambio geométrico recalcula la longitud exacta. La prueba de obstrucción conserva la resolución de 0,1 mm. Las ediciones, los extremos desconectados y las rutas rechazadas mantienen la semántica anterior. La tracción de la cinta reutiliza vectores y omite la preparación de fuerzas cuando ningún objeto toca la banda.
- El indicador de la pieza bajo la mira lee carga, ánimo y potencia a 10 Hz de simulación. Cambiar de pieza actualiza la lectura inmediatamente. El láser de proximidad y el detector de movimiento leen inmediatamente al activarse y luego reparten sus consultas de 30 Hz entre cuatro fases. La báscula debe despejarse en el siguiente paso al levantar la carga. Los contactos, el corte y la potencia que gobierna un motor siguen el paso físico.
- Cada orden bloqueada conserva una descripción de los obstáculos. Las revisiones posteriores pasan por la cola de navegación existente, comprobando hasta ocho obstáculos antes de ceder. Una orden cancelada pierde su trabajo pendiente. En escenas con al menos 128 obstáculos la búsqueda también cede después de cada nodo. El presupuesto de 3 ms es cooperativo. Un cálculo individual, la toma inicial de la geometría o una pausa del navegador pueden excederlo.

## Decisiones de compatibilidad

La base ya tenía SAP con AABB y poda de cuerpos pasivos, cajas compuestas para uniones, caché de geometría irregular, culling, índices de sueño, familias con una sola carcasa física y un solucionador denso con 24 iteraciones iniciales. El motor carga Cannon.js 0.6.2 parcheado y el render es WebGL propio.

El reloj acepta hasta 50 ms de tiempo real por cuadro y llama a `world.step(dt)` con un único paso fijo. A 240 Hz, 60 cuadros por segundo requieren cuatro pasos por cuadro y 30 cuadros requieren ocho. Las pruebas de reloj exigen que un atasco de un segundo acepte exactamente 50 ms y contabilice 950 ms descartados. El límite de recuperación sigue en doce pasos a 240 Hz. Reducirlo a tres cambiaría el ritmo certificado del juego. El trabajo y el consumo usan el torque y las RPM de cada paso. El modelo registra potencia disipada en vatios, sin un reloj térmico independiente.

## Resultados frente a 68359b5

Node v24.22.3 con Cannon real y DOM/GPU simulados. Las tablas muestran medianas de cinco pasadas para 120 piezas y cables, y tres para la escena de 2.000. Cada pareja se ejecutó en procesos nuevos, alternando el orden. CPU es tiempo de usuario más sistema por cuadro. P95 y máximo son tiempos transcurridos. La columna de máximo es la mediana de los máximos de cada pasada.

| Escena o trabajo medido | CPU antes → después (ms) | P95 antes → después (ms) | Máximo antes → después (ms) |
|---|---:|---:|---:|
| 120 cubos durante caída, impacto y asentamiento, solo simulación | 13,07 → 11,17 | 14,03 → 10,58 | 41,36 → 27,18 |
| Actualización eléctrica de 8 cables con 32 codos cada uno, solo rutas | 0,897 → 0,139 | 1,604 → 0,120 | 3,25 → 0,28 |
| 6 acopladores montados, sala de 2.000 piezas, cuadro completo | 9,62 → 9,88 | 9,08 → 8,50 | 11,53 → 12,17 |
| Primer segundo de caída tras seis desarmes, cuadro completo | 125,68 → 127,62 | 164,65 → 162,14 | 241,54 → 219,19 |
| Misma materia colocada en reposo, cuadro completo | 6,52 → 6,16 | 26,79 → 24,10 | 29,38 → 26,48 |
| Reposo con selección, cuadro completo | 2,68 → 2,36 | 3,83 → 3,84 | 4,65 → 4,40 |

Las 120 piezas completaron los mismos 360 pasos en 90 cuadros, con el mismo hash de identidades, estados de ánimo, energías, poses, velocidades y sueño. Coincidieron el pico de 597 contactos y el estado de los ocho cables. En la sala mayor coincidieron los hashes de materia y dinámica en las seis pasadas y no se descartó tiempo de física. En el primer segundo de caída la media de CPU por cuadro subió un 1,5 % y el P95 bajó un 1,5 %. La meta de 2 ms para el impacto masivo sigue abierta.

### Reproducción

Desde la raíz del proyecto, con una copia de la referencia en `../referencia`, ejecutar cada comando en un proceso separado. El primer ensayo usa un lazo de 90 cuadros a 60 Hz. El control eléctrico mide cuatro actualizaciones por cuadro con el circuito inmóvil después de precalentarlo. El ensayo de seis acopladores ejecuta el cuadro de juego completo.

```sh
node tests/benchmark-substep-cpu.cjs ../referencia
node tests/benchmark-substep-cpu.cjs .
node tests/benchmark-assembler-stress.cjs --root=../referencia --hz=240 --samples=60
node tests/benchmark-assembler-stress.cjs --root=. --hz=240 --samples=60
```

En el banco, cargar la misma escena, fijar la cámara, seleccionar la misma frecuencia de física y alternar **Num8** para iniciar una serie limpia. Soltar el mismo lote. **Física y lógica p95** mide el tiempo transcurrido dentro de `advanceSimulation` sobre hasta 180 cuadros. **CPU render** informa el tiempo de envío del dibujo más reciente. **Fotograma p50 / p95** informa la cadencia entre cuadros dibujados. Comparar cada fase con la misma ventana y el panel en el mismo estado en ambas pasadas. El A/B de culling con **Num9** congela la física.

## Segunda fase para el Worker

1. Definir el dueño de cada dato. Cannon, fuerzas de motores y cintas, débito de energía, contactos, cortes y cambios de topología pertenecen al lado físico. El DOM, la cámara y el dibujo permanecen en el hilo principal.
2. Ejecutar primero el protocolo dentro del mismo hilo desde el banco. A cada orden de agarre, soldadura, desarme o pausa se le asigna un número de secuencia. Publicar sus resultados y el estado de guardado en el límite de un tick confirmado. Ejecutar los mismos comandos en el harness y comparar contactos, torque, energía, materia y poses.
3. Pasar ese mismo adaptador a un Worker con el Cannon parcheado. Publicar las poses por slot estable, siete Float32 por cuerpo, y una revisión de topología. Mantener tres búferes transferibles y una petición en vuelo. Una nueva revisión invalida la interpolación de los slots reutilizados.
4. Para habilitarlo en el juego, verificar guardado y carga en vuelo, pausa, latencia del agarre, velocidad del tiempo simulado y p95 de los dos hilos en el mismo dispositivo. Un render fluido puede coexistir con un Worker atrasado.
