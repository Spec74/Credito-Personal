
CREATE   PROC [MAESTRO].[usp_ComunicadoObtener]
    @ComunicadoId int,
    @OficinaId int,
    @UsuarioId int,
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
    WHERE c.ComunicadoId = @ComunicadoId
      AND c.Estado = CAST(1 AS bit)
      AND (
            @EsAdmin = 1
            OR c.Alcance = N'RED'
            OR c.OficinaId = @OficinaId
          );

    SELECT
        a.AdjuntoId,
        a.ComunicadoId,
        a.NombreOriginal,
        a.ContentType,
        a.TamanoBytes
    FROM MAESTRO.ComunicadoAdjunto AS a
    INNER JOIN MAESTRO.Comunicado AS c ON c.ComunicadoId = a.ComunicadoId
    WHERE a.ComunicadoId = @ComunicadoId
      AND c.Estado = CAST(1 AS bit)
      AND (
            @EsAdmin = 1
            OR c.Alcance = N'RED'
            OR c.OficinaId = @OficinaId
          );
END
