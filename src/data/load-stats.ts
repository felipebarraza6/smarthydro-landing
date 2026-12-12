import localStats from './public-stats.json';

export type StatValue = number | null;

export type PublicStats = {
  generatedAt: string | null;
  source?: string;
  activeTelemetryPoints: StatValue;
  totalCatchmentPoints: StatValue;
  clientsWithPoints: StatValue;
  telemetryRecordsAvgPerDayLast30d: StatValue;
  telemetryRecordsLast30d: StatValue;
  dgaReportsSentAvgPerDayLast30d: StatValue;
  dgaReportsSentLast30d: StatValue;
  regionsCovered: StatValue;
  measurementFrequencyMedianMinutes: StatValue;
};

function asCount(value: unknown): StatValue {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return null;
}

/** Lee solo las claves públicas. Ignora porcentajes, comunas, coordenadas y nombres. */
export function normalizePublicStats(data: unknown): PublicStats {
  const root = data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : {};

  return {
    generatedAt: typeof root.generatedAt === 'string' ? root.generatedAt : null,
    source: typeof root.source === 'string' ? root.source : undefined,
    activeTelemetryPoints: asCount(root.activeTelemetryPoints),
    totalCatchmentPoints: asCount(root.totalCatchmentPoints),
    clientsWithPoints: asCount(root.clientsWithPoints),
    telemetryRecordsAvgPerDayLast30d: asCount(root.telemetryRecordsAvgPerDayLast30d),
    telemetryRecordsLast30d: asCount(root.telemetryRecordsLast30d),
    dgaReportsSentAvgPerDayLast30d: asCount(root.dgaReportsSentAvgPerDayLast30d),
    dgaReportsSentLast30d: asCount(root.dgaReportsSentLast30d),
    regionsCovered: asCount(root.regionsCovered),
    measurementFrequencyMedianMinutes: asCount(root.measurementFrequencyMedianMinutes),
  };
}

function isStatsObject(data: unknown): data is Record<string, unknown> {
  return Boolean(data) && typeof data === 'object' && !Array.isArray(data);
}

/**
 * Cifras agregadas en build.
 * Si PUBLIC_STATS_URL responde con un objeto JSON, esa respuesta reemplaza el respaldo.
 * Si no hay URL o la lectura falla, se usa src/data/public-stats.json.
 */
export async function loadPublicStats(): Promise<PublicStats> {
  const url = import.meta.env.PUBLIC_STATS_URL;
  if (url && typeof url === 'string' && url.length > 0) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: unknown = await res.json();
      if (!isStatsObject(data)) throw new Error('JSON de stats no es un objeto');
      return normalizePublicStats(data);
    } catch (err) {
      console.warn('[load-stats] No se pudo cargar PUBLIC_STATS_URL, usando respaldo local:', err);
    }
  }
  return normalizePublicStats(localStats);
}
