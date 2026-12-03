# Tienda de la tableta

**Tienda** comparte la cabecera con Banco, Mesa e Inventario. Se abre desde la tableta, con **Q** o con **J** durante el juego. El monedero y el acceso de la mesa abren **Mejoras**. El Primordial sigue indicando cómo conseguir la dotación y cómo fabricar sobre la mesa.

## Comprar y entregar

Elige entre **Mecanismos**, **Cubos**, **Equipo**, **Mejoras** y **Planos**. La imagen de cada ficha es estática. Al seleccionarla aparecen su función, piezas, materiales, existencias, costo en dodecaedros y, cuando corresponda, los destinos disponibles. En una pantalla estrecha, **Volver a los artículos** regresa a la cuadrícula.

Un mecanismo puede colocarse en la sala, guardarse en una casilla de la mochila o enviarse a una repisa compatible. **Confirmar compra** autoriza el destino. En la sala, el clic confirma la posición y Esc libera la reserva. El mecanismo llega montado, con sus uniones, controles y piezas identificables. El mobiliario se instala directamente en la sala. Un plano azul compra conocimiento para fabricar con material propio.

## Existencias y progresión

| Contexto | Stock y pago |
| --- | --- |
| Banco de pruebas | Saldo infinito. Cada partida registra las unidades retiradas. Hay cuatro brazos y cuatro drones de prueba, por ejemplo. El mobiliario usa sus límites físicos. |
| Misión A | La mesa está disponible desde el inicio. El tutorial conserva el primer intercambio de minerales, la fabricación manual de baterías y la progresión del Primordial. Completar A habilita los mecanismos opcionales. |
| Misión C | La dotación y los materiales compatibles limitan los montajes. Repisa y depósito usan sus licencias existentes. El plano del acoplador también se obtiene como recompensa en C1. |
| Campaña y puzles | Se pueden consultar las fichas. La ficha indica qué compras y planos admite la etapa. Un intento autónomo en curso conserva los materiales en su sitio. |

El láser y el rotor cuestan 5 dodecaedros por unidad en las misiones que los habilitan. Los servos y la hélice cuestan 8, el dron 12 y el brazo 16. Cada licencia de estos diseños cuesta el doble de una unidad y permite preparar montajes posteriores con la materia de la partida. La primera retirada tras volver a un punto de control reconoce un recibo ya pagado para ese mismo pedido.

Las definiciones de misión declaran cuándo se abre el catálogo opcional y qué equipamiento ofrecen. Una misión nueva puede compartir la tienda y sus reservas. La campaña actual define A y C.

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

## Interfaz y verificación

La tableta crea una sola vista con `QBitsTabletStore.create`. `storeSnapshot` lee las reglas de la sala o misión y `buyStoreOffer` vuelve a verificarlas al confirmar. Los modelos estándar tienen retratos WebP del renderizador del juego. Los diseños guardados generan una imagen al entrar en la zona visible y la reutilizan mientras el diseño siga cargado.

La suite `tests/tablet-store.test.cjs` verifica las compras, la entrega de montajes completos, el stock persistente, la falta de espacio, las licencias y la recuperación de un pedido después de restaurar una misión. `tests/automation-mission-isolation.test.cjs` comprueba los controles que podrían interferir en una entrega. Las pruebas del taller cubren investigar el sensor en Tienda y adaptarlo después sobre la mesa.

[Vista de escritorio](mediciones/tienda-tableta/escritorio.webp) · [Planos](mediciones/tienda-tableta/planos.webp) · [Tienda en móvil](mediciones/tienda-tableta/movil.webp)
