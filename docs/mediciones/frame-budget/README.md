## Presupuesto de fotograma del banco

Mediana de tres medias de CPU del proceso por fotograma simulado de 1/60 s. El calentamiento ejecuta 240 fotogramas y la muestra 60. Las repeticiones invierten el orden de las escenas y frecuencias. Cada caso usa su propio proceso Node, Cannon real, DOM y GPU simulados. La operación sigue la matriz de auditoría del repositorio (avance fijo, líquidos, mira y preparación de un dibujo, sombras apagadas). La GPU, presentación, audio, entrada y el resto del callback de navegador quedan fuera. El JSON conserva también el reloj de pared, inventarios y SHA-256 del estado físico, guardable y de los relojes.

| Escena | Referencia recibida 60 Hz | Recibida 240 Hz | Base 60 Hz | Base 120 Hz | Base 240 Hz |
|---|---:|---:|---:|---:|---:|
| 200 dormidas | — | — | 0,93 | 1,68 | 4,16 |
| 1.000 dormidas | 5,8 | 12,2 | 4,69 | 6,84 | 9,98 |
| 2.000 dormidas | 7,9 | 18,9 | 12,65 | 15,06 | 23,65 |
| 64 rotores / 500 piezas | 9,4 | 39,9 | 12,90 | 21,53 | 47,58 |
| 64 rotores / 2.000 piezas | — | — | 14,77 | 28,27 | 51,55 |
| 400 en caída y apilado | 17,7 | 30,5 | 17,47 | 31,22 | 55,58 |

La escena de mecanismos tiene 128 cuerpos articulados y un bloque soldado de lastre. El montón mide los mismos 400 cuerpos en diez por diez columnas de cuatro, soltados otra vez después de calentar para que el segundo medido incluya contactos. La referencia recibida carece de las posiciones originales y de información del procesador. Las comparaciones entre revisiones usan este mismo montaje y máquina. Los procesos de medición se fijaron a un núcleo cada uno, con las demás verificaciones en núcleos separados cuando coincidieron.

### Perfil de referencia

Milisegundos de reloj de pared por fotograma en una ejecución instrumentada independiente. Las primeras tres columnas temporales son exclusivas entre sí. El solver incluye los ajustes del juego y el solver nativo de Cannon. Las funciones secundarias del JSON son inclusivas.

| Escena | Hz | stepPhysics fuera de world.step | world.step fuera del solver | Solver | renderScene |
|---|---:|---:|---:|---:|---:|
| 200 dormidas | 60 | 0,32 | 0,19 | 0,01 | 0,22 |
| 200 dormidas | 120 | 0,87 | 0,36 | 0,02 | 0,26 |
| 200 dormidas | 240 | 1,39 | 0,48 | 0,04 | 0,29 |
| 2.000 dormidas | 60 | 3,96 | 0,75 | 0,20 | 6,63 |
| 2.000 dormidas | 120 | 7,01 | 1,44 | 0,26 | 5,30 |
| 2.000 dormidas | 240 | 13,47 | 2,80 | 0,52 | 5,54 |
| 64 rotores / 500 piezas | 60 | 7,24 | 0,42 | 4,20 | 0,59 |
| 64 rotores / 500 piezas | 120 | 13,29 | 1,03 | 8,57 | 0,66 |
| 64 rotores / 500 piezas | 240 | 26,08 | 1,90 | 16,68 | 0,65 |
| 400 en caída y apilado | 60 | 0,80 | 6,81 | 9,38 | 1,36 |
| 400 en caída y apilado | 120 | 1,64 | 14,93 | 15,10 | 1,46 |
| 400 en caída y apilado | 240 | 2,84 | 23,96 | 31,97 | 1,56 |

Para reproducir desde la raíz, ejecuta `node tests/benchmark-frame-budget.cjs`. Añade `--mode=profile` para los tiempos por función, `--root=../otra-revision` para el juego de referencia o `--scenes=independent-200,mechanisms-2000` para los controles de escala. El nombre de salida es configurable con `--output=ruta.json`. La frecuencia se aplica antes de crear las bisagras. Se comprueban número de pasos, materia, motores activos, cuerpos dormidos y determinismo entre repeticiones.

[Base de las cuatro escenas y control de 200](base.json) · [64 mecanismos con 2.000 piezas](base-mixed.json) · [perfil](base-profile.json).

### Frecuencia y estabilidad

Se mantiene el valor inicial de 240 Hz y la preferencia explícita de cada jugador. La selección adaptativa introduciría las frecuencias con fallos reproducidos en el mismo recorrido.

| Control | 60 Hz | 120 Hz | 240 Hz |
|---|---:|---:|---:|
| Brazo de cuatro bisagras, ciclos de traslado completos | 0 | 1 | 1 |
| Distancia de la carga del brazo (m) | 0,003 | 0,849 | 0,853 |
| Servo pivote a 35° tras 3 s (°) | 34,881 | 34,866 | 34,858 |
| Cubo a 6 m/s contra cubo dormido, fases con cruce / 13 | 3 | 0 | 0 |
| Cubo contra panel de 2 mm, fases con cruce / 13 | 8 | 3 | 0 |
| Centro del cubo debajo del plano del suelo, fases / 13 | 8 | 3 | 0 |
| Con velocidad inicial limitada a 4 cm/paso, fallos / 39 | 0 | 0 | 0 |

El cubo libre se lanza a distintas distancias del primer contacto. El ensayo del suelo registra penetración transitoria del centro. En la prueba del cubo móvil se usa la distancia relativa entre los centros. El tope exploratorio de 2,4 / 4,8 / 6 m/s reduce el alcance y cambia trayectorias. La propuesta para una corrección jugable es un barrido de volumen al acercarse a un sólido que abarque también el desplazamiento relativo. Tendría que cubrir piezas giradas, movimiento relativo, el primer impacto y objetos compuestos antes de usarlo en el juego.

Las nuevas pruebas ejecutan los seis casos conocidos bajo TODO y conservan sus aserciones. El diagnóstico estricto para los cubos devuelve un error mientras haya cruces. El brazo y el agarre usan cuerpos y restricciones reales. Las pruebas existentes de cintas y Producción 19/20 recorren sus tres frecuencias, con entregas e identidades verificadas en la suite.

`node tests/audit-fast-cube.cjs --strict` reproduce el defecto. `--proposal --strict` verifica el alcance del tope experimental. [Lanzamiento a 6 m/s](free-cube.json) · [tope experimental](free-cube-cap-proposal.json) · [servo, brazo y agarre](mechanism-rates.json).

### Reposo

El conjunto de grupos activos recibe los eventos de Cannon. También registra las llamadas directas a `Body.sleep()` y la materialización de rodillos. Los bucles de velocidad y amortiguación visitan los grupos activos. Los cubos libres dormidos siguen recuperando carga y cambiando de ánimo. En los estados neutrales se aplican en orden las sumas de cada paso dentro del mismo fotograma. Impactos, agarres, motores, inicio de un corte, cambios de topología, lógica lenta y salida al render sincronizan los datos que otros sistemas observan.

CPU de Node (ms/fotograma), base → bloque de reposo. El lastre de la nueva escena mixta consta de 1.872 **cuerpos independientes**, además de los 128 cuerpos de los rotores.

| Escena | 60 Hz | 120 Hz | 240 Hz |
|---|---:|---:|---:|
| 200 dormidas | 0,93 → 0,67 | 1,68 → 0,89 | 4,16 → 0,90 |
| 1.000 dormidas | 4,69 → 3,55 | 6,84 → 4,51 | 9,98 → 5,54 |
| 2.000 dormidas | 12,65 → 8,70 | 15,06 → 10,81 | 23,65 → 13,27 |
| 64 rotores / 500 piezas | 12,90 → 13,50 | 21,53 → 25,37 | 47,58 → 43,77 |
| 64 rotores / 2.000, 1.872 cubos sueltos | 24,44 → 22,11 | 47,47 → 28,87 | 70,61 → 59,45 |
| 400 en caída y apilado | 17,47 → 20,09 | 31,22 → 39,91 | 55,58 → 65,75 |

| Física fuera de world.step, 2.000 dormidas (ms de pared) | 60 Hz | 120 Hz | 240 Hz |
|---|---:|---:|---:|
| Base → reposo | 3,96 → 0,87 | 7,01 → 1,16 | 13,47 → 2,06 |

El cierre de los relojes de ánimo puede ocurrir al devolver el fotograma. El JSON del perfil registra `beginIdleMoodBatch` y `flushIdleMoods` por separado. La medida de CPU incluye ambos.

Las 18 combinaciones conservaron la huella completa de la base. `gameSha256` identifica los bytes de `assets/js/game.js` medidos, incluso al reapilar una rama. Se puede cotejar con `sha256sum assets/js/game.js`. Una prueba adicional reprodujo un corte automático en el tercer subpaso de 240 Hz. Sin sincronizar, la carga normalizada de cada pirámide era 0,8000921057 frente a 0,8001074566, y su reloj era la mitad del debido. La prueba exige igualdad exacta de las seis hijas con la ejecución paso a paso.

El dibujo aún visita el inventario visible y Cannon conserva todos sus cuerpos. Quedan 12,37 ms de diferencia entre 200 y 2.000 dormidas a 240 Hz. Las escenas con tareas o estados en transición siguen evaluando los cambios de ánimo en su orden original. En esta tanda la caída de 400 cubos costó más a las tres frecuencias. La mayoría está en movimiento y el camino de reposo no cubre ese trabajo.

[Base de la escena mixta suelta](base-mixta-suelta.json) · [Tiempos, inventarios y equivalencia](reposo.json) · [Perfil](reposo-profile.json).

### Mecanismos

En la escena con 64 bisagras, la consulta eléctrica repetía la búsqueda del mismo componente entre todos los rotores. Ahora usa el índice de conectividad y consulta la alimentación activa una vez por componente en cada lectura. Para una pareja de colisionadores individuales, la estabilización usa sus límites locales ya calculados. La prueba de separación calcula los productos cruzados según los necesita y conserva el orden de ejes, las tolerancias y el primer eje separador.

CPU de Node en ms por fotograma, bloque de reposo → bloque de mecanismos.

| Escena | 60 Hz | 120 Hz | 240 Hz |
|---|---:|---:|---:|
| 64 rotores / 500 piezas | 13,50 → 11,10 | 25,37 → 26,28 | 43,77 → 39,27 |

| Perfil, ms de pared por fotograma | 60 Hz | 120 Hz |
|---|---:|---:|
| Estabilización geométrica | 6,34 → 2,81 | 9,09 → 4,90 |
| Preparación eléctrica | 0,58 → 0,52 | 1,20 → 1,09 |
| Ánimo y consulta de alimentación | 1,22 → 0,76 | 2,58 → 1,40 |
| Ajustes en el wrapper del solver | 0,79 → 0,63 | 1,12 → 0,96 |
| Solver nativo de Cannon | 5,35 → 5,01 | 8,72 → 7,95 |

El solver nativo sigue resolviendo las 64 bisagras con el presupuesto de iteraciones original. Los tiempos instrumentados incluyen esperas del proceso y se miden por separado del coste de CPU. A 120 Hz la preparación geométrica mejoró, aunque la mediana de CPU total subió de 25,37 a 26,28 ms en estas tandas. Las tres frecuencias con 500 y 2.000 piezas de lastre soldado concuerdan con sus seis huellas de referencia, incluyendo motor, cuerpos e inventario guardable.

[Tiempos y estados](mecanismos.json) · [Perfil previo](motores-solver-antes.json) · [Perfil posterior](motores-solver.json).

### Sombras

Las sombras suaves conservan su centro, escala, altura y opacidad. Las nítidas conservan el polígono proyectado. La transferencia agrupa sus triángulos con el orden de mezcla original. Los objetos ajenos al pase de piezas mantienen su dibujo propio.

| Auditoría de 1.000 cubos | Base | Lote |
|---|---:|---:|
| Sombras apagadas | 2 | 2 |
| Suaves | 1.002 | 3 |
| Nítidas | 1.002 | 3 |

Las 28 capturas a 800 × 600 coinciden byte a byte entre revisiones con Mesa GLES/llvmpipe. Se contrastan sombras apagadas, suaves y nítidas, superposiciones a tres alturas, una pirámide y un enganche girados, cambios de culling y la oclusión. En el montaje de superposición, los tres estilos sí producen imágenes distintas. [Comparación y huellas](sombras/comparacion.json) · [Base suave](sombras/base-soft.png) · [Resultado suave](sombras/resultado-soft.png) · [Base nítida](sombras/base-sharp.png) · [Resultado nítido](sombras/resultado-sharp.png).

#### Comparación final emparejada

Base → resultado en ms de CPU del proceso Node por fotograma simulado. Para controlar variaciones de carga del equipo, cada pareja corre en el mismo núcleo, alternando el orden de las dos revisiones y el de los casos. Se reproducen las 21 huellas de la base registrada antes de los cambios. Las cifras siguientes son la medición emparejada posterior. La línea base inicial permanece al principio de este documento.

| Escena | 60 Hz | 120 Hz | 240 Hz |
|---|---:|---:|---:|
| 200 dormidas | 0,96 → 0,81 | 1,59 → 1,19 | 2,74 → 0,99 |
| 1.000 dormidas | 5,40 → 3,62 | 7,54 → 4,28 | 10,39 → 6,15 |
| 2.000 dormidas | 11,69 → 7,94 | 15,52 → 10,24 | 28,94 → 13,09 |
| 64 rotores / 500 piezas | 13,76 → 11,41 | 21,51 → 20,12 | 43,84 → 36,33 |
| 400 en caída y apilado | 19,30 → 17,12 | 33,81 → 35,47 | 60,59 → 62,48 |
| 64 rotores / 2.000, lastre soldado | 15,58 → 13,07 | 26,88 → 26,13 | 47,39 → 40,24 |
| 64 rotores / 2.000, 1.872 cubos sueltos | 20,29 → 15,02 | 44,98 → 24,93 | 73,22 → 50,84 |

`node tests/benchmark-frame-budget.cjs --versus=../base-qbits --scenes=independent-200,independent-1000,independent-2000,mechanisms-500,pile-400,mechanisms-2000,mixed-2000` reproduce la comparación. [Muestras, inventarios y huellas](final.json).

#### Chromium real

| Chromium, 2.000 piezas y 64 rotores a 240 Hz | Base | Resultado |
|---|---:|---:|
| CPU del hilo principal (ms/RAF) | 73,92 | 54,22 |
| GPU SwiftShader (ms/dibujo) | 726,68 | 391,70 |
| Trabajo del callback (ms/RAF) | 89,53 | 76,45 |
| Intervalo real entre RAF (ms) | 823,89 | 485,33 |
| Dibujos por segundo durante la muestra | 1,21 | 2,06 |

El navegador usó ANGLE/Vulkan con SwiftShader a 640 × 360, sombras suaves, 1.872 piezas de lastre soldado y 128 en los rotores. Chromium y SwiftShader compartieron un núcleo virtual. Cada celda es la mediana de tres medias de 60 RAF tras calentar 240 RAF. CDP `ThreadTime` mide CPU. Las consultas WebGL cronometran los comandos de dibujo con el rasterizador por software. Se resolvieron 360 consultas GPU. Las 64 bisagras y los 64 motores continuaban activos. El reloj físico descartó 206,64 segundos en el conjunto de las seis ventanas bajo esta carga. El render y la CPU de un equipo con GPU física requieren una medición propia.

`QBITS_CHROMIUM=/ruta/chromium QBITS_PLAYWRIGHT=/ruta/playwright node tests/benchmark-cpu-browser.cjs --mode=frames --baseline-root=../base-qbits --kinds=many-mechanisms --scales=2000 --hz=240 --gpu=true --shadows=soft --viewport=640x360 --warmup=240 --frames=60 --repetitions=3 --timeout-ms=600000 --output=docs/mediciones/frame-budget/chromium-2000.json` reproduce las ventanas de navegador. [Muestras de Chromium, CPU, GPU e inventarios](chromium-2000.json).
