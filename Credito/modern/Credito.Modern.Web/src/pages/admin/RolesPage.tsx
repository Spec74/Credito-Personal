import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Checkbox, Divider, Form, Grid, Input, Space, Switch, Tag, Tooltip, Typography } from 'antd'
import { message } from '../../components/credix/credixMessage'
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
import { CredixCrudPage, CredixDataTable, CredixDrawer, credixConfirm } from '../../components/credix'
import { useCrudListStats } from '../../hooks/useCrudListStats'
import { roleDisplayLabel } from '../../utils/roleDisplayLabels'
import {
  isRoleCodigoBloqueado,
  isRoleLegacy,
  legacyMigrationHint,
} from '../../utils/roleCatalog'

const { Text } = Typography

const PLANTILLAS: { key: RolMenuPlantilla; label: string }[] = [
  { key: 'gerente-sede', label: 'Encargado de sede' },
  { key: 'admin-red', label: 'Administrador de red' },
  { key: 'cajero', label: 'Cajero' },
  { key: 'analista', label: 'Analista' },
  { key: 'aprobador', label: 'Aprobador' },
]

const ROLES_SIN_MENU_WARN = new Set([
  'ENCARGADO',
  'ADMINISTRADOR',
  'CAJA',
  'ANALISTA',
  'APROBADOR',
])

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

  const invalidateRol = (id?: number) => {
    void queryClient.invalidateQueries({ queryKey: ['roles-gestion'] })
    if (id && id >= 1) {
      void queryClient.invalidateQueries({ queryKey: ['rol-menus-detalle', id] })
    }
  }

  const guardar = useMutation({
    mutationFn: guardarRol,
    onError: (e: unknown) =>
      message.error(e instanceof ApiError ? e.message : 'Error al guardar'),
  })

  const activar = useMutation({
    mutationFn: activarRol,
    onSuccess: (res) => {
      if (!res.success) {
        message.error(res.mensaje ?? 'No se pudo actualizar el estado')
        return
      }
      message.success('Estado actualizado')
      invalidateRol()
    },
    onError: (e: unknown) =>
      message.error(e instanceof ApiError ? e.message : 'Error al activar/desactivar'),
  })

  const asignarMenus = useMutation({
    mutationFn: ({ id, menuIds }: { id: number; menuIds: number[] }) =>
      asignarMenusRol(id, menuIds),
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
      message.success('Plantilla aplicada')
      invalidateRol(rolId)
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
  const saving = guardar.isPending || asignarMenus.isPending

  const closeDrawer = () => {
    setDrawerOpen(false)
    setRolId(0)
    form.resetFields()
  }

  const tryCloseDrawer = () => {
    if (!menusDirty) {
      closeDrawer()
      return
    }
    credixConfirm({
      title: 'Cambios sin guardar',
      content: 'Hay módulos marcados que no se guardaron. ¿Cerrar igual?',
      okText: 'Cerrar sin guardar',
      onOk: () => closeDrawer(),
    })
  }

  const openCreate = () => {
    setRolId(0)
    form.setFieldsValue({ denominacion: '', estado: true, menuIds: [] })
    setDrawerOpen(true)
  }

  const openEdit = (row: RolGestionRow) => {
    setRolId(row.rolId)
    setDrawerOpen(true)
  }

  const applyPlantilla = (key: RolMenuPlantilla) => {
    if (rolId < 1) return
    const meta = PLANTILLAS.find((p) => p.key === key)
    credixConfirm({
      title: `¿Aplicar «${meta?.label ?? key}»?`,
      content: 'Reemplaza los menús del rol. Luego puede ajustar casillas.',
      okText: 'Aplicar',
      onOk: () => plantilla.mutateAsync({ id: rolId, key }),
    })
  }

  const guardarTodo = () => {
    void form.validateFields(['denominacion', 'estado']).then(async (v) => {
      if (isRoleLegacy(v.denominacion) && v.estado !== false) {
        message.error(
          legacyMigrationHint(v.denominacion) ?? 'No guarde roles legacy como activos.',
        )
        return
      }

      const res = await guardar.mutateAsync({
        rolId,
        denominacion: v.denominacion,
        estado: v.estado ?? true,
      })
      if (!res.success) {
        message.error(res.mensaje ?? 'No se pudo guardar')
        return
      }

      const id = res.id && res.id >= 1 ? res.id : rolId
      const eraNuevo = rolId < 1

      if (eraNuevo && id >= 1) {
        setRolId(id)
        message.success('Rol creado. Asigne módulos y guarde.')
        invalidateRol(id)
        return
      }

      const menuIds = ((form.getFieldValue('menuIds') as number[]) ?? []).filter((x) => x >= 1)
      if (id >= 1 && menusDirty) {
        const menusRes = await asignarMenus.mutateAsync({ id, menuIds })
        if (!menusRes.success) {
          message.error(menusRes.mensaje ?? 'Rol guardado; no se pudieron guardar los menús')
          invalidateRol(id)
          return
        }
      }

      message.success('Guardado')
      invalidateRol(id)
      closeDrawer()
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
        const friendly = roleDisplayLabel(denominacion)
        const legacy = isRoleLegacy(denominacion)
        return (
          <Space direction="vertical" size={0}>
            <Space size={6} wrap>
              <span>{friendly}</span>
              {legacy ? (
                <Tooltip title={legacyMigrationHint(denominacion)}>
                  <Tag color="orange">Legacy</Tag>
                </Tooltip>
              ) : null}
            </Space>
            {friendly.toUpperCase() !== denominacion.trim().toUpperCase() ? (
              <Text type="secondary" style={{ fontSize: 12 }}>
                {denominacion}
              </Text>
            ) : null}
          </Space>
        )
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
          ROLES_SIN_MENU_WARN.has(row.denominacion.trim().toUpperCase())
        return (
          <Tooltip title={warn ? 'Sin módulos: no verá pantallas con solo este rol' : undefined}>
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
              credixConfirm({
                title: row.estado ? '¿Desactivar rol?' : '¿Activar rol?',
                content:
                  !row.estado && isRoleLegacy(row.denominacion)
                    ? legacyMigrationHint(row.denominacion) ??
                      'No se recomienda reactivar roles legacy.'
                    : undefined,
                okText: row.estado ? 'Desactivar' : 'Activar',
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

  const tituloDrawer =
    rolId >= 1
      ? `Rol #${rolId} · ${roleDisplayLabel(String(denominacionWatch ?? menusQuery.data?.rol.denominacion ?? ''))}`
      : 'Nuevo rol'

  return (
    <CredixCrudPage
      title="Roles"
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
        <CredixDrawer
          title={tituloDrawer}
          width={screens.md ? 640 : '100%'}
          open={drawerOpen}
          onClose={tryCloseDrawer}
          footer={
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button onClick={tryCloseDrawer}>Cancelar</Button>
              <Button type="primary" loading={saving} onClick={guardarTodo}>
                Guardar
              </Button>
            </Space>
          }
        >
          <Form form={form} layout="vertical">
            <div style={{ margin: '0 0 8px' }}>
              <Text strong>1. Datos</Text>
            </div>
            <Form.Item name="denominacion" label="Código" rules={denominacionRules}>
              <Input
                maxLength={FIELD_MAX.denominacion}
                disabled={codigoBloqueado}
                placeholder="Ej. SUPERVISOR"
              />
            </Form.Item>
            {codigoBloqueado || esLegacy ? (
              <Text type="secondary" style={{ display: 'block', marginTop: -8, marginBottom: 12 }}>
                {codigoBloqueado
                  ? 'Código de política: solo activo y menús.'
                  : legacyMigrationHint(String(denominacionWatch ?? ''))}
              </Text>
            ) : null}
            <Form.Item name="estado" label="Activo" valuePropName="checked">
              <Switch />
            </Form.Item>

            <div style={{ margin: '16px 0 8px' }}>
              <Text strong>2. Módulos</Text>
              {menusDirty ? (
                <Tag color="orange" style={{ marginLeft: 8 }}>
                  Sin guardar
                </Tag>
              ) : null}
            </div>

            {rolId < 1 ? (
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: 12 }}
                message="Guarde el rol para asignar módulos"
              />
            ) : (
              <>
                <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
                  Plantillas
                </Text>
                <Space wrap style={{ marginBottom: 12 }}>
                  {PLANTILLAS.map((p) => (
                    <Button
                      key={p.key}
                      size="small"
                      loading={plantilla.isPending}
                      onClick={() => applyPlantilla(p.key)}
                    >
                      {p.label}
                    </Button>
                  ))}
                </Space>

                <Divider style={{ margin: '8px 0 16px' }} />

                <Space style={{ marginBottom: 12 }} wrap>
                  <Text type="secondary">
                    {selectedCount} de {totalMenus}
                  </Text>
                  <Button
                    size="small"
                    disabled={totalMenus === 0}
                    onClick={() =>
                      form.setFieldsValue({
                        menuIds: (menusQuery.data?.menus ?? []).map((m) => m.menuId),
                      })
                    }
                  >
                    Marcar todos
                  </Button>
                  <Button size="small" onClick={() => form.setFieldsValue({ menuIds: [] })}>
                    Quitar todos
                  </Button>
                  {menusDirty ? (
                    <Button
                      size="small"
                      onClick={() => form.setFieldsValue({ menuIds: savedMenuIds })}
                    >
                      Descartar
                    </Button>
                  ) : null}
                </Space>

                <Form.Item name="menuIds" style={{ marginBottom: 0 }}>
                  <Checkbox.Group style={{ width: '100%' }} disabled={menusQuery.isLoading}>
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
              </>
            )}
          </Form>
        </CredixDrawer>
      }
    >
      {rolesQuery.isError ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 12 }}
          message="No se pudieron cargar los roles"
          description={
            rolesQuery.error instanceof ApiError
              ? rolesQuery.error.message
              : 'Pulse Actualizar o revise la sesión.'
          }
        />
      ) : null}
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
