# Seis acopladores en una sala de 2.000 piezas

Se reprodujo el caso de la captura con seis acopladores del catálogo de 254 piezas cada uno y otros 476 cubos independientes. Con las seis máquinas elevadas 42 cm, la prueba aplica seis sacudidas de Shift en un mismo turno. En el desarme inmediato se crean 1.524 cuerpos sueltos. La carga persiste después de terminar el gesto.

## Desarme inmediato

Medianas de tres ejecuciones independientes por frecuencia y revisión. Cada fotograma simula 1/60 s con Cannon real. «CPU» es el tiempo de CPU de proceso Node por fotograma completo del juego. «p95» es tiempo transcurrido dentro del fotograma. El banco Node usa DOM y WebGL simulados, sin instancias ni sombras. Cada ventana contiene 72 fotogramas y ejecuta todos los subpasos. Las huellas de posiciones, rotaciones, velocidades, sueño y materia coinciden entre las revisiones a cada frecuencia.

| Física | Fase | CPU anterior | CPU nueva | Reducción | p95 anterior → nuevo |
|---|---|---:|---:|---:|---:|
| 60 Hz | Seis máquinas armadas | 16,34 ms | 7,46 ms | 54 % | 41,48 → 14,68 ms |
| 60 Hz | Caída y primeros impactos | 137,69 ms | 79,35 ms | 42 % | 230,72 → 125,03 ms |
| 60 Hz | 2.000 piezas en reposo | 14,98 ms | 6,49 ms | 57 % | 27,22 → 12,26 ms |
| 240 Hz | Seis máquinas armadas | 20,34 ms | 13,90 ms | 32 % | 34,61 → 27,85 ms |
| 240 Hz | Caída y primeros impactos | 370,55 ms | 189,19 ms | 49 % | 643,60 → 289,81 ms |
| 240 Hz | 2.000 piezas en reposo | 19,66 ms | 7,20 ms | 63 % | 29,13 → 10,85 ms |

Los seis gestos completos a 60 Hz bajaron de 257 a 201 ms de reloj y de 250 a 188 ms de CPU en los manejadores de entrada. A 240 Hz pasaron de 240 a 114 ms de reloj y de 230 a 103 ms de CPU. Las frecuencias comparten el mismo código síncrono de desarme. La dispersión incluye compilación de JavaScript, asignaciones y recolección de memoria. Al repetir la referencia al final en el mismo núcleo, el cociente de reposo fue 1,98× a 60 Hz y 2,97× a 240 Hz. En caída, las dos revisiones superaron los 16,67 ms en los 72 fotogramas de ambas frecuencias. [Muestras de CPU, perfiles y control del orden de ejecución](cpu.json).

El reposo de la tabla se mide colocando las piezas separadas, apoyadas y dormidas. En un segundo ensayo se dejaron caer y apilar las piezas en sus posiciones naturales durante ocho segundos simulados a 60 Hz. Ambas revisiones acabaron con 1.089 cuerpos despiertos y 4.373 puntos de contacto. En el último medio segundo, la media bajó de 120,58 a 71,35 ms de CPU por fotograma. Ninguna consiguió 30 fotogramas consecutivos dentro del presupuesto durante la observación. [Recuperación en intervalos de medio segundo](asentamiento.json).

## Tres cambios en el juego

1. **Desmontaje.** Se identifican las articulaciones antes de retirarlas. Se retiran anclajes y controladores en lote y se reutilizan las formas físicas individuales. Las cajas nuevas parten de la geometría del cubo unidad y mantienen independientes sus datos mutables. La selección, las adaptaciones, la masa y la identidad original siguen disponibles al soltar. Se comprueban la recarga intermedia y la continuidad del acoplador vecino.
2. **Física.** El barrido de Cannon descarta los cuerpos que ya están fuera del intervalo de colisión. La prueba de separación evita repetir una arista con signo opuesto. Para lotes grandes de contactos y fricción, el solver prepara una vez los productos de inercia. Conserva el orden de ecuaciones, la tolerancia y las iteraciones. Las ecuaciones personalizadas siguen usando el solver original. Los cuerpos dormidos reutilizan los cálculos de amortiguamiento y sus relojes de ánimo y energía siguen avanzando. La frecuencia física del jugador se conserva.
3. **Dibujo.** Las cajas compatibles comparten llamadas WebGL para sólidos y contornos. Las piezas individuales dormidas pueden reutilizar su geometría visible por grupos de 32. Despertar, mover, seleccionar, cambiar el ánimo o retirar una pieza invalida el dibujo correspondiente. Se construyen como máximo dos grupos por fotograma. La proyección de las etiquetas lee el tamaño de la pantalla una vez por recorrido.

## Por etapas en el banco

En **Configuración → Juego → Desarme de conjuntos → Por etapas**, el jugador puede sacudir los seis montajes consecutivamente. Sus piezas viajan por turnos a lugares libres del suelo. Se revalida el destino antes de crear un cuerpo. Todas las solicitudes comparten un máximo de 16 piezas en vuelo y cuatro entregas por fotograma. Las piezas en cola siguen contando contra el límite y se guardan con su identidad y energía.

| Física | Tiempo simulado hasta entregar la última pieza | CPU media por fotograma | p95 | p99 | Sobre 16,67 ms | Máximo de cuerpos despiertos |
|---|---:|---:|---:|---:|---:|---:|
| 60 Hz | 35,37 s | 9,16 ms | 16,82 ms | 32,40 ms | 110 de 2.122 | 41 |
| 240 Hz | 35,90 s | 12,70 ms | 21,76 ms | 40,86 ms | 460 de 2.154 | 36 |

Ambos recorridos terminan con 2.000 piezas físicas independientes y el mismo inventario final. La primera entrega y la última se miden por separado. La liberación gradual cambia la trayectoria y el tiempo de entrega respecto de la caída libre. [Cola completa, gestos, picos y entregas](etapas.json).

## Comprobación en navegador y siguiente paso

Chromium ejecutó el bucle real de animación con F2 y F3 abiertos a 960 × 540, sombras suaves y WebGL sobre SwiftShader. La entrega de fotogramas también depende de las esperas del navegador y del renderizador. El último recorrido inmediato entregó 0,19 callbacks de animación por segundo en caída y 1,83 en reposo, con alta dispersión entre ejecuciones. En el recorrido por etapas se observaron 1,69 callbacks/s, un p95 de 104,3 ms dentro del bucle y 34 aterrizajes en los primeros 30 callbacks. El planificador llegó a descartar tiempo de simulación en ambos modos. [Cadencia RAF, hilo principal, intervalos, modo y revisión en cada corrida](navegador.json).

El objetivo de 60 FPS para la caída inmediata requiere pasar de unos 79 a 16,67 ms por fotograma a 60 Hz físicos. Eso supone reducir el coste restante en alrededor del 79 %, incluso antes de reservar margen para la GPU. Los candidatos prioritarios son las islas independientes de contactos y el sueño de pilas con registro de sus soportes. Antes de permitir que se duerma una pila completa hay que demostrar que agarrar o retirar el cubo inferior despierta las cargas de arriba y que una cinta o una hélice puede volver a moverlas. En el perfil del candidato a 60 Hz, la generación de contactos consume 30,86 ms y el solver 28,41 ms por fotograma durante la caída. La siguiente validación en una GPU física debe registrar p95 y p99 de entrega, tiempo de simulación descartado y tiempo de GPU con la misma escena, resolución y ajustes. **Num8** abre las estadísticas mientras se juega.

En una escena mixta de 160 piezas se compararon 96 pares de fotogramas en Chromium, con WebGL 1 con y sin instancias y con WebGL 2. Coincidieron los píxeles y los triángulos en los ocho estados probados. En reposo, el estilo limpio bajó de 304 llamadas de dibujo a 34 con instancias y a 70 sin ellas. Para comparar el estilo PSX se corrigió primero un error previo de realimentación de textura en la referencia. Dos ensayos adicionales de CPU, con los archivos de la versión integrada a 60 y 240 Hz, reprodujeron las huellas físicas y de materia de la referencia. [Comparación de píxeles](pixeles.json) · [Ensayos de CPU](cpu.json).

## Reproducción

Desde la raíz, usar Node y una copia de la referencia `b1ba14f06e07ec65e8688d0ee15b745f5ef202cc`. Para comparar CPU, ejecutar cada revisión en un proceso nuevo sobre el mismo núcleo y repetir tres veces. El parámetro `--root` selecciona los archivos reales de la otra revisión.

```sh
git worktree add --detach ../qbits-base b1ba14f
node tests/benchmark-assembler-stress.cjs --root=../qbits-base --hz=60 --samples=72
node tests/benchmark-assembler-stress.cjs --hz=60 --samples=72
node tests/benchmark-assembler-settling.cjs --seconds=8
node tests/benchmark-staged-assembler.cjs --hz=60
```

Para repetir el ensayo de navegador, instalar Playwright en el entorno de pruebas e indicar el ejecutable de Chromium. Repetir a 240 Hz para comprobar la configuración física inicial del juego.

```sh
QBITS_CHROMIUM=/ruta/a/chromium node tests/benchmark-assembler-browser.cjs --hz=60 --frames=18 --output=instantaneo.json
QBITS_CHROMIUM=/ruta/a/chromium node tests/benchmark-assembler-browser.cjs --mode=staged --hz=60 --frames=30 --output=etapas-navegador.json
```
