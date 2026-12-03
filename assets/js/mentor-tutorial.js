/* The mentor observes completed game actions. It never creates material, grants
 * currency, changes a machine or certifies a delivery on the player's behalf. */
(function(root, factory) {
  'use strict';
  const model = factory();
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.QBitsMentorTutorial = model;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const VERSION = 1;
  const DEFAULT_LABELS = Object.freeze({tablet:'M3 o P', interact:'E', primary:'Clic izquierdo', secondary:'Clic derecho', rotate:'Shift'});
  const DEFAULT_TARGETS = Object.freeze({shop:'#catalog-entries', workshop:'#tablet-workshop', battery:'#workshop-apply', mechanisms:'#page-mechanisms', help:'#page-manual'});
  const HINT_SECONDS = Object.freeze([35, 75]);
  const step = (id, title, objective, topic, target, lines, event, hints, checkpoint) =>
    ({id, title, objective, topic, target, lines, event, hints, checkpoint});
  const STEPS = Object.freeze([
    step('welcome', 'Bienvenida', 'Habla con el Primordial y conoce la toma y el HUB.', 'start', 'guide', [
      'Soy el Primordial. Estos cinco Q-bits son tu equipo. Primero coloca la mesa. Después llevarás cuatro al condensador de pared. El quinto queda libre para el taller.',
      'El HUB es el destino del pedido. Sus bandejas comprueban qué llega y cuánto llega. Construiremos una instalación que haga las entregas por sí sola.',
      'Te mostraré una acción cada vez. Puedes releerla o pedirme una pista desde Ayuda, en la tableta. Tú decides cuándo seguimos.'
    ], null, []),
    step('place_table', 'Colocar la mesa', 'Coloca una mesa de trabajo en una zona libre del piso.', 'table', 'shop', [
      'Abre la tableta con {tablet}, busca Mesa de trabajo y coloca su plano en el piso. Déjate espacio alrededor: vamos a usarla de verdad.'
    ], 'table_placed', [
      'Busca Mesa de trabajo en la pestaña Tienda de la tableta. Todavía no necesitas comprar un mecanismo grande.',
      'Apunta a una zona libre del piso y confirma el plano azul con {primary}. Si marca una obstrucción, muévelo antes de confirmar.'
    ], 'table_ready'),
    step('receive_material', 'La primera cosecha', 'Encaja cuatro Q-bits en el condensador mural y canjea cuatro minerales iguales.', 'material', 'source', [
      'Pulsa Colocar condensador y apunta a una pared libre. Confirma el plano. ¿Ves los cuatro encajes alrededor del disco? Toma un compañero y suéltalo en uno. Repite con los otros tres.',
      'El cuarto enciende el disco. Al cabo de un minuto caen cinco minerales. Haz clic en uno o usa Shift + clic para recogerlos todos. Verás qué recibes sobre el inventario.',
      'Gira la rueda o pulsa del 1 al 5 hasta ver el mineral flotando delante de ti. Haz clic en un puesto vacío del panel. Coloca cuatro del mismo tipo. Sus luces se encenderán juntas y la recompensa aparecerá en la ranura inferior.'
    ], 'material_received', [
      'Si el disco sigue apagado, mira los encajes de arriba, derecha, abajo e izquierda. Cada uno necesita un Q-bit entero. Puedes llevarlo en la mano y soltarlo apuntando al encaje vacío.',
      'Abre el inventario con I y arrastra tu pila a la barra rápida. Pulsa su número para tener el mineral en la mano. Coloca cuatro iguales en los puestos que quieras del panel. Este primer canje abre la dotación de la tienda.',
      'Con clic derecho en cada condensador puedes activar Automático. Los cubos vendrán a ti y el disco empezará otra tanda. Para que se detenga después de la cosecha actual, elige Cambiar a una tanda.'
    ]),
    step('first_conveyor', 'La primera cinta', 'Retira una cinta recta lista y colócala cerca de la toma.', 'conveyors', 'shop', [
      'Tu primera cosecha abrió la tienda. Elige Cinta recta y elige Colocar en la sala y pulsa Comprar. Oriéntala y confirma con un clic. Sus rodillos ya vienen montados.'
    ], 'conveyor_placed', [
      'La tienda muestra la materia que utiliza cada tramo. Al confirmar se entrega completo.',
      'Gira la cinta con la rueda y coloca su entrada bajo la toma. Las baterías le darán energía.'
    ]),
    step('battery_one', 'La primera batería', 'Fabrica una batería sobre la mesa.', 'batteries', 'battery', [
      'Deja un cubo de construcción sobre la mesa y suéltalo. Abre el taller con {interact}, elige una batería de una celda y aplica el cambio.'
    ], 'battery_created', [
      'La pieza tiene que estar apoyada sobre la mesa. Tenerla en la mano no permite trabajar sobre ella.',
      'Acércate a la mesa, abre Baterías, selecciona una celda y pulsa Crear batería. Esperamos el resultado físico sobre la mesa.'
    ]),
    step('battery_two', 'La segunda batería', 'Fabrica otra batería usando una pieza distinta.', 'batteries', 'battery', [
      'Prepara una segunda batería con otro cubo. Después veremos cómo se unen entre ellas y cómo alimentan una máquina.'
    ], 'battery_created', [
      'Necesitamos una segunda batería real. Seleccionar de nuevo la primera no crea otra.',
      'Pon otro cubo sobre la mesa, selecciónalo y crea una batería de una celda. Conservaremos las dos piezas durante toda la práctica.'
    ], 'batteries_ready'),
    step('join_batteries', 'Unir las baterías', 'Une entre sí las dos baterías que acabas de fabricar.', 'joining', 'batteries', [
      'Toma una de las baterías, acerca una cara compatible a la otra y mantén {rotate} al soltar. Las dos deben quedar unidas.'
    ], 'batteries_joined', [
      'Estar juntas en el piso no significa estar unidas. Busca la indicación de caras alineadas.',
      'Sostén una batería, mantén {rotate}, acerca sus caras y suelta cuando aparezca la indicación de unión. Deben formar un conjunto con las mismas dos piezas.'
    ]),
    step('connect_power', 'Conectar la alimentación', 'Conecta el conjunto de baterías a tu primera cinta.', 'power', 'batteries', [
      'Conecta esas baterías a la cinta siguiendo sus puntos de unión o alimentación. Una batería cercana no comparte energía por el simple hecho de estar al lado.'
    ], 'battery_connected', [
      'Selecciona la cinta y comprueba si reconoce la alimentación conectada.',
      'Detén los mecanismos antes de modificar el montaje. Conecta el conjunto de baterías a la cinta; la tableta debe mostrar esa conexión real.'
    ]),
    step('disconnect_power', 'Desconectar', 'Desconecta las mismas baterías de la cinta, conservándolas.', 'power', 'batteries', [
      'Ahora detén la alimentación y desconecta las baterías de la cinta. Recuperaremos las mismas piezas, con la carga que les quede.'
    ], 'battery_disconnected', [
      'Apagar la batería y desconectarla son acciones distintas. Aquí vamos a separar su conexión con la cinta.',
      'Con el mecanismo detenido, usa el menú de separación o retira el cable que une las baterías a la cinta. No elimines las piezas.'
    ]),
    step('reconnect_power', 'Volver a conectar', 'Reconecta esas baterías a la misma cinta.', 'power', 'batteries', [
      'Vuelve a conectar las baterías a la cinta. Así puedes corregir un montaje sin tener que fabricar de nuevo todo lo que ya funciona.'
    ], 'battery_connected', [
      'Conserva las baterías de esta práctica. No necesitamos otras para demostrar la reconexión.',
      'Repite la conexión con la misma cinta y comprueba su alimentación en la tableta. Desconectar y volver a conectar no recarga una batería.'
    ], 'power_ready'),
    step('left_conveyor', 'Curva a la izquierda', 'Coloca una cinta con curva a la izquierda.', 'conveyors', 'shop', [
      'Busca la cinta izquierda en la tienda. Colócala junto a la salida de la recta, con espacio para que continúe el recorrido.'
    ], 'conveyor_placed', [
      'La curva izquierda es un tramo propio del catálogo. Examina hacia dónde entra y sale la carga.',
      'Gira el plano hasta orientar su entrada hacia la recta. Confirma en espacio libre; en el siguiente paso uniremos los tramos.'
    ]),
    step('connect_left', 'Conectar la curva', 'Une la cinta recta con la curva izquierda.', 'conveyors', 'line', [
      'Une la salida de la recta con la entrada de la curva izquierda. Usa la alineación de los puertos para que no quede un salto entre ellas.'
    ], 'conveyors_connected', [
      'Las cintas deben estar conectadas, no solamente cerca.',
      'Con las cintas detenidas, aproxima sus puertos compatibles y utiliza {rotate} para alinearlos. Confirma la conexión cuando el juego la permita.'
    ]),
    step('right_conveyor', 'Curva a la derecha', 'Coloca una cinta con curva a la derecha.', 'conveyors', 'shop', [
      'Ahora coloca una curva derecha. Con rectas y ambas curvas puedes orientar el recorrido sin mover el punto de entrega.'
    ], 'conveyor_placed', [
      'Elige la curva derecha en la tienda, no otra copia de la izquierda.',
      'Revisa la orientación de entrada y salida en el visor antes de confirmar. Deja espacio para unirla a la línea que ya construiste.'
    ]),
    step('connect_right', 'Continuar la línea', 'Conecta la curva derecha a la línea que ya construiste.', 'conveyors', 'line', [
      'Conecta la curva derecha a tu línea. El recorrido debe continuar por los puertos; una base tocando otra por el costado no basta.'
    ], 'conveyors_connected', [
      'Busca un extremo libre de la línea y la entrada compatible de la curva derecha.',
      'Detén los tramos, alinea los puertos y confirma la unión. Después comprobaremos las flechas de la línea completa.'
    ]),
    step('select_line', 'Leer las flechas', 'Selecciona la línea y observa sus flechas de circulación.', 'conveyors', 'line', [
      'Selecciona la línea conectada. Mira las flechas de los tramos: deben explicar por dónde viajarán los cubos, desde la toma hacia el HUB.'
    ], 'line_selected', [
      'Selecciona el conjunto conectado para mostrar la dirección de cada tramo.',
      'Busca las flechas sobre la recta y las dos curvas. Si un tramo apunta al revés, detén la línea y corrige su dirección antes del pedido.'
    ], 'line_ready'),
    step('open_hub', 'Abrir el HUB', 'Pulsa el botón del HUB y espera a que su bandeja se abra.', 'hub', 'hub', [
      'Mira el botón junto a la boca del HUB. Ábrelo y observa el movimiento de la bandeja. Su pedido indica producto, unidades por tanda y cantidad de tandas.'
    ], 'hub_opened', [
      'Busca el pequeño botón junto a la boca de la bandeja.',
      'Activa el botón y espera a que termine la apertura. Abrir el menú del pedido, por sí solo, no mueve la bandeja.'
    ]),
    step('bad_demo', 'Una entrega incorrecta', 'En esta demostración, comprueba el rechazo de una entrega manual.', 'autonomy', 'hub', [
      'Primero veremos el error. Pulsa Ver demostración: llevaré un cubo hasta la bandeja como si lo transportaras a mano. Mira su rechazo. Esta práctica no concede entregas ni recompensas.'
    ], 'demo_manual_rejected', [
      'Pulsa Ver demostración en Misiones. El cubo de práctica mostrará una entrega manual; tus reservas se recuperan al terminar.',
      'Observa las luces rojas y el motivo del rechazo. Una carga tocada no se vuelve autónoma por ponerla después sobre el último tramo de cinta.'
    ]),
    step('good_demo', 'Una entrega correcta', 'Observa una entrega de demostración transportada por la máquina.', 'autonomy', 'line', [
      'Ahora pulsa Ver demostración y observa el recorrido correcto. Encenderé tu instalación: la toma y las cintas transportarán el cubo hasta el HUB, sin llevarlo a mano.'
    ], 'demo_autonomous_accepted', [
      'La carga de esta demostración debe salir de la toma y viajar por los mecanismos.',
      'Pon en marcha la demostración y observa las luces del HUB. No arrastres el producto ni muevas una cinta que lo lleve encima.'
    ]),
    step('autonomy_demo', 'Dejar trabajar la instalación', 'Completa la demostración autónoma con una sola puesta en marcha.', 'autonomy', 'line', [
      'Veamos el ciclo completo. Pon en marcha la demostración y deja que termine. Puedes caminar, mirar, pausar o consultar Ayuda. Cambiar las máquinas necesita detener y editar el intento.'
    ], 'autonomy_demonstrated', [
      'Lo que comprobamos es que el ciclo termine sin transportar productos a mano ni cambiar la configuración durante la ejecución.',
      'Si la línea se detiene, observa su causa. Puedes detener y editar para corregirla y repetir el intento; pulsar controles para empujar cada producto no completa esta demostración.'
    ], 'practice_complete'),
    step('independent_delivery', 'Tu primera entrega', 'Realiza por tu cuenta una entrega real y autónoma desde la toma hasta el HUB.', 'autonomy', 'hub', [
      'Ahora te toca a ti. Prepara tu recorrido e inicia la entrega real. Yo sigo aquí si necesitas una pista; la máquina tiene que hacer el trabajo.'
    ], 'solo_delivery', [
      'Comprueba el recorrido, la energía y la bandeja antes de iniciar. Esta entrega pertenece al pedido real, no a la demostración.',
      'Sigue la carga desde la toma: debe pasar por tramos conectados y llegar al HUB sin intervención manual. Si falla, detén y edita; pedir ayuda no invalida el intento.'
    ], 'first_delivery'),
    step('currency', 'Los dodecaedros', 'Conoce el saldo de dodecaedros que muestra la tableta.', 'currency', 'shop', [
      'Ya has hecho una entrega real. Ahora podemos hablar de los dodecaedros: la tableta muestra el saldo y el coste de las compras disponibles.',
      'La recompensa registrada pertenece al encargo. Releer esta explicación o repetir una demostración no la concede otra vez. Revisa también el material necesario antes de confirmar una compra.'
    ], null, []),
    step('finish_a', 'Completar el pedido A', 'Completa todas las tandas del pedido A de forma autónoma.', 'orders', 'hub', [
      'La primera entrega demuestra que tu recorrido funciona. Completa ahora las tandas que indica el pedido A. El HUB comprueba cada una.'
    ], 'order_completed', [
      'Consulta en la bandeja cuántas tandas faltan y qué cantidad necesita cada una.',
      'Si una tanda no se acepta, lee la causa del HUB. Detener y editar reinicia el intento según las reglas del encargo; las entregas de demostración no cuentan para este pedido.'
    ], 'a_complete'),
    step('enter_c', 'Continuar en C', 'Entra en la misión C desde la opción de continuar.', 'orders', 'hub', [
      'Pedido A terminado. La misión C te permitirá ampliar la instalación. Usa la opción de continuar cuando quieras entrar.'
    ], 'mission_entered', [
      'La opción de continuar aparece al completar el pedido A.',
      'Abre el cierre de la misión y elige continuar en C. Conservar una explicación leída no sustituye la transición real a la nueva sala.'
    ], 'c_ready'),
    step('shelf', 'Organizar las piezas', 'Coloca una repisa para organizar tus piezas.', 'storage', 'shop', [
      'En C tendrás más material que organizar. Coloca una repisa en una pared libre. Apunta a un compartimento y pulsa E. Verás la repisa a un lado de la tableta y tu mochila al otro.'
    ], 'shelf_placed', [
      'Busca Repisa entre el equipo disponible y apunta a una pared.',
      'Confirma una posición libre en la pared. Su menú permite consultar lo que contiene y recuperar esas mismas piezas.'
    ]),
    step('reservoir', 'Alimentar una instalación mayor', 'Conecta un depósito de energía a un mecanismo.', 'reservoirs', 'reservoir', [
      'Conecta un depósito de energía a un mecanismo. Su reserva se comparte por las conexiones eléctricas; observa el nivel disponible y el consumo.'
    ], 'reservoir_connected', [
      'Colocar un depósito cerca de la máquina no crea una conexión eléctrica.',
      'Usa los puntos de conexión y el cable disponible para enlazar depósito y mecanismo. El depósito debe aparecer como fuente de esa red.'
    ]),
    step('store_blueprint', 'Guardar un plano', 'Guarda el blueprint de un mecanismo que hayas construido.', 'blueprints', 'mechanisms', [
      'Guarda el plano de un mecanismo construido. El blueprint conserva su diseño; desplegarlo después seguirá necesitando el material que indique la misión.'
    ], 'blueprint_stored', [
      'Selecciona el mecanismo completo y busca la acción para guardar su plano.',
      'Ponle un nombre reconocible y confirma el guardado. No basta con abrir el catálogo: el diseño debe quedar disponible como plano guardado.'
    ]),
    step('deploy_blueprint', 'Usar el plano guardado', 'Despliega el mismo blueprint guardado en una posición válida.', 'blueprints', 'shop', [
      'Busca el plano que acabas de guardar y despliega ese mismo diseño en una zona libre. Comprueba la reserva de material antes de confirmar.'
    ], 'blueprint_deployed', [
      'Elige el plano guardado, no otro mecanismo parecido del catálogo.',
      'Orienta el blueprint, comprueba que no invade otras piezas y confirma cuando el juego lo permita. La colocación debe producir un mecanismo real con su material contabilizado.'
    ], 'tools_ready'),
    step('challenge_1', 'Primer desafío', 'Opcional · Elige el primer desafío de la misión C cuando quieras probarlo.', 'challenges', 'hub', [
      'Ya conoces las herramientas. Hay tres desafíos opcionales en la tableta. Puedes elegir el primero para poner a prueba tu instalación o continuar construyendo por tu cuenta.'
    ], 'challenge_completed', [
      'Lee el producto y las tandas del primer desafío antes de ampliar la línea.',
      'Comprueba origen, recorrido, energía y destino. Usa lo que ya construiste; el desafío termina cuando el juego verifica su pedido completo.'
    ], 'challenge_1'),
    step('challenge_2', 'Segundo desafío', 'Opcional · Elige el segundo desafío de la misión C cuando quieras probarlo.', 'challenges', 'hub', [
      'Revisa qué cambió en el segundo desafío. Puedes reorganizar tus mecanismos antes de iniciar el siguiente intento.'
    ], 'challenge_completed', [
      'Compara el pedido actual con el anterior: producto, cantidad y destino.',
      'Haz los cambios con la ejecución detenida y revisa sus conexiones. Completar otra vez el primer desafío no sustituye este pedido.'
    ], 'challenge_2'),
    step('challenge_3', 'Tercer desafío', 'Opcional · Elige el tercer desafío de la misión C cuando quieras probarlo.', 'challenges', 'hub', [
      'Queda el tercer desafío. Prepara la instalación con las reglas que muestra la tableta y deja que complete el encargo.'
    ], 'challenge_completed', [
      'Revisa la reserva necesaria para todo el pedido, además de la primera entrega.',
      'Observa dónde se detiene el flujo, si ocurre. Corrige la causa al detener y editar, y vuelve a probar el encargo completo.'
    ], 'challenge_3'),
    step('graduation', 'Aprendizaje completado', 'Has completado la práctica y los tres desafíos.', 'start', 'guide', [
      'Has construido, conectado y completado los encargos. Ahora puedes repetir por tu cuenta. El manual y mis pistas seguirán disponibles cuando los necesites.'
    ], null, [])
  ]);
  const BY_ID = new Map(STEPS.map((value, index) => [value.id, {value, index}]));
  const CHECKPOINTS = Object.freeze(['start', ...STEPS.map(value => value.checkpoint).filter(Boolean)]);
  const EVENTS = Object.freeze([...new Set(STEPS.map(value => value.event).filter(Boolean)), 'reward_granted', 'activity']);
  const MANUAL = Object.freeze([
    {id:'start', title:'La toma y el HUB', target:'guide', lines:['La toma entrega la reserva que define la misión. El HUB comprueba productos, unidades por tanda y tandas completadas.','Puedes construir y configurar antes de ejecutar. Los productos del pedido deben viajar por el trabajo de los mecanismos.']},
    {id:'table', title:'Mesa de trabajo', target:'workshop', lines:['Coloca la mesa desde la pestaña Tienda de {tablet}. Acércate y usa {interact} para abrir el taller.','Deja las piezas apoyadas sobre su superficie y suéltalas. Selecciona la operación, revisa la vista previa y aplica el cambio.']},
    {id:'material', title:'Condensador y materia de construcción', target:'source', lines:['Instala el condensador en una pared y encaja cuatro Q-bits alrededor del disco. Tras un minuto caen cinco minerales a la ranura. Un clic recoge el mineral que estás mirando. Shift + clic recoge todo.','Elige el mineral en el inventario y pulsa un puesto vacío del panel. Cada cuatro iguales recibes Q-bits según el mineral: cobre 1, plata 5, oro 15, rubí 25, esmeralda 35 y diamante 50. Recógelos en la ranura. Para recuperar unidades sueltas, mantén {drop} y pasa la mira por ellas. Verás cómo vuelan a tu inventario. Equipa la pila con su número y usa {primary} para colocar una unidad. Para apilar, apunta al piso y abre el plano con {interact}. Traza sobre las caras con {drop} y {primary} y confirma con {secondary}. También puedes usarlos para construir en la tienda.']},
    {id:'batteries', title:'Fabricar baterías', target:'battery', lines:['Lleva a la mesa las piezas necesarias, suéltalas y abre Baterías. Aplica la fabricación sobre la pieza seleccionada.','Las baterías guardan energía real. Desmontarlas, unirlas o desplegarlas de nuevo no las recarga.']},
    {id:'joining', title:'Unir y separar', target:'batteries', lines:['Para unir caras compatibles, aproxima la pieza sostenida y mantén {rotate} al soltar cuando aparezca la indicación de unión.','Para separar, detén el mecanismo y usa el menú de separación. Recupera las mismas piezas; eliminar es una acción distinta.']},
    {id:'power', title:'Conectar la energía', target:'batteries', lines:['Una batería alimenta los mecanismos que reconoce su red de conexiones. Estar cerca no basta.','Apagar, desconectar y eliminar son acciones diferentes. Para cambiar la instalación, detén el intento y conserva el material que vas a reutilizar.']},
    {id:'conveyors', title:'Cintas y flechas', target:'line', lines:['Las cintas rectas, izquierdas y derechas se conectan por sus entradas y salidas. Alinea puertos compatibles con {rotate}.','Selecciona la línea para consultar las flechas de circulación. Comprueba continuidad, dirección y alimentación antes de iniciar.']},
    {id:'hub', title:'Bandejas y tandas', target:'hub', lines:['El botón junto a la boca abre o cierra la bandeja. El pedido muestra producto, unidades por tanda y cantidad de tandas.','Una pareja unida cuenta como un producto cuando esa es la receta. Dos cubos sueltos no sustituyen una pareja. El HUB explica las cargas incorrectas.']},
    {id:'autonomy', title:'Entregar sin intervenir', target:'hub', lines:['Los productos deben proceder de la toma y llegar mediante los mecanismos. Arrastrar un producto o mover una cinta cargada es intervención manual.','Caminar, mirar, pausar y pedir ayuda están permitidos. Para mover piezas o cambiar una configuración durante la ejecución, usa Detener y editar.','Las demostraciones enseñan la regla y no conceden pagos. El pedido real solo progresa con las entregas que verifica el juego.']},
    {id:'currency', title:'Dodecaedros y compras', target:'shop', afterDelivery:true, lines:['La tableta muestra los dodecaedros disponibles y el coste de cada compra. Consulta también el material que requiere su construcción.','Las recompensas proceden de encargos verificados. El guía y el manual nunca conceden otra recompensa por releer o repetir una explicación.']},
    {id:'orders', title:'Pedidos A y C', target:'hub', lines:['Lee todas las tandas de un pedido antes de comenzar. El HUB debe verificarlo completo.','El cierre de A permite continuar en C. Los encargos ya completados se conservan según los puntos de recuperación de la misión.']},
    {id:'storage', title:'Repisas', target:'shop', lines:['Apunta a la repisa y pulsa E para abrirla junto a tu mochila. Elige una pila y usa Guardar o Retirar.','Retrocede para volver a tu mochila. Haz clic en una familia para consultar sus piezas.']},
    {id:'tubes', title:'Tubería neumática', target:'shop', lines:['En Tienda → Equipo puedes comprar 100 módulos. Equípalos y pulsa {interact}. Coloca la entrada en una pared. Mira bajo el piso, elige recto, izquierda o derecha y confirma cada tramo. Al llegar a una pared, elige Salida. Puedes deshacer antes de instalar.','Acerca un cubo suelto a la boca calipso. Mantén Alt y apunta a una de las dos bocas para seguirlo bajo el piso. Si espera al final, despeja la salida ámbar.']},
    {id:'reservoirs', title:'Depósitos de energía', target:'reservoir', lines:['El depósito contiene una reserva de energía. Conéctalo a los mecanismos mediante la red eléctrica disponible.','El nivel indica energía restante. Recolocarlo o volver a conectarlo no debe rellenarlo.']},
    {id:'blueprints', title:'Planos guardados', target:'mechanisms', lines:['Un blueprint conserva el diseño de un mecanismo. Guarda un montaje real, localiza su plano y prepara su colocación.','Revisa orientación, espacio y material antes de confirmar. Guardar un plano no crea una copia física gratis.']},
    {id:'challenges', title:'Los tres desafíos', target:'hub', lines:['Cada desafío tiene su propio pedido. Consulta en la tableta producto, cantidad, destino y recursos permitidos.','La finalización procede de la verificación del juego. Ningún botón del manual permite marcar un desafío como hecho.']}
  ]);
  const MANUAL_BY_ID = new Map(MANUAL.map(value => [value.id, value]));
  const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const clone = value => JSON.parse(JSON.stringify(value));
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const id = value => Number.isSafeInteger(value) && value > 0 || typeof value === 'string' && value.length > 0 && value.length <= 100 && !/[\u0000-\u001f]/.test(value);
  const ids = (value, max = 32) => Array.isArray(value) && value.length > 0 && value.length <= max && value.every(id) && new Set(value).size === value.length;
  const physicalIds = value => ids(value, 6) && value.every(entry => Number.isSafeInteger(entry) && entry > 0);
  const contains = (a, b) => b.length > 0 && b.every(value => a.includes(value));
  const same = (a, b) => a.length === b.length && contains(a, b);
  const cleanText = value => typeof value === 'string' && value.length <= 140 && !/[\u0000-\u001f]/.test(value);
  function reward(value) {
    if (!object(value) || !id(value.grantId) || !Number.isFinite(value.amount) || value.amount < 0 || !Number.isFinite(value.balance) || value.balance < 0) return null;
    return {grantId:value.grantId, amount:value.amount, balance:value.balance};
  }
  function sanitizeEvent(type, value) {
    if (!EVENTS.includes(type) || !object(value)) return null;
    switch (type) {
      case 'activity': return {};
      case 'table_placed': return {tableId:id(value.tableId) ? value.tableId : 'workshop'};
      case 'material_received': return Number.isSafeInteger(value.count) && value.count > 0 ? {count:value.count} : null;
      case 'conveyor_placed': return id(value.moduleId) && ['straight','left','right'].includes(value.kind) ? {moduleId:value.moduleId, kind:value.kind} : null;
      case 'battery_created': case 'batteries_joined': return physicalIds(value.partIds) ? {partIds:[...value.partIds]} : null;
      case 'battery_connected': case 'battery_disconnected': return physicalIds(value.partIds) && id(value.targetId) ? {partIds:[...value.partIds], targetId:value.targetId} : null;
      case 'conveyors_connected': return ids(value.moduleIds) && value.moduleIds.length >= 2 ? {moduleIds:[...value.moduleIds]} : null;
      case 'line_selected': return ids(value.moduleIds) && value.arrowsVisible === true ? {moduleIds:[...value.moduleIds], arrowsVisible:true} : null;
      case 'hub_opened': return id(value.trayId) && value.open === true ? {trayId:value.trayId, open:true} : null;
      case 'demo_manual_rejected': return value.demo === true && value.reason === 'manual' && value.paid !== true ? {demo:true, reason:'manual'} : null;
      case 'demo_autonomous_accepted': case 'autonomy_demonstrated': return value.demo === true && value.autonomous === true && value.paid !== true && (value.manualInterventions === undefined || value.manualInterventions === 0) ? {demo:true, autonomous:true} : null;
      case 'solo_delivery': {
        if (value.demo !== false || value.autonomous !== true || !id(value.deliveryId) || !id(value.attemptId)) return null;
        const out = {demo:false, autonomous:true, deliveryId:value.deliveryId, attemptId:value.attemptId};
        if (own(value, 'reward')) { const receipt = reward(value.reward); if (!receipt) return null; out.reward = receipt; }
        return out;
      }
      case 'order_completed': return value.missionId === 'A' && id(value.orderId) && value.autonomous === true ? {missionId:'A', orderId:value.orderId, autonomous:true} : null;
      case 'mission_entered': return value.missionId === 'C' ? {missionId:'C'} : null;
      case 'shelf_placed': return id(value.shelfId) ? {shelfId:value.shelfId} : null;
      case 'reservoir_connected': return id(value.reservoirId) && id(value.targetId) ? {reservoirId:value.reservoirId, targetId:value.targetId} : null;
      case 'blueprint_stored': case 'blueprint_deployed': return id(value.blueprintId) ? {blueprintId:value.blueprintId} : null;
      case 'challenge_completed': return [1,2,3].includes(value.challengeId) && value.autonomous === true ? {challengeId:value.challengeId, autonomous:true} : null;
      case 'reward_granted': return reward(value);
      default: return null;
    }
  }
  function initialState(graduated) {
    return {version:VERSION, stepId:'welcome', read:0, dialogue:{kind:'step', index:0}, dialogueSerial:1,
      completed:[], skipped:[], graduated:graduated === true, practiceComplete:false, solo:false,
      idle:0, hints:{}, checkpointId:'start', checkpoints:['start'], pending:null,
      facts:{batteryOne:[], batteryTwo:[], firstBelt:null, leftBelt:null, rightBelt:null,
        powerTarget:null, disconnected:false, trayId:null, blueprintId:null, soloDelivery:null, rewards:[]},
      receipts:{orderA:null, enteredC:null, challenges:[]}};
  }
  function validState(value) {
    try {
      if (!object(value) || value.version !== VERSION || !(value.stepId === 'complete' || BY_ID.has(value.stepId))) return false;
      const current = BY_ID.get(value.stepId)?.value;
      if (!Number.isSafeInteger(value.read) || value.read < 0 || value.read > (current?.lines.length || 0) || !Number.isSafeInteger(value.dialogueSerial) || value.dialogueSerial < 1) return false;
      for (const key of ['graduated','practiceComplete','solo']) if (typeof value[key] !== 'boolean') return false;
      if (!Number.isFinite(value.idle) || value.idle < 0 || value.idle > HINT_SECONDS[1]) return false;
      for (const key of ['completed','skipped']) if (!Array.isArray(value[key]) || value[key].length > STEPS.length || new Set(value[key]).size !== value[key].length || !value[key].every(item => BY_ID.has(item))) return false;
      if (value.skipped.length && !value.graduated || value.completed.some(item => value.skipped.includes(item))) return false;
      const index = BY_ID.get(value.stepId)?.index ?? STEPS.length;
      if (value.completed.some(item => BY_ID.get(item).index >= index) || value.skipped.some(item => BY_ID.get(item).index >= index)) return false;
      if (!STEPS.slice(0,index).every(item => value.completed.includes(item.id) || value.skipped.includes(item.id))) return false;
      if (value.practiceComplete !== value.completed.includes('autonomy_demo')) return false;
      if (value.solo && !value.practiceComplete && !value.graduated) return false;
      if (!object(value.hints) || Object.entries(value.hints).some(([key,level]) => !BY_ID.has(key) || ![1,2].includes(level))) return false;
      if (!Array.isArray(value.checkpoints) || !value.checkpoints.includes('start') || !value.checkpoints.every(key => CHECKPOINTS.includes(key)) || new Set(value.checkpoints).size !== value.checkpoints.length || !value.checkpoints.includes(value.checkpointId)) return false;
      if (value.checkpoints.some(key => key !== 'start' && !STEPS.some(item => item.checkpoint === key && value.completed.includes(item.id)))) return false;
      const f = value.facts;
      if (!object(f) || !Array.isArray(f.batteryOne) || !Array.isArray(f.batteryTwo) || f.batteryOne.length && !physicalIds(f.batteryOne) || f.batteryTwo.length && !physicalIds(f.batteryTwo) || f.batteryOne.some(item => f.batteryTwo.includes(item))) return false;
      for (const key of ['firstBelt','leftBelt','rightBelt','powerTarget','trayId','blueprintId']) if (f[key] !== null && !id(f[key])) return false;
      const belts = [f.firstBelt,f.leftBelt,f.rightBelt].filter(item => item !== null);
      if (new Set(belts).size !== belts.length || typeof f.disconnected !== 'boolean') return false;
      if (f.soloDelivery !== null && !sanitizeEvent('solo_delivery',f.soloDelivery)) return false;
      if (!Array.isArray(f.rewards) || f.rewards.length > 32 || !f.rewards.every(entry => reward(entry)) || new Set(f.rewards.map(entry => entry.grantId)).size !== f.rewards.length || f.rewards.length && !f.soloDelivery) return false;
      if (index > BY_ID.get('independent_delivery').index && !f.soloDelivery) return false;
      const proved = key => value.completed.includes(key) || value.pending && current?.id === key;
      if (proved('first_conveyor') && f.firstBelt === null || proved('battery_one') && !f.batteryOne.length || proved('battery_two') && !f.batteryTwo.length) return false;
      if (proved('connect_power') && f.powerTarget !== f.firstBelt || proved('disconnect_power') && !f.disconnected) return false;
      if (proved('left_conveyor') && f.leftBelt === null || proved('right_conveyor') && f.rightBelt === null || proved('open_hub') && f.trayId === null || proved('store_blueprint') && f.blueprintId === null) return false;
      const receipts = value.receipts;
      if (!object(receipts) || receipts.orderA !== null && !sanitizeEvent('order_completed',receipts.orderA) || receipts.enteredC !== null && !sanitizeEvent('mission_entered',receipts.enteredC) || !Array.isArray(receipts.challenges) || !receipts.challenges.every(entry => sanitizeEvent('challenge_completed',entry)) || new Set(receipts.challenges.map(entry => entry.challengeId)).size !== receipts.challenges.length) return false;
      if (value.pending !== null && (!object(value.pending) || !current || value.pending.type !== current.event || !sanitizeEvent(value.pending.type,value.pending.payload))) return false;
      const d = value.dialogue;
      if (d !== null) {
        if (!object(d) || !Number.isSafeInteger(d.index) || d.index < 0) return false;
        if (d.kind === 'step') { if (!current || d.index !== value.read || d.index >= current.lines.length) return false; }
        else if (d.kind === 'help') { const topic = MANUAL_BY_ID.get(d.topic); if (!topic || topic.afterDelivery && !f.soloDelivery || d.index >= topic.lines.length) return false; }
        else if (d.kind === 'hint') { if (!current || ![1,2].includes(d.level) || d.index !== 0 || !current.hints[d.level-1]) return false; }
        else return false;
      }
      return true;
    } catch { return false; }
  }
  function create(options = {}, positionalLabels, positionalChange) {
    if (object(options) && own(options,'version')) options = {state:options, labels:positionalLabels, onChange:positionalChange};
    else if (arguments.length > 1) options = {state:options || null, labels:positionalLabels, onChange:positionalChange};
    if (!object(options)) options = {};
    if (options.state !== undefined && options.state !== null && !validState(options.state)) throw new TypeError('El estado guardado del mentor no es válido.');
    let state = options.state ? clone(options.state) : initialState(options.graduated);
    if (options.graduated === true) state.graduated = true;
    const labels = {...DEFAULT_LABELS}, targets = {...DEFAULT_TARGETS};
    for (const key of Object.keys(labels)) if (cleanText(options.labels?.[key])) labels[key] = options.labels[key];
    for (const key of Object.keys(targets)) if (cleanText(options.targets?.[key])) targets[key] = options.targets[key];
    let destroyed = false;
    const text = line => line.replace(/\{(\w+)\}/g, (match,key) => labels[key] || match);
    const current = () => BY_ID.get(state.stepId)?.value || null;
    const snapshot = () => clone(state);
    function notify(effects = []) { if (!destroyed && typeof options.onChange === 'function') options.onChange(snapshot(), effects.map(clone)); }
    function visibleTarget(name) {
      if (!name) return null;
      return {selector:targets[name] || null, world:targets[name] ? null : name};
    }
    function dialogueLines() {
      const d = state.dialogue, item = current();
      if (!d) return [];
      if (d.kind === 'step') return item?.lines || [];
      if (d.kind === 'help') return MANUAL_BY_ID.get(d.topic)?.lines || [];
      return item?.hints[d.level-1] ? [item.hints[d.level-1]] : [];
    }
    function view() {
      const item = current(), d = state.dialogue, line = d && dialogueLines()[d.index];
      const topic = d?.kind === 'help' ? MANUAL_BY_ID.get(d.topic) : null;
      return {version:VERSION, stepId:state.stepId, stepIndex:BY_ID.get(state.stepId)?.index ?? STEPS.length,
        title:item?.title || 'Práctica completada', objective:item?.objective || 'Puedes repetir por tu cuenta o consultar Ayuda.',
        dialogue:line ? {id:'mentor-'+state.dialogueSerial, text:text(line), hold:true, source:d.kind, speaker:'PRIMORDIAL'} : null,
        target:visibleTarget(topic?.target || item?.target), helpVisible:true, canContinue:!!line,
        canSolo:state.practiceComplete || state.graduated, solo:state.solo,
        checkpointId:state.checkpointId, checkpoints:[...state.checkpoints], completed:state.stepId === 'complete',
        learningComplete:state.completed.includes('deploy_blueprint'), optional:!!item?.id.startsWith('challenge_'),
        waitingFor:item?.event || null, pendingEvidence:!!state.pending,
        hintLevel:state.hints[state.stepId] || 0,
        currency:state.facts.soloDelivery ? clone(state.facts.rewards.at(-1) || null) : null,
        manual:MANUAL.filter(entry => !entry.afterDelivery || state.facts.soloDelivery).map(entry => ({id:entry.id,title:entry.title,lines:entry.lines.map(text),target:visibleTarget(entry.target)}))};
    }
    function openDialogue(dialogue) { state.dialogue = dialogue; state.dialogueSerial++; state.idle = 0; }
    function addReward(receipt) {
      if (!receipt || state.facts.rewards.some(entry => entry.grantId === receipt.grantId)) return false;
      if (state.facts.rewards.length >= 32) return false;
      state.facts.rewards.push(clone(receipt)); return true;
    }
    function matches(item, type, data) {
      if (!item || item.event !== type) return false;
      const f = state.facts, batteries = [...f.batteryOne,...f.batteryTwo];
      switch (item.id) {
        case 'first_conveyor': return data.kind === 'straight';
        case 'battery_one': return true;
        case 'battery_two': return !data.partIds.some(part => f.batteryOne.includes(part));
        case 'join_batteries': return same(data.partIds,batteries);
        case 'connect_power': return same(data.partIds,batteries) && data.targetId === f.firstBelt;
        case 'disconnect_power': return same(data.partIds,batteries) && data.targetId === f.powerTarget;
        case 'reconnect_power': return f.disconnected && same(data.partIds,batteries) && data.targetId === f.powerTarget;
        case 'left_conveyor': return data.kind === 'left' && data.moduleId !== f.firstBelt;
        case 'right_conveyor': return data.kind === 'right' && ![f.firstBelt,f.leftBelt].includes(data.moduleId);
        case 'connect_left': return contains(data.moduleIds,[f.firstBelt,f.leftBelt]);
        case 'connect_right': return data.moduleIds.includes(f.rightBelt) && (data.moduleIds.includes(f.firstBelt) || data.moduleIds.includes(f.leftBelt));
        case 'select_line': return contains(data.moduleIds,[f.firstBelt,f.leftBelt,f.rightBelt]);
        case 'deploy_blueprint': return data.blueprintId === f.blueprintId;
        case 'challenge_1': case 'challenge_2': case 'challenge_3': return data.challengeId === Number(item.id.slice(-1));
        default: return true;
      }
    }
    function rememberEvidence(item, data) {
      const f = state.facts;
      if (item.id === 'first_conveyor') f.firstBelt = data.moduleId;
      if (item.id === 'battery_one') f.batteryOne = [...data.partIds];
      if (item.id === 'battery_two') f.batteryTwo = [...data.partIds];
      if (item.id === 'connect_power') f.powerTarget = data.targetId;
      if (item.id === 'disconnect_power') f.disconnected = true;
      if (item.id === 'left_conveyor') f.leftBelt = data.moduleId;
      if (item.id === 'right_conveyor') f.rightBelt = data.moduleId;
      if (item.id === 'open_hub') f.trayId = data.trayId;
      if (item.id === 'store_blueprint') f.blueprintId = data.blueprintId;
      if (item.id === 'independent_delivery') { f.soloDelivery = clone(data); addReward(data.reward); }
    }
    function receiptFor(item) {
      if (item.id === 'finish_a') return state.receipts.orderA;
      if (item.id === 'enter_c') return state.receipts.enteredC;
      if (item.id.startsWith('challenge_')) return state.receipts.challenges.find(entry => entry.challengeId === Number(item.id.slice(-1))) || null;
      return null;
    }
    function completeStep(effects) {
      const item = current(); if (!item) return;
      state.completed.push(item.id);
      if (item.id === 'autonomy_demo') state.practiceComplete = true;
      if (item.id === 'graduation' || item.id === 'deploy_blueprint') state.graduated = true;
      if (item.id === 'deploy_blueprint') effects.push({type:'learning_complete'});
      const next = STEPS[BY_ID.get(item.id).index+1];
      state.stepId = next?.id || 'complete'; state.read = 0; state.pending = null; state.idle = 0;
      openDialogue(next ? {kind:'step',index:0} : null);
      if (next) { const receipt = receiptFor(next); if (receipt) state.pending = {type:next.event,payload:clone(receipt)}; }
      effects.push({type:'step_changed',from:item.id,stepId:state.stepId});
      if (item.checkpoint) {
        if (!state.checkpoints.includes(item.checkpoint)) state.checkpoints.push(item.checkpoint);
        state.checkpointId = item.checkpoint;
        effects.push({type:'checkpoint',checkpointId:item.checkpoint,stepId:state.stepId});
      }
      if (!next) effects.push({type:'graduated'});
    }
    function finishReading(effects) {
      const item = current();
      if (item && state.read >= item.lines.length && (!item.event || state.pending)) completeStep(effects);
    }
    function next() {
      if (destroyed) return {ok:false,reason:'destroyed'};
      const d = state.dialogue; if (!d) return {ok:false,reason:'no_dialogue'};
      const effects = [];
      if (d.kind === 'step') {
        state.read++; d.index = state.read;
        if (state.read < current().lines.length) state.dialogueSerial++;
        else { state.dialogue = null; finishReading(effects); }
      } else {
        d.index++;
        if (d.index < dialogueLines().length) state.dialogueSerial++;
        else {
          state.dialogue = null;
          if (current() && state.read < current().lines.length) openDialogue({kind:'step',index:state.read});
          else finishReading(effects);
        }
      }
      state.idle = 0; notify(effects); return {ok:true,effects};
    }
    function event(type, payload = {}) {
      if (destroyed) return {ok:false,reason:'destroyed'};
      const data = sanitizeEvent(type,payload);
      if (!data) return {ok:false,reason:'invalid_event'};
      if (type === 'activity') { state.idle = 0; return {ok:true,matched:false}; }
      if (type === 'reward_granted') {
        if (!state.facts.soloDelivery) return {ok:false,reason:'delivery_required'};
        const changed = addReward(data); if (changed) notify([{type:'reward_receipt',grantId:data.grantId}]);
        return {ok:true,matched:false,duplicate:!changed};
      }
      const item = current(), effects = [];
      // These receipts can arrive while the player is reading the explanation
      // immediately preceding their step. Preserve verified world events only.
      let stored = false;
      const index = BY_ID.get(state.stepId)?.index ?? STEPS.length;
      if (type === 'order_completed' && state.facts.soloDelivery && index >= BY_ID.get('independent_delivery').index && !state.receipts.orderA) { state.receipts.orderA = clone(data); stored = true; }
      if (type === 'mission_entered' && state.receipts.orderA && !state.receipts.enteredC) { state.receipts.enteredC = clone(data); stored = true; }
      if (type === 'challenge_completed' && state.receipts.enteredC && index >= BY_ID.get('challenge_1').index && !state.receipts.challenges.some(entry => entry.challengeId === data.challengeId)) { state.receipts.challenges.push(clone(data)); stored = true; }
      if (!matches(item,type,data)) { if (stored) notify([{type:'receipt_stored',event:type}]); return {ok:true,matched:false,stored}; }
      if (state.pending) return {ok:true,matched:true,duplicate:true};
      rememberEvidence(item,data); state.pending = {type,payload:clone(data)}; state.idle = 0;
      effects.push({type:'evidence',stepId:item.id,event:type});
      if (!state.dialogue && state.read >= item.lines.length) completeStep(effects);
      notify(effects); return {ok:true,matched:true,effects};
    }
    function help(topicId) {
      if (destroyed) return {ok:false,reason:'destroyed'};
      const key = topicId || current()?.topic || 'start', topic = MANUAL_BY_ID.get(key);
      if (!topic) return {ok:false,reason:'unknown_topic'};
      if (topic.afterDelivery && !state.facts.soloDelivery) return {ok:false,reason:'delivery_required'};
      openDialogue({kind:'help',topic:key,index:0}); notify([{type:'help',topic:key}]); return {ok:true};
    }
    function hint(level, automatic = false) {
      if (destroyed) return {ok:false,reason:'destroyed'};
      const item = current(); if (!item?.hints.length) return {ok:false,reason:'no_hint'};
      const wanted = level === undefined ? Math.min(2,(state.hints[item.id] || 0)+1) : level;
      if (![1,2].includes(wanted)) return {ok:false,reason:'invalid_hint'};
      state.hints[item.id] = Math.max(state.hints[item.id] || 0,wanted);
      openDialogue({kind:'hint',level:wanted,index:0}); notify([{type:'hint',level:wanted,automatic}]); return {ok:true};
    }
    function tick(dt, status = {}) {
      if (destroyed || !Number.isFinite(dt) || dt <= 0 || status.active !== true || status.reading || status.busy || state.dialogue || state.pending || state.solo) return {ok:false,offered:false};
      const item = current(), level = state.hints[state.stepId] || 0;
      if (!item?.hints.length || level >= 2) return {ok:true,offered:false};
      // Only consume the caller's simulation clock; long wall-clock gaps cannot
      // turn a resumed tab into a burst of dialogue.
      state.idle = Math.min(HINT_SECONDS[1],state.idle+Math.min(1,dt));
      if (state.idle < HINT_SECONDS[level]) return {ok:true,offered:false};
      hint(level+1,true); return {ok:true,offered:true};
    }
    function solo(enabled = true) {
      if (destroyed) return {ok:false,reason:'destroyed'};
      if (enabled && !state.practiceComplete && !state.graduated) return {ok:false,reason:'practice_required'};
      state.solo = enabled === true; state.idle = 0;
      const effects = [{type:'solo_mode',enabled:state.solo}];
      if (state.solo && state.graduated && !state.practiceComplete && (BY_ID.get(state.stepId)?.index ?? STEPS.length) < BY_ID.get('independent_delivery').index) {
        const stop = BY_ID.get('independent_delivery').index;
        for (const item of STEPS.slice(0,stop)) if (!state.completed.includes(item.id) && !state.skipped.includes(item.id)) state.skipped.push(item.id);
        state.stepId = 'independent_delivery'; state.read = 0; state.pending = null;
        openDialogue({kind:'step',index:0}); effects.push({type:'start_independent',graduated:true});
      } else if (state.dialogue && state.dialogue.kind !== 'step') {
        state.dialogue = null;
        if (current() && state.read < current().lines.length) openDialogue({kind:'step',index:state.read});
        else finishReading(effects);
      }
      notify(effects); return {ok:true,effects};
    }
    function replay(checkpointId = state.checkpointId) {
      if (destroyed) return {ok:false,reason:'destroyed'};
      if (!state.checkpoints.includes(checkpointId)) return {ok:false,reason:'unknown_checkpoint'};
      const request = {type:'restore_checkpoint',checkpointId}; notify([request]);
      return {ok:true,request};
    }
    return {event,next,help,hint,tick,solo,replay,snapshot,view,destroy(){destroyed = true;}};
  }
  return Object.freeze({VERSION,create,validState,STEPS:Object.freeze(STEPS.map(value => Object.freeze({id:value.id,title:value.title,event:value.event,checkpoint:value.checkpoint || null}))),EVENTS,CHECKPOINTS,HINT_SECONDS});
});
