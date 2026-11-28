-- Consolida rol legacy CAJA CENTRAL → CAJA (cajero único).
-- La caja física «CAJA CENTRAL …» del maestro CREDITO.Caja NO se toca (regla esCajaCentral).
-- Idempotente.

SET NOCOUNT ON;
GO

/* 1) Asegurar rol CAJA activo */
IF NOT EXISTS (
    SELECT 1 FROM MAESTRO.Rol
    WHERE REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') = N'CAJA'
)
BEGIN
    INSERT INTO MAESTRO.Rol (Denominacion, Estado)
    VALUES (N'CAJA', CAST(1 AS bit));
END
ELSE
BEGIN
    UPDATE MAESTRO.Rol
    SET Estado = CAST(1 AS bit)
    WHERE REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') = N'CAJA';
END
GO

DECLARE @CajaId INT = (
    SELECT TOP (1) RolId
    FROM MAESTRO.Rol
    WHERE REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') = N'CAJA'
    ORDER BY RolId
);

DECLARE @Legacy TABLE (RolId INT PRIMARY KEY);
INSERT INTO @Legacy (RolId)
SELECT RolId
FROM MAESTRO.Rol
WHERE REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') IN (
    N'CAJACENTRAL', N'CAJERO'
)
  AND RolId <> ISNULL(@CajaId, -1);

IF @CajaId IS NULL
BEGIN
    RAISERROR(N'No se encontró rol CAJA.', 16, 1);
    RETURN;
END

/* 2) Fusionar RolMenu de legacy → CAJA */
INSERT INTO MAESTRO.RolMenu (RolId, MenuId)
SELECT DISTINCT @CajaId, rm.MenuId
FROM MAESTRO.RolMenu AS rm
INNER JOIN @Legacy AS l ON l.RolId = rm.RolId
WHERE NOT EXISTS (
    SELECT 1
    FROM MAESTRO.RolMenu AS x
    WHERE x.RolId = @CajaId AND x.MenuId = rm.MenuId
);

/* 3) Migrar UsuarioRol → CAJA (sin duplicar por oficina) */
INSERT INTO MAESTRO.UsuarioRol (UsuarioId, OficinaId, RolId)
SELECT DISTINCT ur.UsuarioId, ur.OficinaId, @CajaId
FROM MAESTRO.UsuarioRol AS ur
INNER JOIN @Legacy AS l ON l.RolId = ur.RolId
WHERE NOT EXISTS (
    SELECT 1
    FROM MAESTRO.UsuarioRol AS x
    WHERE x.UsuarioId = ur.UsuarioId
      AND x.OficinaId = ur.OficinaId
      AND x.RolId = @CajaId
);

DELETE ur
FROM MAESTRO.UsuarioRol AS ur
INNER JOIN @Legacy AS l ON l.RolId = ur.RolId;

/* 4) Quitar RolMenu huérfano de legacy e inactivar roles */
DELETE rm
FROM MAESTRO.RolMenu AS rm
INNER JOIN @Legacy AS l ON l.RolId = rm.RolId;

UPDATE r
SET r.Estado = CAST(0 AS bit)
FROM MAESTRO.Rol AS r
INNER JOIN @Legacy AS l ON l.RolId = r.RolId;

SELECT
    @CajaId AS CajaRolId,
    (SELECT COUNT(*) FROM MAESTRO.RolMenu WHERE RolId = @CajaId) AS MenusCaja,
    (SELECT COUNT(*) FROM @Legacy) AS RolesLegacyInactivados;
GO
