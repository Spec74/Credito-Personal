
CREATE   PROC [MAESTRO].[usp_AgendaListar]
    @OficinaId int,
    @UsuarioId int,
    @Desde datetime,
    @Hasta datetime
AS
BEGIN
    SET NOCOUNT ON;
    SELECT
        e.EventoId,
        e.Titulo,
        e.Notas,
        e.FechaIni,
        e.FechaFin,
        e.TodoElDia,
        e.RecordatorioMinutos,
        e.Alcance,
        e.OficinaId,
        e.UsuarioId,
        CASE WHEN e.UsuarioId = @UsuarioId THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END AS EsMio
    FROM MAESTRO.AgendaEvento AS e
    WHERE e.Estado = 1
      AND e.FechaIni < @Hasta
      AND COALESCE(e.FechaFin, e.FechaIni) >= @Desde
      AND (
            (e.Alcance = N'PERSONAL' AND e.UsuarioId = @UsuarioId)
            OR (e.Alcance = N'OFICINA' AND e.OficinaId = @OficinaId)
          )
    ORDER BY e.FechaIni;
END
