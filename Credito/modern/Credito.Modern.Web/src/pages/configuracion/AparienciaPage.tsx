import { Link } from 'react-router-dom'
import { Button, Typography } from 'antd'
import { CheckOutlined, ReloadOutlined } from '@ant-design/icons'
import { CredixPage, CredixPanel } from '../../components/credix'
import { useCredixColorScheme } from '../../theme/CredixColorSchemeProvider'
import { useCredixAppearance } from '../../theme/CredixAppearanceProvider'
import type { CredixColorSchemePreference } from '../../theme/credixColorScheme'
import type {
  CredixContentWidth,
  CredixDensityPreference,
  CredixMenuBehavior,
  CredixStartupView,
} from '../../theme/credixAppearance'
import { CredixGuideChecklist } from '../../guides/CredixGuideChecklist'
import '../../styles/credix-apariencia.css'

const { Text } = Typography

type ChoiceCardProps<T extends string> = {
  value: T
  selected: boolean
  label: string
  description?: string
  onSelect: (value: T) => void
  preview: 'menu-collapsed' | 'menu-expanded' | 'theme-auto' | 'theme-light' | 'theme-dark' | 'start-home' | 'start-last' | 'density-auto' | 'density-compact' | 'density-comfy' | 'width-standard' | 'width-wide'
}

function ChoiceCard<T extends string>({
  value,
  selected,
  label,
  description,
  onSelect,
  preview,
}: ChoiceCardProps<T>) {
  return (
    <button
      type="button"
      className={`credix-apariencia-card${selected ? ' is-selected' : ''}`}
      aria-pressed={selected}
      onClick={() => onSelect(value)}
    >
      <span className={`credix-apariencia-preview credix-apariencia-preview--${preview}`} aria-hidden>
        <span className="credix-apariencia-preview-chrome" />
        <span className="credix-apariencia-preview-rail" />
        <span className="credix-apariencia-preview-body" />
      </span>
      <span className="credix-apariencia-card-meta">
        <span className="credix-apariencia-card-label">
          {selected ? <CheckOutlined className="credix-apariencia-check" /> : null}
          {label}
        </span>
        {description ? <span className="credix-apariencia-card-desc">{description}</span> : null}
      </span>
    </button>
  )
}

export function AparienciaPage() {
  const { preference, setPreference } = useCredixColorScheme()
  const {
    prefs,
    densityResolved,
    setMenuBehavior,
    setDensityPreference,
    setStartupView,
    setContentWidth,
    resetPrefs,
  } = useCredixAppearance()

  const restablecerTodo = () => {
    resetPrefs()
    setPreference('system')
  }

  return (
    <CredixPage
      className="credix-apariencia-page"
      title="Apariencia"
      subtitle="Preferencias del estándar CrediX en este navegador. Los valores por defecto son los corporativos."
      breadcrumb={[
        { title: <Link to="/inicio">Inicio</Link> },
        { title: 'Configuración' },
        { title: 'Apariencia' },
      ]}
      actions={
        <Button icon={<ReloadOutlined />} onClick={restablecerTodo}>
          Restablecer estándar
        </Button>
      }
    >
      <div className="credix-apariencia-stack">
        <CredixPanel title="Comportamiento del menú">
          <div className="credix-apariencia-grid" role="radiogroup" aria-label="Comportamiento del menú">
            <ChoiceCard
              value="collapsed"
              selected={prefs.menuBehavior === 'collapsed'}
              label="Contraído"
              description="Más espacio para el contenido"
              preview="menu-collapsed"
              onSelect={(v: CredixMenuBehavior) => setMenuBehavior(v)}
            />
            <ChoiceCard
              value="expanded"
              selected={prefs.menuBehavior === 'expanded'}
              label="Expandido"
              description="Nombres de módulo visibles"
              preview="menu-expanded"
              onSelect={(v: CredixMenuBehavior) => setMenuBehavior(v)}
            />
          </div>
        </CredixPanel>

        <CredixPanel title="Tema">
          <div className="credix-apariencia-grid" role="radiogroup" aria-label="Tema">
            <ChoiceCard
              value="system"
              selected={preference === 'system'}
              label="Automático"
              description="Según el dispositivo"
              preview="theme-auto"
              onSelect={(v: CredixColorSchemePreference) => setPreference(v)}
            />
            <ChoiceCard
              value="light"
              selected={preference === 'light'}
              label="Claro"
              preview="theme-light"
              onSelect={(v: CredixColorSchemePreference) => setPreference(v)}
            />
            <ChoiceCard
              value="dark"
              selected={preference === 'dark'}
              label="Oscuro"
              preview="theme-dark"
              onSelect={(v: CredixColorSchemePreference) => setPreference(v)}
            />
          </div>
        </CredixPanel>

        <CredixPanel title="Densidad">
          <Text type="secondary" className="credix-apariencia-hint">
            Vista actual: <strong>{densityResolved}</strong>
            {prefs.density === 'auto' ? ' (automática)' : ''}.
          </Text>
          <div className="credix-apariencia-grid" role="radiogroup" aria-label="Densidad">
            <ChoiceCard
              value="auto"
              selected={prefs.density === 'auto'}
              label="Automática"
              description="Compacta en PC, holgada en móvil"
              preview="density-auto"
              onSelect={(v: CredixDensityPreference) => setDensityPreference(v)}
            />
            <ChoiceCard
              value="compact"
              selected={prefs.density === 'compact'}
              label="Compacta"
              description="Más filas en pantalla"
              preview="density-compact"
              onSelect={(v: CredixDensityPreference) => setDensityPreference(v)}
            />
            <ChoiceCard
              value="comfortable"
              selected={prefs.density === 'comfortable'}
              label="Cómoda"
              description="Más espacio al tocar"
              preview="density-comfy"
              onSelect={(v: CredixDensityPreference) => setDensityPreference(v)}
            />
          </div>
        </CredixPanel>

        <CredixPanel title="Vista de inicio">
          <Text type="secondary" className="credix-apariencia-hint">
            Qué abre CrediX al entrar (después del login).
          </Text>
          <div className="credix-apariencia-grid" role="radiogroup" aria-label="Vista de inicio">
            <ChoiceCard
              value="inicio"
              selected={prefs.startupView === 'inicio'}
              label="Dashboard"
              description="Siempre /inicio"
              preview="start-home"
              onSelect={(v: CredixStartupView) => setStartupView(v)}
            />
            <ChoiceCard
              value="last"
              selected={prefs.startupView === 'last'}
              label="Última visita"
              description="Retoma el módulo reciente"
              preview="start-last"
              onSelect={(v: CredixStartupView) => setStartupView(v)}
            />
          </div>
        </CredixPanel>

        <CredixPanel title="Organización del contenido">
          <Text type="secondary" className="credix-apariencia-hint">
            Ancho horizontal del área de trabajo. Estándar = columna corporativa adaptable
            (hasta 1440px, con aire lateral). Amplio = sin tope en monitores grandes.
          </Text>
          <div className="credix-apariencia-grid" role="radiogroup" aria-label="Ancho de contenido">
            <ChoiceCard
              value="standard"
              selected={prefs.contentWidth === 'standard'}
              label="Estándar"
              description="Recomendado · adaptable PC/móvil"
              preview="width-standard"
              onSelect={(v: CredixContentWidth) => setContentWidth(v)}
            />
            <ChoiceCard
              value="wide"
              selected={prefs.contentWidth === 'wide'}
              label="Amplio"
              description="Pantalla completa (solo PC anchos)"
              preview="width-wide"
              onSelect={(v: CredixContentWidth) => setContentWidth(v)}
            />
          </div>
        </CredixPanel>

        <CredixPanel title="Aprender CrediX" guideId="shell-help">
          <CredixGuideChecklist />
        </CredixPanel>
      </div>
    </CredixPage>
  )
}
