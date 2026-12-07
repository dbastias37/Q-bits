# Q-bits · Manual del banco de pruebas

Disponible dentro del juego en **P → Manual** y desde **Guía paso a paso** en los controles del brazo.

Empieza con una máquina y un cubo. P muestra los ajustes mientras la simulación sigue en marcha. Los controles indicados son los predeterminados; si los cambiaste, revisa Configuración → Teclado.

**Clic secundario:** las listas de órdenes y de separación mantienen el mundo en marcha, con vuelo, movimiento y consumo de energía. El cursor queda libre para elegir una orden; abrir o cancelar «Separar…» conserva la actividad del montaje. **Esc** cierra primero la lista; otro **Esc** abre la pausa del juego. Perder el foco o cambiar de pestaña sigue pausando.

Para alimentar máquinas separadas desde un depósito grande, consulta [Cables y depósito de energía](CABLES_ENERGIA_QBITS.md): creación con Q → Equipo, tendido, extensión, inspección y recuperación del material.

## Planta autónoma

Desde el menú principal, abre **Planta autónoma** y pulsa **Play**. En computador, camina con WASD y arrastra la vista con el ratón. En una pantalla táctil, camina con la palanca y arrastra el lado libre para mirar. **Ver túnel** muestra el conducto bajo el piso y las piezas que lo recorren. **Pausa** detiene la simulación y permite continuar, reiniciar o salir.

Sigue una pieza desde la toma hasta la boca neumática. El brazo del riel la recoge a la salida y la lleva a una de las dos cintas de entrada del acoplador. Una segunda toma aporta la otra pieza. El dron de carga espera el paquete en la salida, lo toma con su pinza y lo suelta sobre la cinta elevada. El HUB valida y consume cada par. Abona dos dodecaedros por pareja y doce adicionales al completar tres bandejas. El saldo pertenece a esa visita. El condensador de la pared produce minerales en paralelo.

La cinta final empieza con una batería al 10 %. Un segundo dron retira esa batería, la devuelve al rack conectado al depósito y lleva una cargada a la cara superior de la base de la cinta. Para montar este mismo servicio en el banco, deja libre el espacio de vuelo entre el rack y la cinta, instala una pinza inferior y una batería en el dron y elige **Asignar dron de baterías a una cinta** desde el menú del rack. El servicio usa baterías de nivel I, busca un repuesto con al menos 85 % y reserva una bahía libre para devolver la usada cuando su carga baja al 14 %. En el editor de rutas aéreas, **Tomar carga** espera a que la pinza agarre físicamente un objeto y **Soltar carga** lo libera en el destino.

## Aplanadora de huinchas

Abre **Tienda → Equipo → Aplanadora de huinchas** con un diamante en la mochila. Apunta a una pared, ajusta la altura con la rueda y confirma la instalación. El diamante queda en la punta del pistón. Si desmontas la máquina vacía, lo recuperas.

1. Haz clic en los encajes inferiores para cargar Q-bits sueltos de la mochila. También puedes acercar un cubo que tengas en la mano. Elige uno de los cuatro botones de longitud. Cada cubo aporta cuatro caras, así que una tanda entrega una sola huincha de 4, 8, 12 o 16 caras.
2. Pulsa **Marcha** para fabricar una tira o activa **Automático** para repetir la longitud elegida mientras haya material. Los cubos suben de uno en uno por las dos compuertas del pedestal. Después de cada bajada del pistón, el plano se despliega y entra en la ranura interior. La máquina guarda hasta cuatro huinchas terminadas y las entrega por orden.
3. **Haz clic en el tramo de huincha que quieras tomar.** Ese tramo sigue la mira y el resto cuelga. Usa la rueda para acercarlo o alejarlo, igual que un cubo. Otro clic suelta la tira. También puedes mantener el botón pulsado para arrastrarla y soltarlo para dejarla en el piso. **H** o **clic secundario** la guardan en la mochila. Para sacarla otra vez, selecciónala en la barra y haz clic.
4. **Para unir dos huinchas**, toma una por la punta, apunta a la punta de la otra y haz clic cuando la mira indique **unir las puntas**. Para cerrar un aro, apunta a la otra punta de la misma huincha y confirma **cerrar el aro**.
5. **Para abrir el aro**, sostenlo, mantén **Shift** y sacude el mouse de lado a lado. Haz una pausa y repite el gesto con la huincha abierta para soltar sus uniones manuales. Cada tira que salió de la aplanadora queda entera.
6. Puedes guardar la partida a mitad de la fabricación, con una tira en la ranura, en la mano o en el piso. La mochila y la partida recuerdan si la huincha estaba cerrada y qué tiras uniste.

[Ver la fabricación y el agarre con la mira en el banco de pruebas](mediciones/aplanadora-huinchas/ciclo-y-agarre.mp4).

## Oruga cúbica

Coloca **Tienda → Mecanismos → Chasis para orugas** en el banco o monta tus propios rotores sobre un chasis rígido. Cada costado necesita al menos dos ruedas del mismo tamaño, con los ejes paralelos y los cubos en el mismo plano lateral. Puedes añadir ruedas entre los extremos o a otra altura. Guarda las huinchas que hayas fabricado en la aplanadora. El montaje se inicia desde la rueda que elijas.

1. Detén el mecanismo. Haz clic secundario en cualquier rueda del costado, incluso una intermedia, y elige **Construir → Calcular cinta de oruga**. En pantalla táctil, abre **Acciones**. El presupuesto indica cuántos rotores abarca, cuánto separa los ejes extremos y cuántos Q-bits necesitas.
2. Elige **Fijar primera punta**. Arrastra la punta por el contorno o mueve **Tender** y pulsa **Unir huincha**. **Punta izquierda / derecha** cambia el extremo que estás tendiendo. Cada orden acopla una tira entera. Si tienes varias, selecciona la longitud que quieres usar en la barra.
3. Pulsa **Cerrar oruga** cuando las puntas se encuentren. Monta el otro costado y pulsa **Iniciar marcha** una vez. **Invertir marcha** invierte todas las orugas del vehículo y **Detener marcha** las detiene. También puedes dar estas órdenes desde una rueda, el chasis o los controles de rotores de la tableta. **Alt** ilumina las flechas.
4. Si agregas rotores a un costado ya equipado, vuelve a **Calcular cinta de oruga**, elige **Ampliar a … rotores** y pulsa **Ampliar oruga**. Los tramos instalados pasan al contorno nuevo. Completa los que indique el presupuesto y vuelve a cerrar.
5. Para recorrer una ruta, detén el chasis con ambos costados cerrados. Vincula su receptor al trayecto terrestre como en un mecanismo de ruedas. El panel del receptor muestra el inicio y la llegada con espacio para que el chasis gire junto a las balizas. Si un tramo atraviesa una baliza, gira su cara o mueve un punto del trazado. El controlador regula por separado la velocidad de cada costado, redondea las curvas de paso, respeta las paradas y usa la reversa cuando el trayecto vuelve sobre el tramo anterior.

Puedes guardar una oruga abierta y continuar después. **Desmontar a la mochila** y **Desmontar al suelo** devuelven los cubos originales. Las repisas y **Guardar mecanismo completo** conservan el vehículo armado. Los planos de construcción reproducen el chasis y permiten tender la cinta en la copia.

**Para sacar la huincha directamente del vehículo**, apunta al borde visible de la banda, mantén el clic principal y tira hacia afuera. Puedes retroceder mientras mantienes el agarre. Si sueltas pronto, la banda vuelve a las ruedas. Cuando salga por completo, la tendrás en la mano y podrás abrirla con **Shift** y una sacudida. Las orugas de partidas antiguas que carecen de un registro de uniones se recuperan como una tira entera.

| Rotores por costado | Disposición | Distancia entre extremos | Q-bits por costado | Caras |
| ---: | --- | ---: | ---: | ---: |
| 2 | En línea | 18 cm | Ajustar la distancia | — |
| 2 | En línea | 27 cm | 3 | 12 |
| 2 | En línea | 36 cm | 4 | 16 |
| 2 | Chasis de la tienda | 45 cm | 4 | 16 |
| 3 | Centro elevado 18 cm | 54 cm | 5 | 20 |
| 9 | En línea, uno cada 9 cm | 72 cm | 6 | 24 |

La longitud sigue el contorno exterior. Una rueda interior en línea añade un apoyo. Una rueda que sobresale cambia el recorrido y puede cambiar el presupuesto. El ajuste reserva 2 mm sobre la esquina de cada rueda, admite hasta 9 mm de ajuste radial y limita la variación del paso entre bisagras al 10 %. El cálculo avisa si hace falta cambiar la geometría antes de tomar material.

En la prueba de contacto de tres ruedas por costado, a 120 Hz, el borde inferior quedó a 0,21 mm del piso y entre 0,19 y 0,43 mm de la mesa en reposo. Durante el arranque y la inversión, la separación mínima medida fue 0,12 mm. Las caras comparten el movimiento de las ruedas y cada costado se dibuja en una llamada de WebGL.

![Montaje real de una oruga de tres rotores con el eje central elevado y el otro costado cerrado](mediciones/oruga-cubica/multirrotor.webp)

## Riel lineal

1. En **Tienda → Mecanismos** elige **Riel recto** y **Adaptador de riel**. Ambos son gratis en el banco. También puedes apoyar Q-bits unidos sobre la mesa, pulsar **E → Rieles** y elegir **Fabricar**. Cada tramo usa tres cubos y el adaptador usa uno. **Fabricar juntos** convierte cuatro cubos en un riel de tres con su adaptador. Con siete cubos obtienes una guía de seis con su adaptador.
2. Haz clic derecho en una guía libre y elige **Instalar en vertical** para levantar la carga, o **Instalar en horizontal** para trasladarla. La marca calipso es A y la ámbar es B. Acerca el adaptador y pulsa **Encajar adaptador cercano**. También puedes sostener Mayús y soltarlo sobre A.
3. Acerca una bandeja soldada o la base del brazo a la cara exterior del adaptador. En su menú, pulsa **Montar bandeja o brazo…** y elige el montaje. La bandeja transporta cubos y minerales apoyados en ella. El brazo conserva sus articulaciones y la capacidad propia de su pinza.
4. En **Configurar recorrido y carga…** elige velocidad, capacidad y qué hacer en B. Pulsa **Ir a B**. Puedes detenerlo allí, volver a A, esperar una disminución de peso, el retiro de piezas elegidas, la bandeja vacía, un sensor o el siguiente ciclo de un brazo. **Repetir al volver a A** inicia otra ida. Si falta energía, conecta una batería activa. Si hay sobrecarga, retira peso o ajusta la capacidad.
5. Para alargar, acerca otra guía al extremo B y elige **Alargar en B con otro riel**, o mantenla con Mayús y suéltala en la unión. Con el adaptador detenido, apunta al tramo y elige **Separar**. Ambos lados conservan un múltiplo de tres cubos. Si el adaptador ocupa la unión, muévelo hasta quedar dentro de un tramo.
6. Para una plataforma pesada, suelda dos adaptadores orientados igual a la misma bandeja. Encaja uno y acerca otra guía paralela de igual largo al segundo. Al encajar ambos, la plataforma suma las dos capacidades. Con dos guías ajustadas a 8 u puedes mover una plataforma de 12 u que superaba el límite de una sola.

**Montar la guía en un mecanismo.** Sostén la guía o el cubo de soporte, mantén **Mayús** y suelta cuando el dorso o un costado del riel encaje con una cara del cubo. Para trasladar un kit que ya tiene adaptador, detén el recorrido, acerca el soporte y elige **Montar riel en cubo o mecanismo…** con clic derecho en la guía. Selecciona el soporte por nombre y número. La ranura queda libre para el adaptador. La guía acompaña los giros y desplazamientos del soporte, incluso durante el recorrido A–B. Para retirarla, detén el adaptador y pulsa **Desmontar riel del soporte**. [Ver el montaje en un cubo y el vuelo del dron](mediciones/riel-lineal/montaje.mp4).

En la tienda de la misión C, el tramo cuesta **3 Dodecaedros** y el adaptador **1**. Los precios y el saldo aparecen antes de confirmar. [Video del banco con bandeja, brazo y dos guías](mediciones/riel-lineal/recorrido.mp4).

## Granja mineral

En **P → Archivo → Puzle**, pulsa **Condensar minerales** y elige un suelo despejado. Cuatro Q-bits iluminan el borde y el azul avanza hacia el centro. En un minuto verás crecer un cristal y al toroide recogerse a su alrededor. El quinto compañero puede empujar los minerales hasta el borde para que los recojas o llevarlos directamente a la rampa. Cada mineral enciende uno de los cuatro puestos. Cuando hay cuatro iguales, se disuelven juntos y los Q-bits salen uno a uno. Retira el primero de la boca iluminada para dejar sitio al siguiente. [Controles y tabla de recompensas](MISIONES_AUTONOMAS.md#granja-mineral).

## Guardar la partida

Al pausar con **Esc** se guarda el banco. También puedes pulsar **Guardar** en la pausa. Si la escena sigue igual, se conserva la copia con su fecha original. Al ocultar o cerrar la pestaña, el juego intenta guardar los cambios pendientes.

Una edición o una acción durante la partida programa un guardado automático a diez minutos. Durante el reposo no se repiten escrituras periódicas. Si el plazo vence mientras sostienes una pieza o preparas una colocación, el juego conserva el último guardado e intenta de nuevo después de continuar la interacción. Cuando otra pestaña ya escribió una copia más reciente, **Partidas guardadas → Continuar** permite abrirla.

## Monitores durante el juego

**F2** abre **Materia en escena**. Las columnas muestran todas las piezas y, dentro de ellas, los Q-bits cúbicos. El total incluye piezas desplegadas, guardadas en familias o repisas, destinadas al desarme e incorporadas a cables. El cupo del banco sigue las reglas de creación de la sala. El estado físico distingue piezas activas, próximas a dormir, en reposo y fijas o guiadas.

La fila **Con contacto** cuenta una vez cada pieza con un punto físico registrado en el último paso de Cannon. Un cubo apoyado puede producir varios puntos. En un bloque soldado, el punto se atribuye a la celda o celdas que toca. Un cubo que ya duerme puede seguir apoyado mientras Cannon deja de calcular contactos con el piso. Las envolventes de máquinas, los cuerpos de carga y la sala pueden sumar pares y puntos físicos.

**F3** abre **Consola de procesos**. Cada línea muestra el nombre de una función del juego y cuántas veces entró durante el intervalo indicado. **Mayús + F3** cambia de vista. Puedes consultar el ciclo general, las entradas, el transporte, las etapas de colisión de Cannon y el orden de las funciones observadas. El registro conserva los doce eventos más recientes, incluidas órdenes y operaciones de materia.

Pulsa la misma tecla para cerrar cada ventana. Ambas se pueden usar juntas mientras caminas, sujetas una pieza o dejas una línea funcionando. Los datos se actualizan dos veces por segundo y se recogen mientras su ventana está abierta.

## Encontrar un mecanismo en la tableta

Abre la tableta y toca el engranaje de **Mecanismos**. El directorio muestra las máquinas instaladas en la sala. Busca por nombre o número y toca una fila. Si ya tienes seleccionado un mecanismo al abrir la tableta, aparece su ficha.

**Actividad** muestra el montaje con sus piezas reales y las lecturas de su controlador. En un brazo puedes seguir la secuencia y los ciclos. En una cinta puedes consultar el sentido, la carga y la velocidad. En un dron puedes consultar las hélices, la altura y la energía. **Ajustes** abre los controles de esa máquina. **Ver en sala** la encuadra, incluso si se mueve. Pulsa **Volver a la ficha** o **Esc** para recuperar tu vista anterior.

En una pantalla estrecha, **‹ Directorio** vuelve a la lista. Los planos de construcción y los conjuntos de rotores se encuentran en **Herramientas y planos**.

## Colocar y conectar desde el banco rápido

1. Abre **Tienda** con **Q** o **J** y elige un artículo. Para un mecanismo, selecciona **Colocar en la sala**, **Mochila** o una repisa y confirma. En la sala aparece la guía de colocación.
2. Apunta al suelo o a una superficie horizontal cercana. **Azul** permite colocar; **rojo** indica espacio ocupado. El plano se mueve libremente y la rueda gira por caras en pasos de 90°. Mantén **Shift** para alinearlo a la cuadrícula de 9 cm del piso. **Shift + rueda** gira de forma continua en 360°. Al soltar Shift se conserva el ángulo y la posición vuelve a ser libre.
3. **Clic** confirma exactamente esa posición. **Esc o clic derecho** cancelan. Si no cabe, mueve la vista previa: el juego no buscará otro sitio por su cuenta.
4. Para prolongar una cinta, apunta cerca de su **flecha de salida y mantén Shift**. La vista previa alinea su entrada; confirma con clic manteniendo Shift. Las bases se unen físicamente y cada rodillo conserva su eje. Funciona con tramos rectos y ambas esquinas, sobre cintas niveladas.

Las repisas siguen colocándose en paredes. Depósitos, enfriadores y cuerpos sólidos van en el suelo. **Mesa de trabajo** prepara una vista previa para colocarla o reubicarla. Clic derecho sobre una pieza de la mesa abre sus opciones. **E** abre el taller. Para retirarla, haz clic derecho sobre una zona libre de la mesa y elige **Retirar mesa**. Los cables primero colocan sus cubos y después abren el tendido. Con las manos libres, **N** prepara un Q-bit de prueba. **B** y los botones Crear también usan la colocación previa. Para usar el inventario, selecciona una pila con **1–5**, abre el plano con **E** mirando al piso y coloca una unidad por **clic izquierdo**. Con **Ctrl + clic** o arrastre puedes trazar sobre caras y confirmar la figura con **clic derecho**. **Esc** guarda el material pendiente. Para recuperar unidades sueltas, mantén **Ctrl** y pasa la mira por ellas. Se recogen Q-bits, los seis minerales y cuerpos de carga de 1×1×1 que requieren un solo Q-bit. La pieza vuela desde donde estaba y la barra indica qué entró. Con una pila equipada, pasa a la siguiente unidad o suelta **Ctrl** para recoger la última. Los planos de construcción siguen necesitando material existente.

### Toma de Q-bits

Elige **Toma de Q-bits** en **Q → Equipo** o en el catálogo del editor 3D.

- **En pared**, apunta a la altura donde quieres la boca. La rueda ajusta de 10 en 10 cm. Puedes acercarla hasta 30 cm del piso o del techo. La curva azul estima dónde aterrizará un cubo en el piso con la gravedad actual. Una cinta que se cruce antes puede recogerlo en el aire.
- **En techo**, apunta al techo o al punto de entrega sobre el piso o una cinta. La línea marca la caída vertical. La rueda ajusta la altura de la boca entre 2 y 3 m. **Shift** alinea la colocación con la cuadrícula.

Confirma con clic. Para empezar una línea, coloca la toma en una pared a **0,8 m**, pon un tramo de cinta con soportes en el sentido del lanzamiento y acerca su entrada a la boca. Enciende la cinta y ajusta la altura mirando dónde toca el primer cubo.

Haz clic en la boca instalada para elegir la forma, ajustar la altura o detener el suministro. Puedes pedir cubos, pirámides cuadradas, T-bits triangulares o enganches. El ritmo inicial es de 12 piezas por minuto y admite de 1 a 60. El tiempo de retiro se mide en reposo sobre el piso y admite de 1 a 600 segundos, con 30 segundos al empezar. Si una mano, pinza o cinta vuelve a dejar suelta la pieza, el plazo empieza de nuevo. Una pieza unida a un montaje o adaptada en la mesa se conserva.

Una boca ocupada espera. Caben 12 tomas y hasta 64 piezas sueltas de suministro entre todas, dentro del límite de piezas de la sala. Cuando se libera espacio, la emisión se reanuda.

### Medidas y población de la sala

En el banco o el editor, abre **P → Cuerpos → Cuerpos** y busca **Sala del banco**. Escribe los valores y pulsa **Aplicar a la sala**.

| Ajuste | Rango | Valor inicial |
| --- | --- | --- |
| Ancho y largo, por separado | 8–40 m | 28 m cada uno |
| Alto | 4–18 m | 14 m |
| Piezas | 1–2.000 | 2.000 |
| Cuerpos de carga | 1–64 | 12 |

El contador incluye las piezas de los montajes, las familias y el desarme pendiente. Los cuerpos de carga tienen su propio cupo. Puedes bajar ambos límites con la sala llena. Las piezas y cargas existentes se conservan y vuelves a crear cuando hay cupo.

Al cambiar las medidas, las tomas y repisas siguen su pared o techo. Si un objeto, el jugador o una marca del editor quedara fuera, el panel indica qué despejar y conserva la sala anterior. La partida y el archivo de escena guardan las medidas, los límites y el montaje de cada toma.

### Construir sobre las caras de un montaje

1. Pulsa **N** para preparar un Q-bit y mantén **Ctrl** mientras apuntas a una cara cuadrada. El cubo azul semitransparente muestra dónde quedará soldado, incluso en una cara lateral o inferior de un montaje girado.
2. Haz **clic izquierdo** para trazar un cubo. Mantén el botón y mueve la mira para trazar una fila sobre ese plano. Suelta el botón y apunta a una cara de los propios cubos azules para añadir otra capa. Puedes soltar Ctrl entre pasadas.
3. Haz **clic derecho** para rellenar las posiciones azules. Los cubos se unen al montaje en una sola operación. **Esc** descarta el trazado. Si otra pieza ocupa el espacio antes de confirmar, aparta el obstáculo y reintenta.

Cada trazado pertenece a un montaje. Solo se puede usar donde esté habilitada la creación de cubos y cuenta para el límite de población de la sala.

**Manipulación:** rueda hacia abajo acerca y hacia arriba aleja. En **Configuración → Juego**, «Invertir rueda al acercar y alejar objetos» e «Invertir giro de las piezas» se guardan por separado. El segundo ajuste afecta tanto Shift + WASD como el giro de la vista previa. La velocidad de movimiento mantiene su ajuste independiente.

Las estructuras se sujetan desde su centro para evitar giros provocados por tirar de un extremo. Su masa sigue siendo la suma de sus piezas; soltar elimina el giro residual de la mano. Las estructuras rígidas libres amortiguan más el giro y rebotan menos que los cubos sueltos. Los motores conservan su amortiguación calibrada, límites de carga y consumo.

Los brazos articulados pueden tomarse también desde la pinza o cualquiera de sus tramos. **Shift + WASD** orienta el montaje completo y mantiene sus ejes unidos, por ejemplo para acceder a la cara inferior al instalar hélices. El giro necesita espacio alrededor: si toca una superficie, aparta el montaje y continúa. Las pequeñas penetraciones contra techo o paredes permiten retirar el objeto hacia el interior de la sala.

## Agrupar en familias

Selecciona varias piezas y abre **clic secundario → Agrupar en familia…**. Escribe un nombre y elige un color, incluido negro. Cada familia guarda hasta **100 piezas base**, muestra **×N** y puede contener módulos completos: un rotor de dos enganches sigue contando como dos piezas. La animación reúne el material en el contenedor.

Para llevar una familia en el banco, **mantén clic izquierdo** sobre ella y **suelta el botón** para dejarla, como un cubo normal. **Rueda** acerca o aleja la mano, **Shift + WASD** gira y **Ctrl** muestra su proyección de caída. **Clic secundario → Tomar familia** la mantiene sostenida hasta el siguiente clic. En campaña se usa el mismo control de las piezas normales: clic para tomar y otro clic para soltar. El nombre, la cantidad y la acción actual aparecen en el indicador inferior.

Desde su menú secundario puedes **Nombrar familia y elegir color…**, retirar un elemento, **Retirar hasta 10 elementos**, **Desagrupar familia** o unirla con otra compatible. **Hasta 10 elementos** puede incluir módulos de varias piezas; **Dividir en familias de hasta 10** reparte por cantidad de piezas base.

Para usar una vista previa, elige **Colocar familia · guía azul** o una opción de retirada. Apunta la guía al suelo: **azul** permite colocar y **rojo** indica un obstáculo. **Rueda** gira, **Shift** alinea a la cuadrícula, **clic/E/Enter** confirma y **Escape o clic secundario** cancela conservando el inventario. **Shift + varias sacudidas**, al sostener la familia o usar su guía de colocación, suelta el contenedor y divide en lotes de hasta diez piezas cuando los módulos caben; no corta módulos indivisibles para completar un lote. La capacidad manual sigue contando todo el peso.

La familia usa un cuerpo físico y una forma de colisión. Mientras la llevas, se añade solo el anclaje temporal de la mano y su unión física; el contenido permanece guardado como datos, sin activar sus piezas individuales.

El banco guarda familias, contenido, nombres, colores y posiciones. La campaña guarda el punto de control del nivel, no la escena física en curso. La [guía de familias](FAMILIAS_QBITS.md) detalla conservación, baterías, módulos y recuperación ante falta de espacio.

## Elegir cómo desarmar

**Alt → Desarmar en familias** recupera el montaje en contenedores por tipo. La selección y el menú secundario ofrecen también **Desarmar y agrupar por tipo**. Para dejar los componentes separados, elige **Desarmar en piezas sueltas**.

En **Configuración → Juego → Desarme de conjuntos**, elige una opción y pulsa **Guardar**:

- **Inmediato.** Todas las piezas comienzan a caer juntas. Al agitar, conservas en la mano la pieza tomada.
- **Por etapas · banco de pruebas.** Puedes agitar un segundo acoplador mientras el primero se está desarmando. Cada conjunto envía sus piezas hacia huecos libres del suelo. Todos los desarmes comparten un límite de 16 piezas en vuelo y cuatro entregas por fotograma. Si aparece «libera espacio», mueve los obstáculos y la entrega continuará. Los demás conjuntos siguen usando sus propias salidas.

Activa el desarme en piezas sueltas tomando una estructura y haciendo **Shift + varias sacudidas**, o con **Alt → Desarmar en piezas sueltas** sobre el cuerpo seleccionado. Pausar detiene el proceso; salir a otro nivel y volver al banco conserva las piezas pendientes. El contador las muestra como «en desarme». Para repetir la comparación, vuelve a armar o crear el mismo montaje. La campaña y los puzles mantienen el desarme inmediato. Con muchos cubos separados el coste físico final sigue existiendo.

Con **F2** puedes seguir las piezas «en desarme», las activas y las dormidas. **Num8** abre las mediciones del fotograma, incluido el percentil 95. A 60 FPS el presupuesto es de 16,67 ms. [Mediciones con seis acopladores y 2.000 piezas](mediciones/desarme-acopladores/README.md).

La selección se muestra **abajo a la derecha**, frente al contador de población de la izquierda. Conserva los controles de selección y las páginas cuando hay muchas estructuras.

## 1 · Mi primera entrega con el brazo

El brazo repite dos posturas que tú guardas: A para tomar y B para soltar. Unirlo a una cinta no le enseña esas posiciones.

1. Crea el brazo. En la sala, abre Q → Máquinas, elige Brazo Q-bits y confirma con clic. Aparece completo y detenido, con A preparada para un cubo en el suelo y B a un cuarto de vuelta.
2. Déjalo en el suelo, con espacio alrededor. Para aprender, usa el brazo recién creado y separado de otras máquinas. Su base se fija durante el movimiento; no necesitas unirla a una cinta. Su energía interna permite la primera prueba.
3. Prepara un cubo normal. Elígelo desde Q → Piezas, confirma con clic. Acércalo debajo de la cara naranja del extremo del brazo. Apóyalo en el suelo y suéltalo sin Shift, para que quede separado. C permite agacharte.
4. Abre el brazo. Clic derecho sobre una pieza del brazo → Configurar agarre y secuencia. En «Qué puede tomar», elige Cualquier sólido y pulsa Aplicar filtro y alcance.
5. Comprueba la zona de A. Selecciona el brazo y mantén Alt para ver la cuadrícula de 3 × 3 cubos. Deja una pieza suelta una celda al lado de A y pulsa Comprobar toma. El filtro elige qué puede recoger la muñeca. El alcance de la cara naranja se ajusta entre 1,8 y 5 cm.
6. Haz una entrega. Desmarca Repetir la secuencia y pulsa Iniciar secuencia. El brazo toma el cubo, gira a B y lo suelta. Con un brazo nuevo no hace falta enseñar A y B otra vez.
7. Comprueba el resultado. Abre P → Mecanismos. Debe mostrar «Ciclo completado» y una entrega. Sin Repetir queda en B. Usa Ir a A · sin tomar para volver; para varias entregas, activa Repetir antes de iniciar.

Si algo se atasca, abre el panel y pulsa Detener. Se libera el objeto y se frenan los ejes. Retira el obstáculo o corrige la causa antes de reiniciar.

## 2 · Llevar objetos desde una cinta

1. Detén ambas máquinas. Puedes apoyar el brazo en el suelo o en una estructura estable junto a la cinta. También puedes unir su base a una cara fija del chasis con Shift; deja libres la banda, los rodillos y las articulaciones.
2. Coloca un cubo sobre la banda detenida. El cubo debe quedar suelto, nunca unido al brazo o a la cinta.
3. Enseña A a esa altura. En P → Mecanismos → Brazo Q-bits, pulsa Marcar A · tomar y apunta a la cara superior del objeto. Ajusta la altura con la rueda y haz clic cuando el blueprint esté azul.
4. Enseña B. Pulsa Marcar B · soltar y apunta a la superficie de entrega. Ajusta la altura según el tamaño de la carga y haz clic cuando la vista previa esté azul.
5. Prueba el recorrido vacío. Usa Ir a A e Ir a B. Estos botones mueven los motores, no guardan posiciones ni toman objetos. Si el brazo choca, cambia A/B o la ubicación de las máquinas.
6. Prueba un cubo con la cinta detenida. Desmarca Repetir e inicia el brazo. Una vez lograda la entrega, activa Repetir e inicia también la cinta desde sus propios controles.

Unión y programación son cosas distintas. Un brazo puede estar bien unido y tener el agarre fuera de la trayectoria. La cara naranja debe pasar por encima de la carga. Si la cinta va demasiado rápido para tomarla, baja sus rpm o detén la cinta durante la prueba.

Ajusta **Carga máxima de la pinza (u)** y suelta la barra para guardar el valor. El brazo del catálogo empieza con 8 u. Solo cuenta el objeto que sostiene la pinza. El menor límite entre pinza y ejes determina el máximo configurado. Una unidad equivale al peso de un Q-bit estándar. El peso de los eslabones y del objeto exige torque durante el movimiento, y el brazo y la cinta pueden compartir batería.

## 3 · Cintas y baterías

1. Crea una cinta desde Q → Máquinas. Déjala nivelada y apoyada. También puedes construirla con un plano en P → Mecanismos, acercando las piezas solicitadas e integrándolas con clic derecho.
2. Crea una Batería I, II o III desde el catálogo rápido. Estas copias de prueba aparecen cargadas y apagadas.
3. Toma la batería, acércala a una cara libre del chasis y suelta con Shift para unirla. Clic derecho sobre la batería → Activar batería. Estar cerca no basta para transmitir energía.
4. Clic derecho sobre la cinta → «Configurar cinta y extender…». Pulsa Iniciar marcha de la línea para arrancar los tramos unidos al mismo chasis. Clic derecho en un tramo permite detenerlo o invertir solo ese tramo.
5. Deja un cubo suelto sobre la banda y mantén libre la salida. Si la batería se agota, apágala, sepárala del chasis y encájala en el rack de carga.

En el taller también puedes fabricar baterías con uno, dos o tres cubos normales unidos en línea sobre la mesa. Las baterías fabricadas conservan los julios de esas piezas; no aparecen llenas por fabricarlas.

**Clic derecho sobre una batería → Encender todas las baterías / Apagar todas las baterías** cambia los interruptores del mismo montaje. **E** sobre una batería hace ese cambio conjunto; sobre un mecanismo enciende o apaga sus baterías y controladores. Si hay estados mezclados, enciende todos. Los diálogos, la mesa y las colocaciones conservan su prioridad. [Alcance, cables y controles de energía](CONTROLES_ENERGIA.md).

### Rack de carga

En **Tienda → Equipo**, coloca la columna sobre el suelo. Usa la rueda para orientar el frente hacia el pasillo y deja espacio para acceder al puerto trasero. Enciende un depósito grande y tiende un cable de Q-bits desde su salida al conector de la parte trasera.

Cada una de las cuatro bahías empieza en nivel I. Acerca una batería apagada y suéltala frente al encaje de su nivel. También puedes apuntar a la bahía y pulsar **E** para elegir la batería cercana. La barra y el porcentaje indican la carga. **E** sobre una bahía ocupada extrae el mismo bloque por delante. Si hay otra pieza en la salida, despéjala para extraerlo.

Cada celda recibe hasta 20 J/s y almacena 1.800 J. Una carga completa desde vacío tarda 90 segundos con alimentación continua. El depósito comparte su energía restante entre las celdas en carga. Al desconectarlo, cada batería conserva lo que ya recibió.

Con clic derecho sobre una bahía vacía puedes ampliarla. El banco incluye el equipo y todas sus mejoras. En el taller de la misión C, la licencia permanente cuesta 48 dodecaedros e incluye un rack por taller. Ampliar una bahía de I a II utiliza cuatro cobres de la mochila. Pasar de II a III utiliza ocho cobres y dos platas.

## 4 · Tomar, unir, separar y mover

- Crear: abre Q, elige una categoría y un objeto y confirma con clic. Esc cancela la creación pendiente.
- Tomar: en el banco, un clic breve deja la pieza seleccionada. Mantén el clic sobre ella para moverla, aunque ya esté seleccionada; suelta el botón para dejarla. También puedes mantener desde el primer clic. Si tomas un miembro de una selección múltiple, se mueve el equipo completo. Clic en un espacio vacío o G deselecciona. La rueda acerca o aleja; C te agacha.
- Unir: sostén la pieza, acerca caras compatibles y suelta con Shift cuando veas el encaje. Shift + WASD gira la pieza sostenida.
- **Editar una parte del montaje.** Haz clic en el conjunto y suelta el botón. Mantén Ctrl y pasa la mira por las piezas que quieres marcar en azul. Puedes soltar Ctrl para cambiar el ángulo y seguir marcando después. Clic derecho abre **Separar piezas marcadas**, **Eliminar piezas marcadas** y **Limpiar marcas**. Al separar, las piezas contiguas conservan sus uniones y solo la parte extraída queda seleccionada. Si está al alcance de la mano y dentro del límite de carga, queda en tu mano hasta el siguiente clic. Si marcaste islas sueltas, puedes retirarlas juntas. Ctrl + clic sobre un rotor sigue eligiendo ese rotor.
- Separar: Alt apuntando a una pieza abre las opciones. Shift + varias sacudidas desarma una estructura sostenida. Se conservan sus piezas.
- Dar un destino: selecciona el equipo; clic derecho en el suelo → Ir a este punto. R detiene esa orden. Un objeto con una ruta activa no queda disponible para la pinza hasta detenerlo.

## 5 · Rotores, taller y sensor

Rotor: dos enganches unidos forman un eje. Fija una mitad al soporte y la otra a la pieza que girará. En P → Mecanismos revisa rpm, sentido, torque y capacidad. En un brazo, usa los controles del brazo para mover sus ejes.

Qué significa cada ajuste: rpm controla velocidad; torque limita fuerza de giro; capacidad limita la carga. En un brazo se aplica al objeto sostenido. Los rotores ordinarios cuentan el peso de la red conectada.

Taller: deja la pieza sobre la mesa, suéltala, apunta a la mesa y pulsa E. Lee el efecto y el coste de la mejora antes de aplicarla. La investigación disponible se conserva en el navegador.

**Sensor configurable.** Elige un sensor en Banco rápido o adáptalo en el taller. Clic derecho → Configurar sensor. Selecciona contacto, movimiento, láser o peso, elige el mecanismo y la acción. El alcance del láser y del movimiento se ajusta entre 25 cm y 2 m. Mantén Alt para ver el haz. El enlace admite hasta 3 m. Para que una pieza en movimiento arranque un móvil, selecciona Movimiento cercano, el conjunto o el mecanismo del móvil e Iniciar. Para controlar un eje individual, elige Rotor.

## Servos · primera extremidad

1. Abre **Q → Máquinas** y elige **Servo pivote** o **Servo bisagra**. Confirma la vista previa con clic.
2. Clic derecho en la articulación → **Configurar servo**, o selecciónala y abre **P → Mecanismos**.
3. Empieza con **−20° a 20°**, **30 °/s** e **Ida y vuelta**. Pulsa Iniciar para ver el movimiento. Detener y bloquear conserva el ángulo alcanzado.
4. Para una sola postura, elige Mantener posición o Mover una vez y una posición objetivo dentro del recorrido. Ambos llegan y quedan bloqueados mecánicamente. El rango total disponible es **−90° a 90°**, con velocidad entre **5 y 180 °/s**.

**Construcción manual:** clic derecho sobre una pirámide de base cuadrada → Preparar Servo pivote; suelda su base al cuerpo con Shift y conecta la cara inferior de un cubo a su ápice con Shift. Para una bisagra, prepara una pirámide como Servo bisagra y enfrenta su punta a la de otra pirámide con Shift; sus bases reciben los tramos rígidos. Las puntas permanecen unidas al doblarse.

La energía interna permite probarlo; una batería externa activa, conectada al conjunto, comparte su reserva. Comprueba energía, peso y espacio si se bloquea. Para mover todas las patas, conecta sus servos al mismo cuerpo y abre **Marcha del conjunto**. Elige el inicio mínimo/máximo de cada articulación y pulsa **Iniciar marcha del conjunto**; cierra P. Se preparan y repiten con un ritmo común. **Detener conjunto** bloquea todas juntas. Un fallo de energía, separación o bloqueo persistente detiene el conjunto. El equilibrio depende del montaje y de sus recorridos. Consulta [Servos Q-bits](SERVOS_QBITS.md) para el montaje y los controles completos.

## 6 · Planos, guardado y repisas

**Tienda → Mecanismos** entrega montajes completos para experimentar en el banco. Cada ficha indica el stock y el límite de piezas de la sala sigue vigente.

Blueprint o plano: es una guía de construcción. Acerca los tipos de piezas que pide; clic derecho → Integrar cercanos. Solo funciona al completarlo.

Guardar: detén el mecanismo y suelta su carga. En Formas guardadas se distinguen Formas y Mecanismos. Un brazo guardado conserva sus conexiones, filtros y posturas. Exporta tus plantillas para tener una copia.

Apunta a una repisa y pulsa **E** para abrir sus compartimentos junto a la mochila y la barra. Las flechas permiten guardar o retirar material. Al retroceder queda abierta la mochila. [Controles de repisas y familias](FAMILIAS_QBITS.md#abrir-repisas-y-familias-en-la-tableta). La repisa almacena el objeto real. Al recuperarlo, los controles quedan detenidos. Revisa el espacio y la posición del objeto antes de reiniciar una secuencia.

## 7 · Si algo no funciona

- No se mueve: lee el estado del mecanismo y comprueba la energía, el límite de carga y el espacio para moverse.
- **Espera sin tomar.** Usa Comprobar toma y revisa la cuadrícula con Alt. Suelta una pieza del filtro dentro de la zona. Si el brazo encuentra la pieza y le falta recorrido, acércala al centro de A o despeja el paso.
- Toma otro objeto: selecciona una pieza específica o un filtro de tipo/color y pulsa Aplicar filtro y alcance.
- Choca durante el giro: Detener, despejar el recorrido, ajustar A/B y probar el movimiento vacío.
- No vuelve a A: una sola entrega termina en B. Usa Ir a A o activa Repetir para el siguiente ciclo.
- La unión dejó todo sin funcionar: comprueba si el montaje estorba el recorrido o si otro rotor alcanzó su límite de carga conectada.

## Hélices · primer dron

1. En **Q → Máquinas**, elige **Dron de prueba**. Confirma con clic. Aparece una hélice con batería I cargada y apagada.
2. Haz clic derecho en la batería y enciéndela. Después haz clic derecho en el enganche y abre **Vuelo**.
3. Deja **altura 0,5 m** y **velocidad 0**. Pulsa **Despegar** y observa la altura en directo desde P.
4. Para desplazarte, mira hacia el destino, abre Vuelo, pulsa **Avanzar hacia donde miro**, elige velocidad **0,3 m/s** y aplica. Velocidad 0 frena y mantiene posición.
5. Usa **Aterrizar** antes de agotar la batería. El descenso necesita energía. **Apagar motores** corta la sustentación y el conjunto cae si está en el aire. Una vez apoyado, apaga la batería para recargar.

**Trayectoria.** Haz clic derecho en el enganche y elige **Crear trayectoria**. Sus puntos se miden desde el despegue, en los ejes de la sala. Elige la altura y la acción, y haz clic en el plano o introduce X y Z. Puedes pasar, esperar en vuelo o aterrizar y esperar antes del siguiente despegue. **Una vez** termina en tierra. **En bucle** vuelve al primer punto hasta pulsar **Aterrizar** o agotar la batería. Los drones visibles se pueden seleccionar en vuelo. En **P → Mecanismos → Drones de la sala** puedes recuperar el control incluso si pierdes el dron de vista.

**Montaje manual.** Necesitas **1 enganche + 2 T-bits triangulares**. Sostén un triangular, mantén Shift y acerca su punta a la punta superior del enganche. El encaje orienta la pala: suelta cuando aparezca «Pala alineada». Repite en el lado libre con el segundo triangular. No se consumen créditos adicionales. El plano de Hélice usa tus piezas existentes; Banco rápido crea copias de prueba.

Une las caras cuadradas del enganche al chasis o a la batería. Las dos palas deben quedar arriba y libres. Deja al menos unos **27 cm entre ejes** para estas palas; un obstáculo dentro del disco de giro detiene el motor. No montes las palas sobre un enganche que ya forme parte de un rotor articulado.

Puedes conectar **1, 2, 3 o 4 hélices** al mismo conjunto. Una quinta impide el despegue hasta retirarla. Las baterías I, II y III comparten energía y potencia a través de las uniones físicas. Todo el peso cuenta: enganches, palas, chasis, baterías, sensores, manos, brazos y carga sostenida. Más hélices aumentan el empuje disponible, pero pesan y consumen; más batería también pesa. La altura y el esfuerzo reducen el margen de carga y autonomía. Los valores de carga máxima, watts y autonomía son estimaciones actuales, no garantías para cualquier construcción.

Los triangulares obtenidos al dividir un Q-bit estándar pesan 1/12 u cada uno. Las piezas creadas directamente desde Q usan el peso seleccionado en P → Piezas. Por eso dos hélices geométricamente iguales pueden levantar cargas distintas. La hélice rápida usa triangulares de 1/12 u.

**Sensor.** Cada cubo sensor estándar aporta 1 u. Adaptar un cubo que ya está en el chasis conserva su peso. El umbral de detección de peso solo determina cuándo se activa. Coloca el sensor bajo el plano de las palas. Une un sensor al chasis y elige «Dron acoplado» en el panel. Puede despegar, apagar los motores o invertir el avance cuando se cumple la condición elegida.

**Mano y brazo.** El cubo de agarre conserva su menú, filtros, límite de carga y consumo. Su objeto sostenido se suma al peso del dron. Los rotores y brazos pueden formar parte del montaje, pero necesitan energía suficiente y un montaje libre: una base fija o una cinta anclada impide despegar. No todos los conjuntos pesados podrán volar con cuatro hélices.

**Guardar y desarmar.** Guardar mecanismo, el banco y las repisas conservan geometría y ajustes. El banco y las repisas conservan las identidades y la energía real; una copia de plantilla aparece con baterías vacías. Los motores no se reanudan al recuperar. Aterriza y detén las hélices antes de guardar en la repisa. Separar una pala o sacudir desarma con las mismas reglas de materia y energía que las otras piezas.

## Benchmark jugable

Al terminar la carga inicial, pulsa **Benchmark**, debajo de **Comenzar**. También puedes entrar desde el menú principal. La sala inicial tiene tres acopladores de catálogo, dos drones con batería y dos cintas en marcha. Una toma de techo deja caer un cubo por segundo sobre la primera cinta. **Salir** vuelve al menú. Las partidas de campaña y banco se conservan.

**Escena y acciones** permite elegir de cero a seis acopladores, de cero a cuatro drones y de cero a cuatro cintas. **Preparar escena** aplica esas cantidades. **Soltar cubos** deja caer el lote indicado hasta completar el cupo de 2.000 piezas. **Desarmar en el aire** abre simultáneamente los acopladores elegidos a 1,2 m sobre su posición y conserva la identidad, masa y energía de cada pieza. **Limpiar sala** vacía la escena y cancela cualquier emisión pendiente.

**Reproducir** reconstruye la sala y coloca la cámara en la posición inicial. Mide cuatro fases con el reloj del navegador: máquinas en marcha (4 s), lluvia de cubos (5 s), desarme (6 s) y asentamiento (7 s). Si un lote todavía se está soltando, la fase de lluvia se prolonga hasta entregarlo o llenar la sala. La toma se detiene al comenzar el asentamiento. Puedes recorrer la escena durante la prueba y el resultado registra si moviste la cámara. Ocultar la pestaña o cambiar la resolución durante la medición interrumpe la pasada.

La tabla muestra los cuadros 3D dibujados por segundo y la cadencia del navegador. **RAF p95 (ms)** mide el intervalo entre callbacks de animación. **Trabajo p95 (ms)** mide cuánto tarda el juego dentro del callback, incluidas las esperas síncronas del navegador. El objetivo de optimización es 2 ms en esta última columna. Si el juego conserva el último dibujo o limita la frecuencia visual, los FPS de dibujo pueden ser menores que los Hz. Para 60 FPS, el presupuesto de cada cuadro es de 16,67 ms. **Copiar resultado** incluye la configuración de la sala, los dibujos de cada fase, la latencia del desarme, la resolución, la frecuencia física y los segundos de simulación descartados. Son mediciones locales y no requieren conexión para copiar el texto.

### Comparar destinos de desarme

En **Escena y acciones → Destino del desarme**, elige piezas sueltas, familias por tipo, contenedor mixto o mecanismos completos. Repite la pasada con las mismas cantidades, física, emociones y cámara. La fase de transferencia espera la confirmación de todos los inventarios. El resumen incluye los milisegundos acumulados de trabajo en el hilo principal y el mayor intervalo entre llamadas de animación durante esa fase. El informe copiado incluye también el máximo de cada fase. La duración del trabajo de JavaScript y el intervalo entre cuadros miden cosas diferentes.

### Recorrer la escena desde un celular

Mueve la palanca con un pulgar y arrastra el fondo 3D con el otro para girar. **Correr** alterna entre caminar y correr. **Ajustar** permite elegir la mano de movimiento, tres tamaños de palanca y la sensibilidad de giro. Las preferencias quedan en ese navegador. Al soltar la palanca, el personaje se detiene. Los mismos controles están disponibles en el banco y en las partes de la campaña que admiten movimiento. En escritorio, usa WASD y arrastra la escena con el botón principal para mirar en el benchmark.

En el banco libre, toca **Cubos** para construir. Apoya un dedo en la escena o en la palanca y, con el otro, da un toque breve en el suelo para colocar un cubo. Toca una cara libre de ese cubo para unirle otro. El mismo gesto coloca una unidad equipada de la barra o un pedido de la tienda. Sobre una repisa o el botón de una máquina, el toque permite usarla. Puedes repetir el gesto con el primer dedo apoyado.

Para separar una pieza, mantén el segundo dedo sobre ella hasta que se cierre el círculo. El cubo queda en la sala y conserva su identidad. Desactiva **Cubos** o deja la mano libre y toca la unidad suelta para recogerla. Arrastrar para mirar o levantar el dedo de apoyo cancela una pulsación en curso.

Los avisos aparecen en el borde superior derecho. Toca **Granja** para ver la producción y abrir sus controles, o **Misión** para leer el objetivo y pedir ayuda. Toca el mismo título para plegarlo.

### Comparar las emociones de los cubos

En **Escena y acciones**, deja marcada **Emociones de los cubos** y pulsa **Reproducir**. Al terminar, desmarca la casilla y vuelve a reproducir con las mismas cantidades y la cámara fija. El segundo resultado añade los FPS de la primera pasada junto a cada fase. **Copiar resultado** incluye ambos valores, el modo de la pasada, el tiempo de desarme y las piezas presentes al terminar. Puedes hacer las dos pasadas en el orden inverso. Mantén la misma orientación del teléfono.

La casilla también está en **Configuración → Rendimiento**. El ajuste se recuerda en el navegador. Al apagarlo, los Q-bits usan su pose física y suspenden gestos, reacciones espontáneas y temporizadores emocionales. La carga, el agotamiento por trabajo, los motores, las colisiones y las órdenes siguen activos. Al encenderlo se retoma el estado emocional que tenía cada pieza. El prólogo y el encuentro guiado de cuidado de la campaña conservan las reacciones que necesita el guion.

## Tubería neumática subterránea

Abre la **Tienda** con **J**, entra en **Equipo** y compra **Tubería neumática · lote de 100**. La tienda entrega la pila al inventario. En las misiones A y C el lote está disponible cuando se habilita el suministro. Cada lote contiene 100 módulos y cuesta 10 Dodecaedros. El banco utiliza su saldo infinito.

1. Equipa la pila y pulsa **E** o **Trazar tubería**. El galpón entra en pausa y el piso se vuelve translúcido. Apunta con el cursor a la pared para ver dónde quedará la boca azul. Arrastra para mirar otra pared. Haz clic en la sala o pulsa **Colocar entrada**. En una pantalla táctil, un toque mueve la guía y **Colocar entrada** la confirma.
2. Elige **Izquierda**, **Recto** o **Derecha**. La pieza azul muestra el siguiente metro en el sentido de circulación. Un clic en la sala o **Colocar tramo** lo añade en calipso. Las flechas del tubo indican por dónde viajará el cubo. La cámara sigue el extremo y puedes arrastrar para verlo desde otro ángulo. Un tramo rojo indica un cruce, una pared o falta de módulos. **Deshacer** y **Rehacer** editan la ruta.
3. Al llegar a otra casilla del perímetro, elige **Salida** y revisa la boca azul. Si hay dos paredes disponibles, puedes elegir una. Confirma con un clic en la sala o con **Instalar salida**. En ese momento se descuenta un módulo por casilla, incluida la entrada. **Cancelar** o **Esc** descarta el borrador y devuelve el control al jugador.
4. Acerca un Q-bit suelto, un mineral o una carga de una unidad a la boca con luz calipso. El cubo acelera hacia la entrada, gira al atravesar los codos y sale por la boca ámbar. Mantén **Alt** y apunta a cualquiera de las dos bocas para seguir esa línea bajo el piso.

Si algo tapa la salida, los cubos esperan en orden. Despeja la boca para reanudar la descarga. El clic derecho sobre una boca permite cerrar la aspiración mientras se vacía la línea. Una vez vacía, **Retirar y recuperar** devuelve a la pila todos los módulos del recorrido.
