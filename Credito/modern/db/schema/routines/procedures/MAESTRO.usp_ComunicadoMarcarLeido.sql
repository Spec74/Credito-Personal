
CREATE   PROC [MAESTRO].[usp_ComunicadoMarcarLeido]
    @ComunicadoId int,
    @UsuarioId int
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (
        SELECT 1 FROM MAESTRO.Comunicado
        WHERE ComunicadoId = @ComunicadoId AND Estado = 1)
    BEGIN
        RAISERROR(N'Aviso no encontrado.', 16, 1);
        RETURN;
    END;

    IF NOT EXISTS (
        SELECT 1 FROM MAESTRO.ComunicadoLectura
        WHERE ComunicadoId = @ComunicadoId AND UsuarioId = @UsuarioId)
    BEGIN
        INSERT INTO MAESTRO.ComunicadoLectura (ComunicadoId, UsuarioId, FechaLectura)
        VALUES (@ComunicadoId, @UsuarioId, dbo.ufnFecha());
    END;
    SELECT @ComunicadoId AS ComunicadoId;
END
