import { useQuery } from '@tanstack/react-query'
import { fetchUsuariosReporteGestores } from '../api/usuariosAdmin'
import { gestoresSedeCatalogoQueryKey } from './gestoresSedeCatalogoKeys'

export { gestoresSedeCatalogoQueryKey } from './gestoresSedeCatalogoKeys'

/**
 * Invariante CrediX (SSD-07 / reformulación reportes):
 * filtros de analista/gestor = catálogo de sede `GET /usuarios/reporte-gestores`,
 * nunca opciones derivadas solo de filas del listado operativo.
 *
 * Misma queryKey que `GestorSelect` (`legacy`) → un solo cache compartido.
 *
 * @param oficinaId sede a listar; omitir/`undefined` = alcance de sesión (JWT).
 * @param enabled desactivar si aún no hay permiso/sesión.
 */
export function useGestoresSedeCatalogo(
  oficinaId?: number | null,
  enabled = true,
) {
  const sede =
    oficinaId != null && oficinaId >= 1 ? oficinaId : undefined

  return useQuery({
    queryKey: gestoresSedeCatalogoQueryKey(sede),
    queryFn: () => fetchUsuariosReporteGestores(sede),
    enabled,
    staleTime: 60_000,
  })
}
