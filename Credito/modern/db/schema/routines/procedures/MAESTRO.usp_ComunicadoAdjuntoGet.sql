
CREATE   PROC [MAESTRO].[usp_ComunicadoAdjuntoGet]
    @AdjuntoId int,
    @OficinaId int,
    @EsAdmin bit = 0
AS
BEGIN
    SET NOCOUNT ON;
    SELECT
        a.AdjuntoId,
        a.NombreOriginal,
        a.ContentType,
        a.TamanoBytes,
        a.Contenido
    FROM MAESTRO.ComunicadoAdjunto AS a
    INNER JOIN MAESTRO.Comunicado AS c ON c.ComunicadoId = a.ComunicadoId
    WHERE a.AdjuntoId = @AdjuntoId
      AND c.Estado = 1
      AND (
            @EsAdmin = 1
            OR c.Alcance = N'RED'
            OR c.OficinaId = @OficinaId
          );
END
