# Bloque 0 · Three.js y Rapier para Q-bits

**Se recomienda mantener Cannon en el juego.** En Chromium la pila de 400 cubos queda por debajo de la aceleración exigida. [Resultados de las cuatro escenas y control de sueño](RESULTADOS.md).

Prueba estática e independiente del juego, sobre `0585f9159788032cc8e079b34ea300ad73ff013a`. Abre la página, elige una escena y cambia entre 60 y 240 Hz. **Medir 60 cuadros** reinicia la escena, calienta 240 cuadros y ejecuta una repetición. La página usa módulos ES locales, Three.js r187, WebGL2 con `InstancedMesh` y Rapier 3D 0.21.0 con WASM embebido. [Versiones y licencias](vendor/README.md).

Desde la raíz del repositorio se puede servir directamente.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

[Abrir la prueba local](http://127.0.0.1:8000/spike/).

## Carga física y decisión

| Escena | Piezas | Cuerpos dinámicos | Bisagras | Origen |
| --- | ---: | ---: | ---: | --- |
| Reposo | 2.000 | 2.000 | 0 | Cuadrícula `independent` del banco, cada cubo dormido |
| Rotores | 500 | 129 | 64 | `many-mechanisms` activo, 128 enganches dinámicos y un cuerpo de lastre soldado con las 372 piezas restantes |
| Pila | 400 | 400 | 0 | 10 × 10 columnas y cuatro alturas, cubos de 9 cm liberados desde 0,24 a 0,66 m |
| Chasis | 38 | 5 | 4 | `wheeledCar` del juego, cuatro ruedas articuladas que impulsan el chasis por contacto |

Cada escena suma el piso y cinco límites fijos de la sala. La pila complementa las escenas identificables en los dos archivos de referencia. La separación horizontal es de 9,1 cm, con 3 mm de desfase entre capas alternas. Durante el ensayo se repite la suelta cada 60 cuadros, también en el calentamiento. Así el intervalo medido incluye caída, impacto y apilado. El rearme queda fuera del cronómetro en ambos motores.

Las cargas decisivas son **64 rotores activos y la pila de 400**, las dos más costosas de la referencia a 60 Hz. Para cada una, el factor es la CPU de física de Cannon dividida por la de Rapier. El informe evalúa el umbral de 2× por frecuencia y entorno. La escena dormida sirve de control y el chasis comprueba tracción.

El exportador obtiene del juego masas, inercias, poses y ejes locales de ambos extremos de cada bisagra, colliders compuestos, sólidos convexos y posiciones locales de las piezas visibles. Las coordenadas exportadas se redondean a 12 decimales. El oráculo Cannon ejecuta el mundo original con sus parches de geometría, SAP, matrices de colisión y fase estrecha, además de sus restricciones y calibración. Los dos reciben la misma rampa de 16 rad/s², rpm, torque, gravedad, fricción y restitución. Se usan los solvers de cada motor con sus configuraciones documentadas en el informe.

Cada motor ejecuta el paso del mundo y el control inmediato del motor. El cronómetro excluye campaña, economía, HUD, persistencia y demás sistemas de juego. Los 7,9/18,9, 9,4/39,9 y 17,7/30,5 ms del enunciado corresponden a cuadros de la aplicación y sirven como contexto. El cociente de rendimiento utiliza los ensayos emparejados de este spike.

## Qué se mide

- Se ejecutan 240 cuadros de calentamiento y 60 medidos, tres repeticiones con mundos nuevos. En cada escena y frecuencia el orden es Cannon/Rapier, Rapier/Cannon y Cannon/Rapier. Un cuadro avanza exactamente 1/60 s de simulación mediante uno o cuatro subpasos. La cifra de cada tabla es la mediana de las tres medias por corrida.
- Node mide CPU de proceso con `process.cpuUsage` alrededor de cada cuadro físico. Registra además tiempo transcurrido y estados inicial y final.
- Chromium mide CPU del hilo principal mediante los relojes de hilo `tts` de la traza CDP, delimitados por marcas de física y render. El render incluye obtener las poses, actualizar las matrices y enviar el dibujo. El mismo renderer y cámara atienden ambos motores. Los tiempos síncronos de pared quedan en columnas separadas del JSON.
- El intervalo de cuadro proviene de dos callbacks consecutivos de `requestAnimationFrame`, incluido el posterior al último cuadro. La consulta WebGL asíncrona mide el dibujo en el dispositivo gráfico. Se contabilizan muestras no disponibles o invalidadas por `GPU_DISJOINT_EXT`. El tiempo de GPU y el de CPU pueden solaparse. [Especificación de la extensión WebGL](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/).
- Los datos de cada corrida incluyen las muestras individuales, contador de subpasos, cantidad de cuerpos dormidos, ejes con giro relativo y desplazamiento del primer cuerpo. El verificador comprueba inventario, intervalos de actividad y tamaño de las muestras antes de calcular los cocientes.

El ensayo automatizado abre un proceso de Chromium limpio por corrida con lienzo visible de 640 × 360 y escala 1. La página interactiva usa 960 × 540. El control adicional `--awake-pile` impide el sueño únicamente en los 400 cubos de la pila, en ambos motores, y repite la misma secuencia. Permite distinguir el coste del solver de la diferencia en el tiempo de entrada en reposo.

## Capacidades de Rapier en JavaScript

| Requisito | Vía en 0.21.0 | Qué comprueba la prueba |
| --- | --- | --- |
| Bisagra motorizada con torque máximo | Directa. `revoluteWithAxes`, `configureMotorVelocity` y `setMotorMaxForce` | Con inercia conocida, cada paso respeta τ × Δt y el motor invierte el giro a 60 y 240 Hz |
| Freno pasivo | Adaptación. Al apagar se captura la orientación relativa y se sustituye la bisagra por una unión fija. Al soltar el freno se reconstruye la bisagra | Conserva la postura bajo carga, mantiene una sola restricción, permite trasladar ambos cuerpos y realiza tres ciclos. El freno usa la unión entre cuerpos y consume cero comandos de motor |
| Bloqueo rígido | Directa. `JointData.fixed` con marcos locales | Conserva distancia y orientación de dos piezas bajo carga |
| Agarre con ancla cinemática | Directa por composición. Cuerpo `kinematicPositionBased`, objetivo con `setNextKinematicTranslation` y unión temporal | Sigue la mano, conserva el montaje y cae al soltarlo |
| Rayos | Directa. `castRay` | Devuelve identidad y distancia del impacto más cercano, y detecta un rayo libre |
| Solapamiento | Directa. `intersectionsWithShape` | Encuentra el cuerpo dentro de una caja y distingue el espacio vacío |
| Piso con fricción regulable | Directa. `ColliderDesc.setFriction` | La misma carga se desliza distancias diferentes al cambiar el material del piso |
| Sueño individual | Directa. `sleep`, `isSleeping`, `wakeUp` e impulso con despertar | Dos piezas se duermen naturalmente y un impulso despierta solo la afectada |
| Cinta con velocidad de superficie | Adaptación. En esta distribución JS la velocidad tangencial del contacto es de lectura. Sobre una banda con collider propio, el adaptador lee normales, puntos e impulso normal, y aplica impulsos tangenciales acotados por la tracción | Arranca con una carga dormida, transporta, invierte y se detiene. Un objeto fuera de la banda y uno apoyado contra su costado quedan libres de transporte |

La banda usa los contactos del paso anterior. Aplica reacción a la base si es dinámica y devuelve su fricción al detenerse. Una futura integración debe comprobar tramos enlazados, esquinas, cargas compuestas, pinzas y sensores con las pruebas del banco. El freno devuelve una bisagra nueva bajo el mismo identificador del adaptador. El estado de energía y la identidad persistente seguirían perteneciendo a los modelos del juego. [Articulaciones de Rapier](https://rapier.rs/docs/user_guides/javascript/joints/) · [Consultas de escena](https://rapier.rs/docs/user_guides/javascript/scene_queries/).

## Reproducir

La página y Node usan los archivos vendorizados. El ensayo de navegador requiere Chromium y Playwright Core. Los resultados archivados identifican el navegador, backend de WebGL y CPU utilizados. Las rutas siguientes corresponden a una instalación de Playwright Core fuera del proyecto.

```sh
node spike/tools/export-scenes.cjs --check
node --test spike/capabilities.test.mjs
mkdir -p /tmp/qbits-muestras
node spike/tools/node-bench.mjs /tmp/qbits-muestras/node.json

npm install --prefix /tmp/qbits-browser playwright-core@1.65.1
QBITS_PLAYWRIGHT=/tmp/qbits-browser/node_modules/playwright-core \
QBITS_CHROMIUM=/usr/bin/chromium \
node spike/tools/chromium-bench.mjs /tmp/qbits-muestras/chromium.json
node spike/tools/summarize.mjs /tmp/qbits-muestras
```

Para incluir el control de actividad, repite los dos comandos de medición con `--awake-pile` y escribe `node-awake.json` y `chromium-awake.json` en la misma carpeta. Vuelve a ejecutar el resumen.

Chromium guarda cada corrida completa en un archivo `.partial`. Si la ejecución se interrumpe, añade `--resume` al mismo comando con el mismo código y entorno para continuar en el siguiente par o repetición. El verificador comprueba el orden y la cantidad de cuadros.

`QBITS_SWIFTSHADER=1` selecciona render por software de forma explícita. En un equipo con GPU se puede usar el controlador normal y consultar `meta.renderer` para identificarlo. El servidor de prueba escucha en loopback. Sus ganchos se insertan únicamente en la respuesta de medición de Cannon.

Los modelos UMD, guardado, campaña y reglas del producto se verifican con `node --test tests/*.test.cjs`. La verificación de shaders existente se ejecuta con `python3 tests/validate-focus-gles.py`.
