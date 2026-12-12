import { Link } from 'react-router-dom'
import { TeamOutlined } from '@ant-design/icons'
import { Button } from 'antd'
import { etiquetaAlcanceClientes } from '../../../utils/clienteCruzado'

type Props = {
  buscando: boolean
  terminoCorto: boolean
  alcance?: string
  alcanceEtiqueta?: string
}

export function ClientesTableEmpty({
  buscando,
  terminoCorto,
  alcance,
  alcanceEtiqueta,
}: Props) {
  const alcanceTxt = etiquetaAlcanceClientes(alcance, alcanceEtiqueta)
  let title = 'Sin clientes en esta vista'
  let desc = `Aquí salen ${alcanceTxt.toLowerCase()}. La búsqueda no abre el catálogo de otra sede ni de otro analista.`

  if (terminoCorto) {
    title = 'Escriba al menos 2 caracteres'
    desc = `Mientras tanto se muestran ${alcanceTxt.toLowerCase()}.`
  } else if (buscando) {
    title = 'Sin coincidencias en su alcance'
    desc = `No hay coincidencias en ${alcanceTxt.toLowerCase()}. Pruebe con apellidos, DNI, código o celular, o registre un cliente nuevo.`
  }

  return (
    <div className="clientes-empty">
      <TeamOutlined className="clientes-empty__icon" aria-hidden />
      <p className="clientes-empty__title">{title}</p>
      <p className="clientes-empty__desc">{desc}</p>
      <Link to="/clientes/nuevo">
        <Button type="primary">Nuevo cliente</Button>
      </Link>
    </div>
  )
}
