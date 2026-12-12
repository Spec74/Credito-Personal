import type { MapLatLng } from '../config/googleMaps'
import { centroideDistrito } from './dashboardMapaCentroides'

export type GeoHitLike = {
  etiqueta: string
  lat: number
  lng: number
  tipo?: string | null
  clase?: string | null
  importancia?: number | null
  via?: string | null
  numero?: string | null
  distrito?: string | null
  provincia?: string | null
}

export type GeoConsulta = {
  direccion?: string
  distrito?: string
}

const ABREV: Record<string, string> = {
  jr: 'jiron',
  jiron: 'jiron',
  av: 'avenida',
  avda: 'avenida',
  avenida: 'avenida',
  cll: 'calle',
  calle: 'calle',
  psje: 'pasaje',
  pasaje: 'pasaje',
  urb: 'urbanizacion',
  urbanizacion: 'urbanizacion',
  asoc: 'asociacion',
  asociacion: 'asociacion',
  mz: 'manzana',
  manzana: 'manzana',
  lt: 'lote',
  lote: 'lote',
}

const STOP = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'en', 'peru', 'nro', 'num', 'numero'])

export function normalizarTextoGeo(value: string | null | undefined): string {
  if (!value) return ''
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((token) => ABREV[token] ?? token)
    .join(' ')
}

export function tokensGeo(value: string): string[] {
  return normalizarTextoGeo(value)
    .split(' ')
    .filter((token) => token.length > 0 && !STOP.has(token))
}

export function jaroWinkler(a: string, b: string): number {
  if (a === b) return a ? 1 : 0
  if (!a || !b) return 0
  const matchDist = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1)
  const aMatch = new Array<boolean>(a.length).fill(false)
  const bMatch = new Array<boolean>(b.length).fill(false)
  let matches = 0
  for (let i = 0; i < a.length; i += 1) {
    const start = Math.max(0, i - matchDist)
    const end = Math.min(i + matchDist + 1, b.length)
    for (let j = start; j < end; j += 1) {
      if (bMatch[j] || a[i] !== b[j]) continue
      aMatch[i] = true
      bMatch[j] = true
      matches += 1
      break
    }
  }
  if (matches === 0) return 0
  let transpositions = 0
  let k = 0
  for (let i = 0; i < a.length; i += 1) {
    if (!aMatch[i]) continue
    while (!bMatch[k]) k += 1
    if (a[i] !== b[k]) transpositions += 1
    k += 1
  }
  const jaro =
    (matches / a.length + matches / b.length + (matches - transpositions / 2) / matches) / 3
  let prefix = 0
  const limit = Math.min(4, a.length, b.length)
  while (prefix < limit && a[prefix] === b[prefix]) prefix += 1
  return jaro + prefix * 0.1 * (1 - jaro)
}

function tokenCubre(token: string, candidatos: string[]): boolean {
  return candidatos.some((otro) => {
    if (otro === token || otro.startsWith(token) || token.startsWith(otro)) return true
    return token.length >= 4 && otro.length >= 4 && jaroWinkler(token, otro) >= 0.86
  })
}

export function coincideBusquedaGeo(consulta: string, candidato: string): boolean {
  const q = tokensGeo(consulta)
  if (q.length === 0) return true
  const c = tokensGeo(candidato)
  if (c.length === 0) return false
  return q.every((token) => tokenCubre(token, c))
}

function similitudCalle(consulta: string, candidato: string): number {
  const a = normalizarTextoGeo(consulta).replace(/\b\d{1,5}\b/g, ' ').replace(/\s+/g, ' ').trim()
  const b = normalizarTextoGeo(candidato)
  if (!a || !b) return 0
  if (b.includes(a) || a.includes(b)) return 1
  const ta = tokensGeo(a).filter((token) => token.length > 2)
  const tb = tokensGeo(b)
  const via = b.split(',')[0]?.trim() || b
  const parecido = jaroWinkler(a, via)
  if (ta.length === 0 || tb.length === 0) return parecido >= 0.84 ? parecido : 0
  let cubiertos = 0
  for (const token of ta) {
    if (tokenCubre(token, tb)) cubiertos += 1
  }
  const cobertura = cubiertos / ta.length
  if (cobertura === 0) return parecido >= 0.84 ? parecido : 0
  return Math.max(cobertura, parecido)
}

function distanciaKm(a: MapLatLng, b: MapLatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

export function puntuarHitGeo(hit: GeoHitLike, consulta: GeoConsulta): number {
  const direccion = consulta.direccion?.trim() ?? ''
  const distrito = consulta.distrito?.trim() ?? ''
  const lugar = [hit.distrito, hit.provincia, hit.etiqueta].filter(Boolean).join(' ')
  let score = (hit.importancia ?? 0) * 8

  if (distrito) {
    const mismoDistrito = coincideBusquedaGeo(distrito.split(/[·]| - /)[0] ?? distrito, lugar)
    const centro = centroideDistrito(distrito)
    const km = centro ? distanciaKm(centro, hit) : null
    if (mismoDistrito) score += 28
    else if (km != null && km <= 4) score += 4
    else score -= 18
    if (km != null && km > 12) score -= 25
    else if (km != null && km <= 3) score += 6
  }

  if (direccion) {
    const calle = similitudCalle(direccion, hit.via || hit.etiqueta)
    score += Math.round(calle * 46)
    const numero = normalizarTextoGeo(direccion).match(/\b\d{1,5}\b/)?.[0]
    if (numero && (hit.numero === numero || normalizarTextoGeo(hit.etiqueta).includes(numero))) {
      score += 16
    } else if (numero && hit.numero && hit.numero !== numero) {
      score -= 6
    }
  } else if (distrito && coincideBusquedaGeo(distrito, hit.distrito || hit.etiqueta)) {
    score += 20
  }

  const tipo = (hit.tipo ?? '').toLowerCase()
  if (tipo === 'house' || tipo === 'building' || hit.clase === 'building') score += 8
  else if (tipo === 'road' || hit.clase === 'highway') score += 5

  return score
}

export function elegirMejorHitGeo<T extends GeoHitLike>(
  hits: T[],
  consulta: GeoConsulta,
): { hit: T; score: number; calle: number } | null {
  if (hits.length === 0) return null
  const locales = consulta.distrito
    ? hits
    : hits.filter((hit) => hit.lat <= -12.2 && hit.lat >= -13.7 && hit.lng >= -74.9 && hit.lng <= -73.5)
  const pool = locales.length > 0 ? locales : hits
  let best: { hit: T; score: number; calle: number } | null = null
  for (const hit of pool) {
    const score = puntuarHitGeo(hit, consulta)
    const calle = consulta.direccion
      ? similitudCalle(consulta.direccion, hit.via || hit.etiqueta)
      : 0
    if (!best || score > best.score) best = { hit, score, calle }
  }
  return best
}

/** Domicilio: la calle debe parecerse. Distrito solo: basta el nombre del lugar. */
export function esUbicacionConfiable(
  elegido: { hit?: GeoHitLike; score: number; calle: number } | null,
  consulta: GeoConsulta,
): boolean {
  if (!elegido) return false
  const direccion = consulta.direccion?.trim() ?? ''
  if (!direccion) return elegido.score >= 36
  if (elegido.calle < 0.55) return false
  if (elegido.calle < 0.7 && elegido.score < 42) return false

  const hit = elegido.hit
  if (!hit) return true
  const distrito = consulta.distrito?.trim() ?? ''
  if (distrito) {
    const lugar = [hit.distrito, hit.provincia, hit.etiqueta].filter(Boolean).join(' ')
    const nombre = distrito.split(/[·]| - /)[0] ?? distrito
    if (coincideBusquedaGeo(nombre, lugar)) return true
    const centro = centroideDistrito(distrito)
    return centro != null && distanciaKm(centro, hit) <= 6
  }

  return hit.lat <= -12.2 && hit.lat >= -13.7 && hit.lng >= -74.9 && hit.lng <= -73.5
}
