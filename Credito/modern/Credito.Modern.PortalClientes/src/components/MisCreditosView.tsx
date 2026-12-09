import { useState } from 'react'
import type { PortalCreditoResumen, PortalMisCreditosResponse } from '../api/portalApi'
import { formatFechaCorta, formatSoles, primerNombre, situacionMeta } from '../utils/format'

interface MisCreditosViewProps {
  data: PortalMisCreditosResponse
  onSelectCredito: (creditoId: number) => void
  onRefresh: () => void
  refreshing: boolean
}

type Filtro = 'ACTIVOS' | 'CANCELADOS'

export function MisCreditosView({
  data,
  onSelectCredito,
  onRefresh,
  refreshing,
}: MisCreditosViewProps) {
  const [filtro, setFiltro] = useState<Filtro>('ACTIVOS')

  const filtrados = data.creditos.filter((c) =>
    filtro === 'ACTIVOS' ? c.estadoCredito !== 'PAG' : c.estadoCredito === 'PAG',
  )

  return (
    <>
      <section className="pc-card pc-hero" aria-label="Resumen de cuenta">
        <div className="pc-row-between">
          <div>
            <div className="pc-hero-hi">Hola, {primerNombre(data.cliente.nombreCompleto)}</div>
            <div className="pc-hero-amount">{formatSoles(data.saldoTotalPendiente)}</div>
            <div className="pc-hero-meta">
              Saldo total pendiente · {data.creditosActivos} crédito(s) activo(s)
            </div>
          </div>
          <button
            type="button"
            className="pc-btn-ghost"
            disabled={refreshing}
            onClick={onRefresh}
          >
            {refreshing ? 'Actualizando…' : 'Actualizar'}
          </button>
        </div>
      </section>

      <div className="pc-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={filtro === 'ACTIVOS'}
          className={`pc-tab ${filtro === 'ACTIVOS' ? 'pc-tab--active' : ''}`}
          onClick={() => setFiltro('ACTIVOS')}
        >
          Créditos activos ({data.creditosActivos})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filtro === 'CANCELADOS'}
          className={`pc-tab ${filtro === 'CANCELADOS' ? 'pc-tab--active' : ''}`}
          onClick={() => setFiltro('CANCELADOS')}
        >
          Créditos cancelados ({data.creditosCancelados})
        </button>
      </div>

      {filtrados.length === 0 ? (
        <div className="pc-card pc-empty">
          <p className="pc-empty-title">
            {filtro === 'ACTIVOS'
              ? 'No tienes créditos activos en este momento.'
              : 'Aún no tienes créditos cancelados registrados.'}
          </p>
          <p className="pc-empty-sub">
            {filtro === 'ACTIVOS' && data.creditosCancelados > 0
              ? 'Puedes revisar tus créditos anteriores en la pestaña Cancelados.'
              : 'Cuando tengas un crédito vigente aparecerá aquí automáticamente.'}
          </p>
          {filtro === 'ACTIVOS' && data.creditosCancelados > 0 ? (
            <button
              type="button"
              className="pc-btn pc-btn-secondary"
              onClick={() => setFiltro('CANCELADOS')}
            >
              Ver créditos cancelados ({data.creditosCancelados})
            </button>
          ) : null}
        </div>
      ) : (
        filtrados.map((c) => (
          <CreditoCard key={c.creditoId} credito={c} onClick={() => onSelectCredito(c.creditoId)} />
        ))
      )}
    </>
  )
}

function CreditoCard({
  credito,
  onClick,
}: {
  credito: PortalCreditoResumen
  onClick: () => void
}) {
  const sit = situacionMeta(credito.situacion)
  const pct =
    credito.numeroCuotas > 0
      ? Math.min(100, Math.round((credito.cuotasPagadas / credito.numeroCuotas) * 100))
      : 0

  const prox = credito.proximaCuota
  const nextBoxClass =
    prox && prox.diasAtraso > 0
      ? 'pc-next-box pc-next-box--danger'
      : prox && prox.diasRestantes <= 3
        ? 'pc-next-box pc-next-box--warn'
        : 'pc-next-box'

  return (
    <article
      className="pc-card pc-credit-card"
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick()
        }
      }}
    >
      <div className="pc-row-between">
        <div>
          <div className="pc-credit-title">
            Crédito #{credito.creditoId} · {credito.producto}
          </div>
          <div className="pc-credit-sub">
            {credito.modalidad} · {credito.oficina}
          </div>
        </div>
        <span className={`pc-badge pc-badge--${sit.tone}`}>{sit.label}</span>
      </div>

      <div className="pc-grid-3">
        <div>
          <div className="pc-stat-label">Monto otorgado</div>
          <div className="pc-stat-val">{formatSoles(credito.montoCredito)}</div>
        </div>
        <div>
          <div className="pc-stat-label">Saldo pendiente</div>
          <div className="pc-stat-val">{formatSoles(credito.saldoPendiente)}</div>
        </div>
        <div>
          <div className="pc-stat-label">Cuotas</div>
          <div className="pc-stat-val">
            {credito.cuotasPagadas} / {credito.numeroCuotas}
          </div>
        </div>
      </div>

      <div className="pc-progress-track" aria-label={`Avance ${pct}%`}>
        <div className="pc-progress-fill" style={{ width: `${pct}%` }} />
      </div>

      {prox ? (
        <div className={nextBoxClass}>
          <div>
            <div className="pc-next-label">
              Próxima cuota #{prox.numero} · vence {formatFechaCorta(prox.fechaVencimiento)}
            </div>
            <div style={{ fontSize: 12, fontWeight: 600 }}>
              {prox.diasAtraso > 0
                ? `Vencida hace ${prox.diasAtraso} día(s)`
                : prox.diasRestantes === 0
                  ? 'Vence hoy'
                  : `Faltan ${prox.diasRestantes} día(s)`}
            </div>
          </div>
          <div className="pc-next-val">{formatSoles(prox.saldoPorPagar)}</div>
        </div>
      ) : null}
    </article>
  )
}
