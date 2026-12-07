# Descarte fuera de cámara en Q-bits

El juego usa descarte por campo de visión (frustum culling) de forma permanente. Antes de preparar la geometría, comprueba si el volumen de cada conjunto puede intersectar la vista del jugador. Las sombras y los indicadores de selección tienen sus propias comprobaciones. La física, los motores, la energía, los sensores, las rutas y la producción continúan fuera de pantalla.

## Qué se descarta y cómo

- Una esfera por conjunto físico evita recorrer sus piezas, construir paquetes de batería, preparar mallas o generar contornos cuando todo el conjunto está fuera. No se subdividen los cuerpos ni sus lotes existentes.
- El radio incluye los colliders existentes, un margen para gestos visuales y el volumen barrido por las palas de hélices. Se reutiliza entre fotogramas; las transformaciones y radios físicos se consultan en cada vista.
- Las sombras tienen un volumen independiente. La sombra definida se proyecta con el desplazamiento real del juego; la suave incluye la extensión máxima del quad. Un objeto oculto puede conservar una sombra visible. Con sombras apagadas no se generan sus poses.
- Cajas, mallas estáticas con radio conocido, contornos, cables y miniaturas de repisas tienen pruebas conservadoras. Una geometría desconocida permanece visible. No se descarta por el centro del objeto.
- Los indicadores de selección se conservan por separado: su flecha puede verse aunque el cuerpo quede fuera de cámara. Se mantiene el orden de dibujo.
- Los planos coinciden con el shader: near 0,04 m, far 60 m, yaw/pitch, focal y relación de aspecto actuales. El margen del volumen protege los bordes. Las seis pruebas por esfera no crean arrays ni vectores nuevos.
- El estado de descarte vive únicamente durante `renderScene` y se limpia en `finally`. La vista previa de Configuración conserva su propia cámara. Los cuerpos no se eliminan/recrean al girar.

## Verificación del 7 de diciembre de 2026

Se renderizaron siete vistas con y sin descarte en GLES a 800 × 600. En cada par coincidieron todos los píxeles. En la escena de prueba con sombras, las llamadas de dibujo pasaron de 97 a 55. Las dos variantes se ejecutan desde el arnés de pruebas con `python3 tests/validate-culling-gles.py`.

## Medición histórica

La auditoría de noviembre de 2026 utilizó una vista de observador y una comparación A/B sobre una escena congelada. Los resultados siguientes pertenecen a esa versión. Para reproducir la microprueba de envío, ejecuta `node tests/benchmark-culling.cjs`.

## Resultado de la microprueba de envío

Con sombras suaves, 2000 piezas independientes y el 90 % colocado detrás del jugador:

| Medida | Culling OFF | Culling ON |
| --- | ---: | ---: |
| Llamadas de dibujo | 4201 | 601 |
| Triángulos enviados | 32812 | 7612 |
| CPU JavaScript de render, mediana (GL simulado) | 20,139 ms | 11,218 ms |

Son **85,7 % menos llamadas** y **76,8 % menos triángulos** en ese escenario. La reducción del 44,3 % en tiempo JavaScript pertenece sólo al entorno de prueba sin GPU real. Con las 2000 piezas delante, las llamadas se mantienen en 6001 y el tiempo de esta corrida pasa de 73,453 a 78,530 ms: el descarte tiene costo cuando no puede omitir nada. No se promete un porcentaje de FPS ni una mejora uniforme.

La revisión eliminó una comprobación redundante de cada línea de contorno que aumentaba ese costo. Los conjuntos se comprueban antes de construir sus contornos; los cables conservan su comprobación propia. Los hashes del informe corresponden al código medido y no cambiaron durante la corrida.

## Base técnica consultada

- [MDN: WebGL model/view/projection, clip space y viewing frustum](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_model_view_projection).
- [Khronos: EXT_disjoint_timer_query para WebGL 1](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query/).

Se decidió empezar por frustum culling, sin consultas de oclusión ni reducción de frecuencia de la física. La próxima decisión debe basarse en los tiempos de una partida real: si domina simulación, habrá que perfilar ese trabajo por separado.
