import { useState } from 'react'
import {
  descargarPdfPortal,
  PortalApiError,
  type PortalCreditoDetalle,
} from '../api/portalApi'
import {
  cuotaEstadoMeta,
  formatFechaCorta,
  formatSoles,
  situacionMeta,
} from '../utils/format'

interface CreditoDetalleViewProps {
  token: string
  detalle: PortalCreditoDetalle
  onBack: () => void
}

type DetalleTab = 'CRONOGRAMA' | 'PAGOS'

export function CreditoDetalleView({ token, detalle, onBack }: CreditoDetalleViewProps) {
  const [tab, setTab] = useState<DetalleTab>('CRONOGRAMA')
  const [downloading, setDownloading] = useState<'plan-pagos' | 'estado-credito' | null>(null)
  const [pdfError, setPdfError] = useState<string | null>(null)

  const { resumen } = detalle
  const sit = situacionMeta(resumen.situacion)
  const prox = resumen.proximaCuota

  const descargar = async (tipo: 'plan-pagos' | 'estado-credito') => {
    setDownloading(tipo)
    setPdfError(null)
    try {
      await descargarPdfPortal(token, resumen.creditoId, tipo)
    } catch (err) {
      setPdfError(err instanceof PortalApiError ? err.message : 'No se pudo descargar el PDF.')
    } finally {
      setDownloading(null)
    }
  }

  return (
    <>
      <button type="button" className="pc-back" onClick={onBack}>
        ← Volver a mis créditos
      </button>

      <section className="pc-card">
        <div className="pc-row-between">
          <div>
            <div className="pc-credit-title">
              Crédito #{resumen.creditoId} · {resumen.producto}
            </div>
            <div className="pc-credit-sub">
              Modalidad {resumen.modalidad} · Desembolso {formatFechaCorta(resumen.fechaDesembolso)}
            </div>
          </div>
          <span className={`pc-badge pc-badge--${sit.tone}`}>{sit.label}</span>
        </div>

        <div className="pc-grid-3">
          <div>
            <div className="pc-stat-label">Monto crédito</div>
            <div className="pc-stat-val">{formatSoles(resumen.montoCredito)}</div>
          </div>
          <div>
            <div className="pc-stat-label">Total pagado</div>
            <div className="pc-stat-val">{formatSoles(resumen.totalPagado)}</div>
          </div>
          <div>
            <div className="pc-stat-label">Saldo pendiente</div>
            <div className="pc-stat-val">{formatSoles(resumen.saldoPendiente)}</div>
          </div>
          <div>
            <div className="pc-stat-label">Cuotas pagadas</div>
            <div className="pc-stat-val">
              {resumen.cuotasPagadas} / {resumen.numeroCuotas}
            </div>
          </div>
          <div>
            <div className="pc-stat-label">Pendientes</div>
            <div className="pc-stat-val">{resumen.cuotasPendientes}</div>
          </div>
          <div>
            <div className="pc-stat-label">Mora vigente</div>
            <div className="pc-stat-val">{formatSoles(resumen.moraPendiente)}</div>
          </div>
        </div>

        {prox ? (
          <div
            className={
              prox.diasAtraso > 0
                ? 'pc-next-box pc-next-box--danger'
                : prox.diasRestantes <= 3
                  ? 'pc-next-box pc-next-box--warn'
                  : 'pc-next-box'
            }
          >
            <div>
              <div className="pc-next-label">
                Próxima cuota #{prox.numero} · {formatFechaCorta(prox.fechaVencimiento)}
              </div>
              <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                {prox.diasAtraso > 0
                  ? `Tienes ${prox.diasAtraso} día(s) de atraso`
                  : prox.diasRestantes === 0
                    ? 'Tu cuota vence hoy'
                    : `Vence en ${prox.diasRestantes} día(s)`}
              </div>
            </div>
            <div className="pc-next-val">{formatSoles(prox.saldoPorPagar)}</div>
          </div>
        ) : null}

        {pdfError ? (
          <div className="pc-alert pc-alert--error" style={{ marginTop: 12, marginBottom: 0 }}>
            {pdfError}
          </div>
        ) : null}

        <div className="pc-actions-row">
          <button
            type="button"
            className="pc-btn pc-btn-secondary"
            disabled={downloading !== null}
            onClick={() => void descargar('plan-pagos')}
          >
            {downloading === 'plan-pagos' ? 'Generando…' : 'Descargar cronograma PDF'}
          </button>
          <button
            type="button"
            className="pc-btn pc-btn-outline"
            disabled={downloading !== null}
            onClick={() => void descargar('estado-credito')}
          >
            {downloading === 'estado-credito' ? 'Generando…' : 'Estado de cuenta PDF'}
          </button>
        </div>
      </section>

      <div className="pc-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'CRONOGRAMA'}
          className={`pc-tab ${tab === 'CRONOGRAMA' ? 'pc-tab--active' : ''}`}
          onClick={() => setTab('CRONOGRAMA')}
        >
          Cronograma ({detalle.cuotas.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'PAGOS'}
          className={`pc-tab ${tab === 'PAGOS' ? 'pc-tab--active' : ''}`}
          onClick={() => setTab('PAGOS')}
        >
          Pagos realizados ({detalle.pagos.length})
        </button>
      </div>

      {tab === 'CRONOGRAMA' ? (
        <div className="pc-table-wrap">
          <table className="pc-table">
            <thead>
              <tr>
                <th className="pc-center">#</th>
                <th>Vencimiento</th>
                <th className="pc-num">Cuota</th>
                <th className="pc-num">Pagado</th>
                <th className="pc-num">Mora</th>
                <th className="pc-num">Por pagar</th>
                <th className="pc-center">Estado</th>
              </tr>
            </thead>
            <tbody>
              {detalle.cuotas.map((q) => {
                const meta = cuotaEstadoMeta(q.estado)
                return (
                  <tr key={q.numero}>
                    <td className="pc-center">{q.numero}</td>
                    <td>
                      {formatFechaCorta(q.fechaVencimiento)}
                      {q.fechaPago ? (
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                          Pagado: {formatFechaCorta(q.fechaPago)}
                        </div>
                      ) : null}
                    </td>
                    <td className="pc-num">{formatSoles(q.montoCuota)}</td>
                    <td className="pc-num">{formatSoles(q.importePagado)}</td>
                    <td className="pc-num">{q.importeMora > 0 ? formatSoles(q.importeMora) : '—'}</td>
                    <td className="pc-num">{formatSoles(q.saldoPorPagar)}</td>
                    <td className="pc-center">
                      <span className={`pc-badge pc-badge--${meta.tone}`}>
                        {meta.label}
                        {q.diasAtraso > 0 ? ` (${q.diasAtraso}d)` : ''}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : detalle.pagos.length === 0 ? (
        <div className="pc-card pc-empty">Aún no se registran pagos en este crédito.</div>
      ) : (
        <div className="pc-table-wrap">
          <table className="pc-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Concepto</th>
                <th className="pc-num">Monto pagado</th>
                <th className="pc-num">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {detalle.pagos.map((p, idx) => (
                <tr key={p.movimientoCajaId ?? idx}>
                  <td>{p.fecha}</td>
                  <td>
                    <strong>{p.operacion}</strong>
                    {p.glosa ? (
                      <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{p.glosa}</div>
                    ) : null}
                  </td>
                  <td className="pc-num">{formatSoles(p.importePago)}</td>
                  <td className="pc-num">{p.saldo != null ? formatSoles(p.saldo) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section className="pc-card pc-office-box" style={{ marginTop: 12 }}>
        <strong>Oficina asignada:</strong> {resumen.oficina}
        {detalle.oficinaDireccion ? ` · ${detalle.oficinaDireccion}` : ''}
        {detalle.oficinaTelefono ? ` · Tel. ${detalle.oficinaTelefono}` : ''}
        {resumen.analista ? (
          <div>
            <strong>Asesor de créditos:</strong> {resumen.analista}
          </div>
        ) : null}
      </section>
    </>
  )
}
