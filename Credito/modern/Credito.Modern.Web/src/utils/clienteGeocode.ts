import { searchGeo } from '../api/geo'
import type { MapLatLng } from '../config/googleMaps'
import { centroideDistrito } from './dashboardMapaCentroides'
import { elegirMejorHitGeo, esUbicacionConfiable } from './geoMatch'

export type GeocodePrecision = 'domicilio' | 'distrito'

export type GeocodeResultado = MapLatLng & { precision: GeocodePrecision }

/** Geocodifica el distrito (Ayacucho, Perú) vía proxy OSM del API. */
export async function geocodeDistritoCliente(distritoLabel: string): Promise<MapLatLng | null> {
  const hit = await geocodeUbicacion('', distritoLabel)
  return hit ? { lat: hit.lat, lng: hit.lng } : null
}

/** Geocodifica domicilio + distrito; si la calle no coincide, cae al distrito. */
export async function geocodeDomicilioCliente(
  direccion: string,
  distritoLabel: string,
): Promise<MapLatLng | null> {
  const hit = await geocodeUbicacion(direccion, distritoLabel)
  return hit ? { lat: hit.lat, lng: hit.lng } : null
}

/**
 * Una búsqueda OSM, ranking local (calle, número, distrito, distancia).
 * Solo distrito si no hay calle confiable.
 */
export async function geocodeUbicacion(
  direccion: string,
  distritoLabel: string,
): Promise<GeocodeResultado | null> {
  const distrito = distritoLabel.trim()
  const dir = direccion.trim()
  if (!dir && !distrito) return null

  try {
    if (dir.length >= 3) {
      const hits = await searchGeo(dir, distrito || undefined)
      const elegido = elegirMejorHitGeo(hits, { direccion: dir, distrito })
      if (elegido && esUbicacionConfiable(elegido, { direccion: dir, distrito })) {
        return { lat: elegido.hit.lat, lng: elegido.hit.lng, precision: 'domicilio' }
      }
    }

    if (!distrito) return null

    const distritoHits = await searchGeo(distrito, distrito)
    const distritoHit = elegirMejorHitGeo(distritoHits, { distrito })
    if (distritoHit && esUbicacionConfiable(distritoHit, { distrito })) {
      return { lat: distritoHit.hit.lat, lng: distritoHit.hit.lng, precision: 'distrito' }
    }
  } catch {
    // La búsqueda OSM puede fallar; el centroide o el pin manual siguen disponibles.
  }

  const centro = centroideDistrito(distrito)
  return centro ? { ...centro, precision: 'distrito' } : null
}
