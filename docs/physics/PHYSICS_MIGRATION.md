# Motores físicos de Q-bits

La referencia es `1783af0899d517c564abe2c71c908b7172e8c8fb` en `dbastias37/Q-bits`. La implementación experimental está en `physics-jolt`. El punto de restauración remoto es `restore/before-physics-jolt-1783af0`.

## Ejecutar la rama

Desde la raíz del repositorio, `python3 -m http.server 8080` sirve el mismo juego en `http://localhost:8080`. En Configuración → Rendimiento → Motor de físicas, elige el motor y guarda. Cannon.js es el predeterminado. Los guardados anteriores conservan sus preferencias. Se puede cambiar también desde la pausa. F2 y F3 muestran el motor y datos del mundo. El benchmark del juego permite comparar pasadas.

## Estado de la entrega

El [commit de código sometido a la verificación final](https://github.com/dbastias37/Q-bits/commit/524bf809a8d53f498c40433c925b1e6152f76412) se encuentra en la [PR 115](https://github.com/dbastias37/Q-bits/pull/115), en borrador. Se verificó la versión pública en Chromium en el [sitio de Render](https://q-bits.onrender.com). Respondió HTTP 200, mostró el menú, cargó Cannon.js 0.6.2 y terminó el arranque sin errores de consola. El HTML publicado coincidió con el del commit de referencia. Render devolvió HTTP 200 y `application/wasm` para `assets/physics/contact-sweep.wasm`. La respuesta de producción carecía de COOP/COEP. La selección de Jolt y su recuperación se comprobaron en la versión de la rama servida por HTTP. La publicación en producción queda pendiente. En la misión C, las piezas se acumularon en la rampa y la bandeja recibió siete de diez pares antes de que se agotara la batería. También se reprodujeron diferencias de agarre junto a un panel y de despertar por impacto.

En la suite final de 2.345 pruebas, Cannon aprobó 2.340. Jolt aprobó 2.322 y presentó 18 fallos. Ambos conservaron cinco TODO. Las trece pruebas adicionales de equivalencia, recuperación y liberación de memoria pasaron. A los 240 Hz predeterminados, la planta entregó las mismas seis piezas en tres traslados y abonó 18 dodecaedros. Terminó a los 105,0 segundos simulados con Cannon y a los 106,6 con Jolt.

En la caída de 2.000 cubos a 60 Hz, el tiempo de CPU por paso fue de 33,33 ms para Cannon y 46,96 ms para Jolt. En reposo bajó a 0,53 y 1,23 ms. Con la cámara en movimiento, Chromium con SwiftShader dibujó 1,03 y 1,13 cuadros por segundo en el último pase. El host compartido ejecutaba las suites completas. En una pasada anterior con menos carga se midieron 4,76 y 4,78. [Mediciones, percentiles y memoria](PHYSICS_BENCHMARKS.md)

## Archivos de la integración

| Estado | Archivos | Función |
|---|---|---|
| Creados | `assets/js/physics/physics-manager.js` | Selección, captura y validación del escenario, recuperación y mediciones de motor. |
| Creados | `assets/js/physics/jolt-adapter.mjs`, `jolt-shapes.mjs`, `jolt-contacts.mjs`, `jolt-constraints.mjs` | Mundo WebAssembly, masas y amortiguamiento, geometría, filtros, eventos, motores, agarres y frenos. |
| Creados | `assets/vendor/jolt/runtime.mjs`, sus dos distribuciones oficiales JS/WASM y `LICENSE` | Carga local, versión fijada, recursos del runtime y licencia. |
| Modificados | `index.html`, `assets/css/settings.css`, `assets/js/boot.js`, `settings.js`, `preferences.js` | Selector en la configuración existente, persistencia, bloqueo de interacción y presentación de fallos. |
| Modificados | `assets/js/game.js`, `diagnostics.js`, `play-benchmark.js` | Conexión al único reloj del juego, políticas mecánicas compartidas, paneles F2/F3 y comparación en el banco. |
| Modificados | `tests/game-harness.cjs`, `benchmark-cpu-browser.cjs`, `boot.test.cjs`, `preferences.test.cjs`, `robot-wrist-sensor.test.cjs`, `rotor-energy-integration.test.cjs`, `mechanical-floor-impact.test.cjs` | Selección de motor bajo prueba, tiempos de navegador, identidad de la pinza, energía bajo carga y contacto antes del impulso de rebote. |
| Creados | `tests/physics/` | Banco pareado, escenas comparables, precarga de Jolt para las pruebas originales, transición, ciclo de memoria, navegador y control de workers. |
| Creados o actualizados | `docs/physics/`, `docs/ESTADO_PROYECTO.md`, `THIRD_PARTY_NOTICES.md` | Auditoría, matriz por mecanismo, mediciones comprimidas, estado de continuidad y atribución. |

Los nombres abreviados en cada fila corresponden al mismo directorio que el primer archivo de esa fila. El [diff completo](https://github.com/dbastias37/Q-bits/pull/115/files) enumera los archivos de ambas distribuciones y cada registro de medición.

## Mundo compartido

`assets/js/game.js` conserva piezas, geometría, mandos, energía, misiones, inventario, audio y referencias de los mecanismos. Hay un solo reloj y un solo paso físico por subpaso. El gestor cambia la implementación de `world.internalStep`. Los vectores, cuerpos, relaciones, AABB, SAP y raycasts que leen los sistemas del juego siguen en JavaScript. Así, una consulta entre dos subpasos también ve un objeto que se acaba de colocar o mover con la mano. El paso original de Cannon queda disponible para la recuperación.

JoltPhysics.js 1.1.2 ejecuta la integración, las restricciones y la detección/resolución de contactos en WASM. La unidad de longitud sigue siendo el metro. Las cajas usan sus semiejes, los cilindros poligonales y los T-bits sus vértices originales, y las formas compuestas conservan sus transformaciones y el origen de masa de Cannon. Los anclajes sin colisionador usan la forma vacía de Jolt. El adaptador copia la masa inversa y el tensor inverso local. La fuerza máxima de las filas de motor del Cannon parcheado se convierte de impulso por subpaso a torque por segundo. El amortiguamiento se convierte en función de la duración real del subpaso.

Al cambiar de motor, Configuración bloquea las interacciones y el reloj de simulación. El gestor captura las identidades de cuerpos y articulaciones, poses, velocidades, masa, reposo, contador y reloj. El mundo de destino se prepara por lotes, todavía sin avanzar. Tras comprobar el estado se publica el cambio de forma síncrona. Los mecanismos, sus temporizadores y los datos de campaña y mochila permanecen en los mismos objetos. La preparación fallida libera el candidato. Ante un fallo durante la simulación, el gestor recupera el paso de Cannon, conserva el escenario y notifica al jugador. El adaptador valida las transformaciones nativas antes de publicarlas en los cuerpos compartidos.

## Auditoría de Cannon

La distribución de Q-bits tiene SHA-256 `7633532c35f0555573fc5ed8605341cac8777f48c49d38225a9ffcd2e3f72ba1`. La distribución npm de Cannon 0.6.2 tiene `54e8b646e97daef2cff3c7af99fcd0fe768dc74e7d46498f68a869c7dc9dc906`. La comparación de los métodos de las clases exportadas encontró cambios en `Body.sleepTick` y `World.internalStep`. El primero evita trabajo para los cuerpos ya dormidos. El segundo consulta el despertar selectivo por contacto y reutiliza los factores de amortiguamiento. El binario original de Q-bits se conserva byte por byte.

| Dependencia en el código original | Uso en el juego |
|---|---|
| `installCannonGeometryCompatibility`, `installMaterialContactHulls` | Ejes SAT, límites globales de formas y cuerpos y geometría de contacto de cada pieza. |
| `installTrackedCollisionMatrices`, `installSapPassivePairFilter`, `installCompoundNarrowphase` | Pares actuales y anteriores, cuerpos pasivos, formas compuestas, contactos de las huinchas y rechazo de pares. |
| `installDenseContactSolver`, `assets/physics/contact-sweep.c` y `.wasm` | Barridos de Gauss–Seidel para escenas densas y lectura de impulso para el medidor de los rotores. |
| `prepareMechanicalRest`, `finishMechanicalRest`, `settleLoosePiles`, `installSleepingWorldStep` | Reposo colectivo, soporte y despertar, y reducción de coste en una sala quieta. |
| `conveyorImpactConstraints`, `feederFloorImpacts`, `walkingFootFriction`, `productionContactFriction` | Contactos predictivos y límites tangenciales propios de transportadores, alimentación, marcha y producción. Son casos de equivalencia que exigen pruebas por mecanismo. |
| `stepPhysics`, `stepSimulation`, `advanceSimulation` | Secuencian fuerzas, motores, gasto de energía, contactos, sensores y eventos. La configuración existente admite 60, 120 y 240 Hz y el valor inicial es 240 Hz. |
| `settings`, `freshLabDefaults`, `rotor-power.js`, `propeller-power.js`, `lab-room.js` | Fuentes de parámetros originales. El cubo mide 0,09 m. El banco inicia con gravedad 9,8 m/s², fricción 0,38 y restitución 0,12. La sala admite hasta 2.000 piezas. |

El inventario estático conserva la huella de los 75 módulos JavaScript originales. Para los módulos del juego enumera 274 referencias directas a Cannon y 279 accesos directos al objeto `world`, con archivo, línea y función contenedora. También registra 597 declaraciones constantes con valor numérico literal o expresión estructurada corta y los posibles llamadores transitivos por nombre dentro de cada módulo. Las relaciones a través de listeners, referencias de objetos o llamadas dinámicas se contrastaron con las pruebas del juego. El registro incluye los textos originales de las expresiones para poder revisar unidades y valores. [Inventario de la referencia](measurements/original-source-inventory.json.gz)

## Distribución web y Windows

Los módulos y WASM de producción están en `assets/vendor/jolt/`, con licencia MIT. El gestor carga Jolt al seleccionarlo. Un servidor estático debe servir los módulos JavaScript como JavaScript y los archivos `.wasm` como `application/wasm`. Los archivos oficiales mono y multihilo se incluyen con la misma versión. El juego usa un hilo. La prueba aislada de Chromium con COOP/COEP encontró un error dentro de los workers al invocar el listener de contactos de JavaScript. Esos callbacks son necesarios para los materiales, la tracción y los sensores. No se cambiaron encabezados del sitio para activar un camino que falló la prueba.

La distribución usa recursos relativos del mismo origen. Electron y Tauri pueden servir esos mismos archivos desde su origen de aplicación, siempre que el WebView permita módulos y WASM y los tipos MIME sean correctos. La certificación de una compilación Windows y de WebView2 queda pendiente.

## Verificación

- `node --test tests/*.test.cjs` ejecuta la referencia de Cannon y la lógica del juego con DOM/GPU simulados.
- `node --test tests/physics/equivalence.test.mjs` compara escenas reproducibles en ambos motores.
- `node --import ./tests/physics/preload-jolt.mjs --test tests/robot-wrist-sensor.test.cjs` ejecuta los escenarios de la muñeca en el mundo Jolt.
- `node tests/physics/benchmark.mjs --output=results.json` compara los tiempos de CPU por densidad usando los objetos del juego.
- Las mediciones de RAF y las pruebas de Configuración usan Chromium con WebGL. El perfil de CPU de Node excluye renderizado y presentación de pantalla.

Los resultados por escenario, diferencias numéricas, controles de recuperación y limitaciones están en [compatibilidad](PHYSICS_COMPATIBILITY.md) y [mediciones](PHYSICS_BENCHMARKS.md).

Para reproducir el límite de los workers, ejecutar cada control en un proceso Node independiente. La escena contiene 2.048 esferas solapadas y diez pasos a 60 Hz. El control monohilo recibió 40.000 avisos. El control con dos workers y sin listener completó los diez pasos. Con dos workers y el listener JavaScript, Chromium aislado emitió un error desde el worker y la prueba de Node terminó con rechazo o bloqueo. Se puede limitar este último proceso a 15 segundos con la utilidad `timeout` de Linux.

```sh
node tests/physics/worker-contacts.mjs single
node tests/physics/worker-contacts.mjs threaded-control
timeout 15 node tests/physics/worker-contacts.mjs threaded-contacts
```
