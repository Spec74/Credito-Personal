
CREATE   PROC [MAESTRO].[usp_ComunicadoAdjuntoDel]
    @AdjuntoId int,
    @OficinaId int,
    @EsAdmin bit = 0
AS
BEGIN
    SET NOCOUNT ON;
    DELETE a
    FROM MAESTRO.ComunicadoAdjunto AS a
    INNER JOIN MAESTRO.Comunicado AS c ON c.ComunicadoId = a.ComunicadoId
    WHERE a.AdjuntoId = @AdjuntoId
      AND c.Estado = 1
      AND (
            @EsAdmin = 1
            OR (c.Alcance = N'OFICINA' AND c.OficinaId = @OficinaId)
          );
    IF @@ROWCOUNT = 0
    BEGIN
        RAISERROR(N'No puede quitar este archivo.', 16, 1);
        RETURN;
    END;
    SELECT @AdjuntoId AS AdjuntoId;
END
