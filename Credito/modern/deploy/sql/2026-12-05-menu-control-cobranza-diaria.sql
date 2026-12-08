/*
  Menú: Control cobranza diaria (Cobranzas → Control diario).
  Roles: ADMINISTRADOR / ADMIN + ENCARGADO.
  SPA: /cobranzas/control-diario (MenuSpaPathResolver).
  Idempotente. Tras aplicar, cerrar sesión o esperar refresh de menú (~5 min).
*/

SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @RefReportes decimal(3, 1);

SELECT TOP (1)
    @RefReportes = Orden
FROM MAESTRO.Menu
WHERE IndPadre = 1
  AND (
      Denominacion IN (N'REPORTES', N'Reportes', N'INFORMES', N'Informes', N'COBRANZAS', N'Cobranzas')
      OR UPPER(LTRIM(RTRIM(ISNULL(Modulo, N'')))) IN (N'REPORTES', N'REPORTE', N'INFORMES', N'COBRANZAS')
  )
ORDER BY Orden;

IF @RefReportes IS NULL
BEGIN
    RAISERROR(
        N'No se encontró menú padre REPORTES/INFORMES/COBRANZAS. Ajuste el script.',
        16,
        1
    );
    RETURN;
END;

DECLARE @MenuId int;

SELECT @MenuId = MenuId
FROM MAESTRO.Menu
WHERE Url IN (
        N'ControlCobranzaDiaria',
        N'ControlCobranza',
        N'/cobranzas/control-diario'
    )
   OR Denominacion IN (
        N'CONTROL COBRANZA DIARIA',
        N'CONTROL COBRANZA',
        N'Control cobranza diaria',
        N'Control Cobranza',
        N'CONTROL DIARIO'
    );

IF @MenuId IS NULL
BEGIN
    INSERT INTO MAESTRO.Menu (
        Denominacion, Modulo, Url, Icono, IndPadre, Orden, Referencia
    )
    VALUES (
        N'CONTROL COBRANZA',
        N'REPORTES',
        N'ControlCobranzaDiaria',
        NULL,
        0,
        98.3,
        @RefReportes
    );
    SET @MenuId = SCOPE_IDENTITY();
END
ELSE
BEGIN
    UPDATE MAESTRO.Menu
    SET
        Denominacion = N'CONTROL COBRANZA',
        Modulo = N'REPORTES',
        Url = N'ControlCobranzaDiaria',
        IndPadre = 0,
        Referencia = @RefReportes,
        Orden = ISNULL(Orden, 98.3)
    WHERE MenuId = @MenuId;
END;

;WITH RolesOk AS (
    SELECT RolId
    FROM MAESTRO.Rol
    WHERE UPPER(REPLACE(LTRIM(RTRIM(Denominacion)), N' ', N'')) IN (
        N'ADMINISTRADOR',
        N'ADMIN',
        N'ENCARGADO'
    )
)
INSERT INTO MAESTRO.RolMenu (RolId, MenuId)
SELECT r.RolId, @MenuId
FROM RolesOk AS r
WHERE NOT EXISTS (
    SELECT 1
    FROM MAESTRO.RolMenu AS rm
    WHERE rm.RolId = r.RolId
      AND rm.MenuId = @MenuId
);

SELECT
    @MenuId AS MenuId,
    COUNT(*) AS RolesAsignados
FROM MAESTRO.RolMenu
WHERE MenuId = @MenuId;
