import dayjs from 'dayjs'
import { CredixPage } from '../../components/credix'
import { CredixReportBox } from '../../components/reportes/CredixReportBox'
import { ReportExportActions } from '../../components/reportes/ReportExportActions'
import { ReportesSection } from '../../components/reportes/ReportesSection'
import { useAuth } from '../../auth/useAuth'
import { downloadListaPrecioInformeCsv, downloadListaPrecioInformePdf } from '../../api/ventasInformes'
import { downloadRentabilidadVentaCsv, downloadRentabilidadVentaPdf } from '../../api/ventas'
import { reportesVentaIndexBreadcrumb } from '../../utils/reportesBreadcrumbs'
import { runOpenReport } from '../../utils/reportExport'

export function ReporteVentaIndexPage() {
  const { session } = useAuth()
  const oficinaId = session?.oficinaId ?? 0
  const fechaIni = dayjs().startOf('month').format('YYYY-MM-DD')
  const fechaFin = dayjs().endOf('month').format('YYYY-MM-DD')

  return (
    <CredixPage
      title="Reportes de venta"
      subtitle={undefined}
      breadcrumb={reportesVentaIndexBreadcrumb()}
    >
      <div className="credix-reportes-shell">
        <ReportesSection title="Ventas">
        <CredixReportBox
          title="Rentabilidad de ventas"
          actions={
            <ReportExportActions
              screenTo="/informes/rentabilidad-venta"
              screenLabel="Ver informe"
              exports={[
                {
                  label: 'PDF',
                  format: 'pdf',
                  onClick: () =>
                    runOpenReport('Rentabilidad PDF', () =>
                      downloadRentabilidadVentaPdf({
                        oficinaId,
                        fechaIni,
                        fechaFin,
                      }),
                    ),
                },
                {
                  label: 'XLS',
                  format: 'xls',
                  onClick: () =>
                    runOpenReport('Rentabilidad Excel', () =>
                      downloadRentabilidadVentaCsv({
                        oficinaId,
                        fechaIni,
                        fechaFin,
                      }),
                    ),
                },
              ]}
            />
          }
        >
          <p className="credix-report-card-hint">
            Margen y rentabilidad por ventas en el periodo; contado y crédito según filtros en
            pantalla.
          </p>
        </CredixReportBox>

        <CredixReportBox
          title="Lista de precios"
          actions={
            <ReportExportActions
              screenTo="/ventas/informe-lista-precios"
              screenLabel="Ver informe"
              exports={[
                {
                  label: 'PDF',
                  format: 'pdf',
                  onClick: () =>
                    runOpenReport('Lista precios PDF', () =>
                      downloadListaPrecioInformePdf({
                        indDescuento: false,
                        indPuntos: false,
                      }),
                    ),
                },
                {
                  label: 'XLS',
                  format: 'xls',
                  onClick: () =>
                    runOpenReport('Lista precios Excel', () =>
                      downloadListaPrecioInformeCsv({
                        indDescuento: false,
                        indPuntos: false,
                      }),
                    ),
                },
              ]}
            />
          }
        >
          <p className="credix-report-card-hint">
            Informe comercial del módulo Ventas. Marca y flags de descuento/puntos se eligen en
            pantalla.
          </p>
        </CredixReportBox>
        </ReportesSection>
      </div>
    </CredixPage>
  )
}
