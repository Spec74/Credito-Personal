import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { HomeOutlined } from '@ant-design/icons'
import { Button, Typography } from 'antd'
import { CredixAlertNote, CredixHubGrid, CredixPage } from '../components/credix'
import { moduleHubSuggestions } from '../config/moduleHubSuggestions'
import { formatMenuLabel } from '../utils/formatMenuLabel'

const { Text } = Typography

interface LocationState {
  titulo?: string | null
  modulo?: string | null
  legacyUrl?: string | null
}

export function ModulePlaceholderPage() {
  const navigate = useNavigate()
  const { menuId } = useParams()
  const location = useLocation()
  const state = (location.state as LocationState | null) ?? {}
  const titulo = formatMenuLabel(state.titulo) || `Módulo ${menuId}`
  const suggestions = moduleHubSuggestions(state.modulo)

  return (
    <CredixPage
      title={titulo}
      breadcrumb={[
        { title: <Link to="/inicio">Inicio</Link> },
        { title: titulo },
      ]}
      actions={
        <Button icon={<HomeOutlined />} onClick={() => navigate('/inicio')}>
          Inicio
        </Button>
      }
    >
      <CredixAlertNote>
        Este ítem del menú (<Text code>#{menuId}</Text>) aún no tiene pantalla dedicada.
        Use los accesos sugeridos o el menú lateral.
      </CredixAlertNote>
      {suggestions.length > 0 ? (
        <div style={{ marginTop: 16 }}>
          <CredixHubGrid sections={[{ title: 'Accesos relacionados', links: suggestions }]} />
        </div>
      ) : null}
    </CredixPage>
  )
}
