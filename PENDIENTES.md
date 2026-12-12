# Pendientes (v6.6)

- Operación y SLA y Sectores siguen en SVG isométrico. Falta llevarlos al visor three.js (src/three/site.ts) con el mismo patrón que Transmisión: un buildX() con piezas y un script x3d.ts que sincroniza el estado de la sección.
- three.js se carga con la primera interacción (puntero, toque, teclado o scroll). Sin interacción se ve el SVG; así Lighthouse móvil se mantiene sobre 90.
- Modelos hechos con primitivas con biseles (RoundedBoxGeometry) y texturas procedurales en canvas. Para más realismo se podrían cargar modelos glTF de forma diferida.
- Oclusión ambiental: se resolvió con sombras suaves, luz hemisférica y piso de sombra de contacto; no se usa SSAO (costo alto en móviles).
- En móvil el arrastre vertical hace scroll de la página (touch-action pan-y); el giro es horizontal y el zoom con los botones + y −.
- Formulario: definir el endpoint de envío; sin endpoint, el formulario abre un correo (mailto).
- Cifras: actualizar los valores agregados cuando cambie la operación (hoy al 11 de diciembre de 2026).
