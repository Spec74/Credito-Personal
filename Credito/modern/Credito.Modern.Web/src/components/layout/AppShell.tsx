import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Grid, Menu, Result, Spin, Typography } from 'antd'
import { message } from '../credix/credixMessage'
import './app-shell.css'
import {
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  FundProjectionScreenOutlined,
  WarningOutlined,
  DoubleRightOutlined,
  PercentageOutlined,
  CalculatorOutlined,
  EyeOutlined,
  ClockCircleOutlined,
  TeamOutlined,
  SettingOutlined,
} from '@ant-design/icons'
import { fetchMenu } from '../../api/menu'
import { fetchOficinas } from '../../api/oficinas'
import { fetchCierreGerencialPermisos } from '../../api/cierreGerencial'
import { fetchMorosidadPermisos } from '../../api/morosidadEmpresa'
import { useAuth } from '../../auth/useAuth'
import { getLoginProfile } from '../../auth/sessionProfile'
import { BrandLogo } from '../brand/BrandLogo'
import { CredixContextBar } from '../credix/CredixContextBar'
import { CredixDrawer } from '../credix/CredixDrawer'
import { CredixPage } from '../credix/CredixPage'
import { CredixNotifyBell } from './CredixNotifyBell'
import { CredixColorSchemeToggle } from './CredixColorSchemeToggle'
import { useCredixColorScheme } from '../../theme/CredixColorSchemeProvider'
import { useCredixAppearance } from '../../theme/CredixAppearanceProvider'
import { rememberLastRoute } from '../../theme/credixAppearance'
import { CredixGuideHost } from '../../guides/CredixGuideHost'
import { CredixGuideHelpButton } from '../../guides/CredixGuideHelpButton'
import { CredixSessionControl } from './CredixSessionControl'
import { rememberInforme } from '../../utils/informesRecientes'
import { RouteFallback } from './RouteFallback'
import { branding } from '../../config/branding'
import {
  quickActions,
  type QuickAction,
  type QuickActionIcon,
} from '../../config/quickActions'
import {
  openClientesInactivosPdfGestorInTab,
  openCreditoObservadoPdfInTab,
  openCobroDiarioPdfInTab,
} from '../../api/creditoPlanes'
import {
  buildAntMenuItems,
  defaultOpenMenuKeys,
  findMenuItem,
  findSelectedMenuKeys,
  menuItemRuta,
} from '../../utils/menuTree'
import { hasMenuRouteAccess } from '../../utils/menuRouteAccess'
import { puedeAsignarCajaUi, puedeCobroBloqueUi } from '../../utils/cajaSaldosPermisos'
import { puedeGestionarSedeUi, puedePublicarAvisos } from '../../utils/creditoOperacionPermisos'
import { useMobileNavGestures } from './useMobileNavGestures'

const { Text } = Typography

const QUICK_ACCESS_STORAGE_KEY = 'credix.sidebar.quickAccessOpen'

function readQuickAccessOpen(): boolean {
  try {
    return localStorage.getItem(QUICK_ACCESS_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function quickActionIcon(icon: QuickActionIcon) {
  switch (icon) {
    case 'comisiones':
      return <PercentageOutlined />
    case 'simulador':
      return <CalculatorOutlined />
    case 'observados':
      return <EyeOutlined />
    case 'vencidos':
      return <ClockCircleOutlined />
    case 'inactivos':
      return <TeamOutlined />
    default:
      return <DoubleRightOutlined />
  }
}

export function AppShell() {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const { session, logout } = useAuth()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.lg
  const { prefs, setMenuBehavior } = useCredixAppearance()
  const [desktopCollapsed, setDesktopCollapsed] = useState(
    () => prefs.menuBehavior === 'collapsed',
  )
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [openKeysUser, setOpenKeysUser] = useState<string[] | null>(null)
  const [menuStamp, setMenuStamp] = useState('')
  const profile = getLoginProfile()

  const collapsed = isMobile ? false : desktopCollapsed

  const [prevIsMobile, setPrevIsMobile] = useState(isMobile)
  if (isMobile !== prevIsMobile) {
    setPrevIsMobile(isMobile)
    if (isMobile) {
      setMobileNavOpen(false)
    }
  }

  useEffect(() => {
    setDesktopCollapsed(prefs.menuBehavior === 'collapsed')
  }, [prefs.menuBehavior])

  useEffect(() => {
    document.body.classList.add('credix-app-body')
    return () => document.body.classList.remove('credix-app-body')
  }, [])

  useEffect(() => {
    rememberInforme(location.pathname)
    rememberLastRoute(location.pathname, window.localStorage)
  }, [location.pathname])

  const oficinasQuery = useQuery({
    queryKey: ['oficinas'],
    queryFn: fetchOficinas,
    staleTime: 10 * 60_000,
  })

  const rolesKey = (session?.roles ?? []).join('|')
  const menuQuery = useQuery({
    queryKey: ['menu', session?.oficinaId, session?.usuarioId, rolesKey],
    queryFn: fetchMenu,
    enabled: (session?.oficinaId ?? 0) > 0 && (session?.usuarioId ?? 0) > 0,
    staleTime: 5 * 60_000,
  })

  const cierrePermisosQuery = useQuery({
    queryKey: ['cierre-gerencial-permisos', session?.usuarioId],
    queryFn: fetchCierreGerencialPermisos,
    enabled: (session?.usuarioId ?? 0) > 0,
    staleTime: 5 * 60_000,
  })
  const puedeVerCierreGerencial = cierrePermisosQuery.data?.puedeConsultar === true

  const morosidadPermisosQuery = useQuery({
    queryKey: ['morosidad-permisos', session?.usuarioId],
    queryFn: fetchMorosidadPermisos,
    enabled: (session?.usuarioId ?? 0) > 0,
    staleTime: 5 * 60_000,
  })
  const puedeVerMorosos = morosidadPermisosQuery.data?.puedeConsultar === true

  const navigationMenuData = useMemo(() => menuQuery.data ?? [], [menuQuery.data])
  /** Los 5 accesos rápidos siempre visibles con sesión. */
  const quickActionsVisible = quickActions
  const extraAllowedPaths = useMemo(() => {
    const paths: string[] = []
    const roles = session?.roles ?? []
    if (puedeVerCierreGerencial) paths.push('/informes/cierre-gerencial')
    if (puedeVerMorosos) paths.push('/informes/morosos')
    // Admin/encargado: Asignar caja por rol (modal o ruta), sin exigir ítem de menú Saldos.
    if (puedeAsignarCajaUi(roles)) paths.push('/caja/asignar')
    // Gerente de sede / admin: usuarios y maestro de cajas (independencia de oficina).
    if (puedeGestionarSedeUi(roles)) {
      paths.push('/admin/usuarios')
      paths.push('/mantenimiento/cajas')
      paths.push('/maestros/medios-pago')
    }
    // Gestor/analista/caja: cobro en bloque es atajo de Caja diario (sin ítem de menú).
    if (puedeCobroBloqueUi(roles)) {
      paths.push('/caja/cobro')
      paths.push('/caja/cobro-bloque')
    }
    if (puedePublicarAvisos(roles)) paths.push('/admin/comunicados')
    return paths
  }, [puedeVerCierreGerencial, puedeVerMorosos, session?.roles])
  const hasCurrentRouteAccess = useMemo(
    () => hasMenuRouteAccess(location.pathname, navigationMenuData, extraAllowedPaths),
    [location.pathname, navigationMenuData, extraAllowedPaths],
  )

  /** No montar rutas sensibles hasta resolver menú (+ ACL extra si aplica). */
  const routeGatePending =
    menuQuery.isLoading ||
    ((location.pathname.startsWith('/informes/cierre-gerencial') ||
      location.pathname.startsWith('/informes/morosos')) &&
      (cierrePermisosQuery.isLoading || morosidadPermisosQuery.isLoading))

  const defaultOpenKeys = useMemo(
    () =>
      navigationMenuData.length > 0
        ? defaultOpenMenuKeys(navigationMenuData, location.pathname)
        : [],
    [navigationMenuData, location.pathname],
  )
  const nextMenuStamp = `${session?.oficinaId ?? 0}-${session?.usuarioId ?? 0}-${menuQuery.dataUpdatedAt ?? 0}`
  if (nextMenuStamp !== menuStamp && defaultOpenKeys.length > 0) {
    setMenuStamp(nextMenuStamp)
    setOpenKeysUser(null)
  }
  // Conserva lo que el usuario abrió y asegura el padre de la ruta activa.
  const openKeys = useMemo(() => {
    if (openKeysUser == null) {
      return defaultOpenKeys
    }
    if (defaultOpenKeys.length === 0) {
      return openKeysUser
    }
    return [...new Set([...openKeysUser, ...defaultOpenKeys])]
  }, [openKeysUser, defaultOpenKeys])

  useEffect(() => {
    if (!session) {
      queryClient.removeQueries({ queryKey: ['menu'] })
    }
  }, [session, queryClient])

  const oficinaNombre = useMemo(() => {
    if (session?.oficinaDenominacion?.trim()) {
      return session.oficinaDenominacion.trim()
    }
    if (profile.oficinaLabel) {
      return profile.oficinaLabel
    }
    const id = session?.oficinaId
    if (!id) {
      return null
    }
    return (
      oficinasQuery.data?.find((o) => o.oficinaId === id)?.denominacion ??
      `Oficina ${id}`
    )
  }, [
    session?.oficinaDenominacion,
    profile.oficinaLabel,
    session?.oficinaId,
    oficinasQuery.data,
  ])

  const usuarioNombre =
    session?.nombreUsuario?.trim() ||
    profile.nombreUsuario ||
    (session ? `Usuario ${session.usuarioId}` : '')

  const menuTieneRuta = useCallback(
    (ruta: string) =>
      navigationMenuData.some(
        (item) => !item.retirado && (item.ruta?.trim() === ruta || item.ruta?.startsWith(`${ruta}?`)),
      ),
    [navigationMenuData],
  )

  const menuItems = useMemo(() => {
    const base = buildAntMenuItems(navigationMenuData)
    const extras: typeof base = []
    // Tras el script de menú SQL, el ítem vive en usp_MenuLst; el sintético queda
    // solo para override Morosidad/Cierre:UsuarioConsultaIds sin RolMenu.
    if (puedeVerCierreGerencial && !menuTieneRuta('/informes/cierre-gerencial')) {
      extras.push({
        key: 'cierre-gerencial',
        icon: <FundProjectionScreenOutlined />,
        label: <span className="credix-menu-label">Cierre gerencial</span>,
      })
    }
    if (puedeVerMorosos && !menuTieneRuta('/informes/morosos')) {
      extras.push({
        key: 'morosos-empresa',
        icon: <WarningOutlined />,
        label: <span className="credix-menu-label">Morosos</span>,
      })
    }
    return extras.length > 0 ? [...base, ...extras] : base
  }, [navigationMenuData, puedeVerCierreGerencial, puedeVerMorosos, menuTieneRuta])
  const selectedKeys = useMemo(() => {
    const keys = findSelectedMenuKeys(location.pathname, navigationMenuData)
    if (
      location.pathname.startsWith('/informes/cierre-gerencial') &&
      !menuTieneRuta('/informes/cierre-gerencial')
    ) {
      return [...keys, 'cierre-gerencial']
    }
    if (location.pathname.startsWith('/informes/morosos') && !menuTieneRuta('/informes/morosos')) {
      return [...keys, 'morosos-empresa']
    }
    return keys
  }, [location.pathname, navigationMenuData, menuTieneRuta])

  const closeMobileNav = useCallback(() => {
    if (isMobile) {
      setMobileNavOpen(false)
    }
  }, [isMobile])

  const openMobileNav = useCallback(() => {
    if (isMobile) {
      setMobileNavOpen(true)
    }
  }, [isMobile])

  useMobileNavGestures({
    enabled: isMobile,
    open: mobileNavOpen,
    onOpen: openMobileNav,
    onClose: closeMobileNav,
  })

  const navigateMenuItem = (item: (typeof navigationMenuData)[number]) => {
    const spa = menuItemRuta(item)
    if (spa) {
      navigate(spa)
      closeMobileNav()
      return
    }

    navigate(`/modulo/${item.menuId}`, {
      state: {
        titulo: item.denominacion,
        modulo: item.modulo,
        legacyUrl: item.url,
      },
    })
    closeMobileNav()
  }

  const onMenuClick = ({ key }: { key: string }) => {
    if (key === 'dashboard') {
      navigate('/inicio')
      closeMobileNav()
      return
    }
    if (key === 'cierre-gerencial') {
      navigate('/informes/cierre-gerencial')
      closeMobileNav()
      return
    }
    if (key === 'morosos-empresa') {
      navigate('/informes/morosos')
      closeMobileNav()
      return
    }
    if (key.startsWith('parent-') || key.startsWith('mod-')) {
      return
    }

    const menuId = Number(key)
    if (Number.isNaN(menuId)) {
      return
    }

    const item = findMenuItem(navigationMenuData, menuId)
    if (item) {
      navigateMenuItem(item)
    }
  }

  const toggleNav = () => {
    if (isMobile) {
      setMobileNavOpen((o) => !o)
      return
    }
    setDesktopCollapsed((c) => {
      const next = !c
      setMenuBehavior(next ? 'collapsed' : 'expanded')
      return next
    })
  }

  const onQuickAction = useCallback(
    (qa: QuickAction) => {
      const oficinaId = session?.oficinaId
      const usuarioId = session?.usuarioId
      closeMobileNav()

      if (qa.kind === 'navigate') {
        navigate(qa.spaPath ?? '/inicio')
        return
      }

      if (!oficinaId || !usuarioId) {
        message.warning('Sesión incompleta: no se puede generar el reporte.')
        return
      }

      try {
        if (qa.kind === 'pdf-observados') {
          void openCreditoObservadoPdfInTab({ oficinaId: 0, usuarioId })
        } else if (qa.kind === 'pdf-vencidos') {
          void openCobroDiarioPdfInTab({ oficinaId: 0, usuarioId, soloMora: true })
        } else if (qa.kind === 'pdf-inactivos') {
          void openClientesInactivosPdfGestorInTab({ oficinaId, usuarioId })
        }
      } catch {
        message.error('No se pudo abrir el reporte. Permita ventanas emergentes.')
      }
    },
    [closeMobileNav, navigate, session?.oficinaId, session?.usuarioId],
  )

  const navPanel = (
    <NavPanel
      menuExpanded={isMobile || !collapsed}
      menuQuery={menuQuery}
      menuItems={menuItems}
      selectedKeys={selectedKeys}
      openKeys={openKeys}
      setOpenKeys={setOpenKeysUser}
      onMenuClick={onMenuClick}
      onRetryMenu={() => void menuQuery.refetch()}
      quickActionsVisible={quickActionsVisible}
      onQuickAction={onQuickAction}
    />
  )

  return (
    <div className="credix-app" translate="no">
      <a href="#main-content" className="credix-skip-link">
        Saltar al contenido
      </a>
      <header className="credix-header" translate="no">
        <div className="credix-header-start">
          <Button
            type="text"
            className="credix-header-menu-trigger"
            icon={mobileNavOpen && isMobile ? <MenuFoldOutlined /> : <MenuUnfoldOutlined />}
            onClick={toggleNav}
            aria-label={isMobile && mobileNavOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={isMobile ? mobileNavOpen : !collapsed}
            aria-controls={isMobile ? 'credix-mobile-nav' : 'credix-sidebar-nav'}
            data-guide="shell-menu"
          />
          <span className="credix-header-brand">
            <strong>CREDICONFIABLE</strong>
          </span>
          {!isMobile ? (
            <CredixSessionControl
              usuarioNombre={usuarioNombre}
              oficinaNombre={oficinaNombre}
              roles={session?.roles ?? []}
            />
          ) : null}
        </div>
        <div className="credix-header-end" role="navigation" aria-label="Contexto de sede">
          <CredixContextBar oficinaId={session?.oficinaId ?? 0} />
          <div className="credix-header-tools" role="group" aria-label="Herramientas">
            <CredixColorSchemeToggle compact />
            <CredixGuideHelpButton />
            <Button
              type="text"
              icon={<SettingOutlined />}
              aria-label="Apariencia"
              title="Apariencia y navegación"
              aria-current={
                location.pathname.startsWith('/configuracion/apariencia') ? 'page' : undefined
              }
              className={
                location.pathname.startsWith('/configuracion/apariencia')
                  ? 'credix-header-tool credix-header-settings is-active'
                  : 'credix-header-tool credix-header-settings'
              }
              data-guide="shell-apariencia"
              onClick={() => navigate('/configuracion/apariencia')}
            />
            <CredixNotifyBell />
          </div>
          <Button
            type="text"
            className="credix-header-tool credix-header-logout"
            icon={<LogoutOutlined />}
            aria-label="Salir"
            title="Cerrar sesión para cambiar de oficina"
            onClick={() => {
              logout()
              navigate('/login')
            }}
          >
            {screens.md ? 'Salir' : null}
          </Button>
        </div>
      </header>

      <div className="credix-layout">
        {!isMobile && (
          <aside
            className={
              collapsed ? 'credix-sidebar credix-sidebar--collapsed' : 'credix-sidebar'
            }
          >
            <nav id="credix-sidebar-nav" aria-label="Módulos">
              {navPanel}
            </nav>
          </aside>
        )}

        <CredixDrawer
          title={branding.companyName}
          placement="left"
          open={isMobile && mobileNavOpen}
          onClose={closeMobileNav}
          maskClosable
          width={Math.min(300, typeof window !== 'undefined' ? window.innerWidth * 0.88 : 300)}
          className="app-shell-drawer"
          rootClassName="app-shell-drawer-root"
          styles={{ body: { padding: 0 } }}
          destroyOnHidden={false}
        >
          <nav id="credix-mobile-nav" aria-label="Módulos">
            {navPanel}
          </nav>
        </CredixDrawer>

        <div className="credix-main">
          <main id="main-content" className="credix-content app-shell-content" tabIndex={-1}>
            <Suspense fallback={<RouteFallback />}>
              {routeGatePending ? (
                <RouteFallback />
              ) : hasCurrentRouteAccess ? (
                <Outlet />
              ) : (
                <CredixPage
                  title="Sin permiso"
                  subtitle="Esta ruta no está habilitada en el menú asignado a su rol/oficina."
                >
                  <Result
                    status="403"
                    title={null}
                    subTitle={null}
                    extra={
                      <Button type="primary" onClick={() => navigate('/inicio')}>
                        Ir al inicio
                      </Button>
                    }
                  />
                </CredixPage>
              )}
            </Suspense>
            <CredixGuideHost />
          </main>
        </div>
      </div>
    </div>
  )
}

function NavPanel({
  menuExpanded,
  menuQuery,
  menuItems,
  selectedKeys,
  openKeys,
  setOpenKeys,
  onMenuClick,
  onRetryMenu,
  quickActionsVisible,
  onQuickAction,
}: {
  menuExpanded: boolean
  menuQuery: { isLoading: boolean; isError: boolean }
  menuItems: ReturnType<typeof buildAntMenuItems>
  selectedKeys: string[]
  openKeys: string[]
  setOpenKeys: (keys: string[]) => void
  onMenuClick: (info: { key: string }) => void
  onRetryMenu: () => void
  quickActionsVisible: typeof quickActions
  onQuickAction: (qa: QuickAction) => void
}) {
  const menuScrollRef = useRef<HTMLDivElement>(null)
  const menuScrollTopRef = useRef(0)
  const [quickOpen, setQuickOpen] = useState(readQuickAccessOpen)
  const { resolved: colorScheme } = useCredixColorScheme()

  const rememberMenuScroll = () => {
    const root = menuScrollRef.current
    if (root) {
      menuScrollTopRef.current = root.scrollTop
    }
  }

  // Al cambiar de módulo Ant re-renderiza el menú y el scroll del sider vuelve a 0.
  useLayoutEffect(() => {
    const root = menuScrollRef.current
    if (!root) {
      return
    }
    root.scrollTop = menuScrollTopRef.current
  }, [selectedKeys])

  const onOpenChange = (keys: string[]) => {
    const opened = keys.find((key) => !openKeys.includes(key))
    rememberMenuScroll()
    setOpenKeys(keys)
    if (!opened) {
      return
    }
    window.requestAnimationFrame(() => {
      const root = menuScrollRef.current
      if (!root) {
        return
      }
      const row =
        root.querySelector<HTMLElement>(`.ant-menu-submenu-open > .ant-menu-submenu-title`) ??
        root.querySelector<HTMLElement>('.ant-menu-submenu-open')
      row?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      window.requestAnimationFrame(rememberMenuScroll)
    })
  }

  const toggleQuickAccess = () => {
    setQuickOpen((prev) => {
      const next = !prev
      try {
        localStorage.setItem(QUICK_ACCESS_STORAGE_KEY, next ? '1' : '0')
      } catch {
        /* ignore quota / private mode */
      }
      return next
    })
  }

  return (
    <div className="app-shell-sider-inner" translate="no">
      <div className="app-shell-sider-brand">
        {menuExpanded ? (
          <BrandLogo compact showTagline={false} />
        ) : (
          <Text strong style={{ display: 'block', textAlign: 'center', fontSize: 11 }}>
            {branding.appShortName}
          </Text>
        )}
      </div>

      <div
        className="app-shell-sider-menu"
        ref={menuScrollRef}
        onScroll={rememberMenuScroll}
      >
        {menuQuery.isLoading ? (
          <div style={{ padding: 24, textAlign: 'center' }}>
            <Spin />
          </div>
        ) : menuQuery.isError ? (
          <div style={{ padding: 16 }}>
            <Text type="danger" style={{ display: 'block', marginBottom: 8 }}>
              No se pudo cargar el menú.
            </Text>
            <Button size="small" onClick={onRetryMenu}>
              Reintentar
            </Button>
          </div>
        ) : (
          <Menu
            className="credix-menu"
            theme={colorScheme === 'dark' ? 'dark' : 'light'}
            mode="inline"
            inlineCollapsed={!menuExpanded}
            items={menuItems}
            selectedKeys={selectedKeys}
            /* Expandido: acordeón controlado. Colapsado: flyout lateral (sin openKeys). */
            {...(menuExpanded
              ? {
                  openKeys,
                  onOpenChange,
                }
              : {
                  triggerSubMenuAction: 'click' as const,
                })}
            onClick={(info) => {
              rememberMenuScroll()
              onMenuClick(info)
            }}
            classNames={{ popup: { root: 'credix-menu-collapsed-popup' } }}
            getPopupContainer={() => document.body}
            style={{ borderInlineEnd: 0 }}
          />
        )}
      </div>

      {menuExpanded && quickActionsVisible.length > 0 ? (
        <div
          className={[
            'app-shell-sider-quick',
            quickOpen ? 'is-open' : 'is-collapsed',
          ].join(' ')}
        >
          <button
            type="button"
            className="app-shell-sider-quick-toggle"
            onClick={toggleQuickAccess}
            aria-expanded={quickOpen}
            aria-controls="app-shell-quick-actions"
          >
            <span className="app-shell-sider-quick-toggle__label">
              Accesos rápidos
            </span>
            <span
              className="app-shell-sider-quick-toggle__chevron"
              aria-hidden
              title={quickOpen ? 'Ocultar' : 'Mostrar'}
            >
              <DoubleRightOutlined />
            </span>
          </button>

          <div
            id="app-shell-quick-actions"
            className="app-shell-sider-quick-panel"
            aria-hidden={!quickOpen}
          >
            <div className="app-shell-sider-quick-panel__inner">
              <nav
                className="credix-quick-actions app-shell-quick-actions"
                aria-label="Accesos rápidos"
              >
                {quickActionsVisible.map((qa) => (
                  <button
                    key={qa.label}
                    type="button"
                    className="app-shell-quick-action"
                    tabIndex={quickOpen ? 0 : -1}
                    onClick={() => onQuickAction(qa)}
                  >
                    <span className="app-shell-quick-action__icon" aria-hidden>
                      {quickActionIcon(qa.icon)}
                    </span>
                    <span className="app-shell-quick-action__label">{qa.label}</span>
                  </button>
                ))}
              </nav>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
