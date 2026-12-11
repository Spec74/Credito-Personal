-- ============================================================================
-- Menú CONTABILIDAD (Url = Contabilidad -> SPA /contabilidad)
-- ============================================================================
-- Otorga acceso en MAESTRO.RolMenu a ADMINISTRADOR, ADMIN, CONTADOR, AUDITOR y ENCARGADO.
-- 100% idempotente.
-- ============================================================================

SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;

-- Referencia de hijo = Orden del PADRE (MAESTRO.usp_MenuLst y menuTree.tsx enlazan por Orden, no por MenuId).
DECLARE @RefReportes decimal(3, 1);
SELECT TOP (1) @RefReportes = Orden
FROM MAESTRO.Menu
WHERE IndPadre = 1
  AND (
      Denominacion IN (N'REPORTES', N'Reportes', N'INFORMES', N'Informes')
      OR UPPER(LTRIM(RTRIM(ISNULL(Modulo, N'')))) IN (N'REPORTES', N'REPORTE', N'INFORMES')
  )
ORDER BY Orden;

IF @RefReportes IS NOT NULL
BEGIN
    DECLARE @MenuId int;
    SELECT @MenuId = MenuId
    FROM MAESTRO.Menu
    WHERE Url IN (N'Contabilidad', N'/contabilidad')
       OR UPPER(LTRIM(RTRIM(Denominacion))) = N'CONTABILIDAD';

    IF @MenuId IS NULL
    BEGIN
        INSERT INTO MAESTRO.Menu (Denominacion, Modulo, Url, Icono, IndPadre, Orden, Referencia)
        VALUES (N'CONTABILIDAD', N'REPORTES', N'Contabilidad', NULL, 0, 30.8, @RefReportes);
        -- Nota: Orden = 30.8 (hijo de REPORTES, Orden 30.0). Referencia = Orden del padre.
        SET @MenuId = SCOPE_IDENTITY();
    END
    ELSE
    BEGIN
        UPDATE MAESTRO.Menu
        SET Denominacion = N'CONTABILIDAD',
            Modulo = N'REPORTES',
            Url = N'Contabilidad',
            IndPadre = 0,
            Referencia = @RefReportes,
            Orden = ISNULL(Orden, 30.8)
        WHERE MenuId = @MenuId;
    END;

    ;WITH RolesOk AS (
        SELECT RolId
        FROM MAESTRO.Rol
        WHERE Estado = 1
          AND UPPER(REPLACE(LTRIM(RTRIM(Denominacion)), N' ', N'')) IN (
              N'ADMINISTRADOR', N'ADMIN', N'CONTADOR', N'AUDITOR', N'ENCARGADO'
          )
    )
    INSERT INTO MAESTRO.RolMenu (RolId, MenuId)
    SELECT r.RolId, @MenuId
    FROM RolesOk AS r
    WHERE NOT EXISTS (
        SELECT 1 FROM MAESTRO.RolMenu AS rm WHERE rm.RolId = r.RolId AND rm.MenuId = @MenuId
    );
END;

PRINT 'Menú CONTABILIDAD configurado correctamente.';
GO
