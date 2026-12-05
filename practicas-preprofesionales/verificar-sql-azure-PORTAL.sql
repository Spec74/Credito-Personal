-- Pegar ENTERO en una query NUEVA del portal Azure (no reutilizar "SQL query 1").
-- Clic fuera del texto (sin azul) → Ejecutar.
-- Debe salir columnas: ScriptRef | Objeto | Tipo | Estado (varias filas).

SET NOCOUNT ON;

DECLARE @chk TABLE (
  ScriptRef nvarchar(120) NOT NULL,
  Objeto    nvarchar(200) NOT NULL,
  Tipo      nvarchar(8)   NOT NULL,
  Estado    nvarchar(20)  NULL
);

INSERT INTO @chk (ScriptRef, Objeto, Tipo) VALUES
 (N'2026-09-10-pbkdf2 ClaveUsuario', N'MAESTRO.Usuario.ClaveUsuario', N'COL'),
 (N'2026-10-21-pla-uif', N'CREDITO.PlaInusual', N'U'),
 (N'2026-10-21-comunicados', N'MAESTRO.usp_ComunicadoListar', N'P'),
 (N'2026-10-23-rechazar', N'CREDITO.usp_SolicitudCredito_Del', N'P'),
 (N'2026-10-20-devolver-prenda', N'CREDITO.usp_DevolverPrenda', N'P'),
 (N'2026-11-07-multisucursal', N'CREDITO.OficinaMedioPago', N'U'),
 (N'2026-11-08-tesoreria', N'CREDITO.usp_ResumenCuentaBoveda', N'P'),
 (N'2026-11-11-cerrar-cajas', N'CREDITO.usp_CerrarCajasDiarios', N'P'),
 (N'2026-11-12-central-riesgo', N'CREDITO.usp_CentralRiesgoGenerar', N'P'),
 (N'2026-11-30-transferir-boveda', N'CREDITO.usp_TransferirBoveda', N'P'),
 (N'2026-12-02-huella', N'MAESTRO.UsuarioHuella', N'U'),
 (N'2026-12-02-huella-reto', N'MAESTRO.UsuarioHuellaReto', N'U'),
 (N'reloj', N'CREDITO.usp_FechaBD', N'P');

UPDATE c SET Estado = CASE
  WHEN Tipo = N'COL' AND COL_LENGTH(N'MAESTRO.Usuario', N'ClaveUsuario') >= 512 THEN N'APLICADO'
  WHEN Tipo = N'COL' THEN N'FALTA/REVISAR'
  WHEN Tipo = N'U' AND OBJECT_ID(Objeto, N'U') IS NOT NULL THEN N'APLICADO'
  WHEN Tipo = N'P' AND OBJECT_ID(Objeto, N'P') IS NOT NULL THEN N'APLICADO'
  ELSE N'FALTA'
END
FROM @chk AS c;

SELECT ScriptRef, Objeto, Tipo, Estado
FROM @chk
ORDER BY ScriptRef, Objeto;
