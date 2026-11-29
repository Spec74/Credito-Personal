import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Checkbox, Col, Form, Grid, Input, InputNumber, Row, Space, Switch, Tag, Typography, Upload } from 'antd'
import { message } from '../../components/credix/credixMessage'
import { EditOutlined, PlusOutlined, ReloadOutlined, UploadOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { fetchMarcas } from '../../api/marcas'
import { fetchModelos } from '../../api/modelos'
import { fetchTiposArticulo } from '../../api/tiposArticulo'
import { guardarMarca, guardarModelo, guardarTipoArticulo } from '../../api/maestrosCrud'
import {
  eliminarImagenArticulo,
  fetchArticuloDetalle,
  fetchArticuloImagenBlobUrl,
  fetchArticuloImagenes,
  fetchArticulosGestion,
  guardarArticulo,
  subirImagenArticulo,
  type ArticuloGestionRow,
} from '../../api/articulosCrud'
import { ApiError } from '../../api/errors'
import {
  CredixCrudPage,
  CredixDataTable,
  CredixDrawer,
  CredixSelect,
  credixConfirm,
} from '../../components/credix'
import {
  FIELD_MAX,
  denominacionRules,
  moneyRequired,
  nonNegativeNumber,
} from '../../validation/formRules'

const { Paragraph, Text, Title } = Typography

function ArticuloImagenThumb({
  articuloId,
  nombre,
  onDeleted,
}: {
  articuloId: number
  nombre: string
  onDeleted: () => void
}) {
  const [src, setSrc] = useState<string | null>(null)
  const eliminar = useMutation({
    mutationFn: () => eliminarImagenArticulo(articuloId, nombre),
    onSuccess: (res) => {
      if (!res.success) {
        message.error(res.mensaje ?? 'No se pudo eliminar')
        return
      }
      message.success('Imagen eliminada')
      onDeleted()
    },
  })

  useEffect(() => {
    let url: string | null = null
    void fetchArticuloImagenBlobUrl(articuloId, nombre)
      .then((u) => {
        url = u
        setSrc(u)
      })
      .catch(() => setSrc(null))
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [articuloId, nombre])

  return (
    <Space direction="vertical" align="center">
      {src ? (
        <a href={src} target="_blank" rel="noreferrer">
          <img src={src} alt={nombre} style={{ maxHeight: 72, maxWidth: 100 }} />
        </a>
      ) : (
        <Text type="secondary">{nombre}</Text>
      )}
      <Button
        size="small"
        danger
        loading={eliminar.isPending}
        onClick={() =>
          credixConfirm({
            title: '¿Eliminar imagen?',
            onOk: () => eliminar.mutate(),
          })
        }
      >
        Eliminar
      </Button>
    </Space>
  )
}

export function ArticulosPage() {
  const screens = Grid.useBreakpoint()
  const [modeloId, setModeloId] = useState<number | undefined>()
  const [tipoArticuloId, setTipoArticuloId] = useState<number | undefined>()
  const [filtro, setFiltro] = useState('')
  const [soloConStock, setSoloConStock] = useState(false)
  const [incluirInactivos, setIncluirInactivos] = useState(true)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [articuloId, setArticuloId] = useState(0)
  const [form] = Form.useForm()
  const queryClient = useQueryClient()

  const modelosQuery = useQuery({ queryKey: ['modelos'], queryFn: () => fetchModelos() })
  const tiposQuery = useQuery({ queryKey: ['tipos-articulo'], queryFn: fetchTiposArticulo })
  const marcasQuery = useQuery({ queryKey: ['marcas'], queryFn: fetchMarcas })

  const tiposOpciones = useMemo(
    () =>
      (tiposQuery.data ?? [])
        .filter((t) => t.tipoArticuloId > 0 && t.denominacion?.trim())
        .map((t) => ({ value: t.tipoArticuloId, label: t.denominacion.trim() })),
    [tiposQuery.data],
  )
  const modelosOpciones = useMemo(
    () =>
      (modelosQuery.data ?? [])
        .filter((m) => m.modeloId > 0 && m.denominacion?.trim())
        .map((m) => ({
          value: m.modeloId,
          label: m.denominacion.trim(),
        })),
    [modelosQuery.data],
  )

  const articulosQuery = useQuery({
    queryKey: ['articulos-gestion', modeloId, tipoArticuloId, incluirInactivos],
    queryFn: () => fetchArticulosGestion(incluirInactivos, modeloId, tipoArticuloId),
  })

  const imagenesQuery = useQuery({
    queryKey: ['articulo-imagenes', articuloId],
    queryFn: () => fetchArticuloImagenes(articuloId),
    enabled: articuloId >= 1,
  })

  const guardar = useMutation({
    mutationFn: guardarArticulo,
    onSuccess: async (res) => {
      if (!res.success) {
        message.error(res.mensaje ?? 'No se pudo guardar')
        return
      }
      message.success('Artículo guardado')
      const id = res.id ?? articuloId
      if (id && id >= 1) setArticuloId(id)
      void queryClient.invalidateQueries({ queryKey: ['articulos-gestion'] })
      void queryClient.invalidateQueries({ queryKey: ['articulos'] })
    },
    onError: (e: unknown) =>
      message.error(e instanceof ApiError ? e.message : 'Error al guardar'),
  })

  const recargarCatalogos = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['tipos-articulo'] }),
      queryClient.invalidateQueries({ queryKey: ['modelos'] }),
      queryClient.invalidateQueries({ queryKey: ['marcas'] }),
    ])
  }

  const crearTipoRapido = useMutation({
    mutationFn: async (denominacion: string) => {
      const res = await guardarTipoArticulo({
        tipoArticuloId: 0,
        denominacion,
        descripcion: null,
        estado: true,
      })
      if (!res.success || !res.id) {
        throw new Error(res.mensaje ?? 'No se pudo crear el tipo')
      }
      return res.id
    },
    onSuccess: async (id) => {
      message.success('Tipo creado')
      await recargarCatalogos()
      form.setFieldValue('tipoArticuloId', id)
    },
    onError: (e: unknown) =>
      message.error(e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Error al crear tipo'),
  })

  const crearModeloRapido = useMutation({
    mutationFn: async (denominacion: string) => {
      let marcaId = marcasQuery.data?.[0]?.marcaId ?? 0
      if (marcaId < 1) {
        const marca = await guardarMarca({
          marcaId: 0,
          denominacion: 'GENERAL',
          estado: true,
        })
        if (!marca.success || !marca.id) {
          throw new Error(marca.mensaje ?? 'No se pudo crear la marca')
        }
        marcaId = marca.id
      }
      const res = await guardarModelo({
        modeloId: 0,
        marcaId,
        denominacion,
        estado: true,
      })
      if (!res.success || !res.id) {
        throw new Error(res.mensaje ?? 'No se pudo crear el modelo')
      }
      return res.id
    },
    onSuccess: async (id) => {
      message.success('Modelo creado')
      await recargarCatalogos()
      form.setFieldValue('modeloId', id)
    },
    onError: (e: unknown) =>
      message.error(e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Error al crear modelo'),
  })

  const catalogoCargando = tiposQuery.isLoading || modelosQuery.isLoading
  const catalogoVacio = !catalogoCargando && tiposOpciones.length === 0 && modelosOpciones.length === 0
  const creandoCatalogo = crearTipoRapido.isPending || crearModeloRapido.isPending

  const subirImg = useMutation({
    mutationFn: (file: File) => subirImagenArticulo(articuloId, file),
    onSuccess: (res) => {
      if (!res.success) {
        message.error(res.mensaje ?? 'No se pudo subir')
        return
      }
      message.success('Imagen subida')
      void imagenesQuery.refetch()
    },
  })

  const filtradas = useMemo(() => {
    let lista = articulosQuery.data ?? []
    if (soloConStock) {
      lista = lista.filter((a) => (a.stockEnAlmacen ?? 0) > 0)
    }
    const q = filtro.trim().toLowerCase()
    if (!q) return lista
    return lista.filter(
      (a) =>
        a.denominacion.toLowerCase().includes(q) ||
        a.codArticulo.toLowerCase().includes(q) ||
        String(a.articuloId).includes(q),
    )
  }, [articulosQuery.data, filtro, soloConStock])

  const conStock = useMemo(
    () => (articulosQuery.data ?? []).filter((a) => (a.stockEnAlmacen ?? 0) > 0).length,
    [articulosQuery.data],
  )

  const stats = useMemo(() => {
    if (!articulosQuery.isSuccess) return undefined
    return [
      { label: 'En lista', value: filtradas.length },
      { label: 'Con stock', value: conStock },
    ]
  }, [articulosQuery.isSuccess, filtradas.length, conStock])

  const cargarDetalle = async (id: number) => {
    const d = await fetchArticuloDetalle(id)
    setArticuloId(id)
    form.setFieldsValue({
      modeloId: d.modeloId ?? undefined,
      tipoArticuloId: d.tipoArticuloId ?? undefined,
      codArticulo: d.codArticulo,
      denominacion: d.denominacion,
      descripcion: d.descripcion ?? '',
      monto: d.monto ?? 0,
      descuento: d.descuento ?? 0,
      indPerecible: d.indPerecible ?? false,
      indImportado: d.indImportado ?? false,
      indCanjeable: d.indCanjeable ?? false,
      estado: d.estado,
    })
    setDrawerOpen(true)
    void queryClient.invalidateQueries({ queryKey: ['articulo-imagenes', id] })
  }

  const abrirNuevo = async () => {
    let tipo = tipoArticuloId ?? tiposQuery.data?.[0]?.tipoArticuloId
    let modelo = modeloId ?? modelosQuery.data?.[0]?.modeloId
    try {
      if (!tipo) tipo = await crearTipoRapido.mutateAsync('GENERAL')
      if (!modelo) modelo = await crearModeloRapido.mutateAsync('GENERAL')
    } catch {
      return
    }
    setArticuloId(0)
    form.setFieldsValue({
      modeloId: modelo,
      tipoArticuloId: tipo,
      codArticulo: '',
      denominacion: '',
      descripcion: '',
      monto: 0,
      descuento: 0,
      indPerecible: false,
      indImportado: false,
      indCanjeable: false,
      estado: true,
    })
    setDrawerOpen(true)
  }

  const columns: ColumnsType<ArticuloGestionRow> = [
    { title: 'Id', dataIndex: 'articuloId', width: 70 },
    { title: 'Código', dataIndex: 'codArticulo', width: 100 },
    { title: 'Artículo', dataIndex: 'denominacion', ellipsis: true },
    { title: 'Modelo', dataIndex: 'modeloDenominacion', width: 120, ellipsis: true },
    { title: 'Precio', dataIndex: 'monto', width: 90, align: 'right' },
    {
      title: 'Stock',
      dataIndex: 'stockEnAlmacen',
      width: 80,
      align: 'right',
      render: (v: number | undefined) => ((v ?? 0) > 0 ? v : <Text type="secondary">0</Text>),
    },
    {
      title: 'Estado',
      dataIndex: 'estado',
      width: 90,
      render: (v: boolean) => (v ? <Tag color="green">Activo</Tag> : <Tag>Inactivo</Tag>),
    },
    {
      title: '',
      key: 'acc',
      width: 168,
      render: (_, row) => (
        <Space size={4} wrap>
          <Button size="small" icon={<EditOutlined />} onClick={() => void cargarDetalle(row.articuloId)}>
            Editar
          </Button>
          {(row.stockEnAlmacen ?? 0) > 0 && row.codArticulo ? (
            <Link to={`/ventas/venta-rapida?codigo=${encodeURIComponent(row.codArticulo)}`}>
              <Button size="small" type="link">
                Vender
              </Button>
            </Link>
          ) : null}
        </Space>
      ),
    },
  ]

  return (
    <CredixCrudPage
      title="Artículos"
      subtitle={undefined}
      stats={stats}
      breadcrumb={[
        { title: <Link to="/inicio">Inicio</Link> },
        { title: <Link to="/maestros">Maestros</Link> },
        { title: 'Artículos' },
      ]}
      actions={
        <Space wrap size="small">
          <Link to="/ventas/venta-rapida">Punto de venta</Link>
          <Link to="/maestros/marcas">Marcas</Link>
          <Link to="/maestros/modelos">Modelos</Link>
          <Link to="/maestros/tipos-articulo">Tipos</Link>
        </Space>
      }
      toolbar={
        <div className="articulos-toolbar">
          {articulosQuery.isError ? (
            <Alert
              type="error"
              showIcon
              style={{ marginBottom: 12 }}
              message={
                articulosQuery.error instanceof ApiError
                  ? articulosQuery.error.message
                  : 'No se pudieron cargar los artículos'
              }
            />
          ) : null}
          {catalogoVacio ? (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 12 }}
              message="Primero cree tipo y modelo"
              action={
                <Space wrap>
                  <Button size="small" loading={creandoCatalogo} onClick={() => crearTipoRapido.mutate('GENERAL')}>
                    Crear tipo GENERAL
                  </Button>
                  <Button size="small" loading={creandoCatalogo} onClick={() => crearModeloRapido.mutate('GENERAL')}>
                    Crear modelo GENERAL
                  </Button>
                </Space>
              }
            />
          ) : null}
        <Space wrap>
          <CredixSelect
            allowClear
            placeholder="Modelo"
            style={{ minWidth: 180 }}
            value={modeloId}
            onChange={setModeloId}
            options={modelosOpciones}
            loading={modelosQuery.isLoading}
          />
          <CredixSelect
            allowClear
            placeholder="Tipo"
            style={{ minWidth: 180 }}
            value={tipoArticuloId}
            onChange={setTipoArticuloId}
            options={tiposOpciones}
            loading={tiposQuery.isLoading}
          />
          <Input.Search
            allowClear
            placeholder="Buscar en lista (nombre / id)"
            style={{ width: '100%', maxWidth: 280 }}
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
          />
          <Checkbox
            checked={soloConStock}
            onChange={(e) => setSoloConStock(e.target.checked)}
          >
            Solo con stock
          </Checkbox>
          <Checkbox
            checked={incluirInactivos}
            onChange={(e) => setIncluirInactivos(e.target.checked)}
          >
            Incluir inactivos
          </Checkbox>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => void abrirNuevo()}>
            Nuevo artículo
          </Button>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => void articulosQuery.refetch()}
            loading={articulosQuery.isFetching}
          >
            Actualizar
          </Button>
        </Space>
        </div>
      }
      extra={
        <CredixDrawer
          title={articuloId >= 1 ? `Artículo #${articuloId}` : 'Nuevo artículo'}
          width={screens.md ? 560 : '100%'}
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          extra={
            <Button
              type="primary"
              loading={guardar.isPending}
              onClick={() => form.submit()}
            >
              Guardar
            </Button>
          }
        >
          <Form
            form={form}
            layout="vertical"
            onFinish={(v) =>
              guardar.mutate({
                articuloId,
                modeloId: v.modeloId,
                tipoArticuloId: v.tipoArticuloId,
                codArticulo: (v.codArticulo ?? '').trim(),
                denominacion: v.denominacion.trim(),
                descripcion: v.descripcion?.trim() || null,
                monto: v.monto,
                descuento: v.descuento,
                indPerecible: v.indPerecible,
                indImportado: v.indImportado,
                indCanjeable: v.indCanjeable,
                estado: v.estado,
              })
            }
          >
            {catalogoVacio ? (
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: 16 }}
                message="Aún no hay tipos ni modelos"
                action={
                  <Space wrap>
                    <Button
                      size="small"
                      loading={creandoCatalogo}
                      onClick={() => crearTipoRapido.mutate('GENERAL')}
                    >
                      Crear tipo GENERAL
                    </Button>
                    <Button
                      size="small"
                      loading={creandoCatalogo}
                      onClick={() => crearModeloRapido.mutate('GENERAL')}
                    >
                      Crear modelo GENERAL
                    </Button>
                  </Space>
                }
              />
            ) : null}
            <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
              Clasificación
            </Text>
            <Form.Item
              name="tipoArticuloId"
              label="Tipo artículo"
              extra={
                tiposOpciones.length === 0 ? (
                  <Button
                    type="link"
                    size="small"
                    style={{ paddingInline: 0 }}
                    loading={crearTipoRapido.isPending}
                    onClick={() => crearTipoRapido.mutate('GENERAL')}
                  >
                    Crear tipo GENERAL
                  </Button>
                ) : (
                  <Link to="/maestros/tipos-articulo">Ver tipos</Link>
                )
              }
              rules={[{ required: true, message: 'Elija o cree un tipo' }]}
            >
              <CredixSelect
                placeholder="Buscar tipo"
                options={tiposOpciones}
                loading={tiposQuery.isLoading}
                notFoundContent="No hay tipos. Use «Crear tipo GENERAL»."
              />
            </Form.Item>
            <Form.Item
              name="modeloId"
              label="Modelo"
              extra={
                modelosOpciones.length === 0 ? (
                  <Button
                    type="link"
                    size="small"
                    style={{ paddingInline: 0 }}
                    loading={crearModeloRapido.isPending}
                    onClick={() => crearModeloRapido.mutate('GENERAL')}
                  >
                    Crear modelo GENERAL
                  </Button>
                ) : (
                  <Link to="/maestros/modelos">Ver modelos</Link>
                )
              }
              rules={[{ required: true, message: 'Elija o cree un modelo' }]}
            >
              <CredixSelect
                placeholder="Buscar modelo"
                options={modelosOpciones}
                loading={modelosQuery.isLoading}
                notFoundContent="No hay modelos. Use «Crear modelo GENERAL»."
                onChange={(mid) => {
                  const label = modelosQuery.data?.find((m) => m.modeloId === mid)?.denominacion
                  if (label && articuloId < 1) {
                    const actual = form.getFieldValue('denominacion') as string
                    if (!actual?.trim()) form.setFieldValue('denominacion', label)
                  }
                }}
              />
            </Form.Item>
            <Text type="secondary" style={{ display: 'block', margin: '8px 0' }}>
              Identidad
            </Text>
            <Form.Item name="codArticulo" label="Código artículo">
              <Input maxLength={20} />
            </Form.Item>
            <Form.Item name="denominacion" label="Denominación" rules={denominacionRules}>
              <Input maxLength={FIELD_MAX.denominacion} showCount />
            </Form.Item>
            <Form.Item name="descripcion" label="Descripción" rules={[{ max: FIELD_MAX.glosa }]}>
              <Input.TextArea rows={2} maxLength={FIELD_MAX.glosa} showCount />
            </Form.Item>
            <Row gutter={12}>
              <Col span={12}>
                <Form.Item name="monto" label="Precio" rules={moneyRequired('Precio mayor a cero')}>
                  <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="descuento" label="Descuento" rules={[nonNegativeNumber()]}>
                  <InputNumber min={0} precision={2} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
            <Space wrap>
              <Form.Item name="indPerecible" valuePropName="checked">
                <Checkbox>Perecible</Checkbox>
              </Form.Item>
              <Form.Item name="indImportado" valuePropName="checked">
                <Checkbox>Importado</Checkbox>
              </Form.Item>
              <Form.Item name="indCanjeable" valuePropName="checked">
                <Checkbox>Canjeable</Checkbox>
              </Form.Item>
              <Form.Item name="estado" label="Activo" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Space>
          </Form>

          {articuloId >= 1 ? (
            <>
              <Title level={5} style={{ marginTop: 24 }}>
                Imágenes
              </Title>
              <Upload
                showUploadList={false}
                beforeUpload={(file) => {
                  subirImg.mutate(file)
                  return false
                }}
              >
                <Button icon={<UploadOutlined />} loading={subirImg.isPending}>
                  Subir imagen
                </Button>
              </Upload>
              <Space wrap style={{ marginTop: 16 }}>
                {(imagenesQuery.data?.archivos ?? []).map((nombre) => (
                  <ArticuloImagenThumb
                    key={nombre}
                    articuloId={articuloId}
                    nombre={nombre}
                    onDeleted={() => void imagenesQuery.refetch()}
                  />
                ))}
              </Space>
            </>
          ) : (
            <Paragraph type="secondary" style={{ marginTop: 16 }}>
              Guarde el artículo primero para poder subir imágenes.
            </Paragraph>
          )}
        </CredixDrawer>
      }
    >
      <CredixDataTable<ArticuloGestionRow>
        rowKey="articuloId"
        columns={columns}
        dataSource={filtradas}
        loading={articulosQuery.isLoading}
        pagination={{ pageSize: 20, showTotal: (t) => `${t} artículo(s)` }}
        locale={{ emptyText: 'No hay artículos' }}
      />
    </CredixCrudPage>
  )
}
