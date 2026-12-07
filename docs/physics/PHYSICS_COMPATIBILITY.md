# Compatibilidad de Jolt Physics con Q-bits

La referencia funcional es Cannon.js 0.6.2 en `1783af0899d517c564abe2c71c908b7172e8c8fb`. El adaptador experimental usa JoltPhysics.js 1.1.2. Las comprobaciones de interfaz se hicieron en Chromium con el juego completo. Las pruebas de mecanismos de la tabla ejecutan JavaScript del juego y el WASM real de Jolt en Node, con un DOM y una GPU simulados.

## Selección y conservación del escenario

En Configuración → Rendimiento → Motor de físicas, elegir una opción edita la configuración pendiente. Guardar inicia la transición y mantiene la interfaz bloqueada hasta validar el escenario. El juego conserva los objetos de inventario, mecanismos y misiones en memoria. El gestor comprueba identidades, orden, masa, tipo de cuerpo, reposo, posición, orientación, velocidades lineales y angulares, restricciones y reloj antes de confirmar la selección. Las consultas geométricas existentes mantienen las mismas formas y reciben los nuevos resultados físicos después de cada paso. La sesión conserva la frecuencia seleccionada de 60, 120 o 240 Hz. El valor predeterminado del juego es 240 Hz.

Se ejecutó el siguiente recorrido contra la aplicación local en escritorio a 1000 × 700 y con pantalla táctil emulada a 852 × 393. Ambos utilizaron Chromium con WebGL por software.

- Se interrumpió la descarga real del WASM. Se mantuvieron Cannon, el escenario y las partidas. Al restablecer la descarga se pudo elegir Jolt en la misma pestaña.
- Desde el menú se efectuaron cinco cambios consecutivos, partiendo de Cannon. En cada cambio conservaron sus valores los dos espacios de guardado y el recuento de seis cuerpos. La recarga abrió el juego con Jolt seleccionado.
- Se abrió el benchmark con tres acopladores, dos drones y dos cintas. La escena lista tenía 14 cuerpos. Se soltaron 12 cubos, se activó el desarme y el motor siguió siendo Jolt. Este recorrido comprueba las acciones de la interfaz. La precisión de la producción industrial se evalúa con las pruebas de entrega.
- Se creó una partida en el banco, se guardó desde la pausa y se cambió de Jolt a Cannon y de vuelta a Jolt. Los espacios de guardado quedaron idénticos byte a byte durante los cambios. Se reanudó y se consultaron F2 y F3. Ambos mostraron Jolt activo. Los recorridos terminaron sin excepciones JavaScript no controladas ni recuperaciones automáticas mientras el juego estaba en marcha.

Una prueba de preferencias simula el rechazo de una escritura por el navegador durante la verificación. El motor anterior, las referencias a los cuerpos y los ajustes pendientes se conservan. Una segunda escritura correcta completa el cambio. Las pruebas de transición no acreditan sesiones de horas, recargas por pérdida de contexto WebGL, hardware móvil físico ni ejecutables de Windows.

## Comportamiento físico

Los resultados numéricos conservan las tolerancias de los casos existentes. Las cantidades de material, propietarios, estados discretos y transiciones de misión se comparan exactamente cuando el caso lo especifica. Para las pruebas nuevas de caída y cinemática, los umbrales y unidades están en el código ejecutable. [Pruebas de equivalencia](../../tests/physics/equivalence.test.mjs)

En el chasis de nueve ejes se detectó un filtro específico del juego. Cannon omite colisiones entre ruedas pertenecientes a la misma oruga. Al replicar esa regla en Jolt y ejecutar la misma escena a 120 Hz, en dos segundos el chasis avanzó 0,4518 m con Cannon y 0,4523 m con Jolt. Las ruedas motrices conservaron alrededor del 99,8 % de su energía en ambos casos. Jolt pasó la prueba original de marcha, inversión y recuperación de la oruga y la del recorrido entre balizas. En el archivo completo de orugas pasaron 21 de 23 pruebas. Quedan diferencias en el avance de las ruedas cuadradas sin oruga y en una medición del giro del chasis de nueve ejes a 120 Hz. Cannon aplica el impulso lateral del patín al chasis con un brazo de palanca específico. El contacto ordinario de Jolt emplea fricción isotrópica.

### Cobertura por sistema

En la columna de resultados, cada fracción identifica los casos aprobados sobre los ejecutados en el archivo indicado. Un archivo de lógica puede incluir pruebas sin pasos físicos, por ejemplo de inventario o validación. La certificación de un mecanismo completo requiere también que pasen las integraciones que lo utilizan.

| Sistema | Resultado con Jolt | Alcance o diferencia observada |
|---|---|---|
| Construcción, selección, arrastre y blueprints | 17/17 en `selection-drag`, 9/9 en `mechanism-blueprint` | Los 10 casos de `grab-speed` pasan tras corregir el pivote nativo y su respuesta al ajuste de velocidad. Se probó el arrastre contra paneles a ×1, ×2 y ×3,5. Pasaron 51/51 casos de agarre, giro, foco e interacción. Al soltar un brazo que presionaba una pared de 12 mm en gravedad cero, el pico posterior fue de 0,0058 m/s a ×1 y de 0,0039 m/s a ×3,5, dentro del límite original de 0,03 m/s. |
| Q-bits, T-bits, enganches, familias y desarme | 14/14 en `disassembly-transaction` | Se comprueban las transferencias de piezas. Un caso de soldadura posterior a la expulsión de la toma sigue fallando. |
| Orugas, chasis y huinchas | 21/23 en `crawler-track` | Se detallan el avance, la energía y los casos pendientes en el apartado anterior. |
| Rotores, servos y ruedas | 6/6 en `rotor-energy-integration`, 21/21 en `servo` | Pasan el consumo y los movimientos incluidos. Se observaron diferencias en rebote mecánico, ruedas cuadradas y el chasis caminante. |
| Drones y hélices | 23/23 en `propeller` | Se ejecutó también la escena con dos drones en Chromium. |
| Brazos, muñeca y pinza | 6/6 en `robot-arm-integration` | Tras corregir las iteraciones nativas del brazo activo, las pruebas originales de recogida diagonal alcanzaron B a 60, 120 y 240 Hz. También pasaron las cuatro comprobaciones de cuadrícula, objetivo y recuperación. El agarre y la inversión desde base, hombro y pinza pasaron a 60, 120 y 240 Hz después de resolver las cadenas manuales con subpasos nativos. El reloj de los mecanismos mantiene la frecuencia elegida. |
| Cintas y acopladores | 10/10 en `conveyor-runtime` | La escena visual permite soltar y desarmar. Las pruebas amplias de acopladores y varias recetas industriales registraron diferencias en el movimiento y entrega de las piezas. |
| Rieles, adaptadores y bandejas de riel | 29/29 en `linear-rail` | Se ejercitan el movimiento, la configuración de carga y las relaciones de montaje de los casos del archivo. |
| Baterías y racks | 11/11 en `external-battery-energy`, 3/3 en `charging-rack`, 1/1 en `power-cable-inspection` | Incluye consumo eléctrico, carga externa, encaje del rack e inspección de cables. |
| Sensores y automatización | 8/8 en `contact-sensors`, 7/7 en `live-mechanism-sensors` | Incluye estados de contacto, láseres, movimiento y peso de cargas en reposo. El funcionamiento completo depende del contacto y de la trayectoria de las piezas en cada instalación. |
| Prensa y aplanadora | 12/12 en `tread-press` | Incluye producción y recuperación de las huinchas. |
| Tuberías y transporte subterráneo | 12/12 en `pneumatic-tubes` | Se ejercitan rutas, materiales en tránsito y restauración. |
| Tomas y escotillas de suministro | 14/15 en `ceiling-feeder` | En una prueba queda invalidada la soldadura de una pieza expulsada. |
| Láseres y cortes | 24/25 en `laser-cutter` | La segunda franja de la instalación transportadora no produjo los doce tetraedros esperados. |
| Vending, granja, repisas, inventario y hotbar | 30/32 en `mineral-farm`, 8/8 en `storage-tablet` | En el primer ensayo fallaron la manipulación de cristales y la producción autónoma de la condensadora. Los dos casos pasaron al repetirlos tras corregir el pivote nativo de agarre y las cintas. Se comprobó la conservación de los espacios de guardado del banco en Chromium. |
| Campaña, economía y producción autónoma | 13/13 en `opening-campaign-integration`, 3/3 en `delivery-hub-intake` | Después de corregir las costuras entre cintas, la planta entregó seis identificadores originales y acreditó 18 créditos en la comparación a 240 Hz. Las reglas de pago siguen dependiendo de la recepción física de los materiales. |
| Audio espacial | 6/6 en `spatial-audio` | Se verificaron estados y mezcla con la salida de audio del arnés. Falta una escucha de dispositivos físicos con Jolt. |
| Guardado y recuperación | 23/23 en `save-games` | Se probó además la persistencia en el navegador con un guardado real en el banco. |
| Controles de escritorio y celular | 11/11 en `touch-placement` y dos recorridos WebGL | Los recorridos comparten el mismo juego, con clics en escritorio y toques en la emulación móvil. |

## Hilos, memoria y plataforma

El juego usa el WASM oficial monohilo. Con el binario oficial multihilo, los controles del runtime funcionaron por separado, pero los callbacks JavaScript de contacto fallaron en los workers en Chromium aislado. Estos callbacks determinan filtros, materiales y eventos usados por los mecanismos. El juego mantiene la versión de un hilo y contabiliza un hilo en F2/F3. La distribución incluye ambos binarios y su licencia. El funcionamiento en Electron y Tauri queda pendiente de una prueba representativa en Windows.

El indicador de memoria WASM corresponde a la capacidad del montón lineal de Emscripten. El de JavaScript aparece solo cuando el navegador expone esa medición. Cinco cambios consecutivos y una recarga acreditan el ciclo de uso ensayado. La ausencia de fugas a largo plazo requiere mediciones prolongadas. [Mediciones de rendimiento](PHYSICS_BENCHMARKS.md)

## Reproducción de las pruebas de interfaz

```sh
QBITS_CHROMIUM=/ruta/a/chromium node tests/physics/settings-browser.cjs
QBITS_TOUCH=1 QBITS_CHROMIUM=/ruta/a/chromium node tests/physics/settings-browser.cjs
node --test tests/preferences.test.cjs tests/diagnostics.test.cjs tests/boot.test.cjs
node --import ./tests/physics/preload-jolt.mjs --test tests/crawler-track.test.cjs
```

El recorrido local de Chromium requiere Playwright. La variable `QBITS_GAME_URL` permite ejecutar el mismo recorrido sobre la URL de un despliegue que contenga esta versión. El contexto de navegador es temporal.
