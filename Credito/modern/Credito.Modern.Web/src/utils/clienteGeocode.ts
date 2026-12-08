import { searchGeo } from '../api/geo'
import type { MapLatLng } from '../config/googleMaps'

/** Geocodifica el distrito (Ayacucho, Perú) vía proxy OSM del API. */
export async function geocodeDistritoCliente(distritoLabel: string): Promise<MapLatLng | null> {
  const distrito = distritoLabel.trim()
  if (!distrito) return null
  return firstHit(`${distrito}, Ayacucho, Peru`)
}

/** Geocodifica domicilio + distrito; degrada a solo distrito si no hay match. */
export async function geocodeDomicilioCliente(
  direccion: string,
  distritoLabel: string,
): Promise<MapLatLng | null> {
  const distrito = distritoLabel.trim()
  if (!distrito) return null
  const dir = direccion.trim()
  if (dir) {
    const exact = await firstHit(`${dir}, ${distrito}, Ayacucho, Peru`)
    if (exact) return exact
  }
  return firstHit(`${distrito}, Ayacucho, Peru`)
}

async function firstHit(query: string): Promise<MapLatLng | null> {
  try {
    const hits = await searchGeo(query)
    const h = hits[0]
    if (!h) return null
    return { lat: h.lat, lng: h.lng }
  } catch {
    return null
  }
}
