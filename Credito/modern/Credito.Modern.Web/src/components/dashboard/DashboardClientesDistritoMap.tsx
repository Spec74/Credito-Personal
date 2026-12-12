import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { Alert, Segmented, Skeleton, Tag, Tooltip } from 'antd'
import {
  EnvironmentOutlined,
  FundProjectionScreenOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  fetchDashboardMapaClientes,
  type DashboardMapaClientes,
  type DashboardMapaDistrito,
  type DashboardMapaNivelRiesgo,
} from '../../api/dashboard'
import { ApiError } from '../../api/errors'
import { DEFAULT_MAP_CENTER } from '../../config/googleMaps'
import { resolveDistritoMapCoords } from '../../utils/dashboardMapaCentroides'
import { formatMoney } from '../../utils/formatMoney'
import './dashboard-clientes-distrito-map.css'

type Props = {
  sedeId?: number
  refreshKey?: number | string
  height?: number
}

type Capa = 'distritos' | 'clientes' | 'ambos'

const queryOpts = {
  staleTime: 2 * 60_000,
  gcTime: 10 * 60_000,
  placeholderData: keepPreviousData,
} as const

const RIESGO_COLOR: Record<string, { stroke: string; fill: string; label: string }> = {
  bajo: { stroke: '#1f7a4d', fill: '#3d9b6a', label: 'Bajo' },
  medio: { stroke: '#a16207', fill: '#d4a017', label: 'Medio' },
  alto: { stroke: '#a61b1b', fill: '#cf3a3a', label: 'Alto' },
}

function riesgoStyle(nivel: DashboardMapaNivelRiesgo) {
  return RIESGO_COLOR[nivel] ?? RIESGO_COLOR.medio
}

/**
 * Mapa gerencial profesional: densidad + mora + cobertura GPS.
 * Central = red; sede = oficina. Diseñado para decisión (concentración / cobranza / crecimiento).
 */
export function DashboardClientesDistritoMap({
  sedeId,
  refreshKey = 0,
  height = 420,
}: Props) {
  const [capa, setCapa] = useState<Capa>('distritos')
  const mapQuery = useQuery({
    queryKey: ['dashboard-admin-mapa-clientes', sedeId ?? 'red', refreshKey],
    queryFn: () => fetchDashboardMapaClientes(sedeId),
    ...queryOpts,
    retry: 1,
  })

  // Si aún no hay GPS de clientes, la capa "Clientes GPS" queda vacía: priorizar distritos.
  useEffect(() => {
    if (mapQuery.data && mapQuery.data.resumen.conGps < 1 && capa === 'clientes') {
      setCapa('distritos')
    }
  }, [mapQuery.data, capa])

  if (mapQuery.isLoading && !mapQuery.data) {
    return (
      <section className="dash-panel dash-mapa-clientes" aria-label="Mapa de cartera">
        <div className="dash-panel-head">
          <div>
            <h2>Mapa de cartera por distrito</h2>
            <p>Cargando densidad, mora y cobertura GPS…</p>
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
      <section className="dash-panel dash-mapa-clientes" aria-label="Mapa de cartera">
        <div className="dash-panel-head">
          <div>
            <h2>Mapa de cartera por distrito</h2>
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
  const r = data.resumen
  const fechaCorte = formatFechaCorte(data.fechaCorte)
  const capaGpsNota =
    r.puntosGpsMostrados < r.puntosGpsTotal
      ? `Capa GPS: ${formatEntero(r.puntosGpsMostrados)} de ${formatEntero(r.puntosGpsTotal)} (prioriza mora/saldo)`
      : `Capa GPS: ${formatEntero(r.puntosGpsTotal)} clientes con coordenadas`

  return (
    <section className="dash-panel dash-mapa-clientes" aria-label="Mapa de cartera por distrito">
      <div className="dash-panel-head">
        <div>
          <h2>Mapa de cartera por distrito</h2>
          <p>
            Cartera DES verificada · {data.alcanceEtiqueta} · corte {fechaCorte}
            {mapQuery.isFetching ? ' · actualizando…' : ''}
          </p>
        </div>
        <Segmented
          size="small"
          value={capa}
          onChange={(v) => setCapa(v as Capa)}
          options={[
            { label: 'Distritos', value: 'distritos' },
            { label: 'Clientes GPS', value: 'clientes' },
            { label: 'Ambos', value: 'ambos' },
          ]}
        />
      </div>
      <div className="dash-panel-body">
        <div className="dash-mapa-clientes__kpis" aria-label="Indicadores del mapa">
          <Kpi
            tip="Personas distintas con crédito DES (misma base que Total clientes del tablero)"
            label="Clientes DES"
            value={formatEntero(r.totalClientes)}
          />
          <Kpi
            tip="% saldo de créditos en mora / saldo cartera DES (paridad tablero: PlanPago PEN + ufnFecha)"
            label="Mora cartera"
            value={`${r.pctMora.toFixed(1)}%`}
            meta={`S/ ${formatMoney(r.saldoMora)} / ${formatMoney(r.saldoCartera)}`}
            accent={r.pctMora >= 25 ? 'danger' : r.pctMora >= 15 ? 'warn' : 'ok'}
          />
          <Kpi
            tip="Clientes DES con lat/lng válidos en ficha"
            label="Cobertura GPS"
            value={`${r.pctCoberturaGps.toFixed(0)}%`}
            meta={`${formatEntero(r.conGps)} con GPS`}
            accent={r.pctCoberturaGps < 40 ? 'warn' : 'ok'}
          />
          <Kpi
            tip="% de clientes DES en el distrito con más personas (agregado geográfico, no por sede)"
            label="Concentración"
            value={r.distritoTop ? `${r.pctConcentracionTop.toFixed(0)}%` : '—'}
            meta={r.distritoTop ?? undefined}
            accent={r.pctConcentracionTop >= 30 ? 'warn' : undefined}
          />
        </div>

        <div className="dash-mapa-clientes__insight" role="status">
          <FundProjectionScreenOutlined aria-hidden />
          <span>{r.insight}</span>
        </div>

        {r.conGps < 1 ? (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 12 }}
            message="Sin GPS de clientes en ficha"
            description="Los círculos muestran cartera por distrito (centroide/sede). Complete lat/lng en clientes para ver puntos individuales y afinar ubicaciones."
          />
        ) : null}

        <div className="dash-mapa-clientes__layout">
          <MapCanvas data={data} height={height} capa={capa} />
          <aside className="dash-mapa-clientes__side">
            <Legend />
            <DistritoList distritos={data.distritos} alcanceRed={data.alcanceRed} />
            <div className="dash-mapa-clientes__side-foot">
              <Tag icon={<WarningOutlined />}>{formatEntero(r.clientesMora)} en mora</Tag>
              <Tag icon={<EnvironmentOutlined />}>
                {formatEntero(r.sinGps)} sin GPS
              </Tag>
              <Tag>S/ {formatMoney(r.saldoCartera)} cartera</Tag>
              <Tag>{capaGpsNota}</Tag>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}

function Kpi({
  label,
  value,
  tip,
  meta,
  accent,
}: {
  label: string
  value: string
  tip: string
  meta?: string
  accent?: 'ok' | 'warn' | 'danger'
}) {
  return (
    <Tooltip title={tip}>
      <article className={`dash-mapa-clientes__kpi${accent ? ` is-${accent}` : ''}`}>
        <span className="dash-mapa-clientes__kpi-label">{label}</span>
        <strong className="dash-mapa-clientes__kpi-value">{value}</strong>
        {meta ? <span className="dash-mapa-clientes__kpi-meta">{meta}</span> : null}
      </article>
    </Tooltip>
  )
}

function Legend() {
  return (
    <div className="dash-mapa-clientes__legend-box" aria-label="Leyenda">
      <p className="dash-mapa-clientes__list-title">Leyenda</p>
      <ul className="dash-mapa-clientes__legend-list">
        <li>
          <span className="dash-mapa-clientes__swatch is-bajo" /> Riesgo bajo (&lt;15% mora)
        </li>
        <li>
          <span className="dash-mapa-clientes__swatch is-medio" /> Riesgo medio / concentración
        </li>
        <li>
          <span className="dash-mapa-clientes__swatch is-alto" /> Riesgo alto (≥30% mora)
        </li>
        <li>
          <span className="dash-mapa-clientes__dot is-ok" /> Cliente al día
        </li>
        <li>
          <span className="dash-mapa-clientes__dot is-mora" /> Cliente en mora
        </li>
      </ul>
      <p className="dash-mapa-clientes__legend-hint">
        Tamaño = clientes del distrito. Color = mora/concentración. Si no hay GPS de cliente, el
        círculo se ancla al centroide del distrito o a la sede. Los puntos individuales requieren
        lat/lng en la ficha. Mora = misma regla del tablero (cuota PEN vencida).
      </p>
    </div>
  )
}

function MapCanvas({
  data,
  height,
  capa,
}: {
  data: DashboardMapaClientes
  height: number
  capa: Capa
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)

  const geoKey = useMemo(() => {
    const d = data.distritos
      .map((x) => {
        const c = resolveDistritoMapCoords(x)
        return `${x.distritoId ?? 'x'}:${x.clientes}:${x.pctMora}:${x.nivelRiesgo}:${c.lat}:${c.lng}`
      })
      .join('|')
    const p = data.puntos
      .slice(0, 60)
      .map((x) => `${x.personaId}:${x.enMora ? 1 : 0}:${x.lat}:${x.lng}`)
      .join('|')
    return `${data.alcanceEtiqueta}|${capa}|${d}|${p}|${data.puntos.length}`
  }, [data, capa])

  useEffect(() => {
    const el = hostRef.current
    if (!el) return

    if (mapRef.current) {
      mapRef.current.remove()
      mapRef.current = null
    }

    // SVG (no Canvas): circleMarker + tooltips más estables en layouts con resize.
    const map = L.map(el, {
      zoomControl: true,
      attributionControl: true,
      preferCanvas: false,
    })
    mapRef.current = map

    // OSM directo (sin API key). CARTO basemaps.cartocdn ahora exige apikey.
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map)

    const bounds = L.latLngBounds([])
    let hasBounds = false
    const maxClientes = Math.max(1, ...data.distritos.map((d) => d.clientes))

    if (capa === 'distritos' || capa === 'ambos') {
      for (const d of data.distritos) {
        const { lat, lng } = resolveDistritoMapCoords(d)
        const style = riesgoStyle(d.nivelRiesgo)
        const radius = 12 + Math.round((d.clientes / maxClientes) * 26)
        const circle = L.circleMarker([lat, lng], {
          radius,
          color: style.stroke,
          weight: 2.5,
          fillColor: style.fill,
          fillOpacity: 0.62,
          className: `dash-mapa-marker is-${d.nivelRiesgo}`,
        })
        circle.bindPopup(distritoPopup(d, data.alcanceRed), { maxWidth: 280 })
        circle.bindTooltip(
          `${d.distrito}: ${formatEntero(d.clientes)} · mora ${d.pctMora.toFixed(1)}%`,
          { sticky: true, direction: 'top', opacity: 0.95 },
        )
        circle.addTo(map)
        bounds.extend([lat, lng])
        hasBounds = true
      }
    }

    if (capa === 'clientes' || capa === 'ambos') {
      for (const p of data.puntos) {
        const m = L.circleMarker([p.lat, p.lng], {
          radius: p.enMora ? 5.5 : 4,
          color: p.enMora ? '#7f1d1d' : '#0f5c4c',
          weight: 1,
          fillColor: p.enMora ? '#ef4444' : '#14b8a6',
          fillOpacity: 0.9,
        })
        m.bindPopup(
          [
            `<strong>${escapeHtml(p.nombre)}</strong>`,
            escapeHtml(p.distrito ?? 'Sin distrito'),
            data.alcanceRed ? escapeHtml(p.oficina) : null,
            p.enMora
              ? `<span class="dash-mapa-popup-warn">En mora · S/ ${formatMoney(p.saldo)}</span>`
              : `Saldo S/ ${formatMoney(p.saldo)}`,
          ]
            .filter(Boolean)
            .join('<br/>'),
        )
        m.addTo(map)
        bounds.extend([p.lat, p.lng])
        hasBounds = true
      }
    }

    if (hasBounds && bounds.isValid()) {
      map.fitBounds(bounds.pad(0.16), { maxZoom: 14 })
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geoKey, height])

  return (
    <div className="dash-mapa-clientes__map-wrap" style={{ height }}>
      <div ref={hostRef} className="dash-mapa-clientes__map-host" />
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

  const top = distritos.slice(0, 10)
  return (
    <div className="dash-mapa-clientes__list" aria-label="Ranking de distritos">
      <p className="dash-mapa-clientes__list-title">Prioridad de distritos</p>
      <ul>
        {top.map((d) => {
          const style = riesgoStyle(d.nivelRiesgo)
          return (
            <li key={`${d.oficinaId}-${d.distritoId ?? 'nd'}-${d.distrito}`}>
              <div className="dash-mapa-clientes__list-main">
                <span
                  className={`dash-mapa-clientes__risk-pill is-${d.nivelRiesgo}`}
                  title={`Riesgo ${style.label}`}
                >
                  {style.label}
                </span>
                <div>
                  <strong>{d.distrito}</strong>
                  {d.provincia ? <span className="muted"> · {d.provincia}</span> : null}
                  {alcanceRed ? <span className="muted"> · {d.oficina}</span> : null}
                </div>
              </div>
              <div className="dash-mapa-clientes__list-meta">
                <span>{formatEntero(d.clientes)} · {d.pctShare.toFixed(0)}%</span>
                <span className="muted">
                  mora {d.pctMora.toFixed(1)}% · S/ {formatMoney(d.saldoMora)}
                </span>
              </div>
            </li>
          )
        })}
      </ul>
      {distritos.length > top.length ? (
        <p className="dash-mapa-clientes__list-more">
          +{distritos.length - top.length} distritos adicionales en el mapa
        </p>
      ) : null}
    </div>
  )
}

function distritoPopup(d: DashboardMapaDistrito, alcanceRed: boolean): string {
  const style = riesgoStyle(d.nivelRiesgo)
  return `
    <div class="dash-mapa-popup">
      <div class="dash-mapa-popup__head">
        <strong>${escapeHtml(d.distrito)}</strong>
        <span class="dash-mapa-popup__pill is-${d.nivelRiesgo}">${style.label}</span>
      </div>
      ${d.provincia ? `<div>${escapeHtml(d.provincia)}</div>` : ''}
      ${alcanceRed ? `<div>${escapeHtml(d.oficina)}</div>` : ''}
      <div class="dash-mapa-popup__grid">
        <span>Clientes</span><strong>${formatEntero(d.clientes)} (${d.pctShare.toFixed(1)}%)</strong>
        <span>Con GPS</span><strong>${formatEntero(d.conGps)}</strong>
        <span>En mora</span><strong>${formatEntero(d.clientesMora)}</strong>
        <span>Cartera</span><strong>S/ ${formatMoney(d.saldoCartera)}</strong>
        <span>Saldo mora</span><strong>S/ ${formatMoney(d.saldoMora)} (${d.pctMora.toFixed(1)}%)</strong>
      </div>
    </div>
  `
}

function formatEntero(value: number): string {
  return value.toLocaleString('es-PE')
}

function formatFechaCorte(iso: string): string {
  const d = iso.slice(0, 10)
  const [y, m, day] = d.split('-').map(Number)
  if (!y || !m || !day) return iso
  return new Date(y, m - 1, day).toLocaleDateString('es-PE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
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
    : 'No se pudo cargar el mapa de cartera por distrito.'
}
