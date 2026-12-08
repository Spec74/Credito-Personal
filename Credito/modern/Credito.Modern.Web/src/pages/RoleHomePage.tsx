import { Link } from 'react-router-dom'
import {
  AppstoreOutlined,
  CalendarOutlined,
  NotificationOutlined,
} from '@ant-design/icons'
import { CredixPage } from '../components/credix'
import { buildRoleHomeActions } from '../utils/roleHomeActions'
import { hubLinkIcon } from '../utils/hubLinkIcons'
import { RoleHomeKpis } from './RoleHomeKpis'

export function RoleHomeStrip({ roles }: { roles: string[] }) {
  const actions = buildRoleHomeActions(roles)
  return (
    <nav className="credix-role-home-strip" aria-label="Hoy">
      {actions.map((a) => (
        <Link key={a.to} to={a.to} className={a.primary ? 'is-primary' : undefined}>
          <span className="credix-role-home-strip__icon" aria-hidden>
            {hubLinkIcon(a.to, a.label)}
          </span>
          {a.label}
        </Link>
      ))}
      <Link to="/comunicados">
        <span className="credix-role-home-strip__icon" aria-hidden>
          <NotificationOutlined />
        </span>
        Avisos
      </Link>
      <Link to="/agenda">
        <span className="credix-role-home-strip__icon" aria-hidden>
          <CalendarOutlined />
        </span>
        Agenda
      </Link>
      <Link to="/inicio?vista=modulos">
        <span className="credix-role-home-strip__icon" aria-hidden>
          <AppstoreOutlined />
        </span>
        Todas las pantallas
      </Link>
    </nav>
  )
}

export function RoleHomePage({ roles }: { roles: string[] }) {
  const actions = buildRoleHomeActions(roles)
  return (
    <CredixPage
      title="Hoy"
      actions={
        <Link to="/inicio?vista=modulos">
          <AppstoreOutlined /> Todas las pantallas
        </Link>
      }
    >
      <RoleHomeKpis />
      <nav
        className="credix-role-home"
        aria-label="Acciones de hoy"
        data-guide="inicio-tablero"
      >
        {actions.map((a) => (
          <Link
            key={a.to}
            to={a.to}
            className={['credix-role-home__action', a.primary ? 'is-primary' : '']
              .filter(Boolean)
              .join(' ')}
          >
            <span className="credix-role-home__action-icon" aria-hidden>
              {hubLinkIcon(a.to, a.label)}
            </span>
            {a.label}
          </Link>
        ))}
        <Link to="/comunicados" className="credix-role-home__action">
          <span className="credix-role-home__action-icon" aria-hidden>
            <NotificationOutlined />
          </span>
          Avisos
        </Link>
        <Link to="/agenda" className="credix-role-home__action">
          <span className="credix-role-home__action-icon" aria-hidden>
            <CalendarOutlined />
          </span>
          Agenda
        </Link>
      </nav>
    </CredixPage>
  )
}
