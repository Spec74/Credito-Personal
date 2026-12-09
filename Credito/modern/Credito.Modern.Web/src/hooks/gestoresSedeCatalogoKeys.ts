/** Misma queryKey que `GestorSelect` / `useGestoresSedeCatalogo` (cache único). */
export function gestoresSedeCatalogoQueryKey(oficinaId?: number | null) {
  const sede =
    oficinaId != null && oficinaId >= 1 ? oficinaId : ('sesion' as const)
  return ['usuarios-gestores-reporte', 'legacy', sede] as const
}
