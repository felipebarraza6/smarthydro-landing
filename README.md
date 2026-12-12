# SmartHydro: landing isométrica (v6.3)

Landing estática en Astro para SmartHydro (telemetría de aguas subterráneas). Todas las escenas son SVG isométrico generado **en build** con un motor propio; el navegador solo ejecuta scripts pequeños de interacción. No hay three.js ni WebGL.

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
    scripts/qa      capturas, recorrido, desarme, formulario, desborde y lighthouse
    scripts/brand   íconos, og-image, texturas y hashes CSP

## Dónde vive cada sección

| Sección | Componente | Escena | Script |
|---|---|---|---|
| Hero | components/Hero.astro | scenes/hero.ts | scripts/hero.ts |
| Recorrido del pozo | components/Journey.astro | scenes/journey.ts | scripts/journey.ts |
| Desarme (logger, caudalímetro, pozo) | components/Equip.astro | scenes/equip.ts | scripts/equip.ts |
| Transmisión | components/Transmission.astro | scenes/tx.ts | scripts/tx.ts |
| Ikolu | components/Ikolu.astro | (CSS) | |
| Cómo funciona (cadena de datos) | components/Infra.astro | scenes/infra.ts | |
| Procesamiento: caudal instantáneo y promedio | components/Processing.astro | (SVG en el componente) | script en el componente |
| Operación y SLA (centro de control, 7 pasos por caso) | components/Operations.astro | scenes/ops.ts | scripts/ops.ts |
| Cumplimiento (campo giratorio) | components/Compliance.astro | (CSS 3D) | scripts/cmp.ts |
| Sectores | components/Sectors.astro | scenes/sectors.ts | scripts/sectors.ts |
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
