import { apiFetch } from './client'

export type GeoSearchHit = {
  etiqueta: string
  lat: number
  lng: number
  tipo: string | null
}

export type GeoReverse = {
  etiqueta: string
  lat: number
  lng: number
}

export function searchGeo(q: string): Promise<GeoSearchHit[]> {
  const term = q.trim()
  if (term.length < 3) return Promise.resolve([])
  const qs = new URLSearchParams({ q: term })
  return apiFetch(`/geo/search?${qs}`)
}

export function reverseGeo(lat: number, lng: number): Promise<GeoReverse> {
  const qs = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
  })
  return apiFetch(`/geo/reverse?${qs}`)
}
