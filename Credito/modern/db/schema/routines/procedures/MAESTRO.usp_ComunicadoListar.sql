
CREATE   PROC [MAESTRO].[usp_ComunicadoListar]
    @OficinaId int,
    @UsuarioId int,
    @IncluirVencidos bit = 0,
    @Gestion bit = 0,
    @EsAdmin bit = 0
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Ahora datetime = dbo.ufnFecha();

    SELECT
        c.ComunicadoId,
        c.Titulo,
        c.Cuerpo,
        c.Alcance,
        c.OficinaId,
        o.Denominacion AS OficinaNombre,
        c.FechaIni,
        c.FechaFin,
        CASE WHEN c.FechaFin IS NULL THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END AS Permanente,
        CASE WHEN c.FechaIni <= @Ahora
              AND (c.FechaFin IS NULL OR c.FechaFin >= @Ahora)
             THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END AS Vigente,
        CASE WHEN l.UsuarioId IS NULL THEN CAST(0 AS bit) ELSE CAST(1 AS bit) END AS Leido,
        (SELECT COUNT(*) FROM MAESTRO.ComunicadoAdjunto a WHERE a.ComunicadoId = c.ComunicadoId) AS Adjuntos,
        c.UsuarioRegId,
        u.NombreUsuario,
        c.FechaReg
    FROM MAESTRO.Comunicado AS c
    LEFT JOIN MAESTRO.ComunicadoLectura AS l
        ON l.ComunicadoId = c.ComunicadoId AND l.UsuarioId = @UsuarioId
    LEFT JOIN MAESTRO.Usuario AS u ON u.UsuarioId = c.UsuarioRegId
    LEFT JOIN MAESTRO.Oficina AS o ON o.OficinaId = c.OficinaId
    WHERE c.Estado = CAST(1 AS bit)
      AND (
            (@Gestion = 1 AND @EsAdmin = 1)
            OR c.Alcance = N'RED'
            OR c.OficinaId = @OficinaId
          )
      AND (
            @IncluirVencidos = 1
            OR (c.FechaIni <= @Ahora AND (c.FechaFin IS NULL OR c.FechaFin >= @Ahora))
          )
    ORDER BY
        CASE WHEN l.UsuarioId IS NULL THEN 0 ELSE 1 END,
        CASE WHEN c.FechaFin IS NULL THEN 0 ELSE 1 END,
        c.FechaReg DESC;
END
