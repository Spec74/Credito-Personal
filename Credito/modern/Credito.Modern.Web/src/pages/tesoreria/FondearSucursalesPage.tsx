import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, InputNumber, Select, Spin } from 'antd'
import { message } from '../../components/credix/credixMessage'
import {
  fetchBovedaAbierta,
  fetchBovedaSaldoMedio,
  fetchBovedasDestinoTransferencia,
  transferirBoveda,
} from '../../api/boveda'
import { ApiError } from '../../api/errors'
import { useAuth } from '../../auth/useAuth'
import { useEsCentral } from '../../hooks/useEsCentral'
import { useMediosPagoOperativos } from '../../hooks/useMediosPagoOperativos'
import { CredixPage, CredixDataTable, confirmMoney } from '../../components/credix'
import { formatMoney } from '../../utils/formatMoney'
import { moneyGreater } from '../../utils/money'
import { resolverBovedaDestinoPorSede } from '../../utils/sucursalRed'
import {
  esParInteroficinaCompatible,
  mapFondeoDestino,
  medioNombrePorItemId,
} from '../../utils/tipoPago'
import {
  tipoPagoOptionRender,
  tipoPagoPopupRender,
} from './components/TipoPagoBrand'
import type { BovedaDestinoTransferencia } from '../../api/boveda'

export function FondearSucursalesPage() {
  const { session } = useAuth()
  const { esCentral, loading: oficinasLoading } = useEsCentral()
  const oficinaId = session?.oficinaId ?? 0
  const queryClient = useQueryClient()
  const [montos, setMontos] = useState<Record<number, number>>({})
  const [tipoPagoId, setTipoPagoId] = useState(1)
  const [destinoTipoPagoId, setDestinoTipoPagoId] = useState<number>(1)

  const origen = useQuery({
    queryKey: ['boveda-abierta', oficinaId],
    queryFn: () => fetchBovedaAbierta(oficinaId),
    enabled: oficinaId > 0,
    retry: false,
  })

  const destinos = useQuery({
    queryKey: ['bovedas-destino-transferencia', oficinaId],
    queryFn: () => fetchBovedasDestinoTransferencia(oficinaId),
    enabled: oficinaId > 0,
    retry: false,
  })

  const filas = useMemo(() => destinos.data ?? [], [destinos.data])
  const primeraSucursalId = filas[0]?.oficinaId ?? 0

  const { options: tipoPagoOptions, isLoading: mediosLoading } =
    useMediosPagoOperativos(oficinaId, {
      esCentral,
      enabled: oficinaId > 0,
    })

  const { options: destinoMedioOptions, isLoading: mediosDestinoLoading } =
    useMediosPagoOperativos(primeraSucursalId, {
      esCentral: false,
      enabled: primeraSucursalId > 0,
    })

  const origenMedioId = tipoPagoId > 0 ? tipoPagoId : 1
  const destinoMedioId = destinoTipoPagoId > 0 ? destinoTipoPagoId : mapFondeoDestino(origenMedioId)
  const bovedaOrigenId = origen.data?.bovedaId ?? 0

  const saldoOrigen = useQuery({
    queryKey: ['boveda-saldo-medio', bovedaOrigenId, origenMedioId],
    queryFn: () => fetchBovedaSaldoMedio(bovedaOrigenId, origenMedioId),
    enabled: bovedaOrigenId > 0 && origenMedioId > 0,
    staleTime: 10_000,
  })
  const disponibleOrigen =
    saldoOrigen.data?.disponibleBoveda ?? saldoOrigen.data?.disponible ?? null

  const enviar = useMutation({
    mutationFn: (row: BovedaDestinoTransferencia) => {
      const monto = montos[row.oficinaId] ?? 0
      if (!(monto > 0)) throw new Error('Indique un monto')
      if (!origen.data?.bovedaId) throw new Error('No hay bóveda abierta en esta oficina')
      const destino = resolverBovedaDestinoPorSede(filas, row.oficinaId)
      if (!destino) throw new Error('No hay bóveda abierta en la sede destino')
      if (!esParInteroficinaCompatible(origenMedioId, destinoMedioId, true, false)) {
        throw new Error('El medio de origen o destino no está permitido para la oficina.')
      }
      if (disponibleOrigen == null) {
        throw new Error('No se pudo verificar el saldo del medio de origen.')
      }
      if (moneyGreater(monto, disponibleOrigen)) {
        throw new Error(
          `Saldo insuficiente en bóveda (${medioNombrePorItemId(origenMedioId) ?? 'medio'}): S/ ${formatMoney(disponibleOrigen)}.`,
        )
      }
      return transferirBoveda({
        oficinaId,
        bovedaInicioId: origen.data.bovedaId,
        bovedaDestinoId: destino.bovedaId,
        monto,
        glosa: `Fondeo ${row.oficina}`,
        tipoPagoOrigenId: origenMedioId,
        tipoPagoDestinoId: destinoMedioId,
      })
    },
    onSuccess: (_, row) => {
      message.success(`Fondeo enviado a ${row.oficina}`)
      setMontos((prev) => ({ ...prev, [row.oficinaId]: 0 }))
      void queryClient.invalidateQueries({ queryKey: ['bovedas-destino-transferencia'] })
      void queryClient.invalidateQueries({ queryKey: ['boveda-abierta'] })
      void queryClient.invalidateQueries({ queryKey: ['boveda-red-posicion'] })
      void queryClient.invalidateQueries({ queryKey: ['boveda-medios-red'] })
    },
    onError: (e: unknown) =>
      message.error(e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Error'),
  })

  const pedirFondeo = (row: BovedaDestinoTransferencia) => {
    const monto = montos[row.oficinaId] ?? 0
    if (saldoOrigen.isLoading || saldoOrigen.isFetching) {
      message.warning('Espere: aún se consulta el saldo del medio de origen.')
      return
    }
    if (disponibleOrigen == null || saldoOrigen.isError) {
      message.error('No se pudo verificar el saldo del medio de origen.')
      return
    }
    if (moneyGreater(monto, disponibleOrigen)) {
      message.error(
        `Saldo insuficiente: S/ ${formatMoney(disponibleOrigen)} en ${
          medioNombrePorItemId(origenMedioId) ?? 'el medio'
        }.`,
      )
      return
    }
    const nombreOrigen =
      tipoPagoOptions.find((o) => o.value === origenMedioId)?.label ??
      medioNombrePorItemId(origenMedioId) ??
      'origen'
    const nombreDestino = medioNombrePorItemId(destinoMedioId) ?? `Medio #${destinoMedioId}`
    confirmMoney({
      title: `Fondear ${row.oficina}`,
      amount: monto,
      officeLabel: session?.oficinaDenominacion
        ? `${session.oficinaDenominacion} → ${row.oficina}`
        : row.oficina,
      consequence: `Sale ${nombreOrigen} desde Central y la sucursal acredita ${nombreDestino}.`,
      okText: 'Fondear',
      onOk: async () => {
        await enviar.mutateAsync(row)
      },
    })
  }

  if (oficinasLoading) {
    return (
      <CredixPage
        title="Fondear sucursales"
        breadcrumb={[
          { title: <Link to="/inicio">Inicio</Link> },
          { title: <Link to="/tesoreria">Tesorería</Link> },
          { title: 'Fondear' },
        ]}
      >
        <Spin />
      </CredixPage>
    )
  }

  if (oficinaId > 0 && !esCentral) {
    return (
      <CredixPage
        title="Fondear sucursales"
        breadcrumb={[
          { title: <Link to="/inicio">Inicio</Link> },
          { title: <Link to="/tesoreria">Tesorería</Link> },
          { title: 'Fondear' },
        ]}
      >
        <Alert
          type="info"
          showIcon
          message="El fondeo a sucursales solo se hace desde Central."
          description={
            <>
              Para remesar saldo de esta sede a Central, abra{' '}
              <Link to="/tesoreria/boveda">Bóveda → A Central</Link>.
            </>
          }
        />
      </CredixPage>
    )
  }

  return (
    <CredixPage
      title="Fondear sucursales"
      breadcrumb={[
        { title: <Link to="/inicio">Inicio</Link> },
        { title: <Link to="/tesoreria">Tesorería</Link> },
        { title: <Link to="/tesoreria/boveda">Bóveda</Link> },
        { title: 'Fondear' },
      ]}
    >
      {oficinaId < 1 ? (
        <Alert type="warning" showIcon message="Sesión sin oficina." />
      ) : null}
      {origen.data ? (
        <p style={{ marginTop: 0 }}>
          Origen: bóveda #{origen.data.bovedaId} · saldo {formatMoney(origen.data.saldoFinal)}
        </p>
      ) : origen.isError ? (
        <Alert type="warning" showIcon message="No hay bóveda abierta en esta sede." />
      ) : null}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 340px))',
          gap: 12,
          marginBottom: 12,
        }}
      >
        <div>
          <label htmlFor="fondeo-medio">Medio origen (Central)</label>
          <Select
            id="fondeo-medio"
            style={{ width: '100%', marginTop: 4 }}
            value={tipoPagoId}
            loading={mediosLoading}
            options={tipoPagoOptions}
            optionFilterProp="label"
            showSearch
            optionRender={tipoPagoOptionRender}
            popupRender={tipoPagoPopupRender}
            popupClassName="medio-marca-dropdown"
            onChange={(v) => {
              const nextOrigen = Number(v) || 1
              setTipoPagoId(nextOrigen)
              setDestinoTipoPagoId(mapFondeoDestino(nextOrigen))
            }}
          />
        </div>
        <div>
          <label htmlFor="fondeo-medio-destino">Medio destino (sucursal)</label>
          <Select
            id="fondeo-medio-destino"
            style={{ width: '100%', marginTop: 4 }}
            value={destinoMedioId}
            loading={mediosDestinoLoading}
            options={destinoMedioOptions}
            optionFilterProp="label"
            showSearch
            optionRender={tipoPagoOptionRender}
            popupRender={tipoPagoPopupRender}
            popupClassName="medio-marca-dropdown"
            onChange={(v) => setDestinoTipoPagoId(Number(v) || 1)}
          />
        </div>
      </div>
      <p style={{ margin: '0 0 12px', fontSize: 12.5, opacity: 0.8 }}>
        Sale{' '}
        <strong>{medioNombrePorItemId(origenMedioId) ?? `#${origenMedioId}`}</strong> → acredita{' '}
        <strong>{medioNombrePorItemId(destinoMedioId) ?? `#${destinoMedioId}`}</strong>
        {disponibleOrigen != null ? (
          <>
            {' '}
            · disponible en Central: <strong>S/ {formatMoney(disponibleOrigen)}</strong>
          </>
        ) : saldoOrigen.isLoading ? (
          <> · consultando saldo…</>
        ) : null}
      </p>

      <CredixDataTable<BovedaDestinoTransferencia>
        rowKey="oficinaId"
        loading={destinos.isLoading}
        dataSource={filas}
        locale={{ emptyText: 'No hay bóvedas destino (¿está en la oficina central?)' }}
        columns={[
          { title: 'Sede', dataIndex: 'oficina', ellipsis: true },
          {
            title: 'Saldo destino',
            dataIndex: 'saldoFinal',
            align: 'right',
            width: 140,
            render: formatMoney,
          },
          {
            title: 'Monto',
            key: 'monto',
            width: 140,
            render: (_, row) => (
              <InputNumber
                min={0}
                step={10}
                precision={2}
                prefix="S/"
                style={{ width: '100%' }}
                value={montos[row.oficinaId]}
                onChange={(v) =>
                  setMontos((prev) => ({ ...prev, [row.oficinaId]: Number(v ?? 0) }))
                }
              />
            ),
          },
          {
            title: '',
            key: 'acc',
            width: 120,
            render: (_, row) => (
              <Button
                type="primary"
                disabled={
                  !(montos[row.oficinaId] > 0) ||
                  !origen.data ||
                  saldoOrigen.isLoading ||
                  disponibleOrigen == null
                }
                loading={enviar.isPending && enviar.variables?.oficinaId === row.oficinaId}
                onClick={() => pedirFondeo(row)}
              >
                Fondear
              </Button>
            ),
          },
        ]}
      />
    </CredixPage>
  )
}
