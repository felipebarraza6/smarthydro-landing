# Smart Hydro — landing (smarthydro.app)

Landing en Astro (salida estática) para **Smart Hydro**, empresa chilena de ingeniería y telemetría de aguas subterráneas. Hero a sangre con render del pozo y parallax, recorrido del pozo guiado por scroll (3D en vivo en escritorio, corte 2D en móvil, versión estática con movimiento reducido), servicios, Ikolu, diagrama isométrico de la cadena de datos, cifras reales agregadas y formulario de cotización.

Contenido de referencia: [smarthydro.cl](https://www.smarthydro.cl). Plataforma de clientes: [Ikolu](https://dataiot.smarthydro.cl/).

## Requisitos

- Node.js 22+
- npm

## Desarrollo

```bash
npm install
npm run dev        # http://localhost:4321
npm run check      # tipos y diagnósticos de Astro
npm run build      # estático en dist/
npm run preview
```

### Scripts de apoyo

| Comando | Qué hace |
| --- | --- |
| `npm run render [shot…]` | Renderiza con Three.js los stills del sitio (`hero-wide` en capas, `hero-mid`, `hero-tall`, `journey-poster`, `cutaway`, `iso`) y hornea las texturas (`textures`). Escribe `src/assets/renders/*.webp` y las anclas en `*.json`. |
| `npm run brand:icons` | Recorta los logos oficiales: wordmark para la cabecera, favicon `.ico`, íconos de app y `apple-touch-icon`. |
| `npm run brand:og` | Compone `public/og-image.jpg` (1200×630) con el render, el logotipo y el titular en Lato. |
| `npm run csp:hashes` | Imprime los hashes `sha256` de los scripts en línea de `dist/` para la cabecera CSP. |
| `npm run qa:shots [url] [salida] [navegador]` | Capturas del hero en 390, 1024, 1280, 1440 y 1920 px, y de cada sección; informa errores de consola. |
| `npm run qa:form [url] [salida] [navegador]` | Formulario: validación, foco, estado `mailto` sin endpoint y estados de éxito y error con un endpoint simulado. |
| `npm run qa:states [url] [salida] [navegador]` | Movimiento reducido, menú móvil (foco, Tab y Escape), enlace de salto, anclas bajo la cabecera y página 404. |
| `npm run qa:perf [url] [escritorio\|movil]` | CLS, tareas largas y tiempos de cuadro recorriendo la página con rueda, trackpad y arrastre táctil. |
| `npm run qa:video [url] [salida] [escritorio\|movil]` | Graba el recorrido completo: escritorio con rueda y cursor visible, móvil con gestos táctiles. |
| `npm run qa:3d [url] [salida]` | Captura cada etapa del recorrido 3D en vivo (`?recorrido=3d`). |

Los scripts de QA se ejecutan contra `npm run preview` (`http://127.0.0.1:4321/` por defecto); los que reciben `[navegador]` aceptan `chromium`, `firefox` o `webkit` (motor de Safari).

El recorrido acepta `?recorrido=3d|2d|static` para forzar un modo durante QA.

## Variables de entorno

Copia `.env.example` a `.env` (local) o configúralas en el proveedor de hosting:

| Variable | Descripción |
| --- | --- |
| `PUBLIC_QUOTE_ENDPOINT` | URL que recibe `POST` JSON del formulario de cotización. Si está vacía, el formulario arma un correo (`mailto:`) con los datos. |
| `PUBLIC_STATS_URL` | URL de un JSON con cifras agregadas. Se lee en **build**. Si falta o falla, se usa `src/data/public-stats.json`. |
| `PUBLIC_CONTACT_EMAIL` | Correo de contacto y del fallback `mailto:` (por defecto `ventas-web@smarthydro.cl`). |

### Formulario de cotización

Validación en el cliente con mensajes por campo (`aria-invalid` + `aria-describedby`), resumen de errores, foco en el primer campo inválido y estados de envío, éxito, error (con alternativa por correo y reintento) y `mailto`. Incluye un campo trampa `website`: si viene con valor, no se envía nada.

Payload (`PUBLIC_QUOTE_ENDPOINT`), con `Content-Type: application/json`:

```json
{
  "nombre": "string",
  "empresa": "string",
  "correo": "string",
  "telefono": "string",
  "region": "string",
  "tipoCaptacion": "pozo | superficial",
  "cantidadPuntos": 1,
  "mensaje": "string",
  "source": "smarthydro.app",
  "sentAt": "ISO-8601"
}
```

El endpoint debe responder `2xx` y permitir CORS desde el dominio del sitio. `source` es el hostname desde el que se envió.

## Datos públicos

En build, `src/data/load-stats.ts` pide `PUBLIC_STATS_URL`. Si no hay URL o la respuesta no es un objeto JSON, usa el respaldo `src/data/public-stats.json` (consulta a api.smarthydro.app del 2026-12-11 21:18, −03). Si la URL responde bien, ese objeto reemplaza por completo el respaldo; no se mezclan fuentes.

El JSON trae **solo cifras agregadas**: sin nombres de clientes, coordenadas ni porcentajes. Una clave ausente o en `null` no se muestra. Las cifras se muestran tal cual, sin animación de conteo.

```json
{
  "generatedAt": "2026-12-11T21:18:00-03:00",
  "source": "api.smarthydro.app",
  "activeTelemetryPoints": 156,
  "totalCatchmentPoints": 218,
  "clientsWithPoints": 60,
  "telemetryRecordsAvgPerDayLast30d": 5525,
  "telemetryRecordsLast30d": 165745,
  "dgaReportsSentAvgPerDayLast30d": 1600,
  "dgaReportsSentLast30d": 48015,
  "regionsCovered": 10,
  "measurementFrequencyMedianMinutes": 60
}
```

| Campo | En la página |
| --- | --- |
| `generatedAt` | «Actualizado al 11 de diciembre de 2026» (hora de Chile). |
| `activeTelemetryPoints` + `totalCatchmentPoints` | «156 Puntos con telemetría activa, de 218 puntos de captación en total». |
| `clientsWithPoints` | Clientes con puntos monitoreados. |
| `regionsCovered` | Regiones con puntos. |
| `telemetryRecordsAvgPerDayLast30d` + `telemetryRecordsLast30d` | Registros por día, con el total de 30 días como nota. |
| `dgaReportsSentAvgPerDayLast30d` + `dgaReportsSentLast30d` | Reportes a la DGA por día, con el total de 30 días como nota. |
| `measurementFrequencyMedianMinutes` | «Cada 60 min», nota «Mediana». |

Formato numérico `es-CL` (miles con punto). Cualquier otra propiedad se ignora.

## Producción

- **SEO:** `title`, `description` y `canonical` por página (`BaseLayout`), `robots.txt`, `sitemap-index.xml` (sin la 404), Open Graph y Twitter con `og-image.jpg`, `schema.org/Organization` en JSON-LD, `lang="es-CL"`.
- **Íconos:** `favicon.ico` (16/32/48), `favicon-32.png`, `apple-touch-icon.png`, `icon-192/512.png`, `icon-maskable-512.png` y `manifest.webmanifest`, generados desde el logo oficial.
- **404:** `src/pages/404.astro` con la identidad, `noindex`.
- **Imágenes:** renders en AVIF y WebP con `srcset` por ancho y dirección de arte por proporción de pantalla (`<picture>`), placeholder LQIP que se funde, `width/height` explícitos (CLS 0).
- **Fuentes:** Lato (400/700/900) y Roboto (400/500) autoalojadas en `src/assets/fonts/` mediante la API de fuentes de Astro, con `preload` de Lato 900 y Roboto 400.
- **3D:** Three.js se carga solo en escritorio con WebGL2 por hardware, después de `load` y en reposo, cuando el recorrido está cerca. Sin WebGL o con renderer por software se usa el corte 2D; con `prefers-reduced-motion`, la versión estática.

### Cabeceras de seguridad sugeridas

Formato `_headers` (Cloudflare Pages / Netlify). Reemplaza `<hashes>` por la salida de `npm run csp:hashes` después de cada build y agrega a `connect-src` el origen de `PUBLIC_QUOTE_ENDPOINT` si se usa.

```
/*
  Content-Security-Policy: default-src 'self'; script-src 'self' <hashes>; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self' mailto:; object-src 'none'; upgrade-insecure-requests
  Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin

/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/textures/*
  Cache-Control: public, max-age=2592000

/brand/*
  Cache-Control: public, max-age=2592000
```

`style-src 'unsafe-inline'` es necesario porque el sitio usa atributos `style` con variables CSS (retardos de aparición, placeholders). Activa `Strict-Transport-Security` con `preload` solo cuando el dominio y sus subdominios sirvan HTTPS.

## Identidad

| Token | Valor |
| --- | --- |
| Navy (primario) | `#203562` |
| Fondo claro | `#F0EFF4` |
| Acento | `#CCCF07` |
| Ikolu profundo | `#16264A` |
| Ikolu niebla | `#D5DEEE` |
| Titulares | Lato 900/700 |
| Texto | Roboto 400/500 |
| Logos | `/brand/smarthydro-logo.png`, `/brand/logo-blanco.png` (oficiales) y sus recortes `smarthydro-wordmark*.png` |

Glass light de Ikolu (translucidez, desenfoque, bordes suaves) en cabecera, panel de Ikolu y formulario. Íconos de un solo set (Lucide, trazo 1,5). Contrastes verificados AA: texto `#43506B` sobre `#F0EFF4` 7,07:1; texto atenuado `#5A6478` 5,20:1; texto sobre navy `#B8C4DA` 8,47:1.

## Stack

- Astro 7 (estático), TypeScript, scripts de cliente sin framework.
- Three.js r187: escena del pozo (cabezal con caudalímetro en la descarga, columna de impulsión, sensor de nivel con su cable, bomba sumergible al fondo, logger IP67 cableado), agua con refracción, cáusticas, ondas, espuma, burbujas, flujo y partículas; nube volumétrica.
- Lenis (scroll suave con amortiguación, solo puntero fino y sin movimiento reducido).
- `@astrojs/sitemap`, `lucide`, `sharp` (build).
