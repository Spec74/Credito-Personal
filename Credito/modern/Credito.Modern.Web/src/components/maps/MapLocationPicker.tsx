import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, AutoComplete, Spin } from 'antd'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { searchGeo } from '../../api/geo'
import {
  DEFAULT_MAP_CENTER,
  formatCoordinates,
  type MapLatLng,
} from '../../config/googleMaps'
import { elegirMejorHitGeo, esUbicacionConfiable } from '../../utils/geoMatch'
import './google-map-location-picker.css'

export type MapLocationPickerProps = {
  value?: MapLatLng | null
  onChange?: (value: MapLatLng | null) => void
  layoutKey?: string | number
  active?: boolean
  disabled?: boolean
  height?: number
  searchPlaceholder?: string
  hintText?: string
}

function samePosition(a: MapLatLng | null | undefined, b: MapLatLng | null | undefined): boolean {
  if (!a && !b) return true
  if (!a || !b) return false
  return Math.abs(a.lat - b.lat) < 1e-8 && Math.abs(a.lng - b.lng) < 1e-8
}

function containerHasSize(el: HTMLElement | null): boolean {
  if (!el) return false
  const rect = el.getBoundingClientRect()
  return rect.width >= 40 && rect.height >= 40
}

function pinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'map-picker-pin-wrap',
    html: '<span class="map-picker-pin" aria-hidden="true"></span>',
    iconSize: [28, 28],
    iconAnchor: [14, 28],
  })
}

/**
 * Selector GPS estándar Credix: OpenStreetMap + Leaflet + geocoding vía API
 * (`/api/v1/geo/search`, Nominatim con rate-limit y caché).
 */
export function MapLocationPicker({
  value,
  onChange,
  layoutKey = 'default',
  active = true,
  disabled = false,
  height = 260,
  searchPlaceholder = 'Buscar dirección, referencia o distrito…',
  hintText = 'Escriba la dirección o marque el punto.',
}: MapLocationPickerProps) {
  const mapDivRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.Marker | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const disabledRef = useRef(disabled)
  disabledRef.current = disabled

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [searchText, setSearchText] = useState('')
  const [options, setOptions] = useState<{ value: string; label: string; pos: MapLatLng }[]>([])
  const [searching, setSearching] = useState(false)
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const applyPosition = useCallback((pos: MapLatLng, pan = true) => {
    const map = mapRef.current
    const marker = markerRef.current
    if (!map || !marker) return
    marker.setLatLng(pos)
    if (pan) {
      map.panTo(pos)
      if (map.getZoom() < 14) map.setZoom(16)
    }
    onChangeRef.current?.(pos)
  }, [])

  useEffect(() => {
    if (!active) {
      setLoading(false)
      setReady(false)
      return
    }

    let cancelled = false
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let attempts = 0

    const initMap = () => {
      if (cancelled) return
      const mapEl = mapDivRef.current
      if (!mapEl || !containerHasSize(mapEl)) {
        attempts += 1
        if (attempts > 50) {
          setError(
            'No se pudo preparar el contenedor del mapa. Cambie de pestaña y vuelva, o maximice la ventana.',
          )
          setLoading(false)
          return
        }
        retryTimer = setTimeout(initMap, 100)
        return
      }

      try {
        if (mapRef.current) {
          mapRef.current.remove()
          mapRef.current = null
          markerRef.current = null
        }

        const initial = value ?? DEFAULT_MAP_CENTER
        const map = L.map(mapEl, { zoomControl: true, attributionControl: true })
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(map)
        map.setView([initial.lat, initial.lng], value ? 16 : 14)

        const marker = L.marker([initial.lat, initial.lng], {
          draggable: !disabled,
          icon: pinIcon(),
          title: 'Ubicación',
        }).addTo(map)

        marker.on('dragend', () => {
          const p = marker.getLatLng()
          onChangeRef.current?.({ lat: p.lat, lng: p.lng })
        })

        map.on('click', (e: L.LeafletMouseEvent) => {
          if (disabledRef.current) return
          const pos = { lat: e.latlng.lat, lng: e.latlng.lng }
          marker.setLatLng(pos)
          onChangeRef.current?.(pos)
        })

        mapRef.current = map
        markerRef.current = marker
        setReady(true)
        setLoading(false)
        window.setTimeout(() => {
          if (!cancelled) map.invalidateSize()
        }, 120)
        window.setTimeout(() => {
          if (!cancelled) map.invalidateSize()
        }, 400)
      } catch (err: unknown) {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'No se pudo cargar el mapa.')
        setLoading(false)
      }
    }

    setLoading(true)
    setError(null)
    setReady(false)
    initMap()

    return () => {
      cancelled = true
      if (retryTimer) clearTimeout(retryTimer)
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
      markerRef.current = null
      setReady(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey, active])

  useEffect(() => {
    if (!ready || !value || !markerRef.current) return
    const current = markerRef.current.getLatLng()
    const currentPos = { lat: current.lat, lng: current.lng }
    if (!samePosition(currentPos, value)) {
      markerRef.current.setLatLng(value)
      mapRef.current?.panTo(value)
    }
  }, [value, ready])

  useEffect(() => {
    if (!ready || !mapRef.current || !active) return
    const el = mapDivRef.current
    const map = mapRef.current
    if (!el || typeof ResizeObserver === 'undefined') {
      const id = window.setTimeout(() => map.invalidateSize(), 250)
      return () => window.clearTimeout(id)
    }
    const ro = new ResizeObserver(() => {
      if (containerHasSize(el)) map.invalidateSize()
    })
    ro.observe(el)
    const id = window.setTimeout(() => map.invalidateSize(), 200)
    return () => {
      ro.disconnect()
      window.clearTimeout(id)
    }
  }, [layoutKey, ready, active])

  useEffect(() => {
    if (!markerRef.current) return
    if (disabled) markerRef.current.dragging?.disable()
    else markerRef.current.dragging?.enable()
  }, [disabled, ready])

  useEffect(() => {
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current)
    }
  }, [])

  const runSearch = (text: string) => {
    if (searchTimer.current) clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(() => {
      void (async () => {
        const q = text.trim()
        if (q.length < 3) {
          setOptions([])
          return
        }
        setSearching(true)
        setError(null)
        try {
          const hits = await searchGeo(q)
          setOptions(
            hits.map((h) => ({
              value: h.etiqueta,
              label: h.etiqueta,
              pos: { lat: h.lat, lng: h.lng },
            })),
          )
          const elegido = elegirMejorHitGeo(hits, { direccion: q })
          if (
            elegido &&
            esUbicacionConfiable(elegido, { direccion: q }) &&
            (q.length >= 8 || /\d/.test(q))
          ) {
            applyPosition({ lat: elegido.hit.lat, lng: elegido.hit.lng })
          }
        } catch (err: unknown) {
          setOptions([])
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudo buscar la dirección. Reintente en unos segundos.',
          )
        } finally {
          setSearching(false)
        }
      })()
    }, 450)
  }

  if (!active) {
    return (
      <div className="gmaps-picker gmaps-picker--inactive" style={{ minHeight: height }}>
        <p className="gmaps-picker__hint">El mapa se carga al mostrar esta sección.</p>
      </div>
    )
  }

  if (error && !ready) {
    return <Alert type="warning" showIcon message={error} />
  }

  const mapHostKey = `osm-host-${layoutKey}`

  return (
    <div className="gmaps-picker">
      <AutoComplete
        className="gmaps-picker__search"
        value={searchText}
        options={options}
        disabled={disabled || loading}
        placeholder={searchPlaceholder}
        onSearch={(text) => {
          setSearchText(text)
          runSearch(text)
        }}
        onSelect={(label) => {
          const hit = options.find((o) => o.value === label)
          setSearchText(label)
          if (hit) applyPosition(hit.pos)
        }}
        onChange={(text) => setSearchText(text)}
        allowClear
        notFoundContent={searching ? <Spin size="small" /> : null}
      />
      {error ? <Alert type="warning" showIcon message={error} style={{ marginBottom: 4 }} /> : null}
      <div className="gmaps-picker__map-wrap" style={{ height }}>
        {loading ? (
          <div className="gmaps-picker__overlay" aria-hidden>
            <Spin size="large" />
          </div>
        ) : null}
        <div key={mapHostKey} ref={mapDivRef} className="gmaps-picker__map-host" />
      </div>
      <p className="gmaps-picker__hint">{hintText}</p>
      {value ? (
        <span className="gmaps-picker__coords">{formatCoordinates(value.lat, value.lng)}</span>
      ) : (
        <span className="gmaps-picker__coords">Sin ubicación seleccionada</span>
      )}
    </div>
  )
}
