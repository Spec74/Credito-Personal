import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { DeleteOutlined, PlusOutlined, ScanOutlined } from '@ant-design/icons'
import { Alert, Button, Input, InputNumber, Spin, Typography } from 'antd'
import { message } from '../../components/credix/credixMessage'
import { obtenerCliente } from '../../api/clientes'
import {
  fetchArticuloVentaRapida,
  fetchCajaDiarioVentaRapida,
  fetchTiposDocumentoVenta,
  realizarPedido,
  type ArticuloVentaRapida,
  type PedidoLinea,
} from '../../api/ventas'
import { ApiError } from '../../api/errors'
import { useAuth } from '../../auth/useAuth'
import { CajaSinSesionAlert } from '../caja/components/CajaSinSesionAlert'
import { CompradorVentaField } from '../../components/ventas/CompradorVentaField'
import { ProductScanCameraModal } from '../../components/ventas/ProductScanCameraModal'
import {
  CredixArticuloSelect,
  CredixPage,
  CredixPanel,
  type CredixStatItem,
} from '../../components/credix'
import { formatMoney } from '../../utils/formatMoney'
import { roundMoney, sumMoney } from '../../utils/money'
import { parseProductScanPayload } from '../../utils/productScanCode'
import { validarAltaCarrito } from '../../utils/ventaRapidaCarrito'
import {
  preferenciaComprobanteCliente,
  sugerirTipoDocumento,
} from '../../utils/tipoDocumentoSugerido'
import '../../styles/product-scan.css'

const { Text } = Typography

type LineaCarrito = PedidoLinea & {
  key: string
  codArticulo: string
  denominacion: string
  precioUnit: number
  numeroSerie?: string | null
}

function errMsg(e: unknown): string {
  return e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Error desconocido'
}

export function VentaRapidaPage() {
  const { session } = useAuth()
  const oficinaId = session?.oficinaId ?? 0
  const [searchParams, setSearchParams] = useSearchParams()
  const codigoRemate = searchParams.get('codigo')?.trim() ?? ''
  const remateCargado = useRef(false)
  const [codigo, setCodigo] = useState(codigoRemate)
  const [articuloId, setArticuloId] = useState<number | undefined>()
  const [articuloCodigo, setArticuloCodigo] = useState('')
  const [cantidad, setCantidad] = useState(1)
  const [carrito, setCarrito] = useState<LineaCarrito[]>([])
  const [personaId, setPersonaId] = useState<number | null>(null)
  const [clienteLabel, setClienteLabel] = useState('')
  const [terminoCliente, setTerminoCliente] = useState('')
  const [scanOpen, setScanOpen] = useState(false)

  const caja = useQuery({
    queryKey: ['caja-diario-venta-rapida', oficinaId],
    queryFn: () => fetchCajaDiarioVentaRapida(oficinaId),
    enabled: oficinaId > 0,
    retry: false,
  })

  const sinCaja = caja.isError && caja.error instanceof ApiError && caja.error.status === 404

  const tiposVenta = useQuery({
    queryKey: ['tipos-documento-venta'],
    queryFn: fetchTiposDocumentoVenta,
    staleTime: 10 * 60_000,
  })

  const clienteVenta = useQuery({
    queryKey: ['cliente-detalle', personaId],
    queryFn: () => obtenerCliente(personaId!),
    enabled: personaId != null && personaId > 0,
  })

  const comprobanteSugerido = useMemo(() => {
    const rows = tiposVenta.data ?? []
    if (rows.length === 0) return undefined
    const pref = preferenciaComprobanteCliente(
      clienteVenta.data?.numeroDocumento,
      clienteVenta.data?.tipoPersona,
    )
    return sugerirTipoDocumento(rows, pref)
  }, [tiposVenta.data, clienteVenta.data])

  const buscarArticulo = useMutation({
    mutationFn: (c: string) => fetchArticuloVentaRapida(oficinaId, c),
  })

  const cobrar = useMutation({
    mutationFn: () => {
      if (!personaId || personaId < 1) {
        throw new Error('Seleccione un cliente')
      }
      if (!caja.data?.cajaDiarioId) {
        throw new Error('No hay caja diario abierta')
      }
      if (carrito.length === 0) {
        throw new Error('Agregue al menos un artículo al carrito')
      }
      if (carrito.some((l) => !(l.cantidad > 0))) {
        throw new Error('Cada artículo debe tener cantidad mayor a cero')
      }
      if (carrito.some((l) => l.serieArticuloId && l.cantidad !== 1)) {
        throw new Error('Las líneas por serie deben ir con cantidad 1')
      }
      const seriesIds = carrito
        .map((l) => l.serieArticuloId)
        .filter((s): s is number => s != null && s > 0)
      if (seriesIds.length !== new Set(seriesIds).size) {
        throw new Error('Hay series duplicadas en el ticket')
      }
      return realizarPedido({
        oficinaId,
        cajaDiarioId: caja.data.cajaDiarioId,
        personaId,
        pedidos: carrito.map(({ articuloId: id, cantidad: c, descuento: d, serieArticuloId: s }) => ({
          articuloId: id,
          cantidad: c,
          descuento: d,
          ...(s != null && s > 0 ? { serieArticuloId: s } : {}),
        })),
      })
    },
    onSuccess: (r) => {
      message.success(`Venta registrada — orden #${r.ordenVentaId}`)
      setCarrito([])
      setPersonaId(null)
      setClienteLabel('')
      setTerminoCliente('')
      setCodigo('')
      setArticuloId(undefined)
      setArticuloCodigo('')
    },
    onError: (e) => message.error(errMsg(e)),
  })

  const claveBusqueda = articuloCodigo.trim() || codigo.trim() || (articuloId ? String(articuloId) : '')

  const agregarAlCarrito = useCallback(
    async (clave?: string, opts?: { fromScan?: boolean }) => {
      const parsed = parseProductScanPayload((clave ?? claveBusqueda).trim())
      const c = parsed.codigo
      const qty = opts?.fromScan ? 1 : cantidad
      let toastShown = false
      try {
        if (!c) {
          const msg = 'Elija un artículo, escriba su código o escanee la etiqueta'
          message.warning(msg)
          toastShown = true
          throw new Error(msg)
        }

        const art: ArticuloVentaRapida = await buscarArticulo.mutateAsync(c)
        const check = validarAltaCarrito(art, carrito, qty)
        if (!check.ok) {
          message.error(check.error)
          toastShown = true
          throw new Error(check.error)
        }

        const precio = art.precioVenta!
        if (check.serieId != null) {
          setCarrito((prev) => [
            ...prev,
            {
              key: `s-${check.serieId}-${Date.now()}`,
              articuloId: art.articuloId,
              codArticulo: art.codArticulo,
              denominacion: art.denominacion,
              cantidad: 1,
              descuento: 0,
              precioUnit: precio,
              serieArticuloId: check.serieId,
              numeroSerie: art.numeroSerie,
            },
          ])
        } else {
          setCarrito((prev) => {
            const i = prev.findIndex((x) => x.articuloId === art.articuloId && !x.serieArticuloId)
            if (i >= 0) {
              const next = [...prev]
              next[i] = { ...next[i], cantidad: next[i].cantidad + check.cantidad }
              return next
            }
            return [
              ...prev,
              {
                key: `${art.articuloId}-${Date.now()}`,
                articuloId: art.articuloId,
                codArticulo: art.codArticulo,
                denominacion: art.denominacion,
                cantidad: check.cantidad,
                descuento: 0,
                precioUnit: precio,
              },
            ]
          })
        }
        setCodigo('')
        setArticuloId(undefined)
        setArticuloCodigo('')
        setCantidad(1)
        if (opts?.fromScan) {
          message.success(`${art.denominacion} agregado`)
        }
      } catch (e) {
        if (!toastShown) {
          message.error(errMsg(e))
        }
        throw e
      }
    },
    [buscarArticulo, cantidad, carrito, claveBusqueda],
  )

  const onScanCodigo = useCallback(
    async (codigoEscaneado: string) => {
      await agregarAlCarrito(codigoEscaneado, { fromScan: true })
    },
    [agregarAlCarrito],
  )

  useEffect(() => {
    if (codigoRemate && !codigo) setCodigo(codigoRemate)
  }, [codigoRemate, codigo])

  useEffect(() => {
    const codigoStock = codigoRemate
    if (!codigoStock || remateCargado.current || !caja.data) return
    remateCargado.current = true
    let cancelado = false
    void (async () => {
      try {
        const art = await fetchArticuloVentaRapida(oficinaId, codigoStock)
        if (cancelado) return
        const check = validarAltaCarrito(art, [], 1)
        if (!check.ok) {
          message.error(check.error)
          return
        }
        const precio = art.precioVenta!
        setCarrito((prev) => {
          if (check.serieId != null && prev.some((l) => l.serieArticuloId === check.serieId)) {
            return prev
          }
          if (check.serieId == null && prev.some((l) => l.articuloId === art.articuloId && !l.serieArticuloId)) {
            return prev
          }
          if (check.serieId != null) {
            return [
              ...prev,
              {
                key: `s-${check.serieId}-${Date.now()}`,
                articuloId: art.articuloId,
                codArticulo: art.codArticulo,
                denominacion: art.denominacion,
                cantidad: 1,
                descuento: 0,
                precioUnit: precio,
                serieArticuloId: check.serieId,
                numeroSerie: art.numeroSerie,
              },
            ]
          }
          return [
            ...prev,
            {
              key: `${art.articuloId}-${Date.now()}`,
              articuloId: art.articuloId,
              codArticulo: art.codArticulo,
              denominacion: art.denominacion,
              cantidad: 1,
              descuento: 0,
              precioUnit: precio,
            },
          ]
        })
        setCodigo('')
        message.success(`${art.denominacion} listo en el ticket`)
      } catch (e) {
        if (!cancelado) message.error(errMsg(e))
      } finally {
        if (!cancelado) {
          const next = new URLSearchParams(searchParams)
          next.delete('codigo')
          setSearchParams(next, { replace: true })
        }
      }
    })()
    return () => {
      cancelado = true
    }
  }, [caja.data, codigoRemate, oficinaId, searchParams, setSearchParams])

  const total = sumMoney(
    carrito.map((l) => roundMoney(l.precioUnit * l.cantidad - l.descuento)),
  )
  const stats = useMemo(
    (): CredixStatItem[] => [
      { value: carrito.length, label: 'Líneas' },
      { value: formatMoney(total), label: 'Total' },
      {
        value: personaId ? clienteLabel || `#${personaId}` : 'Sin cliente',
        label: 'Cliente',
        tone: personaId ? 'green' : 'default',
      },
    ],
    [carrito.length, total, personaId, clienteLabel],
  )

  return (
    <CredixPage
      title="Punto de venta"
      subtitle="Venta rápida · stock de remate prendario (no compra a proveedor)"
      stats={stats}
      breadcrumb={[
        { title: <Link to="/inicio">Inicio</Link> },
        { title: <Link to="/ventas">Ventas</Link> },
        { title: 'Venta rápida' },
      ]}
    >
      {oficinaId < 1 ? (
        <Alert type="warning" showIcon message="Sesión sin oficina válida." />
      ) : caja.isLoading ? (
        <CredixPanel>
          <Spin />
        </CredixPanel>
      ) : sinCaja ? (
        <CajaSinSesionAlert
          variant="diario"
          refreshing={caja.isFetching}
          onRefresh={() => void caja.refetch()}
          onAssigned={() => void caja.refetch()}
        />
      ) : caja.isError ? (
        <Alert type="error" showIcon message={errMsg(caja.error)} />
      ) : caja.data ? (
        <>
          <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>
            Caja {caja.data.cajaDenominacion} · Diario #{caja.data.cajaDiarioId}
          </Text>

          <div className="venta-rapida">
            <div className="venta-rapida__pedido">
              <CredixPanel title="Agregar artículo">
                <div className="venta-rapida-agregar">
                  <CredixArticuloSelect
                    value={articuloId}
                    placeholder="Buscar por nombre"
                    onChange={(id) => setArticuloId(id)}
                    onArticulo={(item) => {
                      setArticuloId(item?.articuloId)
                      setArticuloCodigo(item?.codArticulo?.trim() ?? '')
                    }}
                  />
                  <div className="venta-rapida-agregar__scan">
                    <Input
                      value={codigo}
                      placeholder="Código PRM… o serie"
                      onChange={(e) => setCodigo(e.target.value)}
                      onPressEnter={() => {
                        void agregarAlCarrito(codigo).catch(() => {
                          /* toast ya mostrado */
                        })
                      }}
                      allowClear
                    />
                    <Button
                      icon={<ScanOutlined />}
                      onClick={() => setScanOpen(true)}
                      aria-label="Escanear etiqueta con la cámara"
                    >
                      Escanear
                    </Button>
                  </div>
                  <div className="venta-rapida-agregar__fila">
                    <InputNumber
                      min={1}
                      value={cantidad}
                      onChange={(v) => setCantidad(v ?? 1)}
                      addonBefore="Cant."
                      style={{ width: '100%' }}
                    />
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      loading={buscarArticulo.isPending}
                      onClick={() => {
                        void agregarAlCarrito().catch(() => {
                          /* toast ya mostrado */
                        })
                      }}
                    >
                      Agregar
                    </Button>
                  </div>
                  <Text type="secondary">
                    En el teléfono use <Text strong>Escanear</Text> (QR de la etiqueta). Stock =
                    serie EN_ALMACEN del remate (PRM…). Precio en{' '}
                    <Link to="/ventas/lista-precios">Lista de precios</Link>.
                  </Text>
                </div>
              </CredixPanel>

              <CredixPanel title="Pedido">
                {carrito.length === 0 ? (
                  <p className="venta-rapida-ticket__vacio">
                    Aún no hay líneas. Busque un artículo y pulse Agregar.
                  </p>
                ) : (
                  <div className="venta-rapida-ticket">
                    {carrito.map((l) => (
                      <div key={l.key} className="venta-rapida-linea">
                        <div>
                          <span className="venta-rapida-linea__nombre">{l.denominacion}</span>
                          <span className="venta-rapida-linea__meta">
                            {l.cantidad} × {formatMoney(l.precioUnit)}
                            {l.codArticulo ? ` · ${l.codArticulo}` : ''}
                            {l.numeroSerie ? ` · serie ${l.numeroSerie}` : ''}
                            {l.descuento > 0 ? ` · desc. ${formatMoney(l.descuento)}` : ''}
                          </span>
                        </div>
                        <span className="venta-rapida-linea__importe">
                          {formatMoney(l.precioUnit * l.cantidad - l.descuento)}
                        </span>
                        <Button
                          type="text"
                          danger
                          aria-label={`Quitar ${l.denominacion}`}
                          icon={<DeleteOutlined />}
                          onClick={() => setCarrito((p) => p.filter((x) => x.key !== l.key))}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </CredixPanel>
            </div>

            <aside className="venta-rapida__cobro">
              <CredixPanel title="Cliente">
                <CompradorVentaField
                  personaId={personaId}
                  clienteLabel={clienteLabel}
                  termino={terminoCliente}
                  onTerminoChange={setTerminoCliente}
                  onSelect={(id, label) => {
                    setPersonaId(id)
                    setClienteLabel(label)
                  }}
                  onClear={() => {
                    setPersonaId(null)
                    setClienteLabel('')
                    setTerminoCliente('')
                  }}
                />
              </CredixPanel>

              <CredixPanel title="Cobrar">
                <div className="venta-rapida-total">
                  <Text type="secondary">Total</Text>
                  <strong>{formatMoney(total)}</strong>
                </div>
                {comprobanteSugerido ? (
                  <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
                    Comprobante {comprobanteSugerido.denominacion?.trim() || '—'} (DNI → boleta, RUC →
                    factura). No se elige a mano.
                  </Text>
                ) : null}
                <Button
                  type="primary"
                  size="large"
                  disabled={!personaId || carrito.length === 0}
                  loading={cobrar.isPending}
                  onClick={() => cobrar.mutate()}
                  block
                >
                  Cobrar
                </Button>
                {!personaId || carrito.length === 0 ? (
                  <Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
                    {!personaId ? 'Falta el cliente. ' : null}
                    {carrito.length === 0 ? 'Falta al menos un artículo.' : null}
                  </Text>
                ) : null}
              </CredixPanel>
            </aside>
          </div>

          <ProductScanCameraModal
            open={scanOpen}
            onClose={() => setScanOpen(false)}
            onScan={onScanCodigo}
          />
        </>
      ) : null}
    </CredixPage>
  )
}
