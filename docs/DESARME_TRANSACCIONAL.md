# Desarme transaccional y traslado de mecanismos

La prueba principal desmonta los mismos seis acopladores en una sala de 2.000 piezas. Antes y después del cambio terminan 1.524 piezas en 18 familias de los mismos tipos y quedan 476 piezas en el suelo. La reducción de CPU de la operación fue del **84,61 %**. [Datos de cada repetición](mediciones/desarme-20261130/resultados.json).

## CPU de la transferencia

Node v24.22.3, AMD EPYC 9V74 80-Core Processor, Cannon real y DOM/WebGL simulados. Tres escenas nuevas por destino. La CPU suma tiempo de usuario y sistema del proceso desde la admisión hasta el commit. La prueba comprueba las identidades, formas, masas, nombres y carga antes y después. La preparación de la escena queda fuera de la medición.

| Destino | Cuerpos de contenedor | CPU mediana de la operación | Mayor llamada de preparación | CPU mediana pasando por frame() | Mayor frame() observado |
| --- | ---: | ---: | ---: | ---: | ---: |
| Familias en main antes del cambio | 18 | 226,00 ms | 21,92 ms | 503,12 ms | 155,24 ms |
| Familias por tipo | 18 | 34,78 ms | 8,04 ms | 133,92 ms | 26,04 ms |
| Un contenedor mixto | 1 | 34,78 ms | 10,13 ms | 112,17 ms | 62,88 ms |
| Seis mecanismos completos | 6 | 122,29 ms | 30,57 ms | 195,97 ms | 25,53 ms |

Las dos últimas columnas corresponden a ejecuciones independientes que llaman a la función completa del juego a intervalos simulados de 1/60 s hasta completar la transferencia e incluyen los tres primeros cuadros posteriores. Esas ventanas duran tantos cuadros como requiera cada versión. El contenedor mixto y el de mecanismo completo tienen resultados absolutos porque son destinos nuevos.

## Fotogramas en Chromium

Chromium 143.0.7499.42, WebGL con SwiftShader, resolución de 640 × 360, física a 60 Hz, sombras suaves y emociones activas. Tres pasadas por versión intercaladas en el mismo equipo. Cada ventana contiene 60 llamadas reales de animación consecutivas con F2 y F3 abiertos. El p95 es la mediana de los tres percentiles. El máximo recoge el peor cuadro de las tres pasadas.

| Medida | Antes | Después |
| --- | ---: | ---: |
| Mayor frame() que comenzó preparando inventario | 37,50 ms | 27,40 ms |
| p95 de ejecución de frame() | 31,30 ms | 21,50 ms |
| Máximo de ejecución de frame() | 160,90 ms | 57,60 ms |
| p95 entre llamadas RAF | 700,00 ms | 316,70 ms |
| Mayor intervalo RAF | 1166,60 ms | 1250,00 ms |
| CPU del hilo principal por cuadro | 25,37 ms | 15,49 ms |

El intervalo RAF máximo subió de 1.166,60 a 1.250,00 ms. En las seis pasadas, tanto el cuadro más costoso como el intervalo más largo comenzaron después de terminar la transacción. Los intervalos RAF incluyen la espera del navegador y del renderizador por software. El número de pasos físicos por ventana se registra en el JSON. El presupuesto de 16,67 ms para 60 FPS se superó en esta máquina. Las mediciones táctiles corresponden a un navegador con pantalla móvil emulada.

## Propiedad y guardado

1. La preparación toma la topología y los estados de los controladores. El jugador puede cancelar mientras el montaje conserva sus cuerpos. Los módulos reconocidos mantienen sus extremos y los paquetes de baterías conservan sus celdas. El modo completo mantiene la geometría relativa, las uniones y la configuración del montaje entero.
2. Antes del commit se comprueban identidades, cantidad de piezas, compatibilidad de los datos y destino. Un cambio de topología cancela la transferencia. Las retiradas conservan el inventario hasta haber reconstruido los cuerpos y los controladores.
3. El commit retira los cuerpos y las articulaciones afectados, compacta los índices físicos y actualiza la selección una vez. Cada contenedor usa un cuerpo físico. El guardado distingue los contenedores especiales mediante el campo opcional `container`. Las familias anteriores conservan su límite de 100 piezas.
4. La guía comprueba otra vez el destino al confirmar. Los hologramas grandes reutilizan mallas por lote. Las identidades de materiales permiten volver a enlazar sensores, conjuntos y cables cuando sus extremos están disponibles.

## Verificación y reproducción

La suite local terminó con 1938 pruebas aprobadas, 0 fallidas y 6 TODO heredados de estabilidad física a 60/120 Hz. La prueba EGL valida los shaders. La prueba táctil recorre el benchmark y comprueba ambos contenedores mediante botones reales del navegador.

Desde la revisión de la implementación, con el checkout de referencia al lado:

```sh
git worktree add --detach ../qbits-base 2dc35b82e17896f5ec038789716b51c485b2029a
node tests/benchmark-disassembly-transaction.cjs ../qbits-base
node tests/benchmark-disassembly-transaction.cjs . families
node tests/benchmark-disassembly-transaction.cjs . pieces
node tests/benchmark-disassembly-transaction.cjs . mechanism
node --test tests/*.test.cjs
python3 tests/validate-focus-gles.py
```

Para el navegador, usar `tests/benchmark-assembler-browser.cjs --mode=families --hz=60 --width=640 --height=360 --frames=60` cambiando `--root` entre ambos checkouts. El ejecutor admite `QBITS_PLAYWRIGHT`, `QBITS_CHROMIUM` y `QBITS_SOFTWARE_GL=1`. Para el recorrido móvil se ejecuta `tests/benchmark-mobile-smoke.cjs`.
