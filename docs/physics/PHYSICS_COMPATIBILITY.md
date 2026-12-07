# Compatibilidad de Jolt Physics con Q-bits

La referencia funcional es Cannon.js 0.6.2 en `1783af0899d517c564abe2c71c908b7172e8c8fb`. El adaptador experimental usa JoltPhysics.js 1.1.2. Las comprobaciones de interfaz se hicieron en Chromium con el juego completo. Las pruebas de mecanismos de la tabla ejecutan JavaScript del juego y el WASM real de Jolt en Node, con un DOM y una GPU simulados.

## Corrección de la integración

El contrato C conserva la misma secuencia de inventario y entrega. La bandeja industrial con rampa dispone de cinco bordes pasivos que acompañan su movimiento. El dibujo y las formas físicas comparten dimensiones, y las partidas con la propiedad `intake` reconstruyen la bandeja automáticamente. En la planta, la prueba del riel exige que la pinza tome las tres piezas que atravesaron la tubería y que los seis identificadores originales lleguen a la cinta final. Los recibos dejan el saldo sucesivamente en 2, 4 y 18. [Prueba del HUB](../../tests/delivery-hub-intake.test.cjs) · [Recorrido de la planta](../../tests/factory-plant.test.cjs).

En Chromium, el error de la muñeca con Jolt fue de 0,01614 rad al pedir un giro de 3,12667 rad entre muchos contactos. En la prueba junto al panel de 12 mm, la penetración máxima fue de 0,502 mm a velocidad ×3,5 durante 480 pasos. En las pruebas de reposo, el miembro superior de la bisagra avanzó 15,9 mm al recibir un golpe y ambas capas de carga avanzaron 45,8 mm al arrancar la cinta.

En la línea de empaquetado, en 1,2 s el paquete avanzó 0,304679 m con Jolt y 0,304093 m con Cannon. El valor máximo de fuerza fue de 2,222222 N con ambos. La prueba utiliza los coeficientes reales entregados al solucionador de Jolt y las ecuaciones de fricción que recibe el de Cannon. [Pruebas de empaquetado](../../tests/production-friction.test.cjs).

### Planta autónoma desde el menú

Con Cannon en la versión previa `1783af0`, el brazo del riel cedía lo suficiente a 60 y 120 Hz para que su pinza perdiera la pieza. Esa instalación se había ajustado a 240 Hz. Las cuatro bisagras pasivas del brazo ahora conservan su tiempo de corrección al cambiar la frecuencia. La rigidez, la capacidad, los límites de los motores y la geometría de la pinza conservan sus valores.

Durante la integración inicial se repitió el recorrido eligiendo 60, 120 y 240 Hz en preferencias y dejando actuar al programador normal del juego. En las seis combinaciones de motor y frecuencia, el tubo y el riel transportaron los identificadores 358, 360 y 362, y el acoplador los unió a 357, 359 y 361. La cinta final transportó los seis, el HUB asentó los pagos y el saldo pasó por 2, 4 y 18. La batería nueva acabó entre el 99,19 % y el 99,21 %. El ensayo conserva además su variante histórica con las preferencias predeterminadas y pasos directos de 1/60 s. [Recorridos de la planta](../../tests/factory-plant.test.cjs).

## Selección y conservación del escenario

En Configuración → Rendimiento → Motor de físicas, elegir una opción edita la configuración pendiente. Guardar inicia la transición y mantiene la interfaz bloqueada hasta validar el escenario. El juego conserva los objetos de inventario, mecanismos y misiones en memoria. El gestor comprueba identidades, orden, masa, tipo de cuerpo, reposo, posición, orientación, velocidades lineales y angulares, restricciones y reloj antes de confirmar la selección. Las consultas geométricas existentes mantienen las mismas formas y reciben los nuevos resultados físicos después de cada paso. Ambos motores avanzan en pasos fijos de 1/60 s. El límite visual de 30 o 60 FPS se conserva al cambiar de motor.

Se ejecutó el siguiente recorrido contra la aplicación local en escritorio a 1000 × 700 y con pantalla táctil emulada a 852 × 393. Ambos utilizaron Chromium con WebGL por software.

- Se interrumpió la descarga real del WASM. Se mantuvieron Cannon, el escenario y las partidas. Al restablecer la descarga se pudo elegir Jolt en la misma pestaña.
- Desde el menú se efectuaron cinco cambios consecutivos, partiendo de Cannon. En cada cambio conservaron sus valores los dos espacios de guardado y el recuento de seis cuerpos. La recarga abrió el juego con Jolt seleccionado.
- Se abrió el benchmark con tres acopladores, dos drones y dos cintas. La escena lista tenía 14 cuerpos. Se soltaron 12 cubos, se activó el desarme y el motor siguió siendo Jolt. Este recorrido comprueba las acciones de la interfaz. La precisión de la producción industrial se evalúa con las pruebas de entrega.
- Se creó una partida en el banco, se guardó desde la pausa y se cambió de Jolt a Cannon y de vuelta a Jolt. Los espacios de guardado quedaron idénticos byte a byte durante los cambios. Se reanudó y se consultaron F2 y F3. Ambos mostraron Jolt activo. Los recorridos terminaron sin excepciones JavaScript no controladas ni recuperaciones automáticas mientras el juego estaba en marcha.

Una prueba de preferencias simula el rechazo de una escritura por el navegador durante la verificación. El motor anterior, las referencias a los cuerpos y los ajustes pendientes se conservan. Una segunda escritura correcta completa el cambio. La suite de recuperación inyecta errores en un controlador de cuerpo, en un aviso de colisión y en la política de material que Jolt llama desde WASM. Comprueba que el reloj avance una vez, que las fuerzas ya consumidas se limpien y que cada controlador reciba una sola notificación. Después del error de material se volvió a cargar Jolt y se creó otro contacto válido. Un proceso independiente con límite de diez segundos verifica que se liberen los bloqueos nativos. Las pruebas de transición no acreditan sesiones de horas, recargas por pérdida de contexto WebGL, hardware móvil físico ni ejecutables de Windows.

## Mediciones del primer candidato (524bf80)

Los resultados numéricos conservan las tolerancias de los casos existentes. Las cantidades de material, propietarios, estados discretos y transiciones de misión se comparan exactamente cuando el caso lo especifica. Para las pruebas nuevas de caída y cinemática, los umbrales y unidades están en el código ejecutable. [Pruebas de equivalencia](../../tests/physics/equivalence.test.mjs)

En el chasis de nueve ejes se detectó un filtro específico del juego. Cannon omite colisiones entre ruedas pertenecientes a la misma oruga. Al replicar esa regla en Jolt y ejecutar la misma escena a 120 Hz, en dos segundos el chasis avanzó 0,4518 m con Cannon y 0,4523 m con Jolt. Las ruedas motrices conservaron alrededor del 99,8 % de su energía en ambos casos. Jolt pasó la prueba original de marcha, inversión y recuperación de la oruga y la del recorrido entre balizas. El candidato pasó las 23 pruebas de orugas, incluidas las dos direcciones de giro del chasis de nueve ejes a 120 Hz. Para las dos ruedas cuadradas sin oruga, el límite histórico admite menos de 200 mm de avance. En la prueba de tres segundos Cannon registró −0,58 mm y Jolt 144,85 mm. [Comparación de las ruedas](measurements/wheel-ab.json.gz)

En reposo, cada eslabón del brazo pasivo alcanza velocidad cero a 60, 120 y 240 Hz. Dos brazos apagados que se tocan al soltarlos cumplen el límite de deriva de 0,5 mm en un segundo. Al cortar la batería de un eje cargado con cuatro o doce cubos se conserva el pivote con una separación inferior a 1 µm. Siguen abiertas dos diferencias a 120 Hz. Tras una caída de 0,5 m sobre un plano situado a 1 m, la cota inferior fue 0,99952 m al cabo de dos segundos y ambos cuerpos seguían despiertos. En otra prueba, un cubo que llegaba de lado a 2 m/s despertó un mecanismo en reposo. Su eslabón superior se desplazó 2,26 mm con Jolt y 68,67 mm con Cannon en medio segundo. El umbral de la prueba es 3 mm. [Contacto con el plano](../../tests/mechanical-floor-impact.test.cjs) · [Reposo y activación](../../tests/mechanical-rest.test.cjs) · [Corte de batería](../../tests/rotor-unpowered.test.cjs)

El pase conjunto de 11 archivos con Jolt aprobó 127 de 129 casos. Incluyó el montador, las cintas, la muñeca, los motores, las ruedas, la marcha y el reposo. Los dos fallos corresponden al plano elevado y al golpe lateral descritos arriba. [Registro de las 129 pruebas](measurements/mechanical-release.log.gz)

### Cobertura del primer candidato por sistema

En la columna de resultados, cada fracción identifica los casos aprobados sobre los ejecutados en el archivo indicado. Un archivo de lógica puede incluir pruebas sin pasos físicos, por ejemplo de inventario o validación. La certificación de un mecanismo completo requiere también que pasen las integraciones que lo utilizan.

| Sistema | Resultado con Jolt | Alcance o diferencia observada |
|---|---|---|
| Construcción, selección, arrastre y blueprints | 17/17 en `selection-drag`, 9/9 en `mechanism-blueprint`, 49/51 en el grupo de mano del candidato final | Se conservó la liberación de un brazo contra una pared de 12 mm dentro del máximo de 0,03 m/s. En el último árbol volvieron a fallar el medio giro sostenido entre muchos contactos y el giro por una esquina de un panel a velocidad ×3,5. [Ensayo final de mano](measurements/final-grip.log.gz) |
| Q-bits, T-bits, enganches, familias y desarme | 14/14 en `disassembly-transaction` | Se comprueban las transferencias de piezas y se verificó la soldadura posterior a la expulsión de una toma en la suite del alimentador. |
| Orugas, chasis y huinchas | 23/23 en `crawler-track` | Se verificaron la marcha, inversión, energía y giro del chasis. El avance de las ruedas cuadradas sin oruga difiere entre motores dentro de la tolerancia original. En la suite separada `trajectory-grid-controller`, un chasis en bucle se detuvo durante la vuelta en sentido inverso. |
| Rotores, servos y ruedas | 7/7 en `rotor-energy-integration`, 21/21 en `servo` | Durante el giro manual de un brazo, un rotor situado a tres metros registró 0,00541 Nm frente a 0,00540 Nm con el brazo libre. La prueba comprueba también la velocidad del rotor y la respuesta de otro cuerpo a una fuerza externa. Los cinco casos de rebote y restitución mecánica pasaron al observar el contacto de cada motor antes del impacto. Pasaron 15/16 casos de `mechanical-floor-impact`, 24/25 de `mechanical-rest` y 3/3 de `rotor-unpowered`. |
| Drones y hélices | 23/23 en `propeller`, 19/19 en `flight-mechanisms` | Cuatro hélices sostuvieron un brazo en movimiento. El brazo invertido recogió y entregó la pieza en la parada de ruta a 60, 120 y 240 Hz. También pasaron el aterrizaje, la pérdida de energía y la restauración en vuelo del brazo y de la cinta. Se ejecutó la escena con dos drones en Chromium. |
| Brazos, muñeca y pinza | 6/6 en `robot-arm-integration` | Tras corregir las iteraciones nativas del brazo activo, las pruebas originales de recogida diagonal alcanzaron B a 60, 120 y 240 Hz. También pasaron las cuatro comprobaciones de cuadrícula, objetivo y recuperación. El agarre y la inversión desde base, hombro y pinza pasaron a 60, 120 y 240 Hz después de resolver las cadenas manuales con subpasos nativos. El reloj de los mecanismos mantiene la frecuencia elegida. |
| Cintas y acopladores | 10/10 en `conveyor-runtime`, 32/32 en `assembler` | La escena visual permite soltar y desarmar. La suite de montaje verifica recetas, identificación de las piezas, inversión del flujo y recuperación de cargas cuando ambas ramas están obstruidas. |
| Rieles, adaptadores y bandejas de riel | 29/29 en `linear-rail` | Se ejercitan el movimiento, la configuración de carga y las relaciones de montaje de los casos del archivo. |
| Baterías y racks | 11/11 en `external-battery-energy`, 3/3 en `charging-rack`, 1/1 en `power-cable-inspection` | Incluye consumo eléctrico, carga externa, encaje del rack e inspección de cables. |
| Sensores y automatización | 8/8 en `contact-sensors`, 7/7 en `live-mechanism-sensors` | Incluye estados de contacto, láseres, movimiento y peso de cargas en reposo. El funcionamiento completo depende del contacto y de la trayectoria de las piezas en cada instalación. |
| Prensa y aplanadora | 12/12 en `tread-press` | Incluye producción y recuperación de las huinchas. |
| Tuberías y transporte subterráneo | 12/12 en `pneumatic-tubes` | Se ejercitan rutas, materiales en tránsito y restauración. |
| Tomas y escotillas de suministro | 15/15 en `ceiling-feeder` | Los cuatro perfiles bajaron al piso y arrancaron sus temporizadores a 60, 120 y 240 Hz. También pasaron la soldadura tras la expulsión y los impactos repetidos sobre una pieza en reposo. |
| Láseres y cortes | 25/25 en `laser-cutter` | La instalación transportadora llevó el cubo a través de tres franjas, con seis pirámides intermedias y doce tetraedros finales. |
| Vending, granja, repisas, inventario y hotbar | 32/32 en `mineral-farm`, 8/8 en `storage-tablet` | Pasaron la manipulación de cristales y la producción autónoma de la condensadora tras corregir el pivote nativo de agarre y las cintas. Se comprobó la conservación de los espacios de guardado del banco en Chromium. |
| Campaña, economía y producción autónoma | 13/13 en `opening-campaign-integration`, 3/3 en `delivery-hub-intake` | Después de corregir las costuras entre cintas, la planta entregó seis identificadores originales y acreditó 18 créditos en la comparación a 240 Hz. Las reglas de pago siguen dependiendo de la recepción física de los materiales. |
| Audio espacial | 6/6 en `spatial-audio` | Se verificaron estados y mezcla con la salida de audio del arnés. Falta una escucha de dispositivos físicos con Jolt. |
| Guardado y recuperación | 23/23 en `save-games` | Se probó además la persistencia en el navegador con un guardado real en el banco. |
| Controles de escritorio y celular | 11/11 en `touch-placement` y dos recorridos WebGL | Los recorridos comparten el mismo juego, con clics en escritorio y toques en la emulación móvil. |

## Atasco del contrato C en el primer candidato

Se reprodujo una diferencia con material e inventario reales. En la tirada de C2, Jolt emitió las 20 piezas y el acoplador formó los diez pares con sus identidades originales. Siete llegaron al volumen de la bandeja. Los tres últimos quedaron en la rampa y la cinta y la batería acabó descargada sin despachar esa tanda.

La instalación larga del contrato final permitió observar la distribución. A los 70 segundos, Cannon había distribuido el material recibido a ambos lados de la rampa. Con Jolt los primeros pares quedaron casi alineados, con los centros cerca de z = 1,35 m. A los 90 segundos la bandeja contaba siete cargas y detectaba material fuera de su volumen. Una prueba adicional extendió la conversión de fricción a los contactos entre los productos y la bandeja. El contrato final continuó en cero de tres envíos. Una segunda variante reinició los contactos guardados de cada producto al entrar en la bandeja. El resultado siguió siendo cero de tres. Ambas se descartaron. Esta diferencia afecta la entrega y la progresión del jugador. El ensayo conserva la geometría, la energía inicial, la tasa de emisión y el límite de la bandeja. [Trazas comparadas y estado de la misión](measurements/mission-c-hub.json.gz)

## Hilos, memoria y plataforma

El juego usa el WASM oficial monohilo. Con el binario oficial multihilo, los controles del runtime funcionaron por separado, pero los callbacks JavaScript de contacto fallaron en los workers en Chromium aislado. Estos callbacks determinan filtros, materiales y eventos usados por los mecanismos. El juego mantiene la versión de un hilo y contabiliza un hilo en F2/F3. La distribución incluye ambos binarios y su licencia. El funcionamiento en Electron y Tauri queda pendiente de una prueba representativa en Windows.

El indicador de memoria WASM corresponde a la capacidad del montón lineal de Emscripten. El de JavaScript aparece solo cuando el navegador expone esa medición. En 50 ciclos de creación y destrucción de un mundo, la memoria nativa libre volvió a su nivel tras el calentamiento. Se probaron además 24 ciclos con una mano articulada y un rotor distante, alternando la retirada del listener por liberación de la mano y por destrucción del mundo. No quedó ningún listener del medidor instalado y no creció el número de envoltorios JS del contexto nativo. Los recorridos de Chromium incluyeron cinco cambios consecutivos y una recarga. La ausencia de fugas a largo plazo requiere mediciones prolongadas. [Mediciones de rendimiento](PHYSICS_BENCHMARKS.md)

En Mesa llvmpipe pasaron 11 de los 13 validadores EGL del repositorio. La comparación de sombras encontró 28 capturas idénticas a la referencia, con el mismo recuento de llamadas de dibujo. Los otros dos scripts fallaron tanto en el candidato como en la referencia: el de energía omite `uniform1i` en su reproductor de comandos y el del brazo no consigue agarrar la carga de su escena de captura. Una comprobación adicional del primero, registrando esa función GLES en una copia temporal, reprodujo las seis imágenes sin errores GPU.

## Reproducción de las pruebas de interfaz

```sh
QBITS_CHROMIUM=/ruta/a/chromium node tests/physics/settings-browser.cjs
QBITS_TOUCH=1 QBITS_CHROMIUM=/ruta/a/chromium node tests/physics/settings-browser.cjs
node --test tests/preferences.test.cjs tests/diagnostics.test.cjs tests/boot.test.cjs
node --import ./tests/physics/preload-jolt.mjs --test tests/crawler-track.test.cjs
```

El recorrido local de Chromium requiere Playwright. La variable `QBITS_GAME_URL` permite ejecutar el mismo recorrido sobre la URL de un despliegue que contenga esta versión. El contexto de navegador es temporal.
