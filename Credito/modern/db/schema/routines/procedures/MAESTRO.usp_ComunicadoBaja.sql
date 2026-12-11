
CREATE   PROC [MAESTRO].[usp_ComunicadoBaja]
    @ComunicadoId int,
    @UsuarioId int,
    @OficinaId int,
    @EsAdmin bit = 0
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE MAESTRO.Comunicado
    SET Estado = 0
    WHERE ComunicadoId = @ComunicadoId
      AND Estado = 1
      AND (
            @EsAdmin = 1
            OR (Alcance = N'OFICINA' AND OficinaId = @OficinaId)
          );
    IF @@ROWCOUNT = 0
    BEGIN
        RAISERROR(N'No puede retirar este aviso.', 16, 1);
        RETURN;
    END;
    SELECT @ComunicadoId AS ComunicadoId;
END
