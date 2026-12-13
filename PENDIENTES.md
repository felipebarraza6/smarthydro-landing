# Pendientes (v6.10)

- Todas las escenas principales (hero, recorrido, Equipos, Transmisión, Operación y SLA, Sectores) tienen versión 3D con three.js. Las escenas SVG quedan como respaldo sin WebGL o con movimiento reducido.
- three.js se carga con la primera interacción (puntero, toque, teclado o scroll). Sin interacción se ve el SVG; así Lighthouse móvil se mantiene sobre 90.
- Modelos hechos con primitivas biseladas y texturas procedurales en canvas. Para más realismo se podrían cargar modelos glTF de forma diferida.
- Oclusión ambiental aproximada con sombras PCF suavizadas, luz hemisférica y piso de sombra de contacto; no se usa SSAO por costo en móviles.
- En móvil el arrastre vertical hace scroll de la página (touch-action pan-y); el giro es horizontal y el zoom con los botones + y −.
- Formulario: definir el endpoint de envío; sin endpoint, el formulario abre un correo (mailto).
- Cifras: actualizar los valores agregados cuando cambie la operación (hoy al 11 de diciembre de 2026).
