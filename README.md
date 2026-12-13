# SmartHydro: landing isométrica (v6.10)

Landing estática en Astro para SmartHydro (telemetría de aguas subterráneas). Todas las escenas son SVG isométrico generado **en build** con un motor propio; el navegador solo ejecuta scripts pequeños de interacción. El hero y el recorrido además tienen una versión 3D real con three.js que se carga de forma diferida (ver "3D con three.js").

## Cómo correrlo

Requisitos: Node 22 o superior.

    npm install
    npm run dev          # http://localhost:4321
    npm run build        # genera dist/
    npm run preview      # sirve dist/ (los scripts de QA usan el puerto 4399)
    npm run check        # tipos de Astro y TypeScript

Para QA, levante la vista previa en el puerto 4399:

    npx astro build && npx astro preview --port 4399 --host 127.0.0.1

## Estructura

    src/
      pages/        index.astro (orden de secciones), 404.astro
      layouts/      BaseLayout.astro (head, SEO e inserta los materiales SVG compartidos)
      components/   una sección por archivo (ver tabla)
      scenes/       escenas isométricas en TypeScript puro, devuelven texto SVG
      scripts/      interacción en el navegador, una por sección
      lib/
        iso.ts      motor isométrico: Iso.box, cyl, tubeX/tubeY, poly, ellipse, shadow
        material.ts paleta de escenas (PAL) y materiales SVG compartidos (MATERIAL_DEFS)
        isoicons.ts íconos isométricos del menú
      data/         textos (content.ts) y cifras públicas
      styles/       tokens.css (colores, tipografía, espacios, radios, sombras de UI) y global.css
    public/textures grano.png y causticas.png (se regeneran con scripts/brand/texturas.py)
    scripts/qa      capturas, secciones, giro, recortes, recorrido, desarme, formulario, desborde y lighthouse
    scripts/brand   íconos, og-image, texturas y hashes CSP

## Dónde vive cada sección

| Sección | Componente | Escena | Script |
|---|---|---|---|
| Hero | components/Hero.astro | scenes/hero.ts (SVG) y three/site.ts (3D) | scripts/hero.ts, scripts/hero3d.ts |
| Recorrido del punto de captación | components/Journey.astro | scenes/journey.ts (SVG) y three/site.ts (3D) | scripts/journey.ts, scripts/journey3d.ts |
| Desarme (logger, caudalímetro, captación) con Girar vista | components/Equip.astro | scenes/equip.ts (SVG) y three/site.ts buildEquip (3D) | scripts/equip.ts, scripts/equip3d.ts |
| Transmisión | components/Transmission.astro | scenes/tx.ts (SVG) y three/site.ts buildTx (3D) | scripts/tx.ts, scripts/tx3d.ts |
| Ikolu | components/Ikolu.astro | (CSS) | |
| Cómo funciona (cadena de datos) | components/Infra.astro | scenes/infra.ts | |
| Procesamiento: caudal instantáneo y promedio | components/Processing.astro | (SVG en el componente) | script en el componente |
| Operación y SLA (centro de control, 7 pasos por caso) | components/Operations.astro | scenes/ops.ts (SVG) y three/site.ts buildOps (3D) | scripts/ops.ts, scripts/ops3d.ts |
| Cumplimiento (6 tarjetas, una por requisito) | components/Compliance.astro | scenes/norma.ts | |
| Sectores | components/Sectors.astro | scenes/sectors.ts (SVG) y three/site.ts buildSectors (3D) | scripts/sectors.ts, scripts/sec3d.ts |
| Cifras, cotización, pie | Stats, QuoteForm, Footer | | scripts/quote-form.ts |
| 404 | pages/404.astro | scenes/dry.ts | |

## Volumen y materiales

- La luz viene de arriba a la izquierda. Iso.box agrega solo el sombreado de 3 tonos (degradados m-t, m-l, m-r), la oclusión en la base, la luz de borde y el grano en caras grandes.
- Los objetos apoyados en z = 0 reciben sombra de contacto automática. Se desactiva con new Iso(s, ox, oy, false) o con la opción { shadow: false } en una caja.
- Para plástico o metal pulido use I.grain = false (el desarme lo hace).
- Para una caja plana, sin volumen, use { flat: true }.
- Colores de escena: PAL y faces() en lib/material.ts. Colores de interfaz: styles/tokens.css. No repita hex sueltos si ya existen ahí.
- Agua: pinte con su degradado y luego superponga la misma forma con fill="url(#m-caustic)" para las cáusticas animadas.
- Brillo: todo lo que use el acento #cccf07 o la clase led recibe un halo (global.css).

## Agregar una pieza al desarme

1. En scenes/equip.ts, dentro de loggerScene, meterScene o wellScene, dibuje la pieza con el objeto Iso de esa escena, por ejemplo const tapa = I.box(...).
2. Agréguela con part(I, índice, 'id', 'Nombre corto', [dx, dy, dz], tapa, [ancla x, y, z], lado, [offsetX, offsetY]):
   - [dx, dy, dz] es el desplazamiento al desarmar, en unidades isométricas.
   - El ancla es el punto donde nace la etiqueta.
   - lado es 1 (derecha) o -1 (izquierda).
   - El offset mueve la etiqueta en píxeles.
3. Agregue la ficha en la lista parts de esa escena: { id, name, body, props: [[etiqueta, valor], ...] }. El id debe coincidir con el de part().
4. Revise con node scripts/qa/desarme.mjs /tmp/desarme que las etiquetas no se monten.

## Agregar una parada al recorrido del pozo

1. En scenes/journey.ts agregue un objeto al arreglo STOPS:
       { id, short, title, body, at: [x, y, z], w, callouts: [[[x, y, z], 'Texto', lado]] }
   - at es el punto al que apunta la cámara.
   - w es el ancho visible: menos es más zoom. Por ejemplo, 58 muestra todo el pozo y 12 un equipo.
2. El riel, los botones y el contador "NN de 09" se generan solos. La altura de la sección crece con el número de paradas.
3. Revise con node scripts/qa/recorrido.mjs http://127.0.0.1:4399/ /tmp/recorrido.

## QA y Lighthouse

Con la vista previa en el puerto 4399:

    node scripts/qa/capturas.mjs <carpeta>                     # todas las secciones, escritorio y móvil, más movimiento reducido
    node scripts/qa/recorrido.mjs http://127.0.0.1:4399/ <carpeta> [desktop|mobile]
    node scripts/qa/desarme.mjs <carpeta>
    node scripts/qa/formulario.mjs http://127.0.0.1:4399/ <carpeta>
    node scripts/qa/desborde.mjs                               # ancho de página en móvil (debe ser 390)
    node scripts/qa/secciones.mjs <carpeta> id1,id2               # secciones puntuales a 1440, 1280 y 390
    sh scripts/qa/lighthouse.sh <carpeta>                       # móvil y escritorio, objetivo 90 o más

Los scripts usan Chrome del sistema (/usr/bin/google-chrome); ajuste executablePath si su equipo lo tiene en otra ruta.

## Reglas de contenido

- Textos en español, sin emojis.
- El único sistema interno que se nombra es Ikolu.
- Terminología: "punto de captación" como término principal y "captación subterránea" para la obra; no usar "pozo" en textos visibles.
- Toda animación respeta prefers-reduced-motion y se pausa fuera de pantalla.
- Todo control funciona con teclado.

## Novedades v6.4

- Girar vista (desarme): cada escena de equipos se genera dos veces; la segunda con I.fx = -1 (espejo del eje x en lib/iso.ts), así se ve desde el ángulo opuesto con el sombreado correcto. El botón alterna .view--a y .view--b con un giro rotateY corto; con movimiento reducido el cambio es inmediato. Las etiquetas se reubican con labelFlip en scenes/equip.ts.
- La norma DGA, pieza por pieza: scenes/norma.ts entrega una mini escena isométrica por requisito (caudal, nivel, código de obra, envío, respaldo, SLA). Compliance.astro las muestra en 3 columnas, 2 bajo 1100 px y 1 bajo 640 px.
- Procesamiento: la fórmula de caudal promedio sale del cálculo real del backend (diferencia de totalizador entre dos registros consecutivos ÷ segundos entre registros × 1.000, en L/s) y de la documentación pública de la API. No agregue fórmulas que no estén en esas fuentes.
- Sectores: las líneas del mapa se dibujan antes que los bloques, así nunca los cruzan.
- Íconos: trazo 1.5 uniforme (non-scaling-stroke) y caras laterales por variables --icon-side y --icon-side2.
- Cómo funciona en móvil: tarjetas compactas horizontales.

### QA nuevos

    node scripts/qa/secciones.mjs <carpeta> inicio,equipos,...   # capturas por sección a 1440, 1280 y 390
    node scripts/qa/giro.mjs <carpeta>                          # desarme normal y girado, por pestaña
    node scripts/qa/recortes.mjs                                # elementos recortados a 1440, 1280 y 390

## 3D con three.js (v6.7)

- src/three/load.ts: cargador único. loadSite() hace el import dinámico de three/site.ts (three.js queda en un chunk aparte, unos 575 KB sin comprimir), webglOK() revisa WebGL y movimiento reducido, onFirstInteraction() espera la primera interacción real.
- src/three/site.ts: buildSite(hero) arma el modelo compartido del punto de captación (capas de suelo como volúmenes con corte, entubación translúcida, agua translúcida, bomba, sensor de nivel, columna, cabezal, caudalímetro, logger con panel solar, estanque, Ikolu y DGA). Con hero = true suma cerros y árboles. createViewer() crea renderer, luces (hemisférica + direccional con sombras), OrbitControls con límite polar y de distancia, autogiro suave que se detiene al interactuar, raycasting para elegir piezas, resaltado con pulso emisivo y desarme animado.
- Encuadres por parada: tabla FOCUS en site.ts (objetivo, distancia, azimut y ángulo polar). Para agregar una pieza: créela con part('id', [dx, dy, dz]) (desplazamiento al desarmar) y mesh(...) para cada malla; si es una parada del recorrido, use el mismo id que en scenes/journey.ts y agregue su encuadre en FOCUS.
- Recorrido: journey.ts emite journey:step y escucha journey:go; journey3d.ts mueve la cámara y resalta la pieza. Botones Desarmar, Restablecer vista, + y −. El zoom con rueda solo responde a ctrl + rueda (pellizco de trackpad) para no secuestrar el scroll.
- Hero: se pinta primero el SVG (LCP) y el canvas reemplaza al SVG cuando su primer cuadro está listo. Captación: abre el recorrido. Caudalímetro o logger: enfoca, resalta y desarma en 3D; Ver piezas lleva al desarme detallado de Equipos.
- Respaldo: sin WebGL o con prefers-reduced-motion se queda la escena SVG de v6.4.
- Rendimiento: devicePixelRatio máximo 2, sombras 1024 en móvil y 2048 en escritorio, render pausado fuera de pantalla y con la pestaña oculta.
- QA: node scripts/qa/v3d.mjs <carpeta> 1440,1280,390 (Chrome con SwiftShader): hero, recorrido por parada, dos ángulos de órbita y desarme.

## Novedades v6.6: materiales premium y más escenas 3D

- src/three/tex.ts: texturas procedurales en canvas (sin descargas): pasto con variación y ruido, suelos con estratos y grano, roca moteada, metal cepillado, pintura, hormigón, panel solar con celdas, QR y normal map de agua animado. La fábrica M entrega materiales PBR (MeshStandard y MeshPhysical con clearcoat; agua con transmisión y refracción en escritorio, versión liviana en móvil).
- Iluminación: entorno RoomEnvironment con PMREM para reflejos, tono ACES, sombras suaves PCF, luz hemisférica y relleno; en Equipos un piso de sombra de contacto.
- Biseles con RoundedBoxGeometry, más segmentos en cilindros, pernos en bridas, anillos en columna y bomba, prensaestopas, borneras, LED y QR.
- Equipos en 3D: buildEquip(kind) con los mismos ids de pieza que scenes/equip.ts. scripts/equip3d.ts crea un visor por pestaña la primera vez que se muestra, sincroniza Desarmar/Armar (clase is-exploded), la ficha (data-pick) y Girar vista (media vuelta de cámara). El encuadre se calcula con la esfera envolvente armada y desarmada.
- Transmisión en 3D: buildTx() con logger, Ikolu, torre celular, gateway de red local y satélite con órbita; paquetes animados recorren el camino de la red elegida (data-mode).
- Encuadres del recorrido más abiertos (tabla FOCUS) para ver cada pieza con contexto.
- QA: scripts/qa/v3d-equipos.mjs y scripts/qa/v3d-tx.mjs.

## Novedades v6.7

- Operación y SLA en 3D: buildOps() con cabezal, caudalímetro, logger con baliza de estado (verde operando, rojo incidencia, ámbar en terreno), flujo de agua en la cañería que se detiene en el caso Corte de agua y camioneta que llega en la visita a terreno. scripts/ops3d.ts lee data-phase y data-case de la sección; las tarjetas de estado, ticket y cliente siguen en HTML sobre el canvas.
- Sectores en 3D: buildSectors() con seis islas (torre de agua, planta, cultivos con riego, aerogenerador y paneles, estanques de cultivo, edificio con grúa) alrededor de Ikolu. Pasar el puntero por una isla o por la lista resalta ambos (onHover en el visor).
- Pasto más verde bajo ACES (textura más saturada y menos reflejo de entorno) y encuadre del Logger del recorrido más abierto.
- Etiquetas 3D con ancho según el texto. Sombras PCF (PCFSoftShadowMap ya no existe en three r187).
- QA: scripts/qa/v3d-ops-sec.mjs.

## Novedades v6.8: el hero separa el componente clicado

- Al hacer clic (o tocar) un equipo del hero 3D, ese componente se separa en su lugar: sube de la isla, sus piezas se abren, el resto de la escena se atenúa y la cámara lo encuadra.
- Aparece una tarjeta con nombre, descripción corta y "Ver más" (lleva al recorrido, a Equipos o a Transmisión). Se cierra con otro clic en el mismo equipo, clic en vacío, "Cerrar" o Esc, y todo vuelve a su sitio.
- Componentes separables: capas de suelo, acuífero, entubación y rejilla, bomba, columna, sensor de nivel, cabezal, caudalímetro, logger con panel solar, estanque e Ikolu/DGA. Hover con realce y cursor de mano. El vidrio de la entubación no tapa la bomba, la columna ni el sensor.
- El primer clic funciona aunque el 3D cargue con la primera interacción: un clic sobre el SVG dispara `hero:select`, queda en cola y se aplica al terminar de cargar. El toque en móvil funciona igual.
- Los textos viven en la tabla `INFO` de `src/scripts/hero3d.ts`; la separación (`ISO`, atenuado y encuadre) en `src/three/site.ts`. API del visor: `isolate(id)`, `screenOf(id)`, `settled()`.
- Se quitaron los botones "Desarmar" y "Ver piezas" del hero; queda "Restablecer vista".
- Los anillos de señal del SVG ya no interceptan clics (`pointer-events: none`).
- QA: `node scripts/qa/v3d-hero.mjs <carpeta> 1440,1280,390` (cola del primer clic, Esc, clic y toque en cada componente).

## Novedades v6.10: Ikolu como servidor y ajustes del hero

- Ikolu se representa como un rack de servidores (gabinete, servidores apilados con bahías, switch con luces, patch panel con cables de colores y LED que parpadean) en el hero, recorrido, Transmisión, Operación y Sectores. Al separar Ikolu en el hero, los servidores se deslizan fuera del rack.
- En el hero, Ikolu y la DGA quedan en cielo despejado, separados de las cumbres: las montañas traseras son más bajas y ambos tienen halo suave y plataforma flotante translúcida.
- Vegetación: los dos árboles que caían sobre el corte de la isla se reubicaron sobre el terreno; los troncos quedan levemente hundidos y cada árbol tiene sombra de contacto.
- Los SVG de respaldo muestran Ikolu como rack de servidores.

## Novedades v6.9: salto de calidad visual

- Modelos 3D más detallados y livianos (los detalles pequeños se fusionan en una malla por material con `mm()`):
  - Logger en poste (`loggerKit`): gabinete biselado con techo, puerta, bisagras, cierre, tornillos, prensaestopas con cables, antena LTE y panel solar de 60 celdas con marco. Se usa en el hero, Transmisión y Operación.
  - Caudalímetro (`flowKit`): carrete con liner, bridas con pernos y tuercas, convertidor con pantalla de caudal y totalizado. Válvula de compuerta con volante, codos y soportes de cañería.
  - Cabezal con brida apernada, manómetro y prensaestopas del sensor; entubación con coplas y rejilla ranurada; bomba con anillos, guarda cable y succión.
  - Estanque de acero ondulado con costuras, aros, escalera y base; Ikolu como servidores con frente de bahías y LED.
  - Terreno con rocas, matas de pasto, arbustos, árboles de dos tipos y sombras de contacto.
- Materiales nuevos en `M2` (src/three/tex.ts): pintura con rugosidad variable, galvanizado, acero cepillado, chapa ondulada, goma, rejilla ranurada, LCD, manómetro, frente de servidor y circuito impreso. Luz de contorno y exposición 1,06.
- Cámara con easing suave (smootherstep) y duración según distancia.
- Hero: al separar un componente, la cámara lo encuadra en la parte alta para que la tarjeta no lo tape. Columna y sensor de nivel tienen zonas de clic invisibles más gruesas. En escritorio el 3D se precarga en reposo después de la carga; en móvil sigue esperando el primer gesto.
- Recorrido: la parada Logger se mira desde otro ángulo para que el estanque no quede detrás de la tarjeta.
- Pulido de estilos: titulares balanceados, foco visible, botones con elevación y sombra, tarjetas con sombra más fina y entrada suave del canvas 3D.
