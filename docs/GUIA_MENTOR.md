# Guía del Primordial para las misiones A y C

## Alcance

`assets/js/mentor-tutorial.js` contiene la secuencia, explicaciones, dos niveles de pistas, manual consultable y estado serializable del mentor. Observa operaciones verificadas por el adaptador de `game.js`. No crea cuerpos, fabrica piezas, concede dodecaedros, modifica configuraciones ni acepta pedidos.

La primera práctica enseña bienvenida, toma y HUB, mesa, materia, primera cinta, dos baterías, unión entre ellas, conexión y desconexión de la alimentación, curvas izquierda y derecha, unión de tramos, flechas, apertura del HUB, rechazo manual, entrega autónoma de demostración y primera entrega real del jugador. Solo después se explica la moneda. Continúa con el pedido A, entrada a C, repisas, depósitos, planos y tres desafíos opcionales.

El módulo no constituye por sí solo una misión jugable. La integración debe emitir eventos a partir de las operaciones reales, montar la ayuda en la tableta y guardar el estado junto al mundo. Las pruebas unitarias comprueban este contrato; no certifican píxeles, audio ni una partida completa.

## Creación e interfaz

```js
const mentor = QBitsMentorTutorial.create({
  state: savedMentorState,
  labels: {
    tablet: inputLabel('tablet'),
    interact: inputLabel('interact'),
    primary: inputLabel('primary'),
    secondary: inputLabel('secondary'),
    rotate: inputLabel('rotate')
  },
  targets: {shop: '#mission-shop'},
  graduated: profileHasCompletedTraining,
  onChange(state, effects) { updateMentorUi(state, effects); }
});
```

También se admite `create(state, labels, onChange)`. El argumento `graduated` solo debe proceder del perfil que completó el aprendizaje. Un estado inválido produce `TypeError`; `QBitsMentorTutorial.validState(data)` permite validarlo antes de restaurar.

`view()` devuelve `stepId`, `stepIndex`, `title`, `objective`, `dialogue`, `target`, `helpVisible`, `canContinue`, `canSolo`, `solo`, `checkpointId`, `checkpoints`, `hintLevel`, `manual`, `currency`, `waitingFor`, `pendingEvidence`, `learningComplete`, `optional` y `completed`.

`dialogue` es `null` o `{id, text, hold:true, source, speaker:'PRIMORDIAL'}`. El identificador cambia al abrir o avanzar un texto. El adaptador puede usar `say(text, {hold:true, after: () => mentor.next()})`; no debe recrear el diálogo cada cuadro. La opción modal puede pausar la simulación sin invalidar el intento autónomo. Los eventos de ayuda no son intervenciones sobre mecanismos.

Los textos importantes esperan siempre al jugador. `next()` avanza texto; nunca reemplaza una acción física. Si la acción sucede durante una explicación, su evidencia queda pendiente hasta que el jugador la termina. No existe una acción de interfaz para marcar una tarea como realizada.

`target` contiene un selector de interfaz o un nombre de destino físico. Selectores predeterminados: `#catalog-entries`, `#tablet-workshop`, `#workshop-apply`, `#page-mechanisms` y `#page-manual`. Se pueden sustituir con `targets`. El adaptador resalta solo controles existentes y visibles y resuelve los destinos físicos `guide`, `source`, `batteries`, `line`, `hub` y `reservoir`. No se abren menús ni se pulsa un control de forma automática.

## Eventos del juego

El adaptador llama `event(type, payload)` **después** de confirmar la operación real. Un evento desconocido o mal formado devuelve `ok:false`; un evento válido que todavía no corresponde al paso devuelve `matched:false`.

| Evento | Payload |
| --- | --- |
| `table_placed` | `{tableId}`; la mesa puede usar el identificador estable `workshop` |
| `material_received` | `{count}` positivo y entero, lote realmente entregado |
| `conveyor_placed` | `{moduleId, kind:'straight'\|'left'\|'right'}` |
| `battery_created` | `{partIds}` de las celdas realmente fabricadas |
| `batteries_joined` | `{partIds}` de las dos baterías de la práctica |
| `battery_connected` | `{partIds, targetId}`; targetId es el moduleId de la primera cinta |
| `battery_disconnected` | `{partIds, targetId}` de esa misma conexión |
| `conveyors_connected` | `{moduleIds}` de los módulos conectados |
| `line_selected` | `{moduleIds, arrowsVisible:true}` |
| `hub_opened` | `{trayId, open:true}` después de la apertura física |
| `demo_manual_rejected` | `{reason:'manual', demo:true}`; no admite `paid:true` |
| `demo_autonomous_accepted` | `{autonomous:true, demo:true}`; no admite pagos ni intervenciones |
| `autonomy_demonstrated` | `{autonomous:true, demo:true}` al completar el ciclo de demostración |
| `solo_delivery` | `{autonomous:true, demo:false, deliveryId, attemptId, reward?}` |
| `order_completed` | `{missionId:'A', orderId, autonomous:true}` |
| `mission_entered` | `{missionId:'C'}` al entrar realmente en C |
| `shelf_placed` | `{shelfId}` |
| `reservoir_connected` | `{reservoirId, targetId}` |
| `blueprint_stored` | `{blueprintId}` del diseño guardado |
| `blueprint_deployed` | `{blueprintId}` del mismo diseño materializado |
| `challenge_completed` | `{challengeId:1\|2\|3, autonomous:true}` |
| `reward_granted` | `{grantId, amount, balance}`; recibo informativo de economía |
| `activity` | `{}`; reinicia el tiempo sin progreso de la pista |

Los IDs de celdas son enteros positivos y no se pueden repetir. Fabricar otra vez la misma batería no cumple el paso de la segunda. La conexión, desconexión y reconexión usan las baterías y la cinta observadas. Las curvas deben tener IDs distintos y el paso de flechas requiere los tres módulos.

La demostración incorrecta necesita un permiso de manipulación limitado a sus piezas y a ese ejercicio. La regla normal de ejecución vuelve a aplicarse antes de la entrega independiente. El módulo no cambia esos permisos ni concede entregas. Los dos eventos de demostración y la comprobación del ciclo proceden del HUB y del verificador de autonomía.

`reward` y `reward_granted` solo guardan recibos `{grantId, amount, balance}` que ya emitió la economía. No suman saldo. El mismo `grantId` no cambia el recibo previo. El tema de dodecaedros permanece oculto hasta la primera `solo_delivery` válida. Un recibo de recompensa recibido antes se rechaza con `delivery_required`.

Si el pedido A termina mientras el jugador lee la explicación de moneda, se conserva su evento verificado para continuar después de la lectura. Lo mismo ocurre con la transición a C y las finalizaciones de desafíos. Las demás operaciones se verifican en su paso; el adaptador puede volver a observar un estado físico existente, pero no fabricar un evento solo para avanzar.

## Ayuda y pistas

- `help(topicId?)` abre el tema solicitado o la ayuda del paso actual. La lectura vuelve a la instrucción pendiente sin acreditar acciones.
- `hint(level?)` permite pedir la pista 1 o 2, o el siguiente nivel. Siempre puede releerse explícitamente.
- `tick(dt, {active, reading, busy})` recibe tiempo de simulación. Requiere `active:true`; pausa, lectura, manipulación ocupada o diálogo abierto impiden acumular tiempo. Un salto de reloj aporta como máximo un segundo.
- La primera pista se ofrece tras 35 segundos sin actividad y la segunda tras otros 75. Cada nivel se ofrece automáticamente una sola vez por paso. El tiempo solo produce ayuda: nunca termina una acción.
- `solo(true)` desactiva pistas automáticas una vez completada la demostración autónoma. La ayuda y el manual permanecen disponibles. `solo(false)` vuelve a habilitarlas.
- Un perfil ya graduado puede usar `solo()` para entrar en la entrega independiente. Los pasos omitidos se registran como `skipped`, nunca como acciones completadas.

El manual se entrega como datos, sin HTML ni dependencias DOM. Debe conservarse accesible en Ayuda durante toda la misión, también durante un intento autónomo. Silenciar voz o subtítulos no debe ocultar las opciones de continuar y pedir ayuda.

## Final del aprendizaje y desafíos opcionales

Al desplegar el plano guardado, `learningComplete` y `graduated` pasan a `true` y se emite `learning_complete`. A partir de ahí, los tres pasos de desafío tienen `optional:true`. Su objetivo invita a elegirlos; el adaptador no debe iniciar ningún desafío sin una elección explícita ni usar estos pasos como bloqueo de salida o de contratos.

`completed` indica que también se recorrieron los tres ejercicios y su cierre. Para comprobar que terminó el aprendizaje obligatorio, usar `learningComplete`. Los parámetros y recompensas de cada desafío pertenecen al sistema de misiones, no a este módulo.

## Puntos de recuperación

Los efectos `checkpoint` solicitan capturar el mundo junto al estado de mentor. IDs: `start`, `table_ready`, `batteries_ready`, `power_ready`, `line_ready`, `practice_complete`, `first_delivery`, `a_complete`, `c_ready`, `tools_ready`, `challenge_1`, `challenge_2` y `challenge_3`.

`replay(checkpointId?)` solo devuelve/emite `{type:'restore_checkpoint', checkpointId}`. No cambia el estado ni los recursos. El adaptador debe restaurar primero el snapshot físico correcto y después crear el mentor con su estado asociado. Guardar únicamente el paso no basta: también deben existir mesa, piezas, conexiones y reservas que esa explicación presupone.

`snapshot()` produce JSON independiente, sin callbacks ni cuerpos Cannon. La instancia no conserva referencias mutables del objeto que se le pasa. `destroy()` impide acciones y nuevas notificaciones al abandonar una misión.

## Verificación

`node --test tests/mentor-tutorial.test.cjs` comprueba el recorrido, evidencia por identidades, lectura pendiente, tipos de cintas, apertura real del HUB, separación de demostraciones y pedidos, moneda informativa, pistas, pausa, modo solo, guardado, recuperación y eventos recibidos durante una explicación.

La integración adicional debe ejecutar operaciones reales mediante `tests/game-harness.cjs`, conservar prólogo y campaña anteriores y comprobar en navegador la posición del NPC, señalización, legibilidad, voz, animación del HUB y acceso a ayuda.
