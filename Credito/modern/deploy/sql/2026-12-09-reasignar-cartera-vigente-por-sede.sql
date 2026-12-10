-- ============================================================================
-- Reasignación de cartera vigente (DES, CRE, REP) a la sede de su gestor
-- ============================================================================
-- Criterio contable/operativo:
--   - Solo se trasladan créditos vigentes/en curso (Estado IN ('DES','CRE','REP')).
--   - Los créditos cerrados (PAG, ANU) permanecen en Oficina Principal (histórico
--     contable coherente con las bóvedas y cajas cerradas antes de la apertura
--     de sucursales).
--   - Idempotente: puede re-ejecutarse sin duplicar ni alterar datos cerrados.
-- ============================================================================

SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;

BEGIN TRAN;

UPDATE c
SET c.OficinaId = destino.OficinaId
FROM CREDITO.Credito c
CROSS APPLY (
    SELECT TOP (1) uo.OficinaId
    FROM MAESTRO.UsuarioOficina uo
    WHERE uo.UsuarioId = c.UsuarioRegId
      AND uo.Estado = 1
      AND uo.OficinaId <> 1
    ORDER BY uo.OficinaId
) destino
WHERE c.Estado IN ('DES', 'CRE', 'REP')
  AND ISNULL(c.OficinaId, 0) <> destino.OficinaId;

PRINT CONCAT('Creditos vigentes reasignados: ', @@ROWCOUNT);

COMMIT TRAN;

-- Resumen de verificación post-ejecución
SELECT
    c.OficinaId,
    o.Denominacion AS Oficina,
    SUM(CASE WHEN c.Estado = 'DES' THEN 1 ELSE 0 END) AS Desembolsados,
    SUM(CASE WHEN c.Estado IN ('CRE', 'REP') THEN 1 ELSE 0 END) AS OtrosActivos,
    SUM(CASE WHEN c.Estado IN ('PAG', 'ANU') THEN 1 ELSE 0 END) AS HistoricoCerrado,
    COUNT(*) AS Total
FROM CREDITO.Credito c
LEFT JOIN MAESTRO.Oficina o ON o.OficinaId = c.OficinaId
GROUP BY c.OficinaId, o.Denominacion
ORDER BY c.OficinaId;
