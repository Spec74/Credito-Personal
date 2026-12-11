-- ============================================================================
-- Corrección: ítem CONTABILIDAD no aparecía en el menú lateral (REPORTES).
-- ============================================================================
-- Causa: el script 2026-12-10-menu-contabilidad.sql guardó en Referencia el
-- MenuId del padre (p. ej. 8) en lugar de su Orden (30.0). MAESTRO.usp_MenuLst
-- y menuTree.tsx enlazan hijo -> padre por Referencia = Orden del padre, así que
-- el hijo quedaba huérfano aunque el rol ADMINISTRADOR tuviera RolMenu.
--
-- Efecto: solo actualiza Referencia del ítem CONTABILIDAD. No toca RolMenu ni
-- otros menús. 100% idempotente (re-ejecutable sin efectos adicionales).
-- Ejecutar en Azure SQL (y en local) después de 2026-12-10-menu-contabilidad.sql.
-- ============================================================================

SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;

DECLARE @OrdenReportes decimal(3, 1);
DECLARE @MenuContabilidadId int;

SELECT TOP (1) @OrdenReportes = Orden
FROM MAESTRO.Menu
WHERE IndPadre = 1
  AND (
      Denominacion IN (N'REPORTES', N'Reportes', N'INFORMES', N'Informes')
      OR UPPER(LTRIM(RTRIM(ISNULL(Modulo, N'')))) IN (N'REPORTES', N'REPORTE', N'INFORMES')
  )
ORDER BY Orden;

SELECT TOP (1) @MenuContabilidadId = MenuId
FROM MAESTRO.Menu
WHERE Url IN (N'Contabilidad', N'/contabilidad')
   OR UPPER(LTRIM(RTRIM(Denominacion))) = N'CONTABILIDAD'
ORDER BY MenuId;

IF @OrdenReportes IS NULL
BEGIN
    RAISERROR(N'No se encontró el padre REPORTES (IndPadre = 1). No se modificó nada.', 16, 1);
    RETURN;
END;

IF @MenuContabilidadId IS NULL
BEGIN
    RAISERROR(N'No existe el ítem CONTABILIDAD. Ejecute primero 2026-12-10-menu-contabilidad.sql.', 16, 1);
    RETURN;
END;

UPDATE MAESTRO.Menu
SET Referencia = @OrdenReportes,
    IndPadre = 0
WHERE MenuId = @MenuContabilidadId
  AND (Referencia IS NULL OR Referencia <> @OrdenReportes OR IndPadre <> 0);

PRINT CONCAT(N'CONTABILIDAD (MenuId ', @MenuContabilidadId, N') enlazado a REPORTES con Referencia = ', @OrdenReportes, N'.');
GO
