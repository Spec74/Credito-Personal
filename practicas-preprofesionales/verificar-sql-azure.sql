-- Verificar objetos clave de deploy/sql en Azure SQL CREDITO (sin secretos).
--
-- AZURE PORTAL (Query editor):
--   1) Clic fuera del texto (que NO quede nada resaltado en azul).
--   2) Ejecutar TODO el archivo de una vez.
--   3) El portal suele mostrar SOLO el último SELECT → por eso la tabla
--      APLICADO/FALTA va al FINAL.
--
-- SSMS / Azure Data Studio: verás todos los result sets.
-- sqlcmd: sqlcmd -S sql-credito-basic.database.windows.net -d CREDITO -G -i verificar-sql-azure.sql

SET NOCOUNT ON;

DECLARE @chk TABLE (
  ScriptRef nvarchar(120) NOT NULL,
  Objeto    nvarchar(200) NOT NULL,
  Tipo      nvarchar(8)   NOT NULL,  -- U | P | COL
  Estado    nvarchar(20)  NULL
);

INSERT INTO @chk (ScriptRef, Objeto, Tipo)
VALUES
 (N'2026-09-10-usuario-clave-pbkdf2 / ALTER', N'MAESTRO.Usuario.ClaveUsuario', N'COL'),
 (N'2026-10-21-pla-uif', N'CREDITO.PlaInusual', N'U'),
 (N'2026-10-21-comunicados-agenda', N'MAESTRO.usp_ComunicadoListar', N'P'),
 (N'2026-10-23-rechazar-solicitud-hijos', N'CREDITO.usp_SolicitudCredito_Del', N'P'),
 (N'2026-10-20-usp-devolver-prenda', N'CREDITO.usp_DevolverPrenda', N'P'),
 (N'2026-11-07-AZURE-multisucursal-batch', N'CREDITO.OficinaMedioPago', N'U'),
 (N'2026-11-08-AZURE-tesoreria-batch', N'CREDITO.usp_ResumenCuentaBoveda', N'P'),
 (N'2026-11-11-usp-cerrar-cajas-diarios-centimos', N'CREDITO.usp_CerrarCajasDiarios', N'P'),
 (N'2026-11-12-usp-central-riesgo-generar-por-sede', N'CREDITO.usp_CentralRiesgoGenerar', N'P'),
 (N'2026-11-30-usp-transferir-boveda-dual-medio', N'CREDITO.usp_TransferirBoveda', N'P'),
 (N'2026-12-02-usuario-huella', N'MAESTRO.UsuarioHuella', N'U'),
 (N'2026-12-02-usuario-huella', N'MAESTRO.UsuarioHuellaReto', N'U'),
 (N'reloj negocio', N'CREDITO.usp_FechaBD', N'P');

UPDATE c
SET Estado = CASE
  -- COL_LENGTH en nvarchar(n) = bytes (2*n). nvarchar(256) => 512.
  WHEN Tipo = N'COL' THEN CASE
    WHEN COL_LENGTH(N'MAESTRO.Usuario', N'ClaveUsuario') >= 512 THEN N'APLICADO'
    ELSE N'FALTA/REVISAR'
  END
  WHEN Tipo = N'U' AND OBJECT_ID(Objeto, N'U') IS NOT NULL THEN N'APLICADO'
  WHEN Tipo = N'P' AND OBJECT_ID(Objeto, N'P') IS NOT NULL THEN N'APLICADO'
  ELSE N'FALTA'
END
FROM @chk AS c;

-- (Opcional) Índices aproximados: se guarda en variable; no abre otro grid en el portal.
DECLARE @IndicesCalientesAprox int =
(
  SELECT COUNT(*)
  FROM sys.indexes i
  JOIN sys.tables t ON t.object_id = i.object_id
  JOIN sys.schemas s ON s.schema_id = t.schema_id
  WHERE i.name LIKE N'IX_%'
    AND s.name IN (N'CREDITO', N'MAESTRO')
    AND (
      i.name LIKE N'%Credito%'
      OR i.name LIKE N'%PlanPago%'
      OR i.name LIKE N'%MovimientoCaja%'
    )
);

-- ÚNICO SELECT (el que debe verse en Azure Portal): checklist + fila de índices.
SELECT ScriptRef, Objeto, Tipo, Estado
FROM @chk
UNION ALL
SELECT
  N'(info) indices caminos calientes',
  N'sys.indexes IX_% Credito|PlanPago|MovimientoCaja',
  N'INFO',
  CONCAT(N'COUNT=', @IndicesCalientesAprox)
ORDER BY ScriptRef, Objeto;
