import { useEffect, useMemo, useRef } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { Alert, Skeleton, Tag } from 'antd'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  fetchDashboardMapaClientes,
  type DashboardMapaClientes,
  type DashboardMapaDistrito,
} from '../../api/dashboard'
import { ApiError } from '../../api/errors'
import { DEFAULT_MAP_CENTER } from '../../config/googleMaps'
import './dashboard-clientes-distrito-map.css'

type Props = {
  /** Central en una sede; undefined = JWT / red según backend. */
  sedeId?: number
  /** Cambia al refrescar el tablero padre. */
  refreshKey?: number | string
  height?: number
}

const queryOpts = {
  staleTime: 2 * 60_000,
  gcTime: 10 * 60_000,
  placeholderData: keepPreviousData,
} as const

/**
 * Mapa gerencial: clientes DES por distrito (OSM + Leaflet).
 * Admin red = todas las sedes; sede / encargado de oficina = su alcance.
 */
export function DashboardClientesDistritoMap({
  sedeId,
  refreshKey = 0,
  height = 380,
}: Props) {
  const mapQuery = useQuery({
    queryKey: ['dashboard-admin-mapa-clientes', sedeId ?? 'red', refreshKey],
    queryFn: () => fetchDashboardMapaClientes(sedeId),
    ...queryOpts,
    retry: 1,
  })

  if (mapQuery.isLoading && !mapQuery.data) {
    return (
      <section className="dash-panel dash-mapa-clientes" aria-label="Mapa de clientes">
        <div className="dash-panel-head">
          <div>
            <h2>Clientes por distrito</h2>
            <p>Cargando mapa de cartera DES…</p>
          </div>
        </div>
        <div className="dash-panel-body">
          <Skeleton active paragraph={{ rows: 8 }} />
        </div>
      </section>
    )
  }

  if (mapQuery.isError || !mapQuery.data) {
    return (
      <section className="dash-panel dash-mapa-clientes" aria-label="Mapa de clientes">
        <div className="dash-panel-head">
          <div>
            <h2>Clientes por distrito</h2>
            <p>No se pudo cargar el mapa</p>
          </div>
        </div>
        <div className="dash-panel-body">
          <Alert type="warning" showIcon message={errMsg(mapQuery.error)} />
        </div>
      </section>
    )
  }

  const data = mapQuery.data
  const totalClientes = data.distritos.reduce((s, d) => s + d.clientes, 0)
  const conGps = data.distritos.reduce((s, d) => s + d.conGps, 0)

  return (
    <section className="dash-panel dash-mapa-clientes" aria-label="Mapa de clientes por distrito">
      <div className="dash-panel-head">
        <div>
          <h2>Clientes por distrito</h2>
          <p>
            Cartera DES · {data.alcanceEtiqueta}
            {mapQuery.isFetching ? ' · actualizando…' : ''}
          </p>
        </div>
        <div className="dash-mapa-clientes__tags">
          <Tag>{formatEntero(totalClientes)} clientes</Tag>
          <Tag color="blue">{formatEntero(conGps)} con GPS</Tag>
          <Tag>{formatEntero(data.distritos.length)} distritos</Tag>
        </div>
      </div>
      <div className="dash-panel-body">
        <div className="dash-mapa-clientes__layout">
          <MapCanvas data={data} height={height} />
          <DistritoList distritos={data.distritos} alcanceRed={data.alcanceRed} />
        </div>
      </div>
    </section>
  )
}

function MapCanvas({ data, height }: { data: DashboardMapaClientes; height: number }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)

  const geoKey = useMemo(() => {
    const d = data.distritos
      .filter((x) => x.lat != null && x.lng != null)
      .map((x) => `${x.distritoId ?? 'x'}:${x.clientes}:${x.lat}:${x.lng}`)
      .join('|')
    const p = data.puntos
      .slice(0, 40)
      .map((x) => `${x.personaId}:${x.lat}:${x.lng}`)
      .join('|')
    return `${data.alcanceEtiqueta}|${d}|${p}|${data.puntos.length}`
  }, [data])

  useEffect(() => {
    const el = hostRef.current
    if (!el) return

    if (mapRef.current) {
      mapRef.current.remove()
      mapRef.current = null
    }

    const map = L.map(el, { zoomControl: true, attributionControl: true })
    mapRef.current = map
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map)

    const bounds = L.latLngBounds([])
    let hasBounds = false

    const maxClientes = Math.max(1, ...data.distritos.map((d) => d.clientes))

    for (const d of data.distritos) {
      if (d.lat == null || d.lng == null || d.lat === 0 || d.lng === 0) continue
      const radius = 10 + Math.round((d.clientes / maxClientes) * 22)
      const circle = L.circleMarker([d.lat, d.lng], {
        radius,
        color: '#114885',
        weight: 2,
        fillColor: '#2f6fad',
        fillOpacity: 0.55,
      })
      circle.bindPopup(distritoPopup(d, data.alcanceRed))
      circle.addTo(map)
      bounds.extend([d.lat, d.lng])
      hasBounds = true
    }

    for (const p of data.puntos) {
      const m = L.circleMarker([p.lat, p.lng], {
        radius: 4,
        color: '#0f766e',
        weight: 1,
        fillColor: '#14b8a6',
        fillOpacity: 0.85,
      })
      m.bindPopup(
        `<strong>${escapeHtml(p.nombre)}</strong><br/>${escapeHtml(p.distrito ?? 'Sin distrito')}${
          data.alcanceRed ? `<br/><span>${escapeHtml(p.oficina)}</span>` : ''
        }`,
      )
      m.addTo(map)
      bounds.extend([p.lat, p.lng])
      hasBounds = true
    }

    if (hasBounds && bounds.isValid()) {
      map.fitBounds(bounds.pad(0.18), { maxZoom: 14 })
    } else {
      map.setView([DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng], 12)
    }

    const t1 = window.setTimeout(() => map.invalidateSize(), 120)
    const t2 = window.setTimeout(() => map.invalidateSize(), 400)

    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      map.remove()
      mapRef.current = null
    }
    // geoKey resume distritos/puntos; data se lee al montar ese key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geoKey, height])

  return (
    <div className="dash-mapa-clientes__map-wrap" style={{ height }}>
      <div ref={hostRef} className="dash-mapa-clientes__map-host" />
      <p className="dash-mapa-clientes__legend">
        Círculos = distritos (tamaño por clientes) · puntos = GPS individual (máx. 500)
      </p>
    </div>
  )
}

function DistritoList({
  distritos,
  alcanceRed,
}: {
  distritos: DashboardMapaDistrito[]
  alcanceRed: boolean
}) {
  if (distritos.length === 0) {
    return <p className="dash-empty">Sin clientes DES en el alcance actual.</p>
  }

  const top = distritos.slice(0, 12)
  return (
    <div className="dash-mapa-clientes__list" aria-label="Ranking de distritos">
      <p className="dash-mapa-clientes__list-title">Top distritos</p>
      <ul>
        {top.map((d) => (
          <li key={`${d.oficinaId}-${d.distritoId ?? 'nd'}-${d.distrito}`}>
            <div>
              <strong>{d.distrito}</strong>
              {d.provincia ? <span className="muted"> · {d.provincia}</span> : null}
              {alcanceRed ? <span className="muted"> · {d.oficina}</span> : null}
            </div>
            <div className="dash-mapa-clientes__list-meta">
              <span>{formatEntero(d.clientes)}</span>
              <span className="muted">{formatEntero(d.conGps)} GPS</span>
            </div>
          </li>
        ))}
      </ul>
      {distritos.length > top.length ? (
        <p className="dash-mapa-clientes__list-more">
          +{distritos.length - top.length} distritos más en el mapa / datos
        </p>
      ) : null}
    </div>
  )
}

function distritoPopup(d: DashboardMapaDistrito, alcanceRed: boolean): string {
  const parts = [
    `<strong>${escapeHtml(d.distrito)}</strong>`,
    d.provincia ? escapeHtml(d.provincia) : null,
    alcanceRed ? escapeHtml(d.oficina) : null,
    `${formatEntero(d.clientes)} clientes · ${formatEntero(d.conGps)} con GPS`,
  ].filter(Boolean)
  return parts.join('<br/>')
}

function formatEntero(value: number): string {
  return value.toLocaleString('es-PE')
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function errMsg(e: unknown): string {
  return e instanceof ApiError
    ? e.message
    : 'No se pudo cargar el mapa de clientes por distrito.'
}
