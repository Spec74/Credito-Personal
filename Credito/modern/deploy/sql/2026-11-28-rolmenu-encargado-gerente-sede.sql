-- Plantilla de menús: ENCARGADO = encargado/gerente de oficina (todos los módulos de sede).
-- Copia los menús hoja de ADMINISTRADOR excluyendo catálogo de Roles y pantallas solo-red.
-- Idempotente (MERGE: inserta faltantes; no borra asignaciones extra).
-- Alcance de datos sigue siendo la oficina del JWT (UsuarioAdminScope / OficinaId).

SET NOCOUNT ON;
GO

/* 1) Asegurar rol ENCARGADO activo */
IF NOT EXISTS (
    SELECT 1 FROM MAESTRO.Rol
    WHERE REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') = N'ENCARGADO'
)
BEGIN
    INSERT INTO MAESTRO.Rol (Denominacion, Estado)
    VALUES (N'ENCARGADO', CAST(1 AS bit));
END
ELSE
BEGIN
    UPDATE MAESTRO.Rol
    SET Estado = CAST(1 AS bit)
    WHERE REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') = N'ENCARGADO';
END
GO

DECLARE @EncargadoId INT = (
    SELECT TOP (1) RolId
    FROM MAESTRO.Rol
    WHERE REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') = N'ENCARGADO'
    ORDER BY RolId
);

DECLARE @AdminId INT = (
    SELECT TOP (1) RolId
    FROM MAESTRO.Rol
    WHERE REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') IN (N'ADMINISTRADOR', N'ADMIN')
    ORDER BY CASE WHEN REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') = N'ADMINISTRADOR' THEN 0 ELSE 1 END, RolId
);

IF @EncargadoId IS NULL
BEGIN
    RAISERROR(N'No se encontró rol ENCARGADO.', 16, 1);
    RETURN;
END

IF @AdminId IS NULL
BEGIN
    RAISERROR(N'No se encontró rol ADMINISTRADOR/ADMIN para clonar menús.', 16, 1);
    RETURN;
END

/* 2) Insertar menús de sede faltantes (excluye Roles / alta red / cierre gerencial empresa) */
INSERT INTO MAESTRO.RolMenu (RolId, MenuId)
SELECT @EncargadoId, m.MenuId
FROM MAESTRO.Menu AS m
INNER JOIN MAESTRO.RolMenu AS rm
    ON rm.MenuId = m.MenuId AND rm.RolId = @AdminId
WHERE ISNULL(m.IndPadre, CAST(0 AS bit)) = CAST(0 AS bit)
  AND NOT EXISTS (
      SELECT 1
      FROM MAESTRO.RolMenu AS x
      WHERE x.RolId = @EncargadoId AND x.MenuId = m.MenuId
  )
  AND NOT (
      UPPER(ISNULL(m.Url, N'')) LIKE N'%/ADMIN/ROLES%'
      OR UPPER(ISNULL(m.Url, N'')) LIKE N'%/ROL%'
      OR UPPER(ISNULL(m.Denominacion, N'')) IN (N'ROLES', N'ROL')
      OR UPPER(ISNULL(m.Denominacion, N'')) LIKE N'%ROLES%'
      OR UPPER(ISNULL(m.Url, N'')) LIKE N'%NUEVASUCURSAL%'
      OR UPPER(ISNULL(m.Url, N'')) LIKE N'%NUEVA-SUCURSAL%'
      OR UPPER(ISNULL(m.Denominacion, N'')) LIKE N'%NUEVA SUCURSAL%'
      OR UPPER(ISNULL(m.Denominacion, N'')) LIKE N'%NUEVA OFICINA%'
      OR UPPER(ISNULL(m.Url, N'')) LIKE N'%CIERREGERENCIAL%'
      OR UPPER(ISNULL(m.Url, N'')) LIKE N'%CIERRE-GERENCIAL%'
      OR UPPER(ISNULL(m.Denominacion, N'')) LIKE N'%CIERRE GERENCIAL%'
      OR UPPER(ISNULL(m.Denominacion, N'')) LIKE N'%FONDEAR%'
  );

DECLARE @Asignados INT = (
    SELECT COUNT(*)
    FROM MAESTRO.RolMenu
    WHERE RolId = @EncargadoId
);

SELECT
    @EncargadoId AS EncargadoRolId,
    @AdminId AS AdminFuenteRolId,
    @Asignados AS MenusAsignadosEncargado;
GO
