/*
  Menú SQL: Morosos y Cierre gerencial bajo el padre REPORTES/INFORMES.
  Solo RolMenu de ADMINISTRADOR / ADMIN.
  La SPA resuelve Url a /informes/morosos y /informes/cierre-gerencial.
  Idempotente. Tras aplicar, reiniciar sesión (menú se cachea ~5 min).
*/

SET NOCOUNT ON;
SET XACT_ABORT ON;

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
    RAISERROR(
        N'No se encontró el menú padre REPORTES/INFORMES. Cree el padre o ajuste el script.',
        16,
        1
    );
    RETURN;
END;

DECLARE @MenuMorosos int;
DECLARE @MenuCierre int;

SELECT @MenuMorosos = MenuId
FROM MAESTRO.Menu
WHERE Url IN (N'MorosidadEmpresa', N'/informes/morosos')
   OR Denominacion IN (N'MOROSOS', N'Morosos', N'Morosidad empresarial');

IF @MenuMorosos IS NULL
BEGIN
    INSERT INTO MAESTRO.Menu (
        Denominacion, Modulo, Url, Icono, IndPadre, Orden, Referencia
    )
    VALUES (
        N'MOROSOS',
        N'REPORTES',
        N'MorosidadEmpresa',
        NULL,
        0,
        98.1,
        @RefReportes
    );
    SET @MenuMorosos = SCOPE_IDENTITY();
END
ELSE
BEGIN
    UPDATE MAESTRO.Menu
    SET
        Denominacion = N'MOROSOS',
        Modulo = N'REPORTES',
        Url = N'MorosidadEmpresa',
        IndPadre = 0,
        Referencia = @RefReportes,
        Orden = ISNULL(Orden, 98.1)
    WHERE MenuId = @MenuMorosos;
END;

SELECT @MenuCierre = MenuId
FROM MAESTRO.Menu
WHERE Url IN (N'CierreGerencial', N'/informes/cierre-gerencial')
   OR Denominacion IN (N'CIERRE GERENCIAL', N'Cierre gerencial');

IF @MenuCierre IS NULL
BEGIN
    INSERT INTO MAESTRO.Menu (
        Denominacion, Modulo, Url, Icono, IndPadre, Orden, Referencia
    )
    VALUES (
        N'CIERRE GERENCIAL',
        N'REPORTES',
        N'CierreGerencial',
        NULL,
        0,
        98.2,
        @RefReportes
    );
    SET @MenuCierre = SCOPE_IDENTITY();
END
ELSE
BEGIN
    UPDATE MAESTRO.Menu
    SET
        Denominacion = N'CIERRE GERENCIAL',
        Modulo = N'REPORTES',
        Url = N'CierreGerencial',
        IndPadre = 0,
        Referencia = @RefReportes,
        Orden = ISNULL(Orden, 98.2)
    WHERE MenuId = @MenuCierre;
END;

;WITH RolesAdmin AS (
    SELECT RolId
    FROM MAESTRO.Rol
    WHERE UPPER(REPLACE(LTRIM(RTRIM(Denominacion)), N' ', N'')) IN (
        N'ADMINISTRADOR',
        N'ADMIN'
    )
)
INSERT INTO MAESTRO.RolMenu (RolId, MenuId)
SELECT r.RolId, m.MenuId
FROM RolesAdmin AS r
CROSS JOIN (
    SELECT @MenuMorosos AS MenuId
    UNION ALL
    SELECT @MenuCierre
) AS m
WHERE NOT EXISTS (
    SELECT 1
    FROM MAESTRO.RolMenu AS rm
    WHERE rm.RolId = r.RolId
      AND rm.MenuId = m.MenuId
);

PRINT CONCAT(
    N'Menu Morosos Id=',
    @MenuMorosos,
    N'; Cierre gerencial Id=',
    @MenuCierre,
    N'; padre Orden=',
    @RefReportes
);
GO
