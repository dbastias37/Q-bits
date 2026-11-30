# Q-bits — punto de continuación

## Al retomar

Comprueba la rama, el estado local y la revisión remota. El juego es estático. El banco usa Cannon.js 0.6.2 y el render propio WebGL. La campaña, el banco y el editor comparten piezas, mecanismos y colisiones.

**Rendimiento del banco.** Seis acopladores sueltan 1.524 cuerpos en una sala de 2.000 piezas. El guardado dejó de sondearse cada fotograma, el dibujo reutiliza la escena en reposo y Cannon acelera los contactos con un módulo WebAssembly opcional. Las cargas despiertan al retirar un soporte. En caída inmediata siguen pendientes el presupuesto de 16,67 ms y la medición de presentación en una GPU física. [Mediciones del bloque actual](mediciones/presupuesto-simulacion/README.md) · [Desarme anterior](mediciones/desarme-acopladores/README.md) · [Banco de rotores](mediciones/frame-budget/README.md).

## Estado vigente

- **Banco.** La sala inicial mide 28 × 28 × 14 m y admite 2.000 piezas. El jugador puede construir por caras, editar cubos de un conjunto, configurar tomas de pared o techo y conectar acopladores. F2 muestra materia y contactos. F3 cuenta procesos. La tableta y el menú contextual permiten operar la simulación en marcha. [Manual del banco](MANUAL_BANCO_PRUEBAS.md).
- **Guardado y autoría.** Campaña y banco tienen continuidad propia. El editor coloca objetos en vivo y permite copiar o descargar escenas. Las piezas almacenadas en familias conservan identidad, masa y carga. [Editor de escenas](EDITOR_ESCENAS.md) · [Familias](FAMILIAS_QBITS.md).
- **Campaña.** El prólogo introduce al compañero mediante agarre, cuidado y devolución. La galería conecta las misiones 1 y 2. Los niveles 13–15 tratan la reconfiguración, 16–18 la autonomía y el torque, y 19–20 la producción. Las siguientes ofertas y los galpones de campaña dependen de la revisión jugable y el diseño narrativo. [Inicio y paseo](INICIO_Y_PASEO_20261124.md) · [Diseño de campaña](PROMPT_MAESTRO_CAMPANA.md).
- **Frecuencia.** 240 Hz sigue siendo el valor inicial. El jugador puede elegir y guardar 60, 120 o 240 Hz. El brazo falla al recoger a 60 Hz. Un cubo libre a 6 m/s puede cruzar un panel de 2 mm tanto a 60 como a 120 Hz. La propuesta de barrido requiere comprobar colisiones relativas y cuerpos compuestos. [Evidencia por frecuencia](mediciones/frame-budget/README.md#frecuencia-y-estabilidad).
- **Reposo y mecanismos.** El índice de actividad sigue el sueño y despertar de Cannon. Los relojes de ánimo y la carga siguen avanzando en reposo. Los rotores aprovechan la topología existente y prueban los ejes de separación de forma incremental. Las comprobaciones estrictas comparan poses, velocidades, identidades, energía e inventarios con la revisión de referencia.
- **Sombras.** Las huellas suaves y los polígonos proyectados nítidos se dibujan en un lote por estilo. En el bloque de 1.000 cubos de la auditoría se reducen de 1.002 a 3 llamadas totales. Las capturas verifican altura, silueta, opacidad y superposición. [Comparación gráfica](mediciones/frame-budget/README.md#sombras).

## Decisiones que deben conservarse

- Tres geometrías: cubo → seis pirámides → doce tetraedros. La subdivisión termina ahí. El enganche es una pieza mecánica especializada.
- La materia conserva masa, origen, nombre y energía ponderada; dividir no multiplica fuerza de trabajo.
- El catálogo registra conocimiento y guarda planos que requieren piezas existentes.
- El NPC se presenta al principio curioso, cómplice y moderadamente satírico. Su lealtad y conocimiento real del plan quedan abiertos. Sus explicaciones importantes avanzan a petición del jugador.
- La autonomía exige trabajo productivo. Manipular piezas o cambiar órdenes/configuración reinicia la prueba; caminar y mirar no. Pausa y pestaña oculta congelan el tiempo.
- Torque I/II/III es una selección explícita con límites provisionales de 0,40/0,65/1,00 N·m. No aumenta automáticamente el ajuste de un mecanismo existente. La energía sigue calculándose físicamente.
- Los ejercicios comparables fijan equipamiento. El banco de pruebas mantiene el rango libre hasta 4 N·m.
- El taller añade estructura ligera con reserva de materia ligada a cada pieza y contrapartidas de agarre/carga. La coordinación avanzada sigue pendiente. Las correcciones de choques y rutas nunca se bloquean detrás de progreso.
- Potencia disipada no equivale a temperatura: todavía no existe un modelo temporal de sobrecalentamiento.
- Los materiales A/B son recursos inertes, separados del equipo Q-bit. Dos medias unidades forman un paquete conservando identidades y masa.
- Cada pedido utiliza una reserva finita. Reiniciar prepara un único lote de prueba y elimina sus entregas previas. El reloj no premia esperar ante una salida obstruida.

La continuidad narrativa, los experimentos anteriores, sus revisiones y las limitaciones de cada entrega están en el [historial hasta el 28 de noviembre de 2026](historial/ESTADO_PROYECTO_2026-11-28.md).
