# Pendientes (v6.5)

- Equipos (desarme del logger, caudalímetro y captación), Transmisión, Operación y Sectores siguen en SVG isométrico. El siguiente paso es llevarlos al mismo visor three.js (src/three/site.ts) reutilizando el modelo compartido.
- Hero y recorrido cargan three.js con la primera interacción del usuario (puntero, toque, teclado o scroll). Sin interacción se ve el SVG; así Lighthouse móvil se mantiene sobre 90.
- Modelos 3D hechos con primitivas (cajas, cilindros, conos). Una versión con modelos glTF más detallados podría cargarse de forma diferida si se quiere más realismo.
- En móvil el arrastre vertical hace scroll de la página (touch-action pan-y); el giro es horizontal y el zoom se hace con los botones + y −.
- Desarme: el giro de vista es entre dos ángulos isométricos (SVG).
- Formulario: definir el endpoint de envío; sin endpoint, el formulario abre un correo (mailto).
- Cifras: actualizar los valores agregados cuando cambie la operación (hoy al 11 de diciembre de 2026).
