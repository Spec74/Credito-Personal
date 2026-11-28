import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Button,
  Checkbox,
  Divider,
  Drawer,
  Form,
  Grid,
  Input,
  Modal,
  Space,
  Switch,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd'
import { EditOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { denominacionRules, FIELD_MAX } from '../../validation/formRules'
import {
  activarRol,
  aplicarPlantillaMenusRol,
  asignarMenusRol,
  fetchRolMenusDetalle,
  fetchRolesGestion,
  guardarRol,
  type RolGestionRow,
  type RolMenuPlantilla,
} from '../../api/rolesAdmin'
import { ApiError } from '../../api/errors'
import { CredixCrudPage, CredixDataTable } from '../../components/credix'
import { useCrudListStats } from '../../hooks/useCrudListStats'
import { roleDisplayHint, roleDisplayLabel } from '../../utils/roleDisplayLabels'
import {
  isRoleCodigoBloqueado,
  isRoleLegacy,
  legacyMigrationHint,
} from '../../utils/roleCatalog'

const { Paragraph, Text } = Typography

const PLANTILLAS: { key: RolMenuPlantilla; label: string; hint: string }[] = [
  {
    key: 'gerente-sede',
    label: 'Encargado de sede',
    hint: 'Módulos de sede (como admin, sin Roles / alta sucursal / cierre gerencial de red).',
  },
  {
    key: 'admin-red',
    label: 'Administrador de red',
    hint: 'Todos los menús hoja del catálogo (red completa).',
  },
  {
    key: 'cajero',
    label: 'Cajero (CAJA)',
    hint: 'Menús del rol CAJA (y legacy CAJA CENTRAL si aún existen en BD).',
  },
  {
    key: 'analista',
    label: 'Analista',
    hint: 'Menús del rol ANALISTA.',
  },
  {
    key: 'aprobador',
    label: 'Aprobador',
    hint: 'Menús del rol APROBADOR (incluye legacy 1/2 si quedan).',
  },
]

function sameIdSet(a: number[] | undefined, b: number[]): boolean {
  const left = [...(a ?? [])].sort((x, y) => x - y)
  const right = [...b].sort((x, y) => x - y)
  if (left.length !== right.length) return false
  return left.every((v, i) => v === right[i])
}

export function RolesPage() {
  const screens = Grid.useBreakpoint()
  const [filtro, setFiltro] = useState('')
  const [incluirInactivos, setIncluirInactivos] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('datos')
  const [rolId, setRolId] = useState(0)
  const [form] = Form.useForm<{ denominacion: string; estado: boolean; menuIds: number[] }>()
  const denominacionWatch = Form.useWatch('denominacion', form)
  const menuIdsWatch = Form.useWatch('menuIds', form) as number[] | undefined
  const queryClient = useQueryClient()

  const rolesQuery = useQuery({
    queryKey: ['roles-gestion', incluirInactivos],
    queryFn: () => fetchRolesGestion(incluirInactivos),
  })

  const menusQuery = useQuery({
    queryKey: ['rol-menus-detalle', rolId],
    queryFn: () => fetchRolMenusDetalle(rolId),
    enabled: rolId >= 1 && drawerOpen,
  })

  const savedMenuIds = useMemo(
    () => (menusQuery.data?.menus ?? []).filter((m) => m.asignado).map((m) => m.menuId),
    [menusQuery.data],
  )

  useEffect(() => {
    if (!menusQuery.data) return
    form.setFieldsValue({
      denominacion: menusQuery.data.rol.denominacion,
      estado: menusQuery.data.rol.estado,
      menuIds: savedMenuIds,
    })
  }, [menusQuery.data, savedMenuIds, form])

  const menusDirty = rolId >= 1 && !sameIdSet(menuIdsWatch, savedMenuIds)
  const codigoBloqueado =
    rolId >= 1 && isRoleCodigoBloqueado(String(menusQuery.data?.rol.denominacion ?? ''))
  const esLegacy = isRoleLegacy(String(denominacionWatch ?? menusQuery.data?.rol.denominacion ?? ''))

  const guardar = useMutation({
    mutationFn: guardarRol,
    onSuccess: (res) => {
      if (!res.success) {
        message.error(res.mensaje ?? 'No se pudo guardar')
        return
      }
      message.success('Rol guardado')
      const nuevoId = res.id ?? rolId
      if (rolId < 1 && nuevoId) {
        setRolId(nuevoId)
        setActiveTab('menus')
      }
      void queryClient.invalidateQueries({ queryKey: ['roles-gestion'] })
      if (nuevoId) void queryClient.invalidateQueries({ queryKey: ['rol-menus-detalle', nuevoId] })
    },
    onError: (e: unknown) =>
      message.error(e instanceof ApiError ? e.message : 'Error al guardar'),
  })

  const activar = useMutation({
    mutationFn: activarRol,
    onSuccess: (res) => {
      if (!res.success) {
        message.error(res.mensaje ?? 'Error')
        return
      }
      message.success('Estado actualizado')
      void queryClient.invalidateQueries({ queryKey: ['roles-gestion'] })
    },
    onError: (e: unknown) =>
      message.error(e instanceof ApiError ? e.message : 'Error al activar/desactivar'),
  })

  const asignarMenus = useMutation({
    mutationFn: ({ id, menuIds }: { id: number; menuIds: number[] }) =>
      asignarMenusRol(id, menuIds),
    onSuccess: (res) => {
      if (!res.success) {
        message.error(res.mensaje ?? 'No se pudo asignar menú')
        return
      }
      message.success('Menús guardados')
      void queryClient.invalidateQueries({ queryKey: ['roles-gestion'] })
      void menusQuery.refetch()
    },
    onError: (e: unknown) =>
      message.error(e instanceof ApiError ? e.message : 'Error al asignar menús'),
  })

  const plantilla = useMutation({
    mutationFn: ({ id, key }: { id: number; key: RolMenuPlantilla }) =>
      aplicarPlantillaMenusRol(id, key),
    onSuccess: (res) => {
      if (!res.success) {
        message.error(res.mensaje ?? 'No se pudo aplicar la plantilla')
        return
      }
      message.success('Plantilla aplicada y guardada')
      void queryClient.invalidateQueries({ queryKey: ['roles-gestion'] })
      void menusQuery.refetch()
    },
    onError: (e: unknown) =>
      message.error(e instanceof ApiError ? e.message : 'Error al aplicar plantilla'),
  })

  const filtradas = useMemo(() => {
    const lista = rolesQuery.data ?? []
    const q = filtro.trim().toLowerCase()
    if (!q) return lista
    return lista.filter((r) => {
      const friendly = roleDisplayLabel(r.denominacion).toLowerCase()
      return (
        r.denominacion?.toLowerCase().includes(q) ||
        friendly.includes(q) ||
        String(r.rolId).includes(q)
      )
    })
  }, [rolesQuery.data, filtro])

  const stats = useCrudListStats(filtradas, 'roles')

  const menusPorModulo = useMemo(() => {
    const map = new Map<string, { menuId: number; denominacion: string }[]>()
    for (const m of menusQuery.data?.menus ?? []) {
      const key = m.modulo?.trim() || 'Sin módulo'
      const list = map.get(key) ?? []
      list.push({ menuId: m.menuId, denominacion: m.denominacion })
      map.set(key, list)
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b, 'es'))
  }, [menusQuery.data])

  const selectedCount = menuIdsWatch?.length ?? 0
  const totalMenus = menusQuery.data?.menus.length ?? 0

  const tryCloseDrawer = () => {
    if (menusDirty) {
      Modal.confirm({
        title: 'Hay menús sin guardar',
        content: 'Si cierra, se perderán los cambios de módulos. ¿Cerrar igual?',
        okText: 'Cerrar sin guardar',
        onOk: () => {
          setDrawerOpen(false)
          setRolId(0)
          setActiveTab('datos')
          form.resetFields()
        },
      })
      return
    }
    setDrawerOpen(false)
    setRolId(0)
    setActiveTab('datos')
    form.resetFields()
  }

  const openCreate = () => {
    setRolId(0)
    setActiveTab('datos')
    form.setFieldsValue({ denominacion: '', estado: true, menuIds: [] })
    setDrawerOpen(true)
  }

  const openEdit = (row: RolGestionRow) => {
    setRolId(row.rolId)
    setActiveTab('datos')
    setDrawerOpen(true)
  }

  const applyPlantilla = (key: RolMenuPlantilla) => {
    if (rolId < 1) return
    const meta = PLANTILLAS.find((p) => p.key === key)
    Modal.confirm({
      title: `¿Aplicar plantilla «${meta?.label ?? key}»?`,
      content:
        'Reemplaza y guarda los menús del rol con la plantilla. Puede ajustar casillas después y volver a guardar.',
      onOk: () => plantilla.mutateAsync({ id: rolId, key }),
    })
  }

  const columns: ColumnsType<RolGestionRow> = [
    {
      title: 'Id',
      dataIndex: 'rolId',
      width: 72,
      sorter: (a, b) => a.rolId - b.rolId,
    },
    {
      title: 'Rol',
      dataIndex: 'denominacion',
      sorter: (a, b) => a.denominacion.localeCompare(b.denominacion, 'es'),
      render: (denominacion: string) => {
        const hint = roleDisplayHint(denominacion) ?? legacyMigrationHint(denominacion)
        const friendly = roleDisplayLabel(denominacion)
        const legacy = isRoleLegacy(denominacion)
        const body = (
          <Space direction="vertical" size={0}>
            <Space size={6} wrap>
              <span>{friendly}</span>
              {legacy ? <Tag color="orange">Legacy</Tag> : null}
            </Space>
            {friendly.toUpperCase() !== denominacion.trim().toUpperCase() ? (
              <Text type="secondary" style={{ fontSize: 12 }}>
                Código: {denominacion}
              </Text>
            ) : null}
          </Space>
        )
        return hint ? <Tooltip title={hint}>{body}</Tooltip> : body
      },
    },
    {
      title: 'Menús',
      dataIndex: 'menusCount',
      width: 88,
      sorter: (a, b) => (a.menusCount ?? 0) - (b.menusCount ?? 0),
      render: (n: number | undefined, row) => {
        const count = n ?? 0
        const warn =
          row.estado &&
          !isRoleLegacy(row.denominacion) &&
          count === 0 &&
          ['ENCARGADO', 'ADMINISTRADOR', 'CAJA', 'ANALISTA', 'APROBADOR'].includes(
            row.denominacion.trim().toUpperCase(),
          )
        return (
          <Tooltip title={warn ? 'Sin módulos: el usuario no verá pantallas con solo este rol' : undefined}>
            <Tag color={warn ? 'red' : count > 0 ? 'blue' : undefined}>{count}</Tag>
          </Tooltip>
        )
      },
    },
    {
      title: 'Estado',
      dataIndex: 'estado',
      width: 110,
      render: (activo: boolean) =>
        activo ? <Tag color="green">Activo</Tag> : <Tag>Inactivo</Tag>,
    },
    {
      title: 'Acciones',
      key: 'acciones',
      width: 220,
      render: (_, row) => (
        <Space wrap size="small">
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(row)}>
            Editar
          </Button>
          <Button
            size="small"
            loading={activar.isPending}
            onClick={() =>
              Modal.confirm({
                title: row.estado ? '¿Desactivar rol?' : '¿Activar rol?',
                content: !row.estado && isRoleLegacy(row.denominacion)
                  ? legacyMigrationHint(row.denominacion) ??
                    'No se recomienda reactivar roles legacy.'
                  : undefined,
                onOk: () => activar.mutateAsync(row.rolId),
              })
            }
          >
            {row.estado ? 'Desactivar' : 'Activar'}
          </Button>
        </Space>
      ),
    },
  ]

  return (
    <CredixCrudPage
      title="Roles"
      subtitle="Códigos estables en BD/JWT. Un puesto = un código canónico. Menús configurables por rol; el alcance lo da la oficina."
      stats={stats}
      breadcrumb={[
        { title: <Link to="/inicio">Inicio</Link> },
        { title: <Link to="/admin">Administración</Link> },
        { title: 'Roles' },
      ]}
      actions={
        <Space wrap size="small">
          <Link to="/admin/usuarios">Usuarios</Link>
          <Link to="/mantenimiento/oficinas">Oficinas</Link>
        </Space>
      }
      toolbar={
        <Space wrap>
          <Input.Search
            placeholder="Buscar por nombre o código"
            allowClear
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            style={{ width: '100%', maxWidth: 280 }}
          />
          <Checkbox
            checked={incluirInactivos}
            onChange={(e) => setIncluirInactivos(e.target.checked)}
          >
            Incluir inactivos
          </Checkbox>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Nuevo rol
          </Button>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => void rolesQuery.refetch()}
            loading={rolesQuery.isFetching}
          >
            Actualizar
          </Button>
        </Space>
      }
      extra={
        <Drawer
          title={
            rolId >= 1
              ? `Rol #${rolId} · ${roleDisplayLabel(String(denominacionWatch ?? menusQuery.data?.rol.denominacion ?? ''))}`
              : 'Nuevo rol'
          }
          width={screens.md ? 640 : '100%'}
          open={drawerOpen}
          onClose={tryCloseDrawer}
          destroyOnClose
        >
          {esLegacy ? (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 12 }}
              message="Rol legacy"
              description={
                legacyMigrationHint(String(denominacionWatch ?? '')) ??
                'No use este código en altas. Prefiera el canónico (CAJA, APROBADOR, ADMINISTRADOR).'
              }
            />
          ) : null}

          <Tabs
            className="credix-tabs"
            activeKey={activeTab}
            onChange={setActiveTab}
            items={[
              {
                key: 'datos',
                label: 'Datos',
                children: (
                  <Form form={form} layout="vertical">
                    <Paragraph type="secondary" style={{ marginBottom: 12 }}>
                      Canónicos: ADMINISTRADOR (red), ENCARGADO (sede), CAJA (cajero), ANALISTA,
                      APROBADOR. No cree CAJA CENTRAL ni APROBADOR 1/2. Códigos de política no se
                      renombran.
                    </Paragraph>
                    <Form.Item
                      name="denominacion"
                      label="Denominación (código)"
                      rules={denominacionRules}
                      extra={
                        roleDisplayHint(String(denominacionWatch ?? '')) ??
                        'Mayúsculas; no renombre códigos de políticas.'
                      }
                    >
                      <Input
                        maxLength={FIELD_MAX.denominacion}
                        disabled={codigoBloqueado}
                        placeholder="Ej. SUPERVISOR"
                      />
                    </Form.Item>
                    {codigoBloqueado ? (
                      <Alert
                        type="info"
                        showIcon
                        style={{ marginBottom: 12 }}
                        message="Código de política bloqueado"
                        description="La etiqueta amigable está en la UI. Aquí solo puede activar/desactivar y configurar menús."
                      />
                    ) : null}
                    <Form.Item name="estado" label="Activo" valuePropName="checked">
                      <Switch />
                    </Form.Item>
                    <Button
                      type="primary"
                      loading={guardar.isPending}
                      onClick={() => {
                        void form.validateFields(['denominacion', 'estado']).then((v) => {
                          if (isRoleLegacy(v.denominacion) && v.estado !== false) {
                            message.error(
                              legacyMigrationHint(v.denominacion) ??
                                'No guarde roles legacy como activos.',
                            )
                            return
                          }
                          guardar.mutate({
                            rolId,
                            denominacion: v.denominacion,
                            estado: v.estado ?? true,
                          })
                        })
                      }}
                    >
                      Guardar rol
                    </Button>
                  </Form>
                ),
              },
              {
                key: 'menus',
                label: menusDirty ? 'Módulos / menú •' : 'Módulos / menú',
                disabled: rolId < 1,
                children: (
                  <Form form={form} layout="vertical">
                    <Paragraph type="secondary" style={{ marginBottom: 8 }}>
                      Marque los módulos del rol. El alcance (sede vs red) lo define la oficina de
                      sesión + ADMINISTRADOR en Central — no solo el menú.
                    </Paragraph>

                    {rolId >= 1 && selectedCount === 0 ? (
                      <Alert
                        type="warning"
                        showIcon
                        style={{ marginBottom: 12 }}
                        message="Sin menús asignados"
                        description="Un usuario con solo este rol no verá módulos. Use una plantilla o marque casillas y guarde."
                      />
                    ) : null}

                    <Text strong>Plantillas rápidas</Text>
                    <Space wrap style={{ marginTop: 8, marginBottom: 12 }}>
                      {PLANTILLAS.map((p) => (
                        <Tooltip key={p.key} title={p.hint}>
                          <Button
                            size="small"
                            disabled={rolId < 1}
                            loading={plantilla.isPending}
                            onClick={() => applyPlantilla(p.key)}
                          >
                            {p.label}
                          </Button>
                        </Tooltip>
                      ))}
                    </Space>

                    <Divider style={{ margin: '8px 0 16px' }} />

                    <Space style={{ marginBottom: 12 }} wrap>
                      <Text type="secondary">
                        {selectedCount} de {totalMenus} menús
                        {menusDirty ? ' (sin guardar)' : ''}
                      </Text>
                      <Button
                        size="small"
                        disabled={rolId < 1 || totalMenus === 0}
                        onClick={() =>
                          form.setFieldsValue({
                            menuIds: (menusQuery.data?.menus ?? []).map((m) => m.menuId),
                          })
                        }
                      >
                        Marcar todos
                      </Button>
                      <Button
                        size="small"
                        disabled={rolId < 1}
                        onClick={() => form.setFieldsValue({ menuIds: [] })}
                      >
                        Quitar todos
                      </Button>
                      {menusDirty ? (
                        <Button
                          size="small"
                          onClick={() => form.setFieldsValue({ menuIds: savedMenuIds })}
                        >
                          Descartar cambios
                        </Button>
                      ) : null}
                    </Space>

                    <Form.Item name="menuIds" style={{ marginBottom: 16 }}>
                      <Checkbox.Group style={{ width: '100%' }} disabled={rolId < 1}>
                        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                          {menusPorModulo.map(([modulo, items]) => (
                            <div key={modulo}>
                              <Text strong style={{ display: 'block', marginBottom: 6 }}>
                                {modulo}
                              </Text>
                              <Space direction="vertical" size={4}>
                                {items.map((item) => (
                                  <Checkbox key={item.menuId} value={item.menuId}>
                                    {item.denominacion}
                                  </Checkbox>
                                ))}
                              </Space>
                            </div>
                          ))}
                        </Space>
                      </Checkbox.Group>
                    </Form.Item>

                    <Button
                      type="primary"
                      disabled={rolId < 1 || !menusDirty}
                      loading={asignarMenus.isPending}
                      onClick={() => {
                        const menuIds = (form.getFieldValue('menuIds') as number[]) ?? []
                        asignarMenus.mutate({ id: rolId, menuIds })
                      }}
                    >
                      Guardar menús
                    </Button>
                  </Form>
                ),
              },
            ]}
          />
        </Drawer>
      }
    >
      <CredixDataTable<RolGestionRow>
        rowKey="rolId"
        columns={columns}
        dataSource={filtradas}
        loading={rolesQuery.isLoading}
        pagination={{ pageSize: 20, showTotal: (t) => `${t} rol(es)` }}
        locale={{ emptyText: 'No hay roles' }}
      />
    </CredixCrudPage>
  )
}
