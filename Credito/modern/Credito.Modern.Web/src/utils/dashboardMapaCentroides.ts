import { DEFAULT_MAP_CENTER, hasValidCoordinates } from '../config/googleMaps'

/** Centroides operativos (espejo de DashboardMapaAnalytics) para SPA aunque la API no envíe lat/lng. */
const CATALOGO_CENTROIDES: Record<string, { lat: number; lng: number }> = {
  AYACUCHO: { lat: -13.1631, lng: -74.2236 },
  HUAMANGA: { lat: -13.1631, lng: -74.2236 },
  'SAN JUAN BAUTISTA': { lat: -13.1669, lng: -74.2165 },
  'CARMEN ALTO': { lat: -13.1785, lng: -74.2248 },
  'JESUS NAZARENO': { lat: -13.1502, lng: -74.2198 },
  'ANDRES AVELINO CACERES DORREGARAY': { lat: -13.1405, lng: -74.2088 },
  PACAYCASA: { lat: -13.054, lng: -74.135 },
  CHIARA: { lat: -13.285, lng: -74.21 },
  ACOCRO: { lat: -13.16, lng: -74.05 },
  SOCOS: { lat: -13.22, lng: -74.28 },
  HUANTA: { lat: -12.9399, lng: -74.248 },
  LURICOCHA: { lat: -12.91, lng: -74.27 },
  PICHARI: { lat: -12.3977, lng: -73.8355 },
  KIMBIRI: { lat: -12.62, lng: -73.79 },
  'SANTA ROSA': { lat: -12.45, lng: -73.9 },
  QUINUA: { lat: -13.052, lng: -74.139 },
  IGUAIN: { lat: -12.98, lng: -74.21 },
  AYAHUANCO: { lat: -12.6, lng: -74.32 },
}

function normalizeDistrito(value: string | null | undefined): string {
  if (!value?.trim()) return ''
  return value
    .trim()
    .toUpperCase()
    .replace(/Á/g, 'A')
    .replace(/É/g, 'E')
    .replace(/Í/g, 'I')
    .replace(/Ó/g, 'O')
    .replace(/Ú/g, 'U')
    .replace(/Ñ/g, 'N')
}

/** Centroide de catálogo. Acepta etiquetas tipo "SAN JUAN BAUTISTA · HUAMANGA". */
export function centroideDistrito(nombre: string | null | undefined): { lat: number; lng: number } | null {
  const raw = normalizeDistrito(nombre)
  if (!raw) return null
  const directo = CATALOGO_CENTROIDES[raw]
  if (directo) return directo
  const distrito = raw.split(/[·]| - /)[0]?.trim() ?? ''
  if (distrito && CATALOGO_CENTROIDES[distrito]) return CATALOGO_CENTROIDES[distrito]
  const parcial = Object.keys(CATALOGO_CENTROIDES).find((key) => distrito.startsWith(key))
  return parcial ? CATALOGO_CENTROIDES[parcial] : null
}

function anclaOficina(oficinaId: number): { lat: number; lng: number } {
  if (oficinaId === 4) return { lat: -12.9399, lng: -74.248 }
  if (oficinaId === 5) return { lat: -12.3977, lng: -73.8355 }
  return { lat: DEFAULT_MAP_CENTER.lat, lng: DEFAULT_MAP_CENTER.lng }
}

/**
 * Posición del círculo de distrito en el mapa del dashboard.
 * Prioridad: coords API → catálogo de distrito → ancla de sede con offset.
 */
export function resolveDistritoMapCoords(input: {
  distrito: string
  distritoId: number | null
  oficinaId: number
  lat: number | null
  lng: number | null
}): { lat: number; lng: number } {
  const lat = input.lat == null ? null : Number(input.lat)
  const lng = input.lng == null ? null : Number(input.lng)
  if (hasValidCoordinates(lat, lng)) {
    return { lat: lat!, lng: lng! }
  }

  const key = normalizeDistrito(input.distrito)
  const catalogo = key ? CATALOGO_CENTROIDES[key] : undefined
  if (catalogo) return catalogo

  const ancla = anclaOficina(input.oficinaId)
  const seed =
    ((input.distritoId ?? 0) * 397) ^ (input.oficinaId * 17) ^ hashString(key || 'x')
  const angle = ((seed & 0xffff) / 65535) * Math.PI * 2
  const radius = 0.003 + (((seed >>> 16) & 0xff) / 255) * 0.006
  return {
    lat: ancla.lat + Math.sin(angle) * radius,
    lng: ancla.lng + Math.cos(angle) * radius,
  }
}

function hashString(value: string): number {
  let h = 0
  for (let i = 0; i < value.length; i += 1) {
    h = (Math.imul(31, h) + value.charCodeAt(i)) | 0
  }
  return h
}
