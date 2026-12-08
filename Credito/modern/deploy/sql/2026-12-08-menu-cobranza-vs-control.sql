/*
  Diferencia Cobranza vs Control Cobranza (NO son lo mismo):

  - MenuId COBRANZA (Url Reporte/CobranzaPagos)
      → SPA /reportes/cobranza
      → Informe histórico «pagos por gestor» + Excel.
      → NO se elimina.

  - MenuId CONTROL COBRANZA (Url ControlCobranzaDiaria)
      → SPA /cobranzas/control-diario
      → Matriz operativa diaria (semáforo) + alertas/gestiones.
      → Requiere API con MenuSpaPathResolver ≥ 2026-12-08
        (si la API es vieja, el ítem apunta a /reportes/cobranza y «parece» no hacer nada).

  Este script solo aclara etiqueta/orden y asegura Url + RolMenu.
  Tras F5: cerrar sesión (o esperar refresh de menú) y redeploy de la API si aún no está.
*/

SET NOCOUNT ON;

DECLARE @RefReportes decimal(3, 1);

SELECT TOP (1)
    @RefReportes = Orden
FROM MAESTRO.Menu
WHERE IndPadre = 1
  AND (
      Denominacion IN (N'REPORTES', N'Reportes', N'INFORMES', N'Informes')
      OR UPPER(LTRIM(RTRIM(ISNULL(Modulo, N'')))) IN (N'REPORTES', N'REPORTE', N'INFORMES')
  )
ORDER BY Orden;

IF @RefReportes IS NULL
BEGIN
    RAISERROR(N'No se encontró menú padre REPORTES/INFORMES.', 16, 1);
    RETURN;
END;

/* 1) Informe: renombrar para no confundir con el control operativo. */
UPDATE MAESTRO.Menu
SET Denominacion = N'COBRANZA PAGOS',
    Modulo = N'REPORTES',
    Url = N'Reporte/CobranzaPagos',
    IndPadre = 0,
    Referencia = @RefReportes
WHERE Url IN (N'Reporte/CobranzaPagos', N'/reportes/cobranza')
   OR (
        Denominacion IN (N'COBRANZA', N'Cobranza', N'COBRANZA PAGOS')
        AND UPPER(LTRIM(RTRIM(ISNULL(Modulo, N'')))) IN (N'REPORTES', N'REPORTE')
        AND Url NOT LIKE N'%ControlCobranza%'
      );

/* 2) Control operativo diario. */
DECLARE @ControlId int;

SELECT @ControlId = MenuId
FROM MAESTRO.Menu
WHERE Url IN (N'ControlCobranzaDiaria', N'ControlCobranza', N'/cobranzas/control-diario')
   OR Denominacion IN (
        N'CONTROL COBRANZA DIARIA',
        N'CONTROL COBRANZA',
        N'Control cobranza diaria',
        N'Control Cobranza',
        N'CONTROL DIARIO'
    );

IF @ControlId IS NULL
BEGIN
    INSERT INTO MAESTRO.Menu (Denominacion, Modulo, Url, Icono, IndPadre, Orden, Referencia)
    VALUES (N'CONTROL COBRANZA', N'REPORTES', N'ControlCobranzaDiaria', NULL, 0, 30.6, @RefReportes);
    SET @ControlId = SCOPE_IDENTITY();
END
ELSE
BEGIN
    UPDATE MAESTRO.Menu
    SET Denominacion = N'CONTROL COBRANZA',
        Modulo = N'REPORTES',
        Url = N'ControlCobranzaDiaria',
        IndPadre = 0,
        Referencia = @RefReportes,
        Orden = 30.6
    WHERE MenuId = @ControlId;
END;

;WITH RolesOk AS (
    SELECT RolId
    FROM MAESTRO.Rol
    WHERE UPPER(REPLACE(LTRIM(RTRIM(Denominacion)), N' ', N'')) IN (
        N'ADMINISTRADOR', N'ADMIN', N'ENCARGADO'
    )
)
INSERT INTO MAESTRO.RolMenu (RolId, MenuId)
SELECT r.RolId, @ControlId
FROM RolesOk AS r
WHERE NOT EXISTS (
    SELECT 1 FROM MAESTRO.RolMenu AS rm WHERE rm.RolId = r.RolId AND rm.MenuId = @ControlId
);

SELECT
    m.MenuId,
    m.Denominacion,
    m.Url,
    m.Orden,
    m.Referencia,
    CASE
        WHEN m.Url LIKE N'%ControlCobranza%' THEN N'/cobranzas/control-diario (API debe resolver así)'
        WHEN m.Url LIKE N'%CobranzaPagos%' THEN N'/reportes/cobranza'
        ELSE N'?'
    END AS RutaEsperadaSpa
FROM MAESTRO.Menu AS m
WHERE m.MenuId = @ControlId
   OR m.Url IN (N'Reporte/CobranzaPagos', N'ControlCobranzaDiaria')
ORDER BY m.Orden, m.MenuId;
GO
