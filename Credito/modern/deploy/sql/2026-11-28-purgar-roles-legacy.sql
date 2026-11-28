-- Purga roles legacy / no canónicos del catálogo.
-- Conserva: ADMINISTRADOR, ENCARGADO, ANALISTA, CAJA, APROBADOR,
--           LECTURA, LECTURA_SALDO, REPORTE, REPORTEPARCIAL, ANULACION_MOV, SALDOS CAJA.
-- Borra UsuarioRol + RolMenu + Rol de legacy (CAJA CENTRAL, APROBADOR 1/2, VENDEDOR, etc.).
-- Idempotente.

SET NOCOUNT ON;
GO

DECLARE @Purge TABLE (RolId INT PRIMARY KEY, Denominacion NVARCHAR(255) NOT NULL);

INSERT INTO @Purge (RolId, Denominacion)
SELECT r.RolId, r.Denominacion
FROM MAESTRO.Rol AS r
WHERE REPLACE(UPPER(LTRIM(RTRIM(r.Denominacion))), ' ', '') IN (
    N'CAJACENTRAL',
    N'CAJERO',
    N'APROBADOR1', N'APROBADOR2', N'APROBADOR01', N'APROBADOR02',
    N'APRO1', N'APRO2', N'APRO01', N'APRO02',
    N'ADMIN',
    N'GESTOR',
    N'ALMACEN', N'ALMACÉN',
    N'PROMOTOR',
    N'VENDEDOR',
    N'VENDEDORALMACEN'
)
OR (
    -- Cualquier variante con espacios residuales ya cubierta por REPLACE; nombres exactos legacy UI
    UPPER(LTRIM(RTRIM(r.Denominacion))) IN (
        N'CAJA CENTRAL',
        N'APROBADOR 1', N'APROBADOR 2',
        N'APROBADOR 01', N'APROBADOR 02'
    )
);

-- No tocar canónicos aunque coincidan por error
DELETE p
FROM @Purge AS p
INNER JOIN MAESTRO.Rol AS r ON r.RolId = p.RolId
WHERE REPLACE(UPPER(LTRIM(RTRIM(r.Denominacion))), ' ', '') IN (
    N'ADMINISTRADOR', N'ENCARGADO', N'ANALISTA', N'CAJA', N'APROBADOR',
    N'LECTURA', N'LECTURA_SALDO', N'REPORTE', N'REPORTEPARCIAL',
    N'ANULACION_MOV', N'SALDOSCAJA'
);

DECLARE @UsuarioRol INT = (
    SELECT COUNT(*) FROM MAESTRO.UsuarioRol AS ur
    INNER JOIN @Purge AS p ON p.RolId = ur.RolId
);
DECLARE @RolMenu INT = (
    SELECT COUNT(*) FROM MAESTRO.RolMenu AS rm
    INNER JOIN @Purge AS p ON p.RolId = rm.RolId
);

DELETE ur
FROM MAESTRO.UsuarioRol AS ur
INNER JOIN @Purge AS p ON p.RolId = ur.RolId;

DELETE rm
FROM MAESTRO.RolMenu AS rm
INNER JOIN @Purge AS p ON p.RolId = rm.RolId;

DELETE r
FROM MAESTRO.Rol AS r
INNER JOIN @Purge AS p ON p.RolId = r.RolId;

-- Asegurar APROBADOR activo (por si solo quedaban 1/2)
IF NOT EXISTS (
    SELECT 1 FROM MAESTRO.Rol
    WHERE REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') = N'APROBADOR'
)
BEGIN
    INSERT INTO MAESTRO.Rol (Denominacion, Estado)
    VALUES (N'APROBADOR', CAST(1 AS bit));
END
ELSE
BEGIN
    UPDATE MAESTRO.Rol
    SET Estado = CAST(1 AS bit)
    WHERE REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') = N'APROBADOR';
END

SELECT
    @UsuarioRol AS UsuarioRolEliminados,
    @RolMenu AS RolMenuEliminados,
    (SELECT COUNT(*) FROM @Purge) AS RolesPurgados;

SELECT RolId, Denominacion, Estado
FROM MAESTRO.Rol
ORDER BY Denominacion;
GO
