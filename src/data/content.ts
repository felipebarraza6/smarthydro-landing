/**
 * Textos basados en https://www.smarthydro.cl (contenidos públicos).
 * No inventar certificaciones, clientes ni cifras: los números viven en public-stats.json.
 */
import type { IconName } from '../components/icons';

export const company = {
  name: 'Smart Hydro',
  legalName: 'Smart Hydro SpA',
  tagline: 'Monitoreo avanzado y cumplimiento normativo en tiempo real',
  mission:
    'Startup de innovación socio-ambiental: uso sostenible del recurso hídrico, soluciones con garantía de calidad y a la vanguardia tecnológica.',
  description:
    'Servicios de ingeniería y telemetría para organizaciones que emplean el recurso hídrico, en armonía con el medio ambiente y en cumplimiento de las normativas vigentes.',
  bCorp: 'Empresa B certificada',
  phoneDisplay: '+56 9 3958 1688',
  phoneTel: '+56939581688',
  salesEmail: 'ventas-web@smarthydro.cl',
  supportEmail: 'soporte@smarthydro.cl',
  street: 'Calle Dos 1375',
  city: 'Chillán',
  address: 'Calle Dos 1375, Chillán, Chile',
  website: 'https://www.smarthydro.cl',
  platformUrl: 'https://dataiot.smarthydro.cl/',
  platformName: 'Ikolu',
  social: {
    facebook: 'https://www.facebook.com/smarthydrorrss/',
    instagram: 'https://www.instagram.com/smarthydrorrss/',
  },
} as const;

export const seo = {
  title: 'Smart Hydro | Telemetría de aguas subterráneas y cumplimiento MEE DGA',
  description:
    'Caudalímetros, sensores de nivel y loggers IP67 con transmisión a la DGA (Resolución N.º 1.238). Monitoreo en tiempo real de puntos de captación con la plataforma Ikolu.',
  ogImageAlt: 'Punto de captación con caudalímetro en la descarga y estación de telemetría Smart Hydro en un valle andino',
  notFoundTitle: 'Página no encontrada | Smart Hydro',
  notFoundDescription: 'La página que busca no existe o cambió de dirección.',
} as const;

export const nav = [
  { href: '#recorrido', label: 'Captación', icon: 'well' },
  { href: '#equipos', label: 'Equipos', icon: 'logger' },
  { href: '#transmision', label: 'Transmisión', icon: 'tower' },
  { href: '#ikolu', label: 'Ikolu', icon: 'cloud' },
  { href: '#operacion', label: 'Operación', icon: 'ticket' },
  { href: '#cumplimiento', label: 'Cumplimiento', icon: 'shield' },
] as const;

export const hero = {
  eyebrow: 'Ingeniería y telemetría hídrica',
  headline: 'Telemetría de aguas subterráneas',
  subheadline:
    'Monitoreo avanzado y cumplimiento normativo en tiempo real. Datos operativos confiables para minería, agricultura, sanitarias e industria.',
  ctaPrimary: 'Solicitar cotización',
  ctaSecondary: 'Ingresar a Ikolu',
  scrollHint: 'Recorrer el punto de captación',
  imageAlt:
    'Punto de captación en un valle con la cordillera nevada al fondo: cabezal con cañería de descarga, válvula, caudalímetro electromagnético y estación de telemetría IP67 con panel solar; en corte, la captación subterránea con agua.',
} as const;

/** Descenso en el orden físico real: lo que se mide arriba, luego lo que va dentro de la captación. */
export const journey = {
  eyebrow: 'Recorrido',
  title: 'Así se mide un punto de captación',
  intro: 'Del cabezal al fondo: dónde va cada equipo y qué registra.',
  railLabel: 'Etapas del recorrido',
  stageOf: 'de',
  stages: [
    {
      id: 'superficie',
      short: 'Superficie',
      title: 'En superficie',
      callouts: [
        { key: 'wellhead', label: 'Cabezal de la captación' },
        { key: 'logger', label: 'Estación IP67' },
      ],
      body: 'Cabezal de la captación, cañería de descarga y estación de telemetría IP67 con panel solar. Todo lo que se opera queda a la vista.',
    },
    {
      id: 'caudalimetro',
      short: 'Caudalímetro',
      title: 'Caudalímetro en la descarga',
      callouts: [{ key: 'meter', label: 'Caudalímetro electromagnético' }],
      body: 'Electromagnético, montado en la cañería de descarga a la salida del cabezal. Mide caudal instantáneo y volumen totalizado sin intervenir la captación.',
    },
    {
      id: 'columna',
      short: 'Columna',
      title: 'Columna de impulsión',
      callouts: [{ key: 'column', label: 'Columna de impulsión' }],
      body: 'La tubería que sube el agua desde la bomba hasta el cabezal. Ese flujo es el que registra el caudalímetro en superficie.',
    },
    {
      id: 'nivel',
      short: 'Nivel',
      title: 'Nivel del agua y sensor de nivel',
      callouts: [
        { key: 'level', label: 'Nivel dinámico' },
        { key: 'sensor', label: 'Sensor de nivel' },
      ],
      body: 'La sonda cuelga de su cable bajo el nivel dinámico y mide la columna de agua sobre ella. El logger la traduce en profundidad del nivel.',
    },
    {
      id: 'bomba',
      short: 'Bomba',
      title: 'Bomba sumergible al fondo',
      callouts: [{ key: 'pump', label: 'Bomba sumergible' }],
      body: 'Sumergida bajo el nivel del agua, en la parte baja de la captación. Impulsa el agua por la columna hasta la descarga.',
    },
    {
      id: 'senal',
      short: 'Señal',
      title: 'De la estación a la DGA',
      callouts: [
        { key: 'logger', label: 'Logger IP67' },
        { key: 'antenna', label: 'Transmisión celular' },
      ],
      body: 'El logger IP67, cableado al caudalímetro y al sensor de nivel, transmite por red celular a Ikolu y reporta a la DGA según la Resolución N.º 1.238.',
    },
  ],
} as const;

export type JourneyStageId = (typeof journey.stages)[number]['id'];
export type JourneyCalloutKey = (typeof journey.stages)[number]['callouts'][number]['key'];

export const services = {
  eyebrow: 'Soluciones',
  title: 'Una sola cadena de medición, de la descarga al reporte',
  intro:
    'Tecnología de monitoreo en tiempo real para cumplir la normativa y sostener la continuidad operativa.',
  items: [
    {
      icon: 'gauge',
      title: 'Sensores',
      body: 'Instalación de caudalímetros, sensores de nivel y equipos para un monitoreo completo de aguas subterráneas: caudal, nivel y acumulado.',
    },
    {
      icon: 'dashboard',
      title: 'Monitoreo',
      body: 'Plataforma para análisis, control y administración de datos hídricos, con acceso histórico y en tiempo real.',
    },
    {
      icon: 'file-check',
      title: 'MEE DGA',
      body: 'Servicio integral para cumplir la Resolución N.º 1.238 de Monitoreo de Extracciones Efectivas: captura, respaldo y transmisión a la DGA.',
    },
    {
      icon: 'bell',
      title: 'Alertas programables',
      body: 'Alertas configurables para anticipar desviaciones y proteger la operación diaria.',
    },
    {
      icon: 'headset',
      title: 'Soporte continuo',
      body: 'Asistencia ininterrumpida y actualizaciones proactivas para mantener el sistema vigente.',
    },
  ] satisfies readonly { icon: IconName; title: string; body: string }[],
  sectorsTitle: 'Sectores que atendemos',
  sectors: [
    { icon: 'waves', label: 'Sanitarias' },
    { icon: 'factory', label: 'Industrial' },
    { icon: 'sprout', label: 'Agrícola' },
    { icon: 'zap', label: 'Energía' },
    { icon: 'fish', label: 'Pesqueras' },
    { icon: 'building', label: 'Constructoras e inmobiliarias' },
  ] satisfies readonly { icon: IconName; label: string }[],
} as const;

export const ikoluSection = {
  eyebrow: 'Plataforma',
  title: 'Ikolu, el centro de control de sus puntos de captación',
  body: 'Gestión remota 24/7, reportes detallados, alertas programables y conformidad con la norma 1.238 DGA. Visualice, respalde y transmita la información desde un solo lugar.',
  cta: 'Ingresar a Ikolu',
  points: [
    { icon: 'activity', label: 'Monitoreo remoto 24/7' },
    { icon: 'cloud-upload', label: 'Envío de datos a la DGA' },
    { icon: 'file-check', label: 'Reportes diarios a anuales' },
    { icon: 'bell', label: 'Alertas programables' },
  ] satisfies readonly { icon: IconName; label: string }[],
} as const;

export const howItWorks = {
  eyebrow: 'Cómo funciona',
  title: 'Del sensor en terreno al reporte en la DGA',
  intro: 'Cinco eslabones, una sola responsabilidad: que cada litro extraído quede medido, respaldado y reportado.',
  steps: [
    {
      id: 'medicion',
      label: 'Medición',
      detail: 'Caudalímetro en la descarga y sensor de nivel dentro de la captación.',
    },
    {
      id: 'logger',
      label: 'Logger IP67',
      detail: 'Registra ambas señales y las respalda en terreno.',
    },
    {
      id: 'transmision',
      label: 'Transmisión',
      detail: 'Envío por red celular desde la estación.',
    },
    {
      id: 'ikolu',
      label: 'Ikolu',
      detail: 'Visualización, alertas y reportes.',
    },
    {
      id: 'dga',
      label: 'DGA',
      detail: 'Reporte MEE según la Resolución N.º 1.238.',
    },
  ],
} as const;

export const statsSection = {
  eyebrow: 'En números',
  title: 'Operación real, medida todos los días',
  intro: 'Cifras agregadas de la operación. Sin nombres de clientes ni de puntos.',
  empty: 'Las cifras públicas aparecen cuando el resumen agregado está disponible.',
  updated: 'Actualizado al',
  labels: {
    activeTelemetryPoints: 'Puntos con telemetría activa',
    totalCatchmentPoints: 'puntos de captación en total',
    clientsWithPoints: 'Clientes con puntos monitoreados',
    telemetryPerDay: 'Registros de telemetría por día',
    dgaPerDay: 'Reportes enviados a la DGA por día',
    regions: 'Regiones con puntos',
    frequency: 'Frecuencia de medición',
  },
  notes: {
    avg30: 'Promedio de los últimos 30 días',
    in30Days: 'en 30 días',
    median: 'Mediana',
    every: 'Cada',
    minutes: 'min',
    of: 'de',
  },
} as const;

export const quote = {
  eyebrow: 'Cotiza',
  title: 'Conversemos sobre sus puntos de captación',
  intro: 'Cuéntenos qué necesita medir. Respondemos a la brevedad y la información se mantiene privada.',
  fields: {
    nombre: 'Nombre',
    empresa: 'Empresa',
    correo: 'Correo',
    telefono: 'Teléfono',
    region: 'Región',
    tipoCaptacion: 'Tipo de captación',
    cantidadPuntos: 'Cantidad de puntos',
    mensaje: 'Mensaje',
  },
  optional: 'opcional',
  placeholders: {
    nombre: 'Nombre y apellido',
    empresa: 'Razón social',
    correo: 'nombre@empresa.cl',
    telefono: '+56 9 1234 5678',
    cantidadPuntos: 'Ej.: 3',
    mensaje: 'Ubicación, profundidad de la captación, equipos actuales…',
  },
  selectPlaceholder: 'Seleccione',
  errors: {
    nombre: 'Ingrese su nombre.',
    empresa: 'Ingrese el nombre de su empresa.',
    correo: 'Ingrese un correo válido, por ejemplo nombre@empresa.cl.',
    telefono: 'Ingrese un teléfono válido.',
    region: 'Seleccione una región.',
    tipoCaptacion: 'Seleccione el tipo de captación.',
    cantidadPuntos: 'Ingrese un número entre 1 y 9999.',
    summary: 'Revise los campos marcados.',
  },
  captacionOptions: [
    { value: 'pozo', label: 'Punto de captación' },
    { value: 'superficial', label: 'Superficial' },
  ],
  submit: 'Enviar solicitud',
  submitting: 'Enviando…',
  successTitle: 'Solicitud enviada',
  success: 'Gracias. Nos pondremos en contacto a la brevedad.',
  mailtoTitle: 'Su solicitud está lista',
  mailtoBody: 'Ábrala en su aplicación de correo y envíela. Ya incluye todos los datos del formulario.',
  mailtoOpen: 'Abrir en mi correo',
  errorTitle: 'No pudimos enviar la solicitud',
  error: 'Intente nuevamente o escríbanos directamente por correo.',
  mailtoFallback: 'Escribir por correo',
  again: 'Enviar otra solicitud',
  privacy: 'No vendemos datos ni enviamos publicidad no solicitada.',
  contactTitle: 'Contacto directo',
  regions: [
    'Arica y Parinacota',
    'Tarapacá',
    'Antofagasta',
    'Atacama',
    'Coquimbo',
    'Valparaíso',
    'Metropolitana',
    "O'Higgins",
    'Maule',
    'Ñuble',
    'Biobío',
    'La Araucanía',
    'Los Ríos',
    'Los Lagos',
    'Aysén',
    'Magallanes',
  ],
} as const;

export const footer = {
  claim: 'Uso sostenible del recurso hídrico, medido con precisión.',
  platformCta: 'Ingresar a Ikolu',
  privacyUrl: 'https://smarthydro.cl/politica-privacidad/',
  transparencyUrl: 'https://smarthydro.cl/transparencia/',
  rights: 'Smart Hydro SpA. Todos los derechos reservados.',
} as const;

export const notFound = {
  code: '404',
  title: 'Esta captación está seca',
  body: 'La página que busca no existe o cambió de dirección. Vuelva al inicio o escríbanos si necesita ayuda.',
  cta: 'Volver al inicio',
} as const;
