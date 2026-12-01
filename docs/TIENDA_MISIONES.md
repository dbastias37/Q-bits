# Tienda y planos de las misiones A y C

## Alcance del módulo

La tienda se monta dentro de la tableta existente. El jugador examina un diseño, gira su vista previa, comprueba qué piezas y materia necesita y prepara un plano para colocarlo en la escena. El botón del catálogo no crea una copia de prueba.

`assets/js/mission-workshop.js` contiene el catálogo, el glosario, el cálculo de recetas y las reservas. `assets/js/mission-workshop-panel.js` construye la interfaz en un contenedor entregado por el juego. `assets/css/mission-workshop-panel.css` la adapta al tamaño de ese contenedor. Los tres archivos son independientes del arranque, el estado de campaña y la física.

El adaptador de `game.js` es responsable de colocar y construir, reservar el suministro finito de equipo, consultar el progreso, guardar el estado de la misión y operar el monedero global existente. Este módulo no asigna IDs de piezas, no añade cuerpos a Cannon, no llena baterías y no mantiene otra cuenta de dodecaedros.

## Qué ve el jugador

El catálogo ofrece mesa, cinta recta, esquinas izquierda y derecha, baterías I/II/III, sensor de contacto, acoplador, depósito, repisa y planos. Cada ficha distingue:

- **Material y materia:** piezas físicas de una forma y un peso determinados. Una batería de tres cubos utiliza tres piezas existentes y conserva su carga.
- **Precio en dodecaedros:** pago por conocimiento o equipo, si la misión lo requiere. El saldo y las reservas de moneda se muestran separados de la materia.
- **Plano o equipo:** un plano conserva conocimiento; no entrega otra máquina. La mesa, la repisa y el depósito son equipo externo con suministro limitado, sin una receta ficticia de cubos.

La explicación contextual cambia con la ficha. «Preguntar al Q-bit» delega la ayuda al compañero de campaña. El manual define materia, producto, compuesto, paquete, tanda, autonomía, toma, HUB, energía, almacenamiento y planos. Con `currencyVisible:false`, el panel oculta tanto la cuenta como los precios y la explicación de dodecaedros. La misión lo revela después de la primera entrega independiente.

La repisa libera la cuota activa y conserva piezas y carga. Los contenedores de familias reducen cuerpos físicos, pero sus piezas siguen contando en la población: no se presentan como una forma de ampliar el presupuesto.

## Costes físicos comprobados

Estos datos salen de `conveyorBlueprintTemplate`, `quickSingleRecord` y `assemblerBlueprintTemplate`, no de precios escritos en la interfaz. Los mecanismos actuales usan peso `1` por pieza de receta, también en las pirámides del acoplador.

| Diseño | Cubos | Enganches | Pirámides | Piezas | Materia actual |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cinta recta | 18 | 12 | 0 | 30 | 30 u |
| Cinta izquierda | 29 | 12 | 0 | 41 | 41 u |
| Cinta derecha | 29 | 12 | 0 | 41 | 41 u |
| Batería I | 1 | 0 | 0 | 1 | 1 u |
| Batería II | 2 | 0 | 0 | 2 | 2 u |
| Batería III | 3 | 0 | 0 | 3 | 3 u |
| Acoplador | 178 | 36 | 40 | 254 | 254 u |

Los apoyos de una cinta añaden cuatro cubos a su receta. Las cantidades de esta tabla se verifican con el motor en `tests/mission-workshop.test.cjs`; la interfaz siempre vuelve a leer la receta vigente.

Se debe distinguir **peso de materia** de **volumen de la geometría visible**. Seis pirámides de `weight:1/6`, procedentes de dividir un cubo, suman `1 u`. No satisfacen seis plazas de `weight:1`. El módulo compara forma y peso y conserva fracciones; no convierte automáticamente cubos en enganches ni sustituye piezas de mayor materia por fragmentos más ligeros.

El presupuesto de diseño para A es **300 u**: 208 cubos y 72 enganches para construcción, más 20 unidades de producto. C usa **600 u** para poder sostener el acoplador y sus líneas con el coste físico real. La composición de cada dotación y cada tanda la fija la definición de la misión y debe satisfacer sus recetas; mostrar un total numérico no autoriza material de otra forma. El módulo no emite ninguna de esas dotaciones.

## Contrato del modelo

La API se publica como `QBitsMissionWorkshop` en el navegador y como `module.exports` en Node.

### Recetas y necesidades

`materialSummary(record)` acepta un registro de mecanismo con `groups[].parts`, o un plano con `parts`. Cada pieza necesita:

```js
{ key: 0, shape: 'cube', weight: 1, p: [0, 0.045, 0], q: [0, 0, 0, 1] }
```

Las formas válidas son `cube`, `coupler`, `pyramid` y `tetra`. `key` es único dentro de toda la receta. El peso debe ser positivo y finito. Si hay posiciones y orientaciones, sus componentes deben ser finitas. La validación mecánica completa, conexiones y colisiones sigue perteneciendo al motor.

El resultado correcto tiene esta forma:

```js
{
  ok: true,
  materialMode: 'pieces',
  count: 30,
  matter: 30,
  byShape: {
    cube: { shape: 'cube', count: 18, matter: 18, weights: [{ weight: 1, count: 18 }] },
    coupler: { shape: 'coupler', count: 12, matter: 12, weights: [{ weight: 1, count: 12 }] }
  },
  targets: [{ key: 0, shape: 'cube', weight: 1 } /* ... */],
  fingerprint: '...'
}
```

Para equipo o conocimiento sin piezas de montaje se declara expresamente:

```js
{ materialMode: 'equipment', parts: [] }
{ materialMode: 'knowledge', parts: [] }
```

Una receta vacía sin esa declaración es un error. El modo `equipment` no convierte un suministro ilimitado del banco en equipo autorizado: la cuota de la misión se valida en el adaptador.

`describeMaterials(needs)` presenta las formas y cantidades. `formatMatter(value)` conserva las fracciones habituales `1/2`, `1/6` y `1/12`. `catalogue()` y `glossary()` devuelven copias nuevas y editables de los datos de presentación.

### Planificar sobre inventario real

`plan(record, parts, {reservedIds})` selecciona IDs existentes, sin modificar el inventario. Cada entrada de `parts` tiene `{id, shape, weight, available}`. Los IDs pueden ser enteros no negativos o cadenas no vacías; las identidades duplicadas invalidan todo el inventario.

Se descartan piezas no disponibles, sujetas, con trabajo en curso, marcadas como reserva ajena, materia de producción y adaptaciones como batería, sensor, agarre, trayectoria o cortador. El adaptador filtra además las restricciones físicas que el modelo no puede conocer: pieza libre de una sola unidad, sin rotores, sobre un apoyo, cerca de la mesa o área autorizada, sin reserva de otro sistema, etc.

El plan devuelve `assignments:[{key,id,shape,weight}]`, `ids`, `matter` y `needs`. Si faltan piezas devuelve `ok:false`, `code:'material-missing'` y `missing:[{shape,weight,count,matter}]`. La falta de un enganche nunca se oculta porque haya cubos de sobra.

`validatePlan(prepared, record, parts)` comprueba la huella completa de la receta y la identidad, disponibilidad, forma y peso de cada pieza antes de transferirla al montaje.

### Sesión y transacciones

```js
const session = QBitsMissionWorkshop.createSession({
  sessionId: 'mission-a-attempt-1',
  getRecipe: id => recipeForMission(id),
  getInventory: () => eligibleMissionMaterial(),
  getBalance: () => currentGlobalDodecahedra(),
  getPrice: id => missionOffer(id).price,
  canPrepare: id => missionOfferAllowed(id)
});
```

`getPrice` y `getBalance` devuelven enteros no negativos. No hay precio implícito inventado para equipo: si se omite `getPrice`, el valor es cero, por lo que el adaptador debe suministrar todos los precios de sus ofertas. `canPrepare` puede devolver `false` o `{ok:false,message}` para comunicar una condición bloqueada. Sus comprobaciones se repiten en la confirmación.

| Método | Efecto |
| --- | --- |
| `quote(recipeId)` | Lee receta, material libre y saldo disponible. No reserva nada. |
| `prepare(recipeId, {requestKey?})` | Reserva los IDs asignados y el importe en esta sesión. No fabrica ni cobra. |
| `commit(token, apply)` | Revalida y llama una vez al adaptador síncrono de colocación. |
| `cancel(token)` | Libera una reserva pendiente. Repetir la cancelación no altera el resultado. |
| `snapshot()` | Devuelve reservas activas, materia e importe reservados y diario de transacciones. |
| `serialize()` | Guarda el diario y su secuencia, sin duplicar inventario ni monedero. |
| `restore(data)` | Valida todo el diario antes de reemplazarlo; conserva recibos y cancela reservas no cobradas. |

Una preparación correcta devuelve:

```js
{
  ok: true,
  token: 'mission-a-attempt-1:1',
  recipeId: 'conveyor-straight',
  status: 'prepared',
  assignments: [{key: 0, id: 104, shape: 'cube', weight: 1} /* ... */],
  ids: [104 /* ... */],
  matter: 30,
  price: 0,
  materialMode: 'pieces'
}
```

`requestKey` identifica una misma pulsación lógica durante un reintento: repetir la misma clave y receta devuelve la reserva anterior. Reutilizarla con otra receta se rechaza. El panel también bloquea pulsaciones dobles mientras espera el adaptador.

Las reservas de una sesión no pueden compartir IDs ni exceder su saldo disponible. La lista devuelta por `getInventory` no debe marcar como `reserved:true` los IDs reservados por **esa misma sesión**, porque el modelo ya los controla. Las reservas de otros sistemas sí deben excluirse. Si otra sesión necesita competir por los mismos materiales, el adaptador debe arbitrar ambas; este módulo no utiliza estado global oculto.

### Confirmación y adaptación al plano nativo

La confirmación pertenece al punto de destino real:

```js
const result = session.commit(token, purchase => {
  // Preflight de destino, permisos, IDs, cuota de equipo y monedero real.
  // Después, una operación atómica del adaptador o un rollback completo.
  return placeReservedMissionBlueprint(purchase); // {ok:true, receiptId, message}
});
```

El callback recibe exactamente los IDs y las claves de la reserva. Debe usar esa asignación al iniciar el blueprint nativo. No debe llamar a `spawnSavedMechanism` ni a `spawnQuickElement`, ni pedir a otro selector de piezas que busque materiales por su cuenta. Si `activateBlueprint` hace una búsqueda independiente, hay que adaptar su reserva antes de usarlo para estas compras.

La confirmación se hace **antes** de entregar las piezas a `blueprintJob`, al aceptar la ubicación que inicia la construcción. El final de la animación no es otra compra. Las piezas y conexiones resultantes deben conservar IDs, masa, energía y origen; las baterías no se rellenan al comprar o fabricar.

El callback es síncrono y atómico. `{ok:false,message}` o una excepción deben dejar el mundo y el monedero sin cambios; la reserva continúa disponible para probar otro destino. Debe validar primero y restaurar completamente cualquier mutación si falla. Las promesas no son un adaptador válido: su resultado incierto cierra la reserva y no se reintenta automáticamente.

La validación de material cambiado cierra una reserva obsoleta y libera sus IDs. Precio cambiado, falta de saldo o permiso bloqueado conservan la reserva para que el jugador la revise o cancele. Un `commit` exitoso guarda un recibo; repetirlo no vuelve a llamar al adaptador ni cobra otra vez. Después del éxito, cualquier cancelación del blueprint real sigue las reglas del motor y del monedero, fuera del diario de reservas.

El cobro debe usar la implementación global de dodecaedros del proyecto y sus recibos persistentes. No se debe restar una cifra local a un perfil que después recalcula su saldo desde desbloqueos y recibos. Las ofertas de equipo o planos que requieran nuevos conceptos de compra deben añadirse al monedero canónico con una clave idempotente, sin otro saldo paralelo.

### Guardado y recuperación

Una reserva pendiente todavía no ha retirado materia ni cobrado moneda. Al cargar un guardado se cancela y se vuelve a preparar si el jugador lo necesita. El adaptador limpia también el fantasma de colocación pendiente. No corresponde emitir un reembolso ni crear material.

Los recibos confirmados se restauran para impedir confirmaciones repetidas. El inventario físico, la carga, las repisas y los blueprints ya confirmados se guardan mediante la escena normal del motor. La sesión no contiene copias alternativas de esas piezas. El `sessionId` se conserva en ese guardado; los IDs de transacción continúan desde su secuencia anterior.

## Contrato de la interfaz

```js
const panel = QBitsMissionWorkshopPanel.create({
  root: document.querySelector('#mission-shop-host'),
  snapshot: () => ({
    missionLabel: 'Misión A',
    items: QBitsMissionWorkshop.catalogue(),
    matter: freeMaterialMatter,
    currency: globalBalance,
    reservedMatter: session.snapshot().reservedMatter,
    reservedCurrency: session.snapshot().reservedCurrency,
    currencyVisible: firstIndependentDeliveryComplete
  }),
  inspect: id => inspectMissionOffer(id),
  prepare: id => prepareMissionPlacement(id),
  onHelp: id => callPrimordialForItem(id),
  getProfile: shape => unitProfile(shape)
});
```

`root` es un contenedor de la tableta, no `body`. No se abre un modal, otra escena ni un WebGL adicional. `snapshot().matter` indica materia libre y la reserva se muestra por separado. Los saldos se leen cada vez que se actualiza la ficha. `snapshot().items` puede filtrar el catálogo según la misión; no tiene que mostrar todas las ofertas desde el primer paso.

`inspect(id)` combina los campos del catálogo con:

```js
{
  allowed: true,
  record: realMechanismRecord,
  preview: { vertices: [[0,0,0] /* ... */], faces: [[0,1,2] /* ... */] },
  needs: QBitsMissionWorkshop.materialSummary(realMechanismRecord),
  price: 0,
  owned: false,
  reason: 'Prepara el plano y confirma su destino en la escena.',
  help: 'Alinea las bocas y selecciona toda la línea para ver su dirección.',
  missing: [],
  facts: [['Estado al construir', 'Apagado']],
  prepareLabel: 'Preparar plano'
}
```

`allowed` debe ser explícitamente `true` para habilitar el botón. Un conocimiento ya adquirido muestra «Plano aprendido» y no se vuelve a comprar. El panel vuelve a consultar la ficha antes de preparar. `prepare(id)` recibe solamente el identificador; puede devolver directamente o resolver `{ok,message}`. Ese callback prepara la colocación, y no es el `apply` síncrono de `session.commit`.

Los métodos públicos son `refresh()`, `select(id)`, `show()`, `hide()` y `destroy()`. Ocultar el panel no cancela el plano real, pues es necesario apartar la tableta para colocarlo. `destroy` elimina sus nodos y escuchas; una respuesta tardía no vuelve a dibujarlo. El panel conserva selección, enfoque de la ficha y apertura del manual al actualizar.

### Vista previa de geometría existente

La vista usa Canvas 2D para proyectar vértices y caras ya existentes. Se gira con arrastre, botones o flechas; Inicio restablece la orientación. No usa una imagen inventada del mecanismo y no cambia posiciones físicas.

- `meshFromRecord(record, unitProfile)` transforma cada perfil real con la posición y el cuaternión de la receta. La geometría no se escala por `weight`: el motor ya define el perfil que corresponde a cada pieza.
- `meshFromBoxes(QBitsFurniture.desk().parts)` y `meshFromBoxes(QBitsFurniture.shelf().parts)` usan las mismas cajas del mobiliario y respetan sus dimensiones y giros.
- `inspect().preview` acepta un perfil preparado por el inspector del juego, por ejemplo el depósito. Puede incluir `color:[r,g,b]` o `colors` por cara.
- Si no hay geometría válida se presenta un estado explícito, sin dibujar un cubo genérico como si fuera el mecanismo comprado.

## Verificación del bloque

```sh
node --test tests/mission-workshop.test.cjs tests/mission-workshop-panel.test.cjs
```

Las pruebas leen las recetas reales, comprueban materia fraccionaria, formas incompatibles, doble reserva, saldo comprometido, IDs repetidos, material alterado, cancelación, confirmación repetida, rechazo de destino, reentrada, recibos y guardado inválido. Las pruebas del panel comprueban selección sin efectos, giro de malla, bloqueo de pulsaciones dobles, revalidación de disponibilidad, ayuda, errores recuperables, navegación y ocultación de la moneda antes de tiempo.

Las pruebas de DOM y Canvas simulados verifican contratos y coordenadas, no una partida visual ni el comportamiento físico de un mecanismo. La integración de misión debe comprobar además colocación real, conflictos de destino, construcción por animación, cancelar y volver a entrar, guardar/cargar y el recorrido autónomo de toma a HUB.
